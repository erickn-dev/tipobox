import path from "node:path"
import { defineConfig } from "vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import viteReact from "@vitejs/plugin-react"
import tailwindcss from "@tailwindcss/vite"

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "./src") } },
  // Para o app do Windows, o servidor sai com as dependências dentro (lá não tem node_modules)
  ...(process.env.TB_APP ? { ssr: { noExternal: true as const } } : {}),
  plugins: [tanstackStart(), viteReact(), tailwindcss()],
  // Os sites montados (PHP) ficam em clientes/: não são código da central
  server: { watch: { ignored: ["**/clientes/**"] } },
})
