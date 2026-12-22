import path from "node:path"
import fs from "node:fs"
import net from "node:net"
import { spawn, type ChildProcess } from "node:child_process"
import { defineConfig, type Plugin } from "vite"
import react from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"

const raiz = path.resolve(import.meta.dirname, "..")
const portaPhp = Number(process.env.TIPOBOX_PORTA ?? 8080)
const php = process.env.TIPOBOX_PHP ?? `http://localhost:${portaPhp}`

/** Site usado em dev: TIPOBOX_SITE=<slug> ou o primeiro de central/clientes/. */
function siteDev(): string | null {
  if (process.env.TIPOBOX_SITE) return process.env.TIPOBOX_SITE
  const dir = path.join(raiz, "central", "clientes")
  if (!fs.existsSync(dir)) return null
  return fs.readdirSync(dir).find((d) => fs.existsSync(path.join(dir, d, "tipobox.json"))) ?? null
}

function portaOcupada(porta: number): Promise<boolean> {
  return new Promise((ok) => {
    const s = net.connect(porta, "127.0.0.1")
    s.once("connect", () => { s.end(); ok(true) })
    s.once("error", () => ok(false))
  })
}

/** Liga o PHP (API + uploads) junto com o "bun run dev" e desliga quando o Vite para. */
// Fica fora do plugin: quando o Vite reinicia (mudou o config), reaproveita o mesmo PHP.
let filho: ChildProcess | null = null

function servidorPhp(): Plugin {
  return {
    name: "tipobox-php",
    apply: "serve",
    async configureServer(server) {
      if (process.env.TIPOBOX_PHP) return // API externa: não liga nada
      const log = server.config.logger
      if (filho && filho.exitCode === null) return // já ligado por este Vite
      if (await portaOcupada(portaPhp)) {
        log.info(`  ➜  PHP: já tem algo na porta ${portaPhp}, usando ele`)
        return
      }
      const slug = siteDev()
      if (!slug) {
        log.warn("  ➜  PHP: nenhum site em central/clientes/. Crie com: bin/tipobox novo-site <slug>")
        return
      }
      // O sh segura o PHP enquanto o stdin (ligado ao Vite) estiver aberto.
      // Se o Vite morrer de qualquer jeito, o pipe fecha e o PHP é desligado junto.
      const cmd = [
        "php", "-S", `localhost:${portaPhp}`,
        "-t", path.join(raiz, "central", "clientes", slug),
        path.join(raiz, "nucleo/raiz/dev-router.php"),
      ].map((a) => "'" + a.replaceAll("'", "'\\''") + "'").join(" ")
      filho = spawn("sh", ["-c", `${cmd} & pid=$!; cat >/dev/null; kill $pid`], { stdio: ["pipe", "ignore", "pipe"] })
      filho.stderr?.on("data", (d: Buffer) => {
        const linha = d.toString().trim()
        // php -S loga cada requisição no stderr; mostra só erros de verdade
        if (/(Fatal|Warning|Parse error|Failed|Address already in use)/i.test(linha)) log.error("[php] " + linha)
      })
      filho.on("exit", (code) => { if (code) log.error(`[php] saiu com código ${code}`) })
      log.info(`  ➜  PHP:     ${php} (central/clientes/${slug})`)
      const parar = () => { filho?.stdin?.end(); filho = null }
      process.once("exit", parar)
      process.once("SIGINT", () => { parar(); process.exit() })
      process.once("SIGTERM", () => { parar(); process.exit() })
    },
  }
}

export default defineConfig({
  base: "/tb-admin/",
  plugins: [servidorPhp(), tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss()],
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  server: {
    port: 5173,
    proxy: { "/api": php, "/uploads": php },
  },
  build: { outDir: "dist", emptyOutDir: true },
})
