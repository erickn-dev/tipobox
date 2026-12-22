// Aviso de site ligado: ícone perto do relógio e número no ícone do app (Windows, Mac e Linux).
import { app, Menu, nativeImage, shell, Tray } from "electron"
import fs from "node:fs/promises"
import net from "node:net"
import path from "node:path"

const AQUI = import.meta.dirname
const imagem = (nome) => nativeImage.createFromPath(path.join(AQUI, "icones", nome + ".png"))

function portaAberta(port) {
  return new Promise((ok) => {
    const s = net.connect({ port, host: "localhost", autoSelectFamily: true })
    const fim = (r) => { s.destroy(); ok(r) }
    s.setTimeout(1500, () => fim(false))
    s.once("connect", () => fim(true))
    s.once("error", () => fim(false))
  })
}

// Porta aberta pode ser de outro programa: pergunta uma vez se quem atende é um site do TipoBox
const conferidas = new Map()
async function ehTipobox(porta) {
  if (!(await portaAberta(porta))) { conferidas.delete(porta); return false }
  if (!conferidas.get(porta)) {
    const html = await fetch("http://localhost:" + porta + "/tb-admin/", { signal: AbortSignal.timeout(4000) }).then((r) => r.text(), () => "")
    conferidas.set(porta, html.includes("TipoBox"))
  }
  return conferidas.get(porta)
}

async function sitesLigados(pasta) {
  const slugs = await fs.readdir(pasta).catch(() => [])
  const sites = await Promise.all(slugs.map(async (slug) => {
    try {
      const { site } = JSON.parse(await fs.readFile(path.join(pasta, slug, "tipobox.json"), "utf8"))
      const porta = Number(/^http:\/\/(?:localhost|127\.0\.0\.1):(\d+)/.exec(site.url)?.[1])
      return porta && (await ehTipobox(porta)) ? { slug, nome: String(site.nome || slug), url: "http://localhost:" + porta } : null
    } catch { return null }
  }))
  return sites.filter(Boolean)
}

/** janela() devolve a atual; desligar(slugs) é null quando a central não está aberta na janela. */
export function vigiarSites({ pasta, janela, abrir, desligar }) {
  let bandeja = null
  let antes = ""

  function mostrar(sites) {
    const n = sites.length
    const texto = n === 1 ? "1 site ligado" : n + " sites ligados"
    // Windows: selo no ícone da barra de tarefas. Vai sempre, porque a janela pode ter sido trocada
    if (process.platform === "win32") janela()?.setOverlayIcon(n ? imagem("selo-" + Math.min(n, 10)) : null, n ? texto : "")
    const podeDesligar = desligar() !== null
    const agora = JSON.stringify([sites, podeDesligar])
    if (agora === antes) return
    antes = agora
    if (process.platform !== "win32") app.setBadgeCount(n)
    if (!n) { bandeja?.destroy(); bandeja = null; return }
    if (!bandeja) {
      bandeja = new Tray(imagem("bandeja"))
      if (process.platform !== "darwin") bandeja.on("click", abrir) // no Mac o clique já abre o menu
    }
    bandeja.setToolTip("TipoBox: " + texto)
    bandeja.setContextMenu(Menu.buildFromTemplate([
      { label: texto, enabled: false },
      // & sozinho viraria atalho de teclado
      ...sites.map((s) => ({ label: s.nome.replaceAll("&", "&&"), sublabel: s.url, click: () => void shell.openExternal(s.url) })),
      { type: "separator" },
      { label: n === 1 ? "Desligar o site" : "Desligar todos", enabled: podeDesligar, click: () => desligar()?.(sites.map((s) => s.slug)) },
      { label: "Abrir a central", click: abrir },
      { type: "separator" },
      { label: "Sair", click: () => app.quit() },
    ]))
  }

  const conferir = async () => {
    try { mostrar(await sitesLigados(pasta)) } catch (e) { console.error(e) }
    setTimeout(conferir, 3000)
  }
  void conferir()
}
