// Central TipoBox (Windows e Linux): janela, dependências e o servidor interno.
import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme, Notification, shell, utilityProcess } from "electron"
import fs from "node:fs/promises"
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, watch, writeFileSync } from "node:fs"
import path from "node:path"
import { execFile } from "node:child_process"
import { fileURLToPath } from "node:url"
import { acharPhp, baixarPhp, pastaIni } from "./php.mjs"
import { vigiarSites } from "./bandeja.mjs"
import { vigiarAtualizacao } from "./atualizar.mjs"
import { aplicarNucleo, buscarNucleo, versaoNucleo } from "./nucleo.mjs"
import { acharGh, baixarGh, contaGithub, entrarGithub } from "./github.mjs"

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const WINDOWS = process.platform === "win32"
// Aberto pelo menu do Linux, o app pode não receber o PATH do terminal (claude, gh)
if (!WINDOWS) process.env.PATH = [...new Set([...(process.env.PATH ?? "").split(":"), path.join(app.getPath("home"), ".local/bin"), "/usr/local/bin", "/usr/bin", "/bin"])].filter(Boolean).join(":")
app.setName("Central TipoBox")
app.setAppUserModelId("dev.erickn.tipobox.central")
// Só nos ensaios: tudo numa pasta descartável
const ENSAIO = process.env.TB_ENSAIO
if (ENSAIO) app.setPath("userData", path.join(ENSAIO, "dados"))
// "bun run dev" (scripts/dev-app.mjs): a janela mostra a central que roda no WSL, com os sites de lá
const DEV = process.env.TB_DEV === "1"
if (DEV && !ENSAIO) app.setPath("userData", path.join(app.getPath("appData"), "Central TipoBox dev"))

const DADOS = app.getPath("userData")
const MOTOR = app.isPackaged ? path.join(process.resourcesPath, "motor") : path.join(AQUI, "../app-dist/motor")
// Os sites apontam para o núcleo por atalho, e o AppImage do Linux abre cada vez de uma pasta: lá usa uma cópia num lugar fixo
const RAIZ = WINDOWS || !app.isPackaged ? MOTOR : path.join(DADOS, "motor")
function prepararMotor() {
  if (RAIZ === MOTOR) return
  const marca = path.join(RAIZ, ".versao")
  if (existsSync(marca) && readFileSync(marca, "utf8") === app.getVersion()) return
  const novo = RAIZ + ".novo"
  rmSync(novo, { recursive: true, force: true })
  cpSync(MOTOR, novo, { recursive: true })
  writeFileSync(path.join(novo, ".versao"), app.getVersion())
  rmSync(RAIZ, { recursive: true, force: true })
  renameSync(novo, RAIZ)
}
/** Depois de uma atualização, deixa o banco de cada site em dia (o que está desligado também seria visto ao ligar). */
async function atualizarSites() {
  const versao = app.getVersion() + " " + versaoNucleo(RAIZ)
  if (!php || (await lerConfig()).versao === versao) return
  for (const slug of await fs.readdir(SITES).catch(() => [])) {
    if (!SLUG.test(slug)) continue
    for (const c of ["doctrine", "proxies"]) await fs.rm(path.join(SITES, slug, "cache", c), { recursive: true, force: true }).catch(() => {})
    await new Promise((ok) => execFile(php, [path.join(RAIZ, "nucleo/bin/migrar.php"), path.join(SITES, slug)], { windowsHide: true, timeout: 60_000, env: { ...process.env, PHPRC: pastaIni(DADOS) } }, (e) => { if (e) console.error("[atualização]", slug, e.message); ok() }))
  }
  await gravarConfig({ versao })
}

/** O /tb-admin mais novo do repositório público, para os sites novos e os daqui. Vale na próxima vez que a central abrir. */
async function vigiarNucleo() {
  try {
    const p = await acharPhp(DADOS)
    if (p.exe) await buscarNucleo({ raiz: RAIZ, dados: DADOS, php: { ...p, env: { ...process.env, PHPRC: pastaIni(DADOS) } } })
  } catch (e) {
    console.error("[tb-admin]", e?.message) // sem internet: tenta na próxima hora
  }
  setTimeout(vigiarNucleo, 3600_000)
}
// Fora de Documentos: lá o OneDrive sincronizaria (e travaria) os bancos dos sites
const PASTA = path.join(ENSAIO || app.getPath("home"), "TipoBox")
const SITES = DEV ? process.env.TB_DEV_SITES : path.join(PASTA, "sites")
const ZIPS = DEV ? process.env.TB_DEV_ZIPS : path.join(PASTA, "zips")
const CONFIG = path.join(DADOS, "config.json")
const PORTA = DEV ? 3333 : ENSAIO ? 47399 : 47333 // fixa: o login do Supabase e a conexão da IA ficam guardados por endereço
const SLUG = /^[a-z0-9][a-z0-9-]{1,40}$/

