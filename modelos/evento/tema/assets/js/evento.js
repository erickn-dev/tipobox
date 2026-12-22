/** Evento: contagem regressiva, abas da programação, minibio dos palestrantes e foto grande da galeria. */
(() => {
  const c = document.querySelector("[data-contagem]")
  if (c) {
    const alvo = new Date(c.dataset.contagem).getTime()
    const por = (u) => c.querySelector('[data-u="' + u + '"]')
    const el = { d: por("d"), h: por("h"), m: por("m"), s: por("s") }
    const tique = () => {
      const s = Math.max(0, Math.floor((alvo - Date.now()) / 1000))
      const v = { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 }
      for (const k in v) if (el[k]) el[k].textContent = String(v[k]).padStart(2, "0")
      if (s === 0) clearInterval(t)
    }
    const t = setInterval(tique, 1000)
    tique()
  }

  const abas = document.querySelectorAll("[data-aba]")
  abas.forEach((aba) => aba.addEventListener("click", () => {
    abas.forEach((a) => {
      a.setAttribute("aria-selected", String(a === aba))
      const p = document.getElementById(a.dataset.aba)
      if (p) p.hidden = a !== aba
    })
    const painel = document.getElementById(aba.dataset.aba)
    if (painel && window.Motion && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.Motion.animate(painel.children, { opacity: [0, 1], y: [8, 0] }, { delay: window.Motion.stagger(0.04), duration: 0.3, ease: [0.22, 1, 0.36, 1] })
    }
    window.tbRefresh()
  }))

  document.querySelectorAll("[data-abrir]").forEach((b) => b.addEventListener("click", () => document.getElementById(b.dataset.abrir)?.showModal()))
  const grande = document.getElementById("foto-grande")
  document.querySelectorAll("[data-foto]").forEach((b) => b.addEventListener("click", () => {
    if (!grande) return
    grande.querySelector("img").src = b.dataset.foto
    grande.querySelector("p").textContent = b.dataset.legenda || ""
    grande.showModal()
  }))
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => {
    if (e.target === d || e.target.closest("[data-fechar]")) d.close()
  }))
})()
