import { useRef, useState, type PointerEvent as RPointerEvent } from "react"
import Image from "@tiptap/extension-image"
import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react"
import { PlayIcon, Trash2Icon } from "lucide-react"

/** Mesmo critério do núcleo (Markdown::video). */
export function infoVideo(url: string): { tipo: "youtube" | "vimeo" | "arquivo"; id?: string } | null {
  let m = url.match(/^https?:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/)
  if (m) return { tipo: "youtube", id: m[1] }
  m = url.match(/^https?:\/\/(?:www\.|player\.)?vimeo\.com\/(?:video\/)?(\d+)/)
  if (m) return { tipo: "vimeo", id: m[1] }
  if (/^(?:https?:\/\/|\/)[^\s"<>]+\.(?:mp4|webm)(?:[?#].*)?$/i.test(url)) return { tipo: "arquivo" }
  return null
}

const lerLargura = (titulo: unknown) => {
  const m = String(titulo ?? "").match(/^largura=(\d{1,3})$/)
  return m ? Math.max(10, Math.min(100, Number(m[1]))) : null
}

/**
 * Imagem ou vídeo dentro do texto, com largura ajustável.
 * Grava como ![alt](url "largura=60"): o site mostra imagem ou player conforme o endereço.
 */
export const Midia = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      largura: { default: null, rendered: false },
    }
  },
  parseMarkdown: (token, helpers) => {
    const largura = lerLargura(token.title)
    return helpers.createNode("image", { src: token.href, alt: token.text, title: largura ? null : token.title, largura })
  },
  renderMarkdown: (node) => {
    const src = node.attrs?.src ?? ""
    const alt = String(node.attrs?.alt ?? "").replace(/[\[\]]/g, "")
    const largura = node.attrs?.largura as number | null
    const titulo = largura && largura < 100 ? "largura=" + largura : String(node.attrs?.title ?? "").replace(/["\\]/g, "\\$&")
    return titulo ? `![${alt}](${src} "${titulo}")` : `![${alt}](${src})`
  },
  addNodeView() {
    return ReactNodeViewRenderer(VistaMidia)
  },
})

function VistaMidia({ node, updateAttributes, selected, deleteNode }: ReactNodeViewProps) {
  const caixa = useRef<HTMLDivElement>(null)
  const [arrastando, setArrastando] = useState<number | null>(null)
  const src = String(node.attrs.src ?? "")
  const alt = String(node.attrs.alt ?? "")
  const salvo = (node.attrs.largura as number | null) ?? 100
  const largura = arrastando ?? salvo
  const video = infoVideo(src)

  function iniciar(e: RPointerEvent, lado: 1 | -1) {
    e.preventDefault()
    e.stopPropagation()
    const pai = caixa.current?.parentElement
    if (!pai || !caixa.current) return
    const total = pai.clientWidth
    const x0 = e.clientX
    const w0 = caixa.current.getBoundingClientRect().width
    let atual = salvo
    const mover = (ev: PointerEvent) => {
      // imagem centralizada: cresce dos dois lados
      const w = w0 + (ev.clientX - x0) * lado * 2
      atual = Math.max(10, Math.min(100, Math.round((w / total) * 100)))
      setArrastando(atual)
    }
    const soltar = () => {
      window.removeEventListener("pointermove", mover)
      window.removeEventListener("pointerup", soltar)
      setArrastando(null)
      updateAttributes({ largura: atual >= 100 ? null : atual })
    }
    window.addEventListener("pointermove", mover)
    window.addEventListener("pointerup", soltar)
  }

  return (
    <NodeViewWrapper className="midia-no my-4" data-drag-handle>
      <div ref={caixa} className={"group relative mx-auto " + (arrastando !== null || node.attrs.largura ? "" : "w-fit max-w-full ") + (selected ? "midia-selecionada" : "")}
        style={arrastando !== null || node.attrs.largura || video ? { width: largura + "%" } : undefined}>
        {video ? (
          <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
            {video.tipo === "youtube" ? (
              <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" className="size-full object-cover" draggable={false} />
            ) : video.tipo === "arquivo" ? (
              <video src={src} muted preload="metadata" className="size-full object-cover" />
            ) : null}
            <span className="absolute inset-0 grid place-items-center">
              <span className="grid size-14 place-items-center rounded-full bg-black/70 text-white"><PlayIcon className="size-6 translate-x-0.5" /></span>
            </span>
            <span className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-0.5 text-xs text-white">
              {video.tipo === "youtube" ? "YouTube" : video.tipo === "vimeo" ? "Vimeo" : "Vídeo"}
            </span>
          </div>
        ) : (
          <img src={src} alt={alt} className={"mx-auto block rounded-lg " + (arrastando !== null || node.attrs.largura ? "w-full" : "max-w-full")} draggable={false} />
        )}

        {/* alças de largura */}
        {([-1, 1] as const).map((lado) => (
          <span key={lado} role="presentation" onPointerDown={(e) => iniciar(e, lado)}
            className={"absolute top-1/2 h-12 w-2 -translate-y-1/2 cursor-ew-resize rounded-full border border-background bg-foreground/80 opacity-0 transition-opacity group-hover:opacity-100 " + (lado === -1 ? "-left-1" : "-right-1") + (selected || arrastando ? " opacity-100" : "")} />
        ))}

        {(selected || arrastando !== null) && (
          <div className="absolute -top-11 left-1/2 z-10 flex -translate-x-1/2 items-center gap-0.5 rounded-lg border bg-popover p-1 text-xs shadow-sm" contentEditable={false}>
            {[25, 50, 75, 100].map((p) => (
              <button key={p} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => updateAttributes({ largura: p === 100 ? null : p })}
                className={"rounded-md px-2 py-1 tabular-nums transition-colors hover:bg-muted " + (largura === p ? "bg-muted font-medium text-foreground" : "text-muted-foreground")}>
                {p}%
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-border" />
            <button type="button" title="Remover" aria-label="Remover" onMouseDown={(e) => e.preventDefault()} onClick={deleteNode}
              className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive">
              <Trash2Icon className="size-3.5" />
            </button>
          </div>
        )}
        {arrastando !== null && (
          <span className="absolute right-2 bottom-2 rounded bg-black/70 px-2 py-0.5 font-mono text-xs text-white">{arrastando}%</span>
        )}
      </div>
    </NodeViewWrapper>
  )
}