let janela = null
let servidor = null
let php = null
let login = null

const lerConfig = async () => JSON.parse(await fs.readFile(CONFIG, "utf8").catch(() => "{}"))
async function gravarConfig(parte) {
  await fs.mkdir(DADOS, { recursive: true })
  await fs.writeFile(CONFIG, JSON.stringify({ ...(await lerConfig()), ...parte }, null, 2) + "\n")
}

// ---------- Servidor ----------

async function ligarServidor() {
  const c = await lerConfig()
  servidor = utilityProcess.fork(path.join(AQUI, "servidor.mjs"), [], {
    serviceName: "Central TipoBox",
    env: {
      ...process.env, NODE_ENV: "production", TB_PORTA: String(PORTA), TIPOBOX_RAIZ: RAIZ, TIPOBOX_CLIENTES: SITES, TIPOBOX_ZIPS: ZIPS, TIPOBOX_CENTRAL_DADOS: DADOS,
      TIPOBOX_PHP: php, PHPRC: pastaIni(DADOS), TIPOBOX_GH: (await acharGh(DADOS)) ?? "",
      VITE_SUPABASE_URL: c.supabase?.url ?? "", VITE_SUPABASE_ANON_KEY: c.supabase?.chave ?? "",
    },
  })
  const este = servidor
  await new Promise((ok, falha) => {
    este.on("message", (m) => (m.pronto ? ok() : falha(new Error(m.erro))))
    este.once("exit", () => { if (servidor === este) servidor = null; falha(new Error("O servidor interno da central parou.")) })
  })
}

async function desligarServidor() {
  const s = servidor
  if (!s) return
  servidor = null
  await new Promise((ok) => {
    const limite = setTimeout(() => { s.kill(); ok() }, 3000)
    s.once("exit", () => { clearTimeout(limite); ok() })
    s.postMessage("sair")
  })
}

// ---------- Janela ----------

const daCentral = (url) => url?.startsWith("http://localhost:" + PORTA + "/")

function novaJanela(preload) {
  const anterior = janela
  janela = new BrowserWindow({
    ...(anterior ? anterior.getBounds() : { width: 1280, height: 820 }), minWidth: 900, minHeight: 600, show: false, backgroundColor: nativeTheme.shouldUseDarkColors ? "#0a0a0a" : "#ffffff", title: "Central TipoBox",
    icon: path.join(AQUI, WINDOWS ? "icone.ico" : "icone.png"), webPreferences: { preload: path.join(AQUI, preload), contextIsolation: true, sandbox: true },
  })
  const esta = janela
  esta.once("ready-to-show", () => { esta.show(); anterior?.destroy() })
  // Links (site local, hospedagem, GitHub) abrem no navegador de sempre
  const fora = (url) => { if (/^https?:/.test(url)) void shell.openExternal(url) }
  esta.webContents.setWindowOpenHandler(({ url }) => { fora(url); return { action: "deny" } })
  esta.webContents.on("will-navigate", (e, url) => { if (!daCentral(url)) { e.preventDefault(); fora(url) } })
  if (DEV) {
    esta.webContents.on("before-input-event", (_e, t) => {
      if (t.type !== "keyDown") return
      if (t.key === "F12") esta.webContents.toggleDevTools()
      if (t.key === "F5" || (t.control && t.key.toLowerCase() === "r")) esta.webContents.reload()
    })
  }
  return esta
}

async function abrirCentral() {
  if (!DEV) {
    await desligarServidor()
    await ligarServidor()
  }
  await novaJanela("preload.cjs").loadURL("http://localhost:" + PORTA + "/")
}

const abrirConexoes = () => novaJanela("preload-conexoes.cjs").loadFile(path.join(AQUI, "conexoes.html"))

// ---------- Avisos ----------

const mostrarJanela = () => { if (janela?.isMinimized()) janela.restore(); janela?.show(); janela?.focus() }
const vigiar = () => vigiarSites({
  pasta: SITES, janela: () => janela, abrir: mostrarJanela,
  // Quem desliga é a central aberta na janela
  desligar: () => (janela && daCentral(janela.webContents.getURL()) ? (slugs) => janela.webContents.send("desligar-sites", slugs) : null),
})

