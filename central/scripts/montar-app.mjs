// Monta o que vai dentro do app (Windows e Linux) em central/app-dist/motor. Precisa de nucleo/vendor (composer install).
import fs from "node:fs"
import path from "node:path"
import { execFileSync } from "node:child_process"

const CENTRAL = path.resolve(import.meta.dirname, "..")
const RAIZ = path.dirname(CENTRAL)
const MOTOR = path.join(CENTRAL, "app-dist/motor")
const rodar = (cmd, args, cwd, env = {}) => execFileSync(cmd, args, { cwd, stdio: "inherit", env: { ...process.env, ...env } })

rodar("npm", ["run", "build"], path.join(RAIZ, "painel"))
// Vazio de propósito: cada pessoa conecta o próprio Supabase na tela Conexões
rodar("node", ["node_modules/vite/bin/vite.js", "build"], CENTRAL, { TB_APP: "1", VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" })

fs.rmSync(MOTOR, { recursive: true, force: true })
const copiar = (de, para = de, filtro = () => true) =>
  fs.cpSync(path.join(RAIZ, de), path.join(MOTOR, para), { recursive: true, dereference: true, filter: (a) => !/(^|\/)(\.git[^/]*|\.DS_Store)$/.test(a) && filter(a, filtro) })
function filter(a, f) { return f(path.relative(RAIZ, a)) }
copiar("nucleo")
copiar("painel/dist")
copiar("modelos")
copiar("central/dist")
copiar("central/executor")
copiar("central/public/modelos")
// Um SQL só, com o e-mail de quem instala no lugar do seu
const pasta = path.join(CENTRAL, "supabase/migrations")
const sql = fs.readdirSync(pasta).sort().map((f) => fs.readFileSync(path.join(pasta, f), "utf8")).join("\n")
  .replace(/values \('[^']+@[^']+'\)/, "values ('__EMAIL__')")
  .replace(/create policy ("[^"]+") on (\S+)/g, "drop policy if exists $1 on $2;\ncreate policy $1 on $2")
if (!sql.includes("__EMAIL__") || /@(gmail|hotmail|outlook)\./.test(sql)) throw new Error("O e-mail não foi trocado no SQL.")
fs.writeFileSync(path.join(MOTOR, "central/supabase.sql"), sql)

// Nada da sua conta pode ir junto
const env = fs.existsSync(path.join(CENTRAL, ".env")) ? fs.readFileSync(path.join(CENTRAL, ".env"), "utf8") : ""
const meus = env.split("\n").filter((l) => /^[A-Z_]+=.{6,}/.test(l)).map((l) => l.slice(l.indexOf("=") + 1).trim())
const conferir = (d) => {
  for (const n of fs.readdirSync(d, { withFileTypes: true })) {
    const a = path.join(d, n.name)
    if (n.isDirectory()) { if (n.name !== "vendor") conferir(a) }
    else { const t = fs.readFileSync(a, "latin1"); const v = meus.find((m) => t.includes(m)); if (v) throw new Error("Dado do seu .env foi parar em " + a) }
  }
}
conferir(MOTOR)
// Atualizador do app num arquivo só (o app não leva node_modules)
rodar("node_modules/.bin/esbuild", ["node_modules/electron-updater/out/main.js", "--bundle", "--platform=node", "--format=cjs", "--external:electron", "--log-level=warning", "--outfile=app-dist/vendor/electron-updater.cjs"], CENTRAL)
console.log("Motor montado em " + MOTOR)
