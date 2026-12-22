/** Portfólio: filtro por categoria na página de projetos. */
(() => {
  const botoes = document.querySelectorAll("[data-filtro]")
  const cartoes = document.querySelectorAll(".projetos-todos [data-categoria]")
  botoes.forEach((b) => b.addEventListener("click", () => {
    const cat = b.dataset.filtro
    botoes.forEach((x) => x.setAttribute("aria-pressed", String(x === b)))
    const visiveis = []
    cartoes.forEach((c) => {
      const mostra = !cat || c.dataset.categoria === cat
      c.hidden = !mostra
      if (mostra) visiveis.push(c)
    })
    if (window.Motion && visiveis.length && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.Motion.animate(visiveis, { opacity: [0, 1], y: [8, 0] }, { delay: window.Motion.stagger(0.04), duration: 0.35, ease: [0.22, 1, 0.36, 1] })
    }
    window.tbRefresh()
  }))
})()