function avisarZips() {
  const vistos = new Set()
  watch(ZIPS, { recursive: true }, (_t, nome) => {
    if (!nome || !nome.endsWith(".zip") || nome.includes("antigos") || vistos.has(nome)) return
    const arq = path.join(ZIPS, nome)
    if (!existsSync(arq)) return
    vistos.add(nome)
    const n = new Notification({ title: "Zip pronto", body: path.basename(nome) + "\nClique para abrir a pasta." })
    n.on("click", () => shell.showItemInFolder(arq))
    n.show()
  })
}

// ---------- Tela Conexões ----------

async function situacao() {
  const [p, gh, c] = await Promise.all([acharPhp(DADOS), acharGh(DADOS), lerConfig()])
  php = p.exe
  const s = c.supabase
  return {
    php: p, git: await new Promise((ok) => execFile("git", ["--version"], { windowsHide: true }, (e) => ok(!e))),
    github: { programa: !!gh, conta: await contaGithub(gh) },
    supabase: s ? { ...s, ...(await testarSupabase(s).then(() => ({ ok: true }), (e) => ({ ok: false, erro: e.message, tabelas: e.tabelas }))) } : null,
  }
}

/** Confere endereço e chave e se as tabelas da central já existem. */
async function testarSupabase({ url, chave }) {
  const pedir = (caminho) => fetch(url + caminho, { headers: { apikey: chave }, signal: AbortSignal.timeout(12_000) }).catch(() => { throw new Error("Não consegui falar com esse endereço. Confira a URL e a internet.") })
  const r = await pedir("/auth/v1/settings")
  if (r.status === 401 || r.status === 403) throw new Error("O Supabase recusou esta chave. Copie de novo a chave publicável.")
  if (!r.ok) throw new Error("Esse endereço não respondeu como um projeto do Supabase (" + r.status + ").")
  const t = await pedir("/rest/v1/sites?select=id&limit=1")
  if (t.status === 404) throw Object.assign(new Error("Conectou, mas faltam as tabelas da central nesse projeto."), { tabelas: true })
}

