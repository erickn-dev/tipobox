/**
 * TipoBox · animações comuns (GSAP + ScrollTrigger + Lenis). Movimento só onde explica algo:
 *   [data-hero]     os filhos entram ao carregar, um após o outro (sobem 12px e aparecem)
 *   [data-revelar]  aparece uma vez quando entra na tela
 *   [data-grupo]    os filhos diretos aparecem em sequência quando o grupo entra na tela
 * Respeita "reduzir movimento". window.tbRefresh() recalcula depois de mudar o layout (abas, filtros).
 */
(() => {
  const raiz = document.documentElement
  const topo = document.querySelector(".topo")
  const marcarTopo = () => topo && topo.classList.toggle("rolou", scrollY > 8)
  addEventListener("scroll", marcarTopo, { passive: true })
  marcarTopo()

  // Fecha o menu do celular ao escolher um link
  const menu = document.getElementById("menu")
  document.querySelectorAll(".nav-links a").forEach((a) => a.addEventListener("click", () => { if (menu) menu.checked = false }))

  const liberar = () => { window.__tbAnimou = true; raiz.classList.remove("anima") }
  window.tbRefresh = () => {}
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !window.gsap) return liberar()

  const { gsap, ScrollTrigger } = window
  gsap.registerPlugin(ScrollTrigger)

  if (window.Lenis) {
    const lenis = new window.Lenis({ duration: 1.05, anchors: { offset: -80 } })
    lenis.on("scroll", ScrollTrigger.update)
    gsap.ticker.add((t) => lenis.raf(t * 1000))
    gsap.ticker.lagSmoothing(0)
    window.tbLenis = lenis
  }

  const entrada = { autoAlpha: 1, y: 0, duration: 0.6, ease: "expo.out" }
  gsap.set("[data-hero] > *, [data-revelar], [data-grupo] > *", { autoAlpha: 0, y: 12 })
  liberar()
  gsap.to("[data-hero] > *", { ...entrada, stagger: 0.06, delay: 0.05 })
  gsap.utils.toArray("[data-revelar]").forEach((el) =>
    gsap.to(el, { ...entrada, scrollTrigger: { trigger: el, start: "top 90%", once: true } }))
  gsap.utils.toArray("[data-grupo]").forEach((g) =>
    gsap.to(g.children, { ...entrada, stagger: 0.05, scrollTrigger: { trigger: g, start: "top 90%", once: true } }))

  window.tbRefresh = () => ScrollTrigger.refresh()
})()
