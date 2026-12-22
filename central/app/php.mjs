// PHP que roda os sites. No Windows, usa um que já exista ou baixa o oficial (sempre perguntando antes, na tela Conexões).
// No Linux ele já vem dentro do app (scripts/php-linux.mjs).
import fs from "node:fs/promises"
import { createWriteStream, existsSync } from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFile } from "node:child_process"
import { promisify } from "node:util"

const exec = promisify(execFile)
const WINDOWS = process.platform === "win32"
/** Onde está um programa no PATH. */
export const noPath = async (nome) => (await (WINDOWS ? exec("where.exe", [nome], { windowsHide: true }) : exec("which", ["-a", nome])).catch(() => ({ stdout: "" }))).stdout.split(/\r?\n/).filter((l) => (WINDOWS ? l.toLowerCase().endsWith(".exe") : l))
const EXTENSOES = ["curl", "exif", "fileinfo", "gd", "intl", "mbstring", "openssl", "pdo_mysql", "pdo_sqlite", "sodium", "zip"]
const PRECISA = ["curl", "fileinfo", "gd", "mbstring", "openssl", "pdo_sqlite", "sodium", "zip"]
const LISTA = "https://downloads.php.net/~windows/releases/"
const RAMO = "8.4"

export const pastaIni = (dados) => path.join(dados, "php-ini")

/** Confere um php.exe e escreve o php.ini que o app usa com ele. Devolve a versão ou explica o que falta. */
export async function conferirPhp(exe, dados) {
  let versao
  try {
    versao = (await exec(exe, ["-n", "-r", "echo PHP_VERSION;"], { windowsHide: true, timeout: 15_000 })).stdout.trim()
  } catch (e) {
    // 0xC0000135: falta a biblioteca do Visual C++ no Windows
    return { erro: e.code === 3221225781 || e.code === -1073741515 ? "visualc" : "não abre" }
  }
  const [a, b] = versao.split(".").map(Number)
  if (a !== 8 || b < 2) return { erro: "é a versão " + versao + ", precisa ser 8.2 ou mais nova" }
  const ext = path.join(path.dirname(exe), "ext")
  await fs.mkdir(pastaIni(dados), { recursive: true })
  await fs.writeFile(path.join(pastaIni(dados), "php.ini"), [
    "; Gerado pela Central TipoBox",
    ...(WINDOWS ? ['extension_dir = "' + ext + '"'] : []),
    ...EXTENSOES.filter((x) => existsSync(path.join(ext, "php_" + x + ".dll"))).map((x) => "extension=" + x),
    "memory_limit = 256M", "upload_max_filesize = 64M", "post_max_size = 70M", "max_execution_time = 120", "",
  ].join("\r\n"))
  const mods = (await exec(exe, ["-m"], { windowsHide: true, timeout: 15_000, env: { ...process.env, PHPRC: pastaIni(dados) } }).catch(() => ({ stdout: "" }))).stdout.toLowerCase().split(/\s+/)
  const falta = PRECISA.filter((x) => !mods.includes(x))
  return falta.length ? { erro: "está sem " + falta.join(", ") } : { versao }
}

/** O baixado pelo app ou o primeiro do PATH que servir. */
export async function acharPhp(dados) {
  const doApp = WINDOWS ? path.join(dados, "php", "php.exe") : path.join(dados, "motor", "php", "php")
  let motivo = null
  for (const exe of [doApp, ...(await noPath("php"))]) {
    if (!existsSync(exe)) continue
    const r = await conferirPhp(exe, dados)
    if (r.versao) return { exe, versao: r.versao }
    motivo ??= r.erro === "visualc" ? "visualc" : "Achei um PHP em " + exe + ", mas ele " + r.erro + "."
  }
  return { exe: null, motivo }
}

/** Baixa, confere o sha256 publicado e só então deixa o arquivo no lugar. */
export async function baixar(url, sha256, destino, aviso) {
  const r = await fetch(url)
  if (!r.ok) throw new Error("O download respondeu " + r.status + ".")
  const total = Number(r.headers.get("content-length")) || 0
  const soma = crypto.createHash("sha256")
  const arq = createWriteStream(destino)
  let lidos = 0
  try {
    for await (const parte of r.body) {
      soma.update(parte)
      if (!arq.write(parte)) await new Promise((ok) => arq.once("drain", ok))
      lidos += parte.length
      if (total) aviso(Math.round((100 * lidos) / total))
    }
  } finally {
    await new Promise((ok) => arq.end(ok))
  }
  if (soma.digest("hex") !== sha256.toLowerCase()) {
    await fs.rm(destino, { force: true })
    throw new Error("O arquivo baixado não confere com o original. Tente de novo.")
  }
}

export async function extrair(zip, pasta) {
  await fs.rm(pasta, { recursive: true, force: true })
  await fs.mkdir(pasta, { recursive: true })
  // O tar do próprio Windows (10 em diante) abre zip. No Linux, o pacote do gh traz uma pasta por cima
  if (!WINDOWS) await exec("tar", ["-xf", zip, "-C", pasta, "--strip-components=1"])
  else await exec(path.join(process.env.SystemRoot || "C:/Windows", "System32", "tar.exe"), ["-xf", zip, "-C", pasta], { windowsHide: true })
  await fs.rm(zip, { force: true })
}

export async function baixarPhp(dados, aviso) {
  const lista = await (await fetch(LISTA + "releases.json")).json()
  const pacote = Object.entries(lista[RAMO] ?? {}).find(([k]) => /^nts-.*x64$/.test(k))?.[1]?.zip
  if (!pacote?.path || !pacote.sha256) throw new Error("Não achei o PHP " + RAMO + " no site oficial.")
  await fs.mkdir(dados, { recursive: true })
  const zip = path.join(dados, "php.zip")
  await baixar(LISTA + pacote.path, pacote.sha256, zip, aviso)
  await extrair(zip, path.join(dados, "php"))
}
