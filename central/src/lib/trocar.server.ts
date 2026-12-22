import fs from "node:fs/promises"
import path from "node:path"
import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { RAIZ } from "./sites.server"

/** Troca de Supabase e de PHP com a central rodando pelo código (bun run dev): grava no .env. No app instalado é a tela Conexões. */
const ENV = path.join(RAIZ, "central", ".env")

function soNoDev() {
  if (process.env.TB_PORTA) throw new Error("No app instalado, troque pela tela Conexões.")
}

/** O .env de antes fica em .env.anterior (fora do git). O Vite reinicia ao ver a mudança, por isso só depois de responder. */
function gravarEnv(novos: Record<string, string | null>) {
  setTimeout(async () => {
    const antes = await fs.readFile(ENV, "utf8").catch(() => "")
    let texto = antes
    for (const [k, v] of Object.entries(novos)) {
      const linha = new RegExp("^" + k + "=.*(\\r?\\n|$)", "m")
      const nova = v === null ? "" : k + "=" + JSON.stringify(v) + "\n"
      if (linha.test(texto)) texto = texto.replace(linha, () => nova)
      else if (nova) texto = texto.replace(/\n*$/, "\n") + nova
      if (v === null) delete process.env[k]
      else process.env[k] = v
    }
    await fs.writeFile(ENV + ".anterior", antes, { mode: 0o600 })
    await fs.writeFile(ENV, texto)
  }, 600)
}

export async function trocarSupabase(d: { url: string; chave: string; email: string; senha: string }): Promise<{ ok: true } | { faltamTabelas: string; editor: string }> {
  soNoDev()
  let url: URL
  try { url = new URL(d.url.trim()) } catch { throw new Error("A URL precisa ser como https://abcd.supabase.co") }
  if (url.protocol !== "https:") throw new Error("A URL precisa começar com https://")
  const chave = d.chave.trim()
  let papel = ""
  try { papel = JSON.parse(Buffer.from(chave.split(".")[1] ?? "", "base64url").toString()).role } catch { /* chave nova, sem JWT */ }
  if (chave.startsWith("sb_secret_") || papel === "service_role") throw new Error("Essa é a chave SECRETA, ela dá acesso total ao banco. Use a publicável (sb_publishable_… ou anon).")
  if (!/^[\w.-]{20,}$/.test(chave)) throw new Error("A chave está incompleta.")
  const email = d.email.trim().toLowerCase()
  if (!/^[^\s@,']+@[^\s@,']+\.[^\s@,']+$/.test(email)) throw new Error("Confira o e-mail.")

  const pedir = (caminho: string, init: RequestInit = {}) => fetch(url.origin + caminho, { ...init, headers: { apikey: chave, "content-type": "application/json" }, signal: AbortSignal.timeout(12_000) })
    .catch(() => { throw new Error("Não consegui falar com esse endereço. Confira a URL e a internet.") })
  const r = await pedir("/auth/v1/settings")
  if (r.status === 401 || r.status === 403) throw new Error("O Supabase recusou esta chave. Copie de novo a chave publicável.")
  if (!r.ok) throw new Error("Esse endereço não respondeu como um projeto do Supabase (" + r.status + ").")
  if ((await pedir("/rest/v1/sites?select=id&limit=1")).status === 404) {
    const pasta = path.join(RAIZ, "central/supabase/migrations")
    const sql = (await Promise.all((await fs.readdir(pasta)).sort().map((f) => fs.readFile(path.join(pasta, f), "utf8")))).join("\n")
    return { faltamTabelas: sql.replace(/values \('[^']+@[^']+'\)/, () => "values ('" + email + "')"), editor: "https://supabase.com/dashboard/project/" + url.hostname.split(".")[0] + "/sql/new" }
  }
  // Só troca se o login entra: senão você ficaria do lado de fora. A senha não é guardada
  const l = await pedir("/auth/v1/token?grant_type=password", { method: "POST", body: JSON.stringify({ email, password: d.senha }) })
  if (!l.ok) throw new Error("Esse e-mail e senha não entram no projeto novo. Crie o login no Supabase, em Authentication, Users, Add user.")
  gravarEnv({ VITE_SUPABASE_URL: url.origin, VITE_SUPABASE_ANON_KEY: chave })
  return { ok: true }
}

export async function trocarPhp(programa: string): Promise<{ versao: string }> {
  soNoDev()
  const php = programa.trim() || "php"
  const teste = "echo json_encode([PHP_VERSION, version_compare(PHP_VERSION, '8.2', '>='), array_values(array_filter(['pdo_sqlite', 'zip', 'mbstring'], fn($e) => !extension_loaded($e)))]);"
  const saida = await promisify(execFile)(php, ["-r", teste], { timeout: 10_000 }).then((r) => r.stdout, () => { throw new Error("Não consegui rodar esse PHP. Confira o caminho.") })
  let lido: [string, boolean, string[]]
  try { lido = JSON.parse(saida) } catch { throw new Error("Esse programa não parece ser o PHP.") }
  if (!lido[1]) throw new Error("O TipoBox precisa do PHP 8.2 ou mais novo. Esse é o " + lido[0] + ".")
  if (lido[2].length) throw new Error("Esse PHP não tem: " + lido[2].join(", ") + ".")
  gravarEnv({ TIPOBOX_PHP: php === "php" ? null : php })
  return { versao: lido[0] }
}
