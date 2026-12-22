import fs from "node:fs/promises"
import { existsSync } from "node:fs"
import path from "node:path"
import { execFile, spawn, type ChildProcess } from "node:child_process"
import net from "node:net"
import { promisify } from "node:util"
import { avisador, etapa } from "./tarefas.server"

const exec = promisify(execFile)

// Linux sem SQLite no PHP: usa o que a central baixou (scripts/sqlite-php.mjs). Vale para todo PHP que ela chama
const SQLITE = path.join(process.env.HOME ?? "", ".tipobox-central", "php-sqlite")
if (process.platform === "linux" && !process.env.PHP_INI_SCAN_DIR && existsSync(path.join(SQLITE, "sqlite.ini"))) process.env.PHP_INI_SCAN_DIR = ":" + SQLITE

/** Raiz do repositório do TipoBox (central/ fica dentro dele). */
export const RAIZ = process.env.TIPOBOX_RAIZ || path.resolve(process.cwd(), "..")
export const CLIENTES = process.env.TIPOBOX_CLIENTES || path.join(RAIZ, "central", "clientes")
/** O app do Windows diz qual PHP usar. */
export const PHP = process.env.TIPOBOX_PHP || "php"
export const SLUG = /^[a-z0-9][a-z0-9-]{1,40}$/

export interface Campo { nome: string; rotulo?: string; tipo: string; obrigatorio?: boolean; ajuda?: string; opcoes?: string[] }
export interface Tipo { nome: string; singular?: string; icone?: string; pagina?: boolean; rota?: string; unico?: boolean; campos: Campo[] }
export interface TipoboxJson {
  site: { nome: string; descricao?: string; url: string; idioma?: string; imagem?: string | null; paginas?: string[] }
  tipos: Record<string, Tipo>
}

export function dirSite(slug: string): string {
  if (!SLUG.test(slug)) throw new Error("Slug inválido.")
  return path.join(CLIENTES, slug)
}

export async function lerJson(slug: string): Promise<TipoboxJson> {
  return JSON.parse(await fs.readFile(path.join(dirSite(slug), "tipobox.json"), "utf8"))
}

export async function gravarJson(slug: string, json: TipoboxJson): Promise<void> {
  await fs.writeFile(path.join(dirSite(slug), "tipobox.json"), JSON.stringify(json, null, 2) + "\n")
}

export async function listarLocais(): Promise<Array<{ slug: string; nome: string; url: string; tipos: number; noAr: boolean; local: boolean }>> {
  const nomes = await fs.readdir(CLIENTES).catch(() => [] as string[])
  const sites = []
  for (const slug of nomes) {
    if (!SLUG.test(slug)) continue
    try {
      const j = await lerJson(slug)
      const porta = portaLocal(j.site.url)
      sites.push({ slug, nome: j.site.nome, url: j.site.url, tipos: Object.keys(j.tipos).length, noAr: await noAr(slug, porta), local: porta !== null })
    } catch {
      /* pasta sem tipobox.json */
    }
  }
  return sites
}

/** Porta local do site, tirada do site.url (http://localhost:8081 → 8081). */
export function portaLocal(url: string): number | null {
  const m = /^http:\/\/(?:localhost|127\.0\.0\.1):(\d+)/.exec(url)
  return m ? Number(m[1]) : null
}

export function portaAberta(porta: number): Promise<boolean> {
  return new Promise((ok) => {
    const s = net.connect(porta, "127.0.0.1")
    s.setTimeout(400)
    s.once("connect", () => { s.end(); ok(true) })
    s.once("timeout", () => { s.destroy(); ok(false) })
    s.once("error", () => ok(false))
  })
}

/** O PHP deste site está atendendo? Porta aberta sozinha não prova: pode ser outro programa. */
export async function noAr(slug: string, porta: number | null): Promise<boolean> {
  if (!porta || !(await portaAberta(porta))) return false
  const f = servidores.get(slug)
  if (f && f.exitCode === null && portas.get(slug) === porta) return true
  return !WINDOWS && (await phpsDoSite(slug)).some((p) => p.porta === porta)
}

/** Linux: processos "php -S" que servem exatamente a pasta deste site, ligados pela central ou não. */
async function phpsDoSite(slug: string): Promise<Array<{ pid: number; porta: number }>> {
  const dir = path.resolve(dirSite(slug))
  const achados = []
  for (const pid of await fs.readdir("/proc").catch(() => [] as string[])) {
    if (!/^\d+$/.test(pid)) continue
    const args = (await fs.readFile("/proc/" + pid + "/cmdline", "utf8").catch(() => "")).split("\0")
    const s = args.indexOf("-S"), t = args.indexOf("-t")
    if (path.basename(args[0] ?? "").startsWith("php") && s > 0 && t > 0 && path.resolve(args[t + 1] ?? "") === dir) achados.push({ pid: Number(pid), porta: Number(args[s + 1]?.split(":").pop()) })
  }
  return achados
}

