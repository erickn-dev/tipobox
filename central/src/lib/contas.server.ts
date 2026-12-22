import { execFile, spawn, type ChildProcess } from "node:child_process"
import { promisify } from "node:util"
import { PHP } from "./sites.server"
import { GH, gitComConta } from "./github.server"

/** O que a central usa neste computador: Git, conta do GitHub e PHP. Nada aqui devolve token. */
const exec = promisify(execFile)
const ler = (prog: string, args: string[]) => (prog ? exec(prog, args, { windowsHide: true, timeout: 20_000 }).then((r) => r.stdout.trim(), () => null) : Promise.resolve(null))

export async function situacaoContas() {
  const [git, gh, usuario, php, supabase] = [
    await ler("git", ["--version"]),
    await ler(GH, ["--version"]),
    await ler(GH, ["api", "user", "--jq", "{login: .login, nome: .name, foto: .avatar_url}"]),
    await ler(PHP, ["-r", "echo PHP_VERSION, extension_loaded('pdo_sqlite') ? ' com SQLite' : ' sem SQLite';"]),
    process.env.VITE_SUPABASE_URL ?? (import.meta.env.VITE_SUPABASE_URL as string | undefined) ?? "",
  ]
  const conta = usuario ? (JSON.parse(usuario) as { login: string; nome: string | null; foto: string }) : null
  return {
    git: git?.replace(/^git version /, "") ?? null,
    programaGithub: gh !== null,
    conta,
    // O Git consegue enviar com esta conta? (pergunta a credencial, sem mandar nada)
    gitUsaConta: git !== null && conta !== null && (await gitPegaConta(conta.login)),
    php, supabase: supabase.replace(/^https?:\/\//, ""),
    windows: process.platform === "win32",
    // No app instalado, PHP e Supabase se trocam na tela Conexões; no dev vêm do WSL e do .env
    instalado: !!process.env.TB_PORTA,
  }
}

function gitPegaConta(login: string): Promise<boolean> {
  return new Promise((ok) => {
    const f = spawn("git", [...gitComConta(), "credential", "fill"], { windowsHide: true, stdio: ["pipe", "pipe", "ignore"], timeout: 15_000, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } })
    let saida = ""
    f.stdout.on("data", (d) => { saida += d })
    f.once("error", () => ok(false))
    f.once("close", (c) => ok(c === 0 && saida.includes("username=" + login) && saida.includes("password=")))
    f.stdin.end("protocol=https\nhost=github.com\n\n")
  })
}

// Login em andamento (sobrevive ao hot reload do Vite)
type Login = { filho: ChildProcess; codigo: string | null; fim: "esperando" | "ok" | "falhou" }
const g = globalThis as typeof globalThis & { __tbLoginGithub?: Login }

/** Começa o login pelo programa oficial do GitHub e devolve o código para digitar em github.com/login/device. */
export async function entrarGithub(): Promise<{ codigo: string }> {
  if (!GH) throw new Error("Falta o programa do GitHub neste computador.")
  g.__tbLoginGithub?.filho.kill()
  // GH_BROWSER: quem abre a página é a central, não o gh
  const filho = spawn(GH, ["auth", "login", "--hostname", "github.com", "--git-protocol", "https", "--web"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...(process.platform === "win32" ? {} : { GH_BROWSER: "true" }) } })
  const login: Login = { filho, codigo: null, fim: "esperando" }
  g.__tbLoginGithub = login
  return new Promise((ok, falha) => {
    let saida = ""
    const limite = setTimeout(() => { filho.kill(); falha(new Error("O GitHub não respondeu. Confira a internet e tente de novo.")) }, 20_000)
    const ouvir = (d: Buffer) => {
      saida += d
      const codigo = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(saida)?.[1]
      if (codigo && !login.codigo) { login.codigo = codigo; clearTimeout(limite); ok({ codigo }) }
    }
    filho.stdout!.on("data", ouvir)
    filho.stderr!.on("data", ouvir)
    filho.once("error", () => { clearTimeout(limite); login.fim = "falhou"; falha(new Error("Falta o programa do GitHub neste computador.")) })
    filho.once("close", (c) => { clearTimeout(limite); login.fim = c === 0 ? "ok" : "falhou"; falha(new Error("O GitHub não aceitou começar a conexão. Tente de novo.")) })
  })
}

export const andamentoLogin = () => g.__tbLoginGithub?.fim ?? "falhou"
export function cancelarLogin() { g.__tbLoginGithub?.filho.kill() }
