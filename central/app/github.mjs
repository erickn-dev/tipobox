// Conexão com o GitHub pelo programa oficial (gh): ele guarda o acesso no cofre do sistema, o app nunca vê a senha.
import { existsSync } from "node:fs"
import path from "node:path"
import { execFile, spawn } from "node:child_process"
import { promisify } from "node:util"
import { baixar, extrair, noPath } from "./php.mjs"

const exec = promisify(execFile)

export async function acharGh(dados) {
  return [...(await noPath("gh")), path.join(dados, "gh", "bin", process.platform === "win32" ? "gh.exe" : "gh")].find((p) => existsSync(p)) ?? null
}

export async function contaGithub(gh) {
  if (!gh) return null
  return (await exec(gh, ["api", "user", "--jq", ".login"], { windowsHide: true, timeout: 15_000 }).catch(() => ({ stdout: "" }))).stdout.trim() || null
}

export async function baixarGh(dados, aviso) {
  const r = await (await fetch("https://api.github.com/repos/cli/cli/releases/latest")).json()
  const zip = r.assets?.find((a) => a.name.endsWith(process.platform === "win32" ? "_windows_amd64.zip" : "_linux_amd64.tar.gz"))
  const somas = r.assets?.find((a) => /_checksums\.txt$/.test(a.name))
  if (!zip || !somas) throw new Error("Não achei o programa do GitHub para baixar.")
  const linha = (await (await fetch(somas.browser_download_url)).text()).split("\n").find((l) => l.trim().endsWith(zip.name))
  if (!linha) throw new Error("Não achei a conferência do arquivo do GitHub.")
  const destino = path.join(dados, "gh.zip")
  await baixar(zip.browser_download_url, linha.trim().split(/\s+/)[0], destino, aviso)
  await extrair(destino, path.join(dados, "gh"))
}

/** Mostra o código, a pessoa digita em github.com/login/device e o gh termina sozinho. */
export function entrarGithub(gh, aoTerCodigo) {
  const filho = spawn(gh, ["auth", "login", "--hostname", "github.com", "--git-protocol", "https", "--web"], { windowsHide: true, stdio: ["ignore", "pipe", "pipe"] })
  let saida = ""
  let avisou = false
  const ler = (d) => {
    saida += d
    const codigo = /\b([A-Z0-9]{4}-[A-Z0-9]{4})\b/.exec(saida)?.[1]
    if (codigo && !avisou) { avisou = true; aoTerCodigo(codigo) }
  }
  filho.stdout.on("data", ler)
  filho.stderr.on("data", ler)
  const fim = new Promise((ok, falha) => {
    filho.once("error", falha)
    filho.once("close", (c) => (c === 0 ? ok() : falha(new Error("O GitHub não confirmou a conexão. Tente de novo."))))
  })
  return { fim, cancelar: () => filho.kill() }
}
