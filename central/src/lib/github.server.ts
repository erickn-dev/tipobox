import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { avisador, etapa } from "./tarefas.server"
import { PHP, RAIZ, dirSite, entregarSite, portaLivre, tipobox, type SiteEntregue } from "./sites.server"

/** Cada site num repositório PRIVADO "site-<slug>": tema, tipos, textos e fotos. Contas, senhas e banco nunca vão. */
const exec = promisify(execFile)
export const GH = process.env.TIPOBOX_GH ?? "gh"
const PREFIXO = "site-"

/** Com "medir", avisa quanto já foi enviado ou baixado nessa etapa (o git conta em --progress). */
async function rodar(prog: string, args: string[], cwd?: string, medir?: string): Promise<string> {
  try {
    const p = exec(prog, args, { cwd, timeout: medir ? 15 * 60_000 : 180_000, windowsHide: true, maxBuffer: 16 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: "0", LC_ALL: "C" } })
    if (medir) {
      const avisar = avisador()
      p.child.stderr?.on("data", (t) => {
        const m = [...String(t).matchAll(/(?:Writing|Receiving) objects:\s+(\d+)%[^\r\n]*?(?:, ([\d.]+ [KMG]?i?B|[\d.]+ bytes))?(?= \||, done|\r|\n|$)/g)].at(-1)
        if (m) avisar(medir, Number(m[1]), m[2]?.replace(".", ",").replace("iB", "B") ?? null)
      })
    }
    return (await p).stdout.trim()
  } catch (e) {
    const err = e as { code?: string; stderr?: string; message: string }
    if (err.code === "ENOENT") throw new Error(prog === "git" ? "Falta o Git neste computador." : "O GitHub não está conectado. Conecte em Configurações.")
    throw new Error(err.stderr?.trim().split(/[\r\n]+/).filter((l) => !/objects:|deltas:|^Delta compression|^Total /.test(l)).slice(-3).join(" ") || err.message)
  }
}

/** Faz o Git usar a conta conectada no gh, sem mudar a configuração do computador. */
export function gitComConta(): string[] {
  return ["-c", "credential.helper=", "-c", "credential.helper=!'" + GH.replaceAll("\\", "/") + "' auth git-credential"]
}

async function conta() {
  etapa("conta")
  if (!GH) throw new Error("O GitHub não está conectado. Conecte em Configurações.")
  const [login, id] = (await rodar(GH, ["api", "user", "--jq", '.login + " " + (.id|tostring)']).catch(() => { throw new Error("O GitHub não está conectado. Conecte em Configurações.") })).split(" ")
  // Os envios usam o acesso guardado pelo gh e o e-mail "noreply" do GitHub
  return { login, git: [...gitComConta(), "-c", "core.autocrlf=false", "-c", "user.name=" + login, "-c", `user.email=${id}+${login}@users.noreply.github.com`] }
}

export async function guardarNoGithub(slug: string): Promise<{ url: string; mudou: boolean }> {
  const dir = dirSite(slug)
  const { login, git } = await conta()
  const g = (...a: string[]) => rodar("git", [...git, ...a], dir)
  etapa("reunir")
  await exec(PHP, [path.join(RAIZ, "nucleo/bin/exportar.php"), dir, path.join(dir, "conteudo.json")], { windowsHide: true, timeout: 60_000 })
  if (!(await fs.stat(path.join(dir, ".git")).catch(() => null))) await g("init", "-q", "-b", "main")
  await fs.writeFile(path.join(dir, ".gitignore"), "# Só o que é do site. Banco, contas e config.php nunca\n/*\n!/tema/\n!/uploads/\n!/tipobox.json\n!/conteudo.json\n!/.gitignore\n!/README.md\n")
  etapa("registrar")
  await g("add", "-A")
  const mudou = (await g("status", "--porcelain")) !== ""
  if (mudou) await g("commit", "-q", "-m", "Site guardado pela Central TipoBox")

  const repo = login + "/" + PREFIXO + slug
  etapa("repositorio")
  const existe = await rodar(GH, ["repo", "view", repo, "--json", "isPrivate", "--jq", ".isPrivate"]).catch(() => null)
  if (existe === "false") throw new Error(`O repositório ${repo} é público. Deixe privado no GitHub antes de guardar o site nele.`)
  if (existe === null) await rodar(GH, ["repo", "create", repo, "--private", "--description", "Site TipoBox"])
  try {
    etapa("enviar")
    await rodar("git", [...git, "push", "--progress", `https://github.com/${repo}.git`, "HEAD:refs/heads/main"], dir, "enviar")
  } catch (e) {
    // Nunca força: o que está lá pode ter vindo de outro computador
    if (/rejected|fetch first|fast-forward|git pull/.test((e as Error).message)) throw new Error("O GitHub tem uma versão deste site que não está aqui, enviada de outro computador. Não enviei nada, para não apagar aquela.")
    throw e
  }
  return { url: "https://github.com/" + repo, mudou }
}

export async function sitesNoGithub(): Promise<Array<{ slug: string; em: string }>> {
  const { login } = await conta()
  const lista = JSON.parse(await rodar(GH, ["repo", "list", login, "--limit", "500", "--json", "name,pushedAt"])) as Array<{ name: string; pushedAt: string }>
  return lista.filter((r) => r.name.startsWith(PREFIXO)).map((r) => ({ slug: r.name.slice(PREFIXO.length), em: r.pushedAt }))
}

export async function trazerDoGithub(slug: string): Promise<SiteEntregue> {
  const { login, git } = await conta()
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), "tipobox-github-"))
  try {
    const copia = path.join(tmp, "site")
    etapa("baixar")
    await rodar("git", [...git, "clone", "--progress", `https://github.com/${login}/${PREFIXO}${slug}.git`, copia], undefined, "baixar")
    const saida = await tipobox(["importar", slug, "--pasta=" + copia, "--porta=" + (await portaLivre())])
    // O histórico vem junto: o próximo "Guardar" continua dele
    await fs.cp(path.join(copia, ".git"), path.join(dirSite(slug), ".git"), { recursive: true })
    return await entregarSite(slug, saida)
  } finally {
    await fs.rm(tmp, { recursive: true, force: true, maxRetries: 3 }).catch(() => {})
  }
}
