import { useEffect, useRef, useState, type SyntheticEvent } from "react"
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Midia, infoVideo } from "@/components/midia-editor"
import { Placeholder } from "@tiptap/extensions"
import { Markdown } from "@tiptap/markdown"
import {
  BoldIcon, CodeIcon, Heading2Icon, Heading3Icon, ImageIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon,
  Loader2Icon, MinusIcon, QuoteIcon, Redo2Icon, StrikethroughIcon, Undo2Icon, UploadIcon, VideoIcon, type LucideIcon,
} from "lucide-react"
import { toast } from "sonner"
import { api, ErroApi } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface Props {
  id: string
  valor: string
  onChange: (md: string) => void
  invalido?: boolean
}

/**
 * Editor visual para campos "markdown" (blog, páginas). Continua gravando markdown,
 * então o site e os temas não mudam e o HTML do cliente nunca vai cru para a página.
 */
export function EditorRico({ id, valor, onChange, invalido }: Props) {
  const ultimo = useRef(valor)
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] }, underline: false, link: { openOnClick: false, autolink: true } }),
      Midia,
      Placeholder.configure({ placeholder: "Escreva aqui. Selecione um trecho para formatar." }),
      Markdown,
    ],
    content: valor,
    contentType: "markdown",
    editorProps: { attributes: { id, class: "tiptap prosa-editor", "aria-label": "Texto" } },
    onUpdate: ({ editor }) => {
      const md = editor.getMarkdown()
      ultimo.current = md
      onChange(md)
    },
  })

  // Valor trocado de fora (item carregado depois, por exemplo)
  useEffect(() => {
    if (editor && valor !== ultimo.current) {
      ultimo.current = valor
      editor.commands.setContent(valor, { contentType: "markdown", emitUpdate: false })
    }
  }, [valor, editor])

  return (
    <div className={"overflow-clip rounded-lg border bg-background focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 " + (invalido ? "border-destructive" : "")}>
      {editor && <Barra editor={editor} />}
      <EditorContent editor={editor} />
    </div>
  )
}

