// Gera as imagens de preview dos modelos (central/public/modelos/<id>.jpg e <id>-inteira.jpg).
// Uso: com um site de cada modelo rodando, ex.:
//   node central/scripts/previews.mjs saas=http://localhost:8091 evento=http://localhost:8093 portfolio=http://localhost:8092
// Precisa do playwright-core e de um Chromium (CHROME=/caminho/do/chrome, ou o do ~/.cache/ms-playwright).
import { chromium } from "playwright-core"
import fs from "node:fs"
import path from "node:path"
import os from "node:os"

const saida = path.join(import.meta.dirname, "../public/modelos")
fs.mkdirSync(saida, { recursive: true })
const chrome = process.env.CHROME || (() => {
  const base = path.join(os.homedir(), ".cache/ms-playwright")
  const d = fs.existsSync(base) ? fs.readdirSync(base).filter((x) => x.startsWith("chromium-")).sort().pop() : null
  return d ? path.join(base, d, "chrome-linux64/chrome") : undefined
})()

const b = await chromium.launch({ executablePath: chrome })
for (const par of process.argv.slice(2)) {
  const [id, url] = par.split("=")
  const p = await b.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 0.6, reducedMotion: "reduce" })
  await p.goto(url, { waitUntil: "networkidle" })
  await p.waitForTimeout(600)
  await p.screenshot({ path: path.join(saida, id + ".jpg"), quality: 70, type: "jpeg" })
  await p.screenshot({ path: path.join(saida, id + "-inteira.jpg"), quality: 55, type: "jpeg", fullPage: true })
  await p.close()
  console.log("ok", id)
}
await b.close()
