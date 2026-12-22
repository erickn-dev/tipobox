// Os sites novos usam SQLite, e o PHP do Linux vem sem ele. Se faltar, pergunta e baixa o pacote oficial
// (o apt confere a assinatura) numa pasta só da central: sem senha e sem mexer no PHP do sistema.
// Quem liga a extensão é src/lib/sites.server.ts e bin/tipobox, por PHP_INI_SCAN_DIR.
import { copyFileSync, mkdirSync, readFileSync, mkdtempSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { createInterface } from "node:readline/promises"
import os from "node:os"
import path from "node:path"

const PASTA = path.join(os.homedir(), ".tipobox-central", "php-sqlite")
const PHP = process.env.TIPOBOX_PHP || "php"
const tem = (scan) => {
  const env = { ...process.env }
  delete env.PHP_INI_SCAN_DIR
  if (scan) env.PHP_INI_SCAN_DIR = ":" + scan
  try { return execFileSync(PHP, ["-r", "echo extension_loaded('pdo_sqlite') ? 'sim' : 'nao';"], { env, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() === "sim" } catch { return false }
}

export async function garantirSqlite() {
  // O sistema já tem: a cópia da central só daria aviso de extensão repetida
  if (tem(null)) return rmSync(PASTA, { recursive: true, force: true })
  if (tem(PASTA)) return

  if (process.stdin.isTTY) {
    const rl = createInterface({ input: process.stdin, output: process.stdout })
    const r = await rl.question("Falta o SQLite do PHP (banco dos sites novos, menos de 1 MB). Baixar agora? [S/n] ")
    rl.close()
    if (/^n/i.test(r.trim())) return console.log("Sem ele, Importar zip e Trazer do GitHub não funcionam. A pergunta volta na próxima vez.")
  } else if (!process.argv.includes("--sim")) {
    return console.log("Falta o SQLite do PHP. Rode num terminal, ou: node scripts/sqlite-php.mjs --sim")
  }

  const versao = execFileSync(PHP, ["-r", "echo PHP_MAJOR_VERSION . '.' . PHP_MINOR_VERSION;"]).toString().trim()
  const pacote = "php" + versao + "-sqlite3"
  mkdirSync(path.dirname(PASTA), { recursive: true })
  const tmp = mkdtempSync(path.join(path.dirname(PASTA), "php-sqlite-"))
  try {
    console.log("Baixando o SQLite do PHP...")
    // Lista de pacotes própria e nova: a do sistema costuma estar velha, e atualizar pediria senha.
    // Se o PHP veio do repositório ondrej, basta a lista dele (o resto são dezenas de MB)
    const apt = path.join(tmp, "apt")
    for (const d of ["lists/partial", "cache/archives/partial", "fontes"]) mkdirSync(path.join(apt, d), { recursive: true })
    const fontes = "/etc/apt/sources.list.d"
    const ondrej = readdirSync(fontes).filter((f) => /\.(list|sources)$/.test(f) && /^[^#]*ondrej\/php/m.test(readFileSync(path.join(fontes, f), "utf8")))
    for (const f of ondrej) copyFileSync(path.join(fontes, f), path.join(apt, "fontes", f))
    const opcoes = ["-o", "Dir::State::lists=" + path.join(apt, "lists"), "-o", "Dir::Cache=" + path.join(apt, "cache"),
      ...(ondrej.length ? ["-o", "Dir::Etc::sourcelist=/dev/null", "-o", "Dir::Etc::sourceparts=" + path.join(apt, "fontes")] : [])]
    execFileSync("apt-get", ["update", ...opcoes], { cwd: tmp, stdio: ["ignore", "ignore", "pipe"] })
    execFileSync("apt-get", ["download", pacote, ...opcoes], { cwd: tmp, stdio: ["ignore", "ignore", "pipe"] })
    rmSync(apt, { recursive: true })
    const deb = readdirSync(tmp).find((f) => f.endsWith(".deb"))
    execFileSync("dpkg-deb", ["-x", deb, "pacote"], { cwd: tmp })
    const so = readdirSync(path.join(tmp, "pacote"), { recursive: true }).map(String).filter((f) => f.endsWith(".so"))
    for (const f of so) renameSync(path.join(tmp, "pacote", f), path.join(tmp, path.basename(f)))
    rmSync(path.join(tmp, "pacote"), { recursive: true })
    rmSync(path.join(tmp, deb))
    writeFileSync(path.join(tmp, "sqlite.ini"), so.map((f) => "extension=" + path.join(PASTA, path.basename(f)) + "\n").join(""))
    rmSync(PASTA, { recursive: true, force: true })
    renameSync(tmp, PASTA)
    if (!tem(PASTA)) throw new Error("o PHP não aceitou a extensão")
    console.log("SQLite pronto.")
  } catch (e) {
    rmSync(PASTA, { recursive: true, force: true })
    console.log("Não consegui baixar (" + String(e.stderr || e.message).trim().split("\n")[0] + "). Instale com: sudo apt update && sudo apt install " + pacote)
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (process.argv[1] === import.meta.filename) await garantirSqlite()
