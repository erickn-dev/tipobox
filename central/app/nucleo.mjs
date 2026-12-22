// Mantém o /tb-admin e o núcleo da central iguais à última versão publicada, sem esperar uma versão nova do app.
// Baixa em segundo plano e troca só ao abrir a central, para nada mudar enquanto alguém mexe num site.
import fs from "node:fs/promises"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"
import crypto from "node:crypto"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { baixar } from "./php.mjs"

const exec = promisify(execFile)
const ORIGEM = "https://raw.githubusercontent.com/erickn-dev/tipobox/lancamento/"
// A mesma chave que os sites conferem (nucleo/src/Atualizador.php)
const CHAVE = crypto.createPublicKey({ key: Buffer.concat([Buffer.from("302a300506032b6570032100", "hex"), Buffer.from("grLug9AtAKdijCqAmnlxtBsB564O5OPLP+BK216CABg=", "base64")]), format: "der", type: "spki" })
const maior = (a, b) => a.localeCompare(b, "en", { numeric: true }) > 0

export const versaoNucleo = (raiz) => { try { return readFileSync(path.join(raiz, "nucleo/VERSION"), "utf8").trim() } catch { return "0.0.0" } }

/** Deixa a versão nova pronta em <dados>/nucleo-novo. Devolve a versão, ou null se já está em dia. */
export async function buscarNucleo({ raiz, dados, php }) {
  const v = await (await fetch(ORIGEM + "versao.json", { signal: AbortSignal.timeout(15_000) })).json()
  const texto = ["tipobox", v.versao, v.php, v.sha256, v.tamanho, crypto.createHash("sha256").update(v.notas).digest("hex")].join("\n")
  if (!/^\d+\.\d+\.\d+$/.test(v.versao) || !crypto.verify(null, Buffer.from(texto), CHAVE, Buffer.from(v.assinatura, "base64"))) throw new Error("A assinatura da versão não confere.")
  const novo = path.join(dados, "nucleo-novo")
  if (!maior(v.versao, versaoNucleo(raiz)) || (existsSync(path.join(novo, "pronto")) && readFileSync(path.join(novo, "pronto"), "utf8") === v.versao)) return null
  if (maior(v.php, php.versao)) return null
  await fs.rm(novo, { recursive: true, force: true })
  await fs.mkdir(novo, { recursive: true })
  const zip = path.join(novo, "versao.zip")
  await baixar(ORIGEM + "tipobox-" + v.versao + ".zip", v.sha256, zip, () => {})
  await exec(php.exe, ["-r", "$z = new ZipArchive(); exit($z->open($argv[1]) === true && $z->extractTo($argv[2]) ? 0 : 1);", zip, novo], { windowsHide: true, timeout: 120_000, env: php.env })
  await fs.rm(zip)
  await fs.rm(path.join(novo, "tipobox/ATUALIZACAO"), { force: true }) // só serve nos sites publicados
  if (versaoNucleo(raiz) === "0.0.0" || !existsSync(path.join(novo, "tipobox/bootstrap.php")) || !existsSync(path.join(novo, "tb-admin/index.html"))) throw new Error("O pacote veio incompleto.")
  await fs.writeFile(path.join(novo, "pronto"), v.versao)
  return v.versao
}

/** Ao abrir: troca pelas pastas já baixadas. Se algo falhar, fica como estava. */
export async function aplicarNucleo({ raiz, dados }) {
  const novo = path.join(dados, "nucleo-novo")
  const versao = await fs.readFile(path.join(novo, "pronto"), "utf8").catch(() => null)
  if (!versao) return
  const trocas = [["tipobox", "nucleo", "raiz"], ["tb-admin", "painel/dist", ".htaccess"]].map(([de, para, manter]) => ({ de: path.join(novo, de), para: path.join(raiz, para), manter }))
  const feitas = []
  try {
    if (maior(versao, versaoNucleo(raiz))) {
      for (const t of trocas) {
        // O pacote dos sites não leva estes arquivos, que só a central usa
        if (existsSync(path.join(t.para, t.manter))) await fs.cp(path.join(t.para, t.manter), path.join(t.de, t.manter), { recursive: true })
        // Copia para o lado antes, porque os dados do app podem estar em outro disco
        await fs.rm(t.para + ".novo", { recursive: true, force: true })
        await fs.rm(t.para + ".antigo", { recursive: true, force: true })
        await fs.cp(t.de, t.para + ".novo", { recursive: true })
      }
      for (const t of trocas) {
        await fs.rename(t.para, t.para + ".antigo")
        feitas.push(t)
        await fs.rename(t.para + ".novo", t.para)
      }
    }
  } catch (e) {
    console.error("[tb-admin]", e?.message)
    for (const t of feitas) {
      await fs.rm(t.para, { recursive: true, force: true })
      await fs.rename(t.para + ".antigo", t.para)
    }
    return // tenta de novo na próxima vez
  }
  for (const t of trocas) await fs.rm(t.para + ".antigo", { recursive: true, force: true }).catch(() => {})
  await fs.rm(novo, { recursive: true, force: true }).catch(() => {})
}
