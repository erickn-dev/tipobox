// Servidor da central dentro do app (processo à parte). Só atende este computador.
import http from "node:http"
import fs from "node:fs/promises"
import path from "node:path"
import { Readable } from "node:stream"
import { pathToFileURL } from "node:url"

const PORTA = Number(process.env.TB_PORTA)
const RAIZ = process.env.TIPOBOX_RAIZ
const CLIENTE = path.join(RAIZ, "central/dist/client")
const TIPOS = { ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".ico": "image/x-icon" }
const HOSTS = ["localhost:" + PORTA, "127.0.0.1:" + PORTA]
const ORIGENS = HOSTS.map((h) => "http://" + h)

// A URL e a chave pública do Supabase vêm da tela Conexões, não do build. Em base64: nada ali fecha o <script>
const config = Buffer.from(JSON.stringify({ supabaseUrl: process.env.VITE_SUPABASE_URL ?? "", supabaseChave: process.env.VITE_SUPABASE_ANON_KEY ?? "" })).toString("base64")

const { default: central } = await import(pathToFileURL(path.join(RAIZ, "central/dist/server/server.js")).href)

const servidor = http.createServer(async (req, res) => {
  try {
    // Outro site aberto no navegador não pode falar com a central
    if (!HOSTS.includes(req.headers.host ?? "") || (req.headers.origin && !ORIGENS.includes(req.headers.origin))) {
      res.writeHead(403).end()
      return
    }
    const url = new URL(req.url ?? "/", ORIGENS[0])
    if (req.method === "GET") {
      const arq = path.join(CLIENTE, path.normalize(decodeURIComponent(url.pathname)))
      const tipo = TIPOS[path.extname(arq)]
      if (tipo && arq.startsWith(CLIENTE + path.sep)) {
        const corpo = await fs.readFile(arq).catch(() => null)
        if (corpo) {
          res.writeHead(200, { "content-type": tipo, "cache-control": url.pathname.startsWith("/assets/") ? "max-age=31536000, immutable" : "no-cache" }).end(corpo)
          return
        }
      }
    }
    const comCorpo = req.method !== "GET" && req.method !== "HEAD"
    const r = await central.fetch(new Request(url, {
      method: req.method, headers: Object.entries(req.headers).flatMap(([k, v]) => (v === undefined ? [] : [[k, String(v)]])),
      ...(comCorpo ? { body: Readable.toWeb(req), duplex: "half" } : {}),
    }))
    const cab = Object.fromEntries(r.headers)
    if ((cab["content-type"] ?? "").startsWith("text/html")) {
      delete cab["content-length"]
      const html = (await r.text()).replace(/<head[^>]*>/, (h) => h + '<script>window.__TB=JSON.parse(atob("' + config + '"))</script>')
      res.writeHead(r.status, cab).end(html)
      return
    }
    res.writeHead(r.status, cab)
    if (r.body) Readable.fromWeb(r.body).pipe(res)
    else res.end()
  } catch (e) {
    console.error(e)
    if (!res.headersSent) res.writeHead(500)
    res.end()
  }
})
servidor.once("error", (e) => { process.parentPort?.postMessage({ erro: e.code === "EADDRINUSE" ? "A porta " + PORTA + " está ocupada por outro programa." : e.message }) })
servidor.listen(PORTA, "127.0.0.1", () => process.parentPort?.postMessage({ pronto: true }))

process.parentPort?.on("message", (m) => {
  if (m.data !== "sair") return
  globalThis.__tbDesligarTodos?.() // os PHPs dos sites ligados
  setTimeout(() => process.exit(0), 200)
})
