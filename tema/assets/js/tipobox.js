// Site do TipoBox: demonstração do editor, última versão do GitHub e botão de copiar.
(() => {
  const ingles = document.documentElement.lang === "en"
  const txt = (pt, en) => (ingles ? en : pt)

  // Idioma escolhido no menu ou no rodapé
  document.querySelectorAll("[data-idioma]").forEach((a) =>
    a.addEventListener("click", () => { try { localStorage.setItem("idioma", a.dataset.idioma) } catch {} }))

  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches

  // Palavra do título: digita as opções em sequência, sem parar
  const campo = document.querySelector(".campo")
  const palavras = campo ? campo.dataset.palavras.split("|") : []
  if (palavras.length > 1 && !calmo) {
    const alvo = campo.firstElementChild
    campo.closest("h1").setAttribute("aria-label", campo.closest("h1").textContent)
    const espera = (ms) => new Promise((r) => setTimeout(r, ms))

    // Trava as linhas do título com a palavra mais longa: sem isso, o campo curto sobe para a linha de cima
    const h1 = campo.closest("h1")
    ;[...h1.childNodes].forEach((no) => {
      if (no.nodeType !== 3) return
      no.replaceWith(...no.textContent.split(/(\s+)/).filter(Boolean).map((t) => {
        if (!t.trim()) return " "
        const s = document.createElement("span")
        s.className = "palavra"
        s.textContent = t
        return s
      }))
    })
    const travar = () => {
      h1.querySelectorAll("br").forEach((b) => b.remove())
      h1.style.whiteSpace = ""
      if (getComputedStyle(campo).display === "table") return // no celular o campo já tem a linha só dele
      const atual = alvo.textContent
      const largura = (p) => { alvo.textContent = p; return campo.offsetWidth }
      alvo.textContent = palavras.map((p) => [largura(p), p]).sort((a, b) => b[0] - a[0])[0][1]
      let base = null
      const quebras = [...h1.querySelectorAll(".palavra, .campo")].filter((el) => {
        const r = el.getBoundingClientRect()
        const meio = r.top + r.height / 2
        const nova = base !== null && meio - base > r.height / 2
        if (base === null || nova) base = meio
        return nova
      })
      quebras.forEach((el) => el.before(document.createElement("br")))
      h1.style.whiteSpace = "nowrap"
      alvo.textContent = atual
    }
    travar()
    document.fonts.ready.then(travar)
    let larguraAntes = innerWidth
    addEventListener("resize", () => { if (innerWidth !== larguraAntes) { larguraAntes = innerWidth; travar() } })
    // Só escreve com o título na tela e a aba aberta
    let visivel = true
    new IntersectionObserver((e) => (visivel = e[e.length - 1].isIntersecting)).observe(campo)
    ;(async () => {
      await espera(2200)
      for (let n = 1; ; n = (n + 1) % palavras.length) {
        while (!visivel || document.hidden) await espera(400)
        const p = palavras[n]
        while (alvo.textContent.length > 1) { alvo.textContent = alvo.textContent.slice(0, -1); await espera(45) }
        for (let i = 1; i <= p.length; i++) { alvo.textContent = p.slice(0, i); await espera(75) }
        await espera(1800)
      }
    })()
  }

  // Demonstração do editor
  const ed = document.querySelector("[data-editor]")
  if (ed) {
    const lista = ed.querySelector(".ed-lista")
    const mini = ed.querySelector(".mini")
    const publicar = ed.querySelector(".ed-publicar")
    const status = ed.querySelector("[data-status]")
    const itens = () => [...lista.children]
    const secao = (id) => mini.querySelector('[data-secao="' + id + '"]')
    const nome = (li) => li.querySelector("span").textContent

    const mudou = () => { publicar.disabled = false; publicar.textContent = txt("Publicar", "Publish") }
    publicar.addEventListener("click", () => {
      publicar.disabled = true
      publicar.textContent = txt("Publicado", "Published")
      status.textContent = txt("Publicado na demonstração", "Published in the demo")
    })

    // Guarda as posições, muda o DOM e anima cada peça de onde estava para onde foi
    const animar = (mudar) => {
      const pecas = [...lista.children, ...mini.children]
      const antes = new Map(pecas.map((p) => [p, p.getBoundingClientRect().top]))
      mudar()
      if (calmo) return
      pecas.forEach((p) => {
        const d = antes.get(p) - p.getBoundingClientRect().top
        if (d && !p.hidden) p.animate([{ transform: "translateY(" + d + "px)" }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.22,1,.36,1)" })
      })
    }
    const mover = (li, para) => {
      const l = itens()
      const de = l.indexOf(li)
      if (para < 0 || para >= l.length || para === de) return false
      animar(() => {
        // Move os vizinhos, não o item: assim ele não perde o foco nem o ponteiro
        const viz = de < para ? l.slice(de + 1, para + 1) : l.slice(para, de)
        viz.forEach((v) => (de < para ? lista.insertBefore(v, li) : null))
        if (de > para) viz.reverse().forEach((v) => li.after(v))
        itens().forEach((x) => mini.append(secao(x.dataset.secao)))
      })
      mudou()
      status.textContent = nome(li) + txt(", posição ", ", position ") + (para + 1) + txt(" de ", " of ") + l.length
      return true
    }

    itens().forEach((li) => {
      const pega = li.querySelector(".ed-pega")
      const olho = li.querySelector(".ed-olho")
      pega.addEventListener("keydown", (e) => {
        const passo = { ArrowUp: -1, ArrowDown: 1 }[e.key]
        if (!passo) return
        e.preventDefault()
        mover(li, itens().indexOf(li) + passo)
      })
      pega.addEventListener("pointerdown", (e) => {
        if (e.button) return
        pega.setPointerCapture(e.pointerId)
        li.classList.add("pegando")
      })
      pega.addEventListener("pointermove", (e) => {
        if (!li.classList.contains("pegando")) return
        // Todas as linhas têm a mesma altura: a posição sai da conta, sem depender da animação
        const cx = lista.getBoundingClientRect()
        const n = lista.children.length
        const para = Math.max(0, Math.min(n - 1, Math.floor(((e.clientY - cx.top) / cx.height) * n)))
        mover(li, para)
      })
      const soltar = () => li.classList.remove("pegando")
      pega.addEventListener("pointerup", soltar)
      pega.addEventListener("pointercancel", soltar)
      pega.addEventListener("lostpointercapture", soltar)

      olho.addEventListener("click", () => {
        const s = secao(li.dataset.secao)
        animar(() => {
          s.hidden = !s.hidden
          li.classList.toggle("oculta", s.hidden)
        })
        olho.setAttribute("aria-pressed", String(!s.hidden))
        mudou()
      })
    })
    ed.querySelector("input").addEventListener("input", (e) => {
      mini.querySelector("[data-titulo]").textContent = e.target.value
      mudou()
    })
  }

  // Movimento ligado à rolagem (GSAP + ScrollTrigger)
  const cena = document.querySelector("[data-cena]")
  if (!calmo && window.gsap && window.ScrollTrigger) {
    const { gsap } = window

    // O site de exemplo do topo chega seção por seção, de cima para baixo
    gsap.fromTo(".mini-s", { y: -70, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, ease: "expo.out", stagger: 0.09, delay: 0.35, clearProps: "all" })

    // Cada modelo percorre a própria página enquanto passa pela tela
    gsap.utils.toArray(".modelo-tela img").forEach((img) =>
      gsap.to(img, {
        y: () => Math.min(0, img.parentElement.clientHeight - img.offsetHeight),
        ease: "none",
        scrollTrigger: { trigger: img.parentElement, start: "top 65%", end: "bottom 5%", scrub: 0.5, invalidateOnRefresh: true },
      }))

    if (cena) {
      cena.classList.add("viva")
      const falas = gsap.utils.toArray(".cena-fala", cena)
      const cx = gsap.utils.toArray(".cx", cena)
      const titulos = gsap.utils.toArray(".cx-topo strong span", cena)
      const site = cena.querySelector(".cena-site")
      const caixa = cena.querySelector(".cena-caixa")
      const alt = (i) => cx[i].offsetHeight
      const estreito = () => innerWidth <= 900
      // Onde cada caixa começa, em fração da tela, e quanto está torta
      const solto = [[0.03, -0.2, -9], [-0.12, 0.16, 12], [0.16, -0.3, 17], [-0.05, 0.3, -15], [0.13, 0.2, 8]]

      const tl = gsap.timeline({
        defaults: { ease: "power2.inOut" },
        scrollTrigger: { trigger: cena, start: "top top", end: "bottom bottom", scrub: 0.6, invalidateOnRefresh: true },
      })
      const trocar = (de, para, em) => {
        tl.to(falas[de], { autoAlpha: 0, y: -24, duration: 0.25 }, em)
        tl.fromTo(falas[para], { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.3, immediateRender: false }, em + 0.25)
      }

      // 1. As caixas caem no lugar
      cx.forEach((c, i) => tl.fromTo(c, {
        x: () => solto[i][0] * innerWidth,
        y: () => solto[i][1] * innerHeight * (estreito() ? 0.45 : 0.9),
        rotation: solto[i][2],
      }, { x: 0, y: 0, rotation: 0, duration: 0.8 }, 0.25 + i * 0.07))
      trocar(0, 1, 0.55)

      // 2. O aviso sobe para baixo do topo e o título muda
      trocar(1, 2, 1.7)
      tl.to(cx[3], { x: 28, rotation: -3, scale: 1.04, zIndex: 2, duration: 0.2 }, 1.8)
        .to(cx[3], { y: () => -(alt(1) + alt(2)), duration: 0.5 }, 2)
        .to([cx[1], cx[2]], { y: () => alt(3), duration: 0.5 }, 2)
        .to(cx[3], { x: 0, rotation: 0, scale: 1, duration: 0.2 }, 2.5)
        .to(titulos[0], { autoAlpha: 0, y: -14, duration: 0.2 }, 2.65)
        .fromTo(titulos[1], { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.2, immediateRender: false }, 2.8)

      // 3. Tudo se fecha na caixa do logo
      trocar(2, 3, 3.4)
      cx.forEach((c, i) => tl.to(c, {
        y: () => site.offsetHeight / 2 - (c.offsetTop - site.offsetTop) - c.offsetHeight / 2,
        scaleX: 0.3, scaleY: 0.4, duration: 0.5, ease: "power2.in",
      }, 3.5 + Math.abs(2 - i) * 0.03))
      tl.fromTo(caixa, { scale: 0, rotation: -20 }, { scale: 1, rotation: 0, duration: 0.45, ease: "back.out(1.6)" }, 3.95)
        .set(cx, { autoAlpha: 0 }, 4.2)

      // A caixa cresce até virar o fundo da seção seguinte
      tl.to(falas[3], { autoAlpha: 0, duration: 0.3 }, 5)
        // Fundo e T crescem juntos (é o elemento inteiro); o T some no meio do caminho
        .fromTo(caixa, { scale: 1, rotation: 0 }, {
          scale: () => (Math.hypot(innerWidth, innerHeight) * 2.4) / 168, rotation: 0,
          duration: 0.8, ease: "power2.in", immediateRender: false,
        }, 5.05)
        .fromTo(caixa.querySelector("svg"), { opacity: 1 }, { opacity: 0, duration: 0.3, ease: "none", immediateRender: false }, 5.28)

      // Dentro da caixa: o texto entra quando o fundo já está escuro e fica um tempo parado
      const final = cena.querySelector(".cena-final")
      if (final) tl.fromTo(final.children, { autoAlpha: 0, y: 48 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.12, ease: "power2.out" }, 5.75)
      tl.to({}, { duration: 0.6 })
    }
    window.ScrollTrigger.refresh()
  }

  // Downloads: todos os botões passam a apontar direto para o arquivo da última versão
  const baixar = [...document.querySelectorAll("a[data-extensao]")]
  const repoDe = (a) => (a.href.match(/github\.com\/([\w.-]+\/[\w.-]+)\/releases/) || [])[1]
  new Set(baixar.map(repoDe).filter(Boolean)).forEach((repo) => {
    const meus = baixar.filter((a) => repoDe(a) === repo)
    fetch("https://api.github.com/repos/" + repo + "/releases/latest")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((v) => {
        const t = document.querySelector('[data-versoes="' + repo + '"] [data-versao]')
        if (t && v.tag_name) t.textContent = txt("Versão ", "Version ") + v.tag_name.replace(/^v/, "") + ", " + new Date(v.published_at).toLocaleDateString(txt("pt-BR", "en-US"), { day: "numeric", month: "long", year: "numeric" })
        meus.forEach((a) => {
          const ext = a.dataset.extensao
          const arq = ext && v.assets.find((x) => x.name.endsWith(ext))
          if (!arq) return
          a.href = arq.browser_download_url
          const tam = a.querySelector("[data-tamanho]")
          if (tam) tam.textContent = Math.round(arq.size / 1048576) + " MB"
        })
      })
      .catch(() => {}) // sem resposta, fica o link para a página da última versão
  })

  // Menu de baixar do header: fecha ao clicar fora, ao escolher ou com Esc
  const menuBaixar = document.querySelector(".nav-baixar")
  if (menuBaixar) {
    document.addEventListener("click", (e) => {
      if (!menuBaixar.contains(e.target) || e.target.closest("a")) menuBaixar.open = false
    })
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || !menuBaixar.open) return
      menuBaixar.open = false
      menuBaixar.querySelector("summary").focus()
    })
  }

  document.querySelectorAll("[data-copiar]").forEach((b) =>
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copiar)
        b.textContent = txt("Copiado", "Copied")
      } catch {
        b.textContent = txt("Não copiou", "Copy failed")
      }
      setTimeout(() => (b.textContent = txt("Copiar", "Copy")), 1600)
    }))
})()
