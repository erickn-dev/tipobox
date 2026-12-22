const { contextBridge, ipcRenderer } = require("electron")

/** Disponível só dentro do app (a central no navegador não tem). */
contextBridge.exposeInMainWorld("tipobox", {
  abrirPasta: (qual, slug) => ipcRenderer.invoke("abrir-pasta", qual, slug),
  escolherZip: () => ipcRenderer.invoke("escolher-zip"),
  tema: (tema) => ipcRenderer.invoke("tema", tema),
  aoPedirDesligar: (fn) => {
    const ouvir = (_e, slugs) => fn(slugs)
    ipcRenderer.on("desligar-sites", ouvir)
    return () => ipcRenderer.removeListener("desligar-sites", ouvir)
  },
  // Versão nova da central (app/atualizar.mjs). No bun run dev não existe
  atualizacao: {
    ver: () => ipcRenderer.invoke("atualizacao-ver").catch(() => null),
    instalar: () => ipcRenderer.invoke("atualizacao-instalar"),
    aoMudar: (fn) => {
      const ouvir = (_e, estado) => fn(estado)
      ipcRenderer.on("atualizacao", ouvir)
      return () => ipcRenderer.removeListener("atualizacao", ouvir)
    },
  },
  abrirConexoes: () => ipcRenderer.invoke("abrir-conexoes"),
})