/** Primeira porta que nenhum site usa e que o sistema deixa abrir. */
export async function portaLivre(): Promise<number> {
  const usadas = new Set((await listarLocais()).map((s) => portaLocal(s.url)))
  for (let porta = 8081; porta < 8999; porta++) {
    if (!usadas.has(porta) && !(await portaAberta(porta)) && (await daParaAbrir(porta))) return porta
  }
  throw new Error("Não achei uma porta livre entre 8081 e 8998.")
}

function daParaAbrir(porta: number): Promise<boolean> {
  return new Promise((ok) => {
    const s = net.createServer()
    s.once("error", () => ok(false))
    s.listen({ port: porta, host: "127.0.0.1", exclusive: true }, () => s.close(() => ok(true)))
  })
}

// Servidores PHP ligados pela central (sobrevive ao hot reload do Vite)
const g = globalThis as typeof globalThis & { __tbServidores?: Map<string, ChildProcess>; __tbPortas?: Map<string, number> }
const servidores = (g.__tbServidores ??= new Map())
const portas = (g.__tbPortas ??= new Map())

const WINDOWS = process.platform === "win32"
const parar = (f: ChildProcess) => (WINDOWS ? f.kill() : f.stdin?.end())
;(globalThis as { __tbDesligarTodos?: () => void }).__tbDesligarTodos = () => servidores.forEach(parar)

/**
 * Liga o "php -S" do site. O sh segura o PHP enquanto o stdin (ligado à central) estiver aberto:
 * se a central parar, de qualquer jeito, o PHP para junto.
 * Porta ocupada por outro programa: escolhe outra, guarda no tipobox.json e liga nela (`trocou` = a antiga).
 */
export async function ligarSite(slug: string): Promise<{ porta: number; jaEstava: boolean; trocou?: number }> {
  const json = await lerJson(slug)
  let porta = portaLocal(json.site.url)
  if (!porta) throw new Error("O site.url deste site não é local (http://localhost:PORTA).")
  if (await noAr(slug, porta)) return { porta, jaEstava: true }
  // PHP deste site que sobrou de um fechamento forçado
  if (WINDOWS && (await portaAberta(porta)) && (await desligarSite(slug))) await new Promise((r) => setTimeout(r, 300))
  let trocou: number | undefined
  const mudarPorta = async () => {
    trocou ??= porta!
    porta = await portaLivre()
    json.site.url = json.site.url.replace(/:\d+/, ":" + porta)
    await gravarJson(slug, json)
  }
  if ((await portaAberta(porta)) || !(await daParaAbrir(porta))) await mudarPorta()
  // Banco local sempre em dia com o núcleo (migrations novas entram sozinhas)
  await new Promise<void>((ok) => execFile(PHP, [path.join(RAIZ, "nucleo/bin/migrar.php"), dirSite(slug)], { windowsHide: true }, () => ok()))
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    if (await subirPhp(slug, porta)) return { porta, jaEstava: false, trocou }
    await mudarPorta()
  }
  throw new Error("O PHP não subiu em nenhuma porta. Confira o PHP em Configurações.")
}

async function subirPhp(slug: string, porta: number): Promise<boolean> {
  const args = ["-S", (WINDOWS ? "127.0.0.1:" : "localhost:") + porta, // no Windows, localhost sozinho vira só IPv6
     "-t", dirSite(slug), path.join(RAIZ, "nucleo/raiz/dev-router.php")]
  const q = (a: string) => "'" + a.replaceAll("'", "'\\''") + "'"
  // No Windows não há sh: o app encerra os PHPs antes de fechar (desligarTodos)
  const filho = WINDOWS
    ? spawn(PHP, args, { stdio: "ignore", windowsHide: true })
    : spawn("sh", ["-c", [PHP, ...args].map(q).join(" ") + " & pid=$!; cat >/dev/null; kill $pid"], { stdio: ["pipe", "ignore", "ignore"] })
  const antigo = servidores.get(slug)
  if (antigo) parar(antigo)
  servidores.set(slug, filho)
  portas.set(slug, porta)
  filho.on("exit", () => { if (servidores.get(slug) === filho) servidores.delete(slug) })
  for (let i = 0; i < 20; i++) {
    if (filho.exitCode !== null) return false
    if (await portaAberta(porta)) return true
    await new Promise((r) => setTimeout(r, 150))
  }
  parar(filho)
  return false
}

/**
 * Desliga o PHP do site. Se não foi a central que ligou (ex.: o PHP que o "bun run dev" do painel sobe),
 * procura o "php -S" que serve exatamente a pasta deste site e encerra só ele.
 */
