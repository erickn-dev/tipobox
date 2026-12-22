// Atualização da central: procura uma versão nova de hora em hora, baixa e instala ao reiniciar ou fechar o app.
// As versões saem no GitHub com a tag central-vX.Y.Z (as tags vX.Y.Z são do /tb-admin dos sites, outra coisa).
import { app, ipcMain } from "electron"
import { createRequire } from "node:module"
import path from "node:path"

const REPO = "https://github.com/erickn-dev/tipobox"
const LISTA = "https://api.github.com/repos/erickn-dev/tipobox/releases?per_page=50"
const numeros = (v) => v.split(".").map(Number)
const maisNova = (a, b) => { const [x, y] = [numeros(a), numeros(b)]; const i = x.findIndex((n, k) => n !== y[k]); return i >= 0 && x[i] > y[i] }

/** A maior versão publicada da central, ou null. */
async function ultimaVersao() {
  const r = await fetch(LISTA, { headers: { accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(15_000) })
  if (!r.ok) throw new Error("GitHub respondeu " + r.status)
  return (await r.json()).filter((l) => !l.draft && !l.prerelease).map((l) => /^central-v(\d+\.\d+\.\d+)$/.exec(l.tag_name)?.[1]).filter(Boolean)
    .reduce((m, v) => (!m || maisNova(v, m) ? v : m), null)
}

/** estado.fase: "nada", "baixando" ou "pronta" (reiniciar instala). A tela mostra em components/atualizacao.tsx. */
export function vigiarAtualizacao({ janela, antesDeInstalar }) {
  let estado = { fase: "nada", versao: null, pct: 0 }
  let atualizador = null
  const mudar = (e) => {
    estado = { ...estado, ...e }
    const j = janela()
    if (j && !j.isDestroyed()) j.webContents.send("atualizacao", estado)
  }

  function ligarAtualizador() {
    if (atualizador) return atualizador
    atualizador = createRequire(import.meta.url)(path.join(process.resourcesPath, "vendor", "electron-updater.cjs")).autoUpdater
    atualizador.autoDownload = true
    atualizador.autoInstallOnAppQuit = true
    atualizador.on("download-progress", (p) => mudar({ fase: "baixando", pct: Math.round(p.percent) }))
    atualizador.on("update-downloaded", (i) => mudar({ fase: "pronta", versao: i.version, pct: 100 }))
    atualizador.on("error", (e) => { console.error("[atualização]", e?.message); if (estado.fase === "baixando") mudar({ fase: "nada" }) })
    return atualizador
  }

  async function procurar() {
    try {
      const v = await ultimaVersao()
      if (!v || !maisNova(v, app.getVersion()) || (estado.versao === v && estado.fase !== "nada")) return
      const a = ligarAtualizador()
      a.setFeedURL({ provider: "generic", url: REPO + "/releases/download/central-v" + v })
      mudar({ versao: v })
      await a.checkForUpdates()
    } catch (e) {
      console.error("[atualização]", e?.message) // sem internet: tenta na próxima hora
    }
  }

  ipcMain.handle("atualizacao-ver", () => estado)
  ipcMain.handle("atualizacao-instalar", async () => {
    if (estado.fase !== "pronta") return
    await antesDeInstalar()
    atualizador.quitAndInstall(true, true)
  })
  void procurar()
  setInterval(procurar, 3600_000)
}