function Barra({ editor }: { editor: Editor }) {
  const [link, setLink] = useState<string | null>(null)
  const [video, setVideo] = useState<string | null>(null)
  const arquivoVideo = useRef<HTMLInputElement>(null)
  const [enviando, setEnviando] = useState(false)
  const arquivo = useRef<HTMLInputElement>(null)
  const ativo = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      negrito: e.isActive("bold"),
      italico: e.isActive("italic"),
      riscado: e.isActive("strike"),
      codigo: e.isActive("code"),
      link: e.isActive("link"),
      lista: e.isActive("bulletList"),
      numerada: e.isActive("orderedList"),
      citacao: e.isActive("blockquote"),
      desfazer: e.can().undo(),
      refazer: e.can().redo(),
    }),
  })

  function abrirLink() {
    setVideo(null)
    setLink((editor.getAttributes("link").href as string | undefined) ?? "https://")
  }
  function aplicarLink(e: SyntheticEvent) {
    e.preventDefault()
    const url = (link ?? "").trim()
    const c = editor.chain().focus().extendMarkRange("link")
    if (!url || url === "https://") c.unsetLink().run()
    else c.setLink({ href: url }).run()
    setLink(null)
  }
  function inserirVideo(e: SyntheticEvent) {
    e.preventDefault()
    const url = (video ?? "").trim()
    if (!infoVideo(url)) {
      toast.error("Cole um link do YouTube ou do Vimeo.")
      return
    }
    editor.chain().focus().setImage({ src: url, alt: "Vídeo" }).run()
    setVideo(null)
  }
  async function enviarVideo(f: File | undefined) {
    if (!f) return
    setEnviando(true)
    try {
      const { midia } = await api.enviarMidia(f)
      editor.chain().focus().setImage({ src: midia.url, alt: f.name.replace(/\.[^.]+$/, "") }).run()
      setVideo(null)
    } catch (err) {
      toast.error(err instanceof ErroApi ? err.message : "Falha no envio.")
    } finally {
      setEnviando(false)
      if (arquivoVideo.current) arquivoVideo.current.value = ""
    }
  }
  async function enviarImagem(f: File | undefined) {
    if (!f) return
    setEnviando(true)
    try {
      const { midia } = await api.enviarMidia(f)
      editor.chain().focus().setImage({ src: midia.url, alt: f.name.replace(/\.[^.]+$/, "") }).run()
    } catch (err) {
      toast.error(err instanceof ErroApi ? err.message : "Falha no envio.")
    } finally {
      setEnviando(false)
      if (arquivo.current) arquivo.current.value = ""
    }
  }

  const b = (Icone: LucideIcon, rotulo: string, ligado: boolean, acao: () => void, desligado = false) => (
    <Button type="button" size="icon-sm" variant="ghost" title={rotulo} aria-label={rotulo} aria-pressed={ligado} disabled={desligado}
      className={ligado ? "bg-muted text-foreground" : "text-muted-foreground"}
      onMouseDown={(e) => e.preventDefault()} onClick={acao}>
      <Icone />
    </Button>
  )
  const sep = <span className="mx-1 h-5 w-px bg-border" aria-hidden />

  return (
    <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
      <div className="flex flex-wrap items-center gap-0.5 p-1" role="toolbar" aria-label="Formatação">
        {b(Heading2Icon, "Título", ativo.h2, () => editor.chain().focus().toggleHeading({ level: 2 }).run())}
        {b(Heading3Icon, "Subtítulo", ativo.h3, () => editor.chain().focus().toggleHeading({ level: 3 }).run())}
        {sep}
        {b(BoldIcon, "Negrito (Ctrl+B)", ativo.negrito, () => editor.chain().focus().toggleBold().run())}
        {b(ItalicIcon, "Itálico (Ctrl+I)", ativo.italico, () => editor.chain().focus().toggleItalic().run())}
        {b(StrikethroughIcon, "Riscado", ativo.riscado, () => editor.chain().focus().toggleStrike().run())}
        {b(LinkIcon, "Link", ativo.link, abrirLink)}
        {b(CodeIcon, "Código", ativo.codigo, () => editor.chain().focus().toggleCode().run())}
        {sep}
        {b(ListIcon, "Lista", ativo.lista, () => editor.chain().focus().toggleBulletList().run())}
        {b(ListOrderedIcon, "Lista numerada", ativo.numerada, () => editor.chain().focus().toggleOrderedList().run())}
        {b(QuoteIcon, "Citação", ativo.citacao, () => editor.chain().focus().toggleBlockquote().run())}
        {b(MinusIcon, "Linha divisória", false, () => editor.chain().focus().setHorizontalRule().run())}
        {b(enviando ? Loader2Icon : ImageIcon, "Imagem", false, () => arquivo.current?.click(), enviando)}
        {b(VideoIcon, "Vídeo", video !== null, () => { setLink(null); setVideo(video === null ? "" : null) })}
        <input ref={arquivo} type="file" accept="image/*" hidden onChange={(e) => enviarImagem(e.target.files?.[0])} />
        <input ref={arquivoVideo} type="file" accept="video/mp4,video/webm" hidden onChange={(e) => enviarVideo(e.target.files?.[0])} />
        <span className="ml-auto flex">
          {b(Undo2Icon, "Desfazer (Ctrl+Z)", false, () => editor.chain().focus().undo().run(), !ativo.desfazer)}
          {b(Redo2Icon, "Refazer", false, () => editor.chain().focus().redo().run(), !ativo.refazer)}
        </span>
      </div>
      {video !== null && (
        <div className="flex flex-wrap items-center gap-2 border-t p-2">
          <Input autoFocus value={video} onChange={(e) => setVideo(e.target.value)} placeholder="Link do YouTube ou Vimeo" className="h-8 min-w-60 flex-1"
            onKeyDown={(e) => { if (e.key === "Escape") setVideo(null); if (e.key === "Enter") inserirVideo(e) }} aria-label="Link do vídeo" />
          <Button type="button" size="sm" onClick={inserirVideo}>Inserir</Button>
          <span className="text-xs text-muted-foreground">ou</span>
          <Button type="button" size="sm" variant="outline" disabled={enviando} onClick={() => arquivoVideo.current?.click()}>
            {enviando ? <Loader2Icon className="animate-spin" /> : <UploadIcon />} Enviar MP4
          </Button>
        </div>
      )}
      {link !== null && (
        <div className="flex items-center gap-2 border-t p-2">
          <Input autoFocus value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" className="h-8"
            onKeyDown={(e) => { if (e.key === "Escape") setLink(null); if (e.key === "Enter") aplicarLink(e) }} aria-label="Endereço do link" />
          <Button type="button" size="sm" onClick={aplicarLink}>Aplicar</Button>
          {ativo.link && <Button type="button" size="sm" variant="ghost" onClick={() => { editor.chain().focus().extendMarkRange("link").unsetLink().run(); setLink(null) }}>Remover</Button>}
        </div>
      )}
    </div>
  )
}
