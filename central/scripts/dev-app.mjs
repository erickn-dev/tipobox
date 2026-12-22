// bun run dev: abre o app numa janela do Windows, com as telas vindo do código (mudou, atualiza na hora).
// O servidor e os sites são os do WSL. PHP e Supabase vêm daqui (.env), não da tela Conexões.
import { cpSync, existsSync, mkdirSync, rmSync, watch, writeFileSync } from "node:fs"
import { execFileSync, spawn } from "node:child_process"
import os from "node:os"
import path from "node:path"
import { garantirSqlite } from "./sqlite-php.mjs"

const CENTRAL = path.resolve(import.meta.dirname, "..")
const roda = (prog, args) => execFileSync(prog, args, { cwd: "/mnt/c", stdio: ["ignore", "pipe", "ignore"] }).toString().trim()
const noAr = () => fetch("http://localhost:3333/").then(() => true, () => false)

if (!existsSync("/init") || !existsSync("/mnt/c/Windows")) {
  console.error("Este modo precisa do WSL. No navegador: bun run dev:navegador")
  process.exit(1)
}

// 1. O Electron do Windows, uma vez só, numa pasta à parte do app instalado
const local = roda("wslpath", ["-u", roda("/init", ["/mnt/c/Windows/System32/cmd.exe", "cmd", "/d", "/c", "echo %LOCALAPPDATA%"])])
const PASTA = path.join(local, "TipoBox-dev")
const EXE = path.join(PASTA, "Central TipoBox.exe")
const APP = path.join(PASTA, "resources/app")
if (!existsSync(EXE)) {
  const pronto = path.join(CENTRAL, "app-dist/saida/win-unpacked")
  if (!existsSync(path.join(pronto, "Central TipoBox.exe"))) {
    console.log("Preparando o Electron (só na primeira vez)...")
    execFileSync("node", ["scripts/montar-app.mjs"], { cwd: CENTRAL, stdio: "inherit" })
    execFileSync("node_modules/.bin/electron-builder", ["--win", "dir"], { cwd: CENTRAL, stdio: "inherit" })
  }
  console.log("Copiando o Electron para o Windows (só na primeira vez)...")
  rmSync(PASTA, { recursive: true, force: true })
  cpSync(pronto, PASTA, { recursive: true, filter: (de) => !de.includes("/resources/motor") })
}
const copiar = () => cpSync(path.join(CENTRAL, "app"), path.join(APP, "app"), { recursive: true })
rmSync(path.join(APP, "app/.fechar"), { force: true })
copiar()

await garantirSqlite()

// 2. As telas. Se a central já está ligada na 3333, usa ela
let vite = null
if (!(await noAr())) {
  vite = spawn("node_modules/.bin/vite", ["dev", "--port", "3333", "--strictPort"], { cwd: CENTRAL, stdio: "inherit" })
  for (let i = 0; i < 120 && !(await noAr()); i++) await new Promise((k) => setTimeout(k, 500))
}

// 3. A janela
const zips = path.join(process.env.TIPOBOX_CENTRAL_DADOS || path.join(os.homedir(), ".tipobox-central"), "pacotes")
mkdirSync(zips, { recursive: true })
const env = {
  ...process.env, TB_DEV: "1",
  TB_DEV_SITES: roda("wslpath", ["-w", path.join(CENTRAL, "clientes")]), TB_DEV_ZIPS: roda("wslpath", ["-w", zips]),
  WSLENV: [process.env.WSLENV, "TB_DEV", "TB_DEV_SITES", "TB_DEV_ZIPS"].filter(Boolean).join(":"),
}
function abrir() {
  spawn("/init", [EXE, "Central TipoBox.exe"], { cwd: "/mnt/c", env, stdio: "ignore" }).on("exit", (codigo) => {
    if (codigo === 75) return abrir()
    vite?.kill()
    process.exit(0)
  })
}
// Ctrl+C não chega na janela do Windows: o app vê este arquivo e fecha
for (const sinal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(sinal, () => { writeFileSync(path.join(APP, "app/.fechar"), ""); vite?.kill(); process.exit(0) })
}
let espera
watch(path.join(CENTRAL, "app"), () => { clearTimeout(espera); espera = setTimeout(copiar, 200) })
abrir()
console.log("Central aberta numa janela do Windows. F12 abre o inspetor, F5 recarrega. Fechar a janela encerra.")
