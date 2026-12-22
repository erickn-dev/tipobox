// PHP que vai dentro do app no Linux (um arquivo só, sem depender de nada). Uso: node scripts/php-linux.mjs
// Binário do projeto static-php-cli. O sha256 fica fixado aqui: se o arquivo de lá mudar, a montagem para.
import { createHash } from "node:crypto"
import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

const VERSAO = "8.4.23"
const SHA256 = "1aeed5bc7967977ca5b1da7163acd91bf9ba3ac56037045d4e91ee2ff2712bb7"

const r = await fetch(`https://dl.static-php.dev/static-php-cli/common/php-${VERSAO}-cli-linux-x86_64.tar.gz`)
if (!r.ok) throw new Error("PHP: o download respondeu " + r.status)
const dados = Buffer.from(await r.arrayBuffer())
if (createHash("sha256").update(dados).digest("hex") !== SHA256) throw new Error("O PHP baixado não é o arquivo conferido.")
const pasta = path.join(import.meta.dirname, "../app-dist/php")
fs.rmSync(pasta, { recursive: true, force: true })
fs.mkdirSync(pasta, { recursive: true })
fs.writeFileSync(pasta + ".tar.gz", dados)
execFileSync("tar", ["-xzf", pasta + ".tar.gz", "-C", pasta])
fs.rmSync(pasta + ".tar.gz")
fs.chmodSync(path.join(pasta, "php"), 0o755)
console.log("PHP " + VERSAO + " pronto em " + pasta)