export async function desligarSite(slug: string): Promise<boolean> {
  const f = servidores.get(slug)
  if (f) {
    parar(f)
    servidores.delete(slug)
    return true
  }
  const dir = path.resolve(dirSite(slug))
  let parou = false
  if (WINDOWS) {
    // PHP que sobrou de quando o app foi fechado à força
    const achar = "Get-CimInstance Win32_Process -Filter \"Name='php.exe'\" | Where-Object { $_.CommandLine -like '* -S *' -and $_.CommandLine.Contains($env:TB_DIR) } | ForEach-Object { $_.ProcessId }"
    const { stdout } = await exec("powershell.exe", ["-NoProfile", "-Command", achar], { windowsHide: true, timeout: 20_000, env: { ...process.env, TB_DIR: "-t " + (dir.includes(" ") ? '"' + dir + '"' : dir) + " " } }).catch(() => ({ stdout: "" }))
    for (const pid of stdout.split(/\s+/).filter((p) => /^\d+$/.test(p))) {
      try { process.kill(Number(pid)); parou = true } catch { /* já saiu */ }
    }
    return parou
  }
  for (const { pid } of await phpsDoSite(slug)) {
    try { process.kill(pid, "SIGTERM"); parou = true } catch { /* já saiu */ }
  }
  return parou
}

export interface Secao { id: string; nome: string; titulo: string; oculto: boolean }

/** Seções da página inicial, na ordem do site (null = tema sem tema/blocos.php). Com `ordem`, grava antes de ler. */
export async function secoesInicio(slug: string, ordem?: Array<{ id: string; oculto: boolean }>): Promise<Secao[] | null> {
  const args = [path.join(RAIZ, "nucleo/bin/pagina.php"), dirSite(slug), ordem ? "ordenar" : "ler", "inicio"]
  if (ordem) args.push(JSON.stringify(ordem))
  try {
    const { stdout } = await exec(PHP, args, { timeout: 20_000, windowsHide: true })
    return JSON.parse(stdout) as Secao[] | null
  } catch (e) {
    throw new Error((e as { stderr?: string }).stderr?.trim() || "Não consegui ler as seções do site.")
  }
}

export interface SiteEntregue { slug: string; nome: string; url: string; pasta: string; email: string | null; senha: string | null; erro: string | null }
export interface ZipEntregue { arquivo: string; nome: string; mb: string; email: string; senha: string; convite: string }

/** Fim de criar, importar e trazer: liga o site e junta o que a tela mostra. A conta é só deste computador. */
export async function entregarSite(slug: string, saida: string): Promise<SiteEntregue> {
  etapa("ligar")
  const erro = await ligarSite(slug).then(() => null, (e: Error) => e.message)
  const { site } = await lerJson(slug) // depois de ligar: a porta pode ter mudado
  const conta = /^\s*Painel: \S+\s+\((\S+) \/ (\S+)\)\s*$/m.exec(saida)
  return { slug, nome: site.nome, url: site.url.replace(/\/$/, ""), pasta: dirSite(slug), email: conta?.[1] ?? null, senha: conta?.[2] ?? null, erro }
}

/** Cria o site a partir do modelo e já deixa ligado para começar a editar. */
export async function novoSite(d: { slug: string; nome: string; modelo: string; porta?: number }): Promise<SiteEntregue> {
  return entregarSite(d.slug, await tipobox(["novo-site", d.slug, "--nome=" + d.nome, "--modelo=" + d.modelo, "--porta=" + (d.porta ?? (await portaLivre()))]))
}

export async function gerarZip(slug: string, url: string, emailAdmin: string): Promise<ZipEntregue> {
  const saida = await tipobox(["pacote", slug, "--url=" + url, "--admin-email=" + emailAdmin])
  const arquivo = /^Pacote gerado: (.+\.zip)\s*$/m.exec(saida)?.[1]
  if (!arquivo) throw new Error("Não achei o zip gerado: " + saida)
  const conta = /^Suporte: (\S+) \/ (\S+)\s*$/m.exec(saida)
  return {
    arquivo, nome: path.basename(arquivo), mb: ((await fs.stat(arquivo)).size / 1024 / 1024).toFixed(1).replace(".", ","),
    email: conta?.[1] ?? emailAdmin, senha: conta?.[2] ?? "", convite: /^Primeiro acesso do cliente.*?: (https?:\S+)\s*$/m.exec(saida)?.[1] ?? "",
  }
}

/** Roda o CLI do TipoBox (bin/tipobox). Argumentos sempre como lista: nada passa por shell. */
export async function tipobox(args: string[], env?: Record<string, string>): Promise<string> {
  try {
    const p = exec(PHP, [path.join(RAIZ, "central/executor/tipobox.php"), ...args], { cwd: RAIZ, timeout: 120_000, windowsHide: true, env: { ...process.env, ...env, TIPOBOX_ETAPAS: "1" } })
    // Linhas "@@etapa 40" são avisos de andamento, não saída
    const avisar = avisador()
    p.child.stdout?.on("data", (t) => { for (const m of String(t).matchAll(/^@@([a-z]+)(?: (\d+))?\r?$/gm)) avisar(m[1], m[2] ? Number(m[2]) : null) })
    const { stdout, stderr } = await p
    return semEtapas(stdout + stderr)
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; message: string }
    throw new Error(semEtapas((err.stdout ?? "") + (err.stderr ?? "")) || err.message)
  }
}
const semEtapas = (t: string) => t.replace(/^@@.*(\r?\n|$)/gm, "").trim()