function limparSupabase(d) {
  let url
  try { url = new URL(String(d?.url ?? "").trim()) } catch { throw new Error("A URL precisa ser como https://abcd.supabase.co") }
  if (url.protocol !== "https:" && url.hostname !== "127.0.0.1") throw new Error("A URL precisa começar com https://")
  const chave = String(d?.chave ?? "").trim()
  let papel = ""
  try { papel = JSON.parse(Buffer.from(chave.split(".")[1], "base64url").toString()).role } catch { /* chave nova, sem JWT */ }
  if (chave.startsWith("sb_secret_") || papel === "service_role") throw new Error("Essa é a chave SECRETA, ela dá acesso total ao banco. Use a publicável (sb_publishable_… ou anon).")
  if (!/^[\w.-]{20,}$/.test(chave)) throw new Error("A chave está incompleta.")
  const email = String(d?.email ?? "").trim().toLowerCase()
  if (!/^[^\s@,']+@[^\s@,']+\.[^\s@,']+$/.test(email)) throw new Error("Confira o e-mail.")
  return { url: url.origin, chave, email }
}

const acoes = {
  situacao,
  async baixarPhp(_d, avisar) { await baixarPhp(DADOS, (pct) => avisar({ php: pct })) },
  async baixarGh(_d, avisar) { await baixarGh(DADOS, (pct) => avisar({ gh: pct })) },
  async entrarGithub(_d, avisar) {
    login?.cancelar()
    login = entrarGithub(await acharGh(DADOS), (codigo) => { clipboard.writeText(codigo); avisar({ codigo }); void shell.openExternal("https://github.com/login/device") })
    await login.fim
  },
  async supabase(d) {
    const s = limparSupabase(d)
    await testarSupabase(s).catch((e) => { if (!e.tabelas) throw e })
    const c = await lerConfig()
    await gravarConfig({ supabase: s, suporte_email: c.suporte_email || s.email, dev_email: c.dev_email || s.email })
  },
  async copiarSql() {
    const c = await lerConfig()
    clipboard.writeText((await fs.readFile(path.join(RAIZ, "central/supabase.sql"), "utf8")).replaceAll("__EMAIL__", c.supabase.email))
  },
  async abrir(qual) {
    const projeto = "https://supabase.com/dashboard/project/" + new URL((await lerConfig()).supabase?.url ?? "https://_").hostname.split(".")[0]
    const url = {
      supabase: "https://supabase.com/dashboard/projects", sql: projeto + "/sql/new", usuarios: projeto + "/auth/users",
      visualc: "https://aka.ms/vs/17/release/vc_redist.x64.exe", git: "https://git-scm.com/downloads", dispositivo: "https://github.com/login/device",
    }[qual]
    if (url) await shell.openExternal(url)
  },
  async continuar() {
    if (!php) throw new Error("Falta o PHP.")
    await abrirCentral()
  },
}

ipcMain.handle("conexoes", async (e, acao, dados) => {
  if (!e.senderFrame?.url.startsWith("file:") || !Object.hasOwn(acoes, acao)) return { erro: "Ação desconhecida." }
  try {
    return { ok: (await acoes[acao](dados, (a) => { if (!e.sender.isDestroyed()) e.sender.send("conexoes-aviso", a) })) ?? true }
  } catch (err) {
    return { erro: err instanceof Error ? err.message : String(err) }
  }
})
ipcMain.handle("abrir-pasta", async (e, qual, slug) => {
  if (!daCentral(e.senderFrame?.url) || !SLUG.test(slug)) return
  const p = DEV && qual === "zips" ? ZIPS : path.join(qual === "zips" ? ZIPS : SITES, slug)
  if (qual === "zips" && !DEV) mkdirSync(p, { recursive: true })
  await shell.openPath(p)
})
ipcMain.handle("escolher-zip", async (e) => {
  if (!daCentral(e.senderFrame?.url)) return null
  const r = await dialog.showOpenDialog(janela, { title: "Escolha o zip do site", properties: ["openFile"], filters: [{ name: "Zip do TipoBox", extensions: ["zip"] }] })
  const zip = r.filePaths[0] ?? null
  return DEV && zip ? caminhoNoWsl(zip) : zip
})
/** Em desenvolvimento quem abre o zip é o servidor do WSL: C:\\x vira /mnt/c/x. */
const caminhoNoWsl = (p) => p.replace(/^\\\\wsl(\.localhost|\$)\\[^\\]+/i, "").replace(/^([a-z]):/i, (_t, d) => "/mnt/" + d.toLowerCase()).replaceAll("\\", "/")
// Tema escolhido na central: barra do título e tela Conexões acompanham. "system" segue o Windows
ipcMain.handle("tema", async (e, tema) => {
  if (!daCentral(e.senderFrame?.url) || !["system", "light", "dark"].includes(tema) || nativeTheme.themeSource === tema) return
  nativeTheme.themeSource = tema
  await gravarConfig({ tema })
})
ipcMain.handle("abrir-conexoes", (e) => { if (daCentral(e.senderFrame?.url)) void abrirConexoes() })

// ---------- Início e fim ----------

async function iniciar() {
  await app.whenReady()
  nativeTheme.themeSource = (await lerConfig()).tema ?? "system"
  Menu.setApplicationMenu(null)
  if (DEV) {
    // Mudou algo em app/: sai com 75 e o dev-app.mjs abre de novo
    let espera
    watch(AQUI, () => { clearTimeout(espera); espera = setTimeout(() => app.exit(existsSync(path.join(AQUI, ".fechar")) ? 0 : 75), 300) })
    php = (await acharPhp(DADOS)).exe
    vigiar()
    return abrirCentral()
  }
  prepararMotor()
  if (app.isPackaged) await aplicarNucleo({ raiz: RAIZ, dados: DADOS })
  if (app.isPackaged && !ENSAIO) vigiarAtualizacao({ janela: () => janela, antesDeInstalar: desligarServidor })
  mkdirSync(SITES, { recursive: true })
  mkdirSync(ZIPS, { recursive: true })
  avisarZips()
  vigiar()
  // O zip já está na pasta de zips do site: não baixa uma segunda cópia
  const { session } = await import("electron")
  session.defaultSession.on("will-download", (_e, item) => { if (item.getFilename().endsWith(".zip")) item.cancel() })
  php = (await acharPhp(DADOS)).exe
  if (!php) return abrirConexoes()
  await atualizarSites()
  try {
    await abrirCentral()
    if (app.isPackaged && !ENSAIO) void vigiarNucleo()
  } catch (err) {
    dialog.showErrorBox("Central TipoBox", err instanceof Error ? err.message : String(err))
    await abrirConexoes()
  }
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on("second-instance", mostrarJanela)
  app.on("window-all-closed", () => app.quit())
  app.on("before-quit", (e) => {
    login?.cancelar()
    if (!servidor) return
    e.preventDefault()
    void desligarServidor().finally(() => app.quit())
  })
  void iniciar()
}
