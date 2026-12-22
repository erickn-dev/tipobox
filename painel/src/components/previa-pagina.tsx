import { useEffect, useRef, useState } from "react"

const LARGURA = 1280
const ESTILO = "[data-tb-bloco]>*{cursor:pointer}[data-tb-bloco]:hover>*{outline:1px dashed #3b82f6;outline-offset:-1px}[data-tb-bloco].tb-sel>*{outline:2px solid #3b82f6;outline-offset:-2px}"

interface Props {
  html: string | null
  selecionado: string | null
  onSelecionar: (id: string) => void
}

/** O site com o rascunho, reduzido para caber. Clicar numa seção abre ela para editar; links não navegam. */
export function PreviaPagina({ html, selecionado, onSelecionar }: Props) {
  const caixa = useRef<HTMLDivElement>(null)
  const quadro = useRef<HTMLIFrameElement>(null)
  const inicial = useRef<string | null>(null)
  const aoSelecionar = useRef(onSelecionar)
  aoSelecionar.current = onSelecionar
  const [medida, setMedida] = useState({ w: 0, h: 0 })
  const [pronto, setPronto] = useState(false)
  if (html && inicial.current === null) inicial.current = html

  useEffect(() => {
    const o = new ResizeObserver(([e]) => setMedida({ w: e.contentRect.width, h: e.contentRect.height }))
    if (caixa.current) o.observe(caixa.current)
    return () => o.disconnect()
  }, [])

  function aoCarregar() {
    const doc = quadro.current?.contentDocument
    if (!doc || !inicial.current) return
    const s = doc.createElement("style")
    s.textContent = ESTILO
    doc.head.append(s)
    doc.addEventListener("click", (e) => {
      e.preventDefault()
      const id = (e.target as Element).closest?.("[data-tb-bloco]")?.getAttribute("data-tb-bloco")
      if (id) aoSelecionar.current(id)
    }, true)
    doc.addEventListener("submit", (e) => e.preventDefault(), true)
    setPronto(true)
  }

  // Troca só o corpo, para a rolagem não voltar ao topo a cada letra digitada
  useEffect(() => {
    const doc = quadro.current?.contentDocument
    if (!pronto || !doc || !html) return
    doc.body.innerHTML = new DOMParser().parseFromString(html, "text/html").body.innerHTML
  }, [html, pronto])

  const visto = useRef<string | null>(null)
  useEffect(() => {
    const doc = quadro.current?.contentDocument
    if (!pronto || !doc) return
    doc.querySelectorAll(".tb-sel").forEach((e) => e.classList.remove("tb-sel"))
    const el = selecionado ? doc.querySelector('[data-tb-bloco="' + selecionado + '"]') : null
    el?.classList.add("tb-sel")
    const alvo = el?.firstElementChild?.getBoundingClientRect()
    const win = doc.defaultView
    if (alvo && win && visto.current !== selecionado && (alvo.top < 0 || alvo.top > win.innerHeight / 2)) {
      win.scrollTo({ top: alvo.top + win.scrollY - 64, behavior: "smooth" })
    }
    if (el || !selecionado) visto.current = selecionado // seção recém-adicionada: rola quando ela chegar na prévia
  }, [selecionado, html, pronto])

  const escala = Math.min(1, medida.w / LARGURA) || 1
  return (
    <div ref={caixa} className="relative h-full overflow-hidden bg-muted">
      {inicial.current && medida.w > 0 && (
        <iframe
          ref={quadro}
          title="Prévia do site"
          srcDoc={inicial.current}
          onLoad={aoCarregar}
          style={{ width: medida.w / escala, height: medida.h / escala, transform: "scale(" + escala + ")", transformOrigin: "0 0" }}
          className="border-0"
        />
      )}
    </div>
  )
}
