const { contextBridge, ipcRenderer } = require("electron")

contextBridge.exposeInMainWorld("conexoes", {
  chamar: (acao, dados) => ipcRenderer.invoke("conexoes", acao, dados),
  aoMudar: (fn) => ipcRenderer.on("conexoes-aviso", (_e, a) => fn(a)),
})
