import { useState, type FormEvent } from "react"
import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowLeftIcon, ExternalLinkIcon, PanelsTopLeftIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, ErroApi, type Item, type Tipo } from "@/lib/api"
import { qItem, qSite } from "@/lib/consultas"
import { avisarArquivado } from "@/lib/desfazer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { CampoForm } from "@/components/campo-form"
import { CampoImagem } from "@/components/campo-imagem"
import { COMPARTILHAR } from "@/lib/ajustar-imagem"
import { urlSite } from "@/lib/url-site"

export const Route = createFileRoute("/_app/conteudo/$tipo/$id")({
  loader: async ({ context, params }) => {
    const site = await context.queryClient.ensureQueryData(qSite)
    const def = site.tipos.find((t) => t.id === params.tipo)
    if (!def) throw notFound()
    const item = params.id === "novo" ? null : (await context.queryClient.ensureQueryData(qItem(Number(params.id)))).item
    return { def, item }
  },
  // O formulário copia os dados ao abrir: reaproveitar os da visita anterior mostraria texto antigo
  gcTime: 0,
  component: Editar,
})

function Editar() {
  const { def, item } = Route.useLoaderData()
  // key: reinicia o formulário ao trocar de item
  return <Formulario key={item?.id ?? "novo"} def={def} item={item} />
}

function Formulario({ def, item }: { def: Tipo; item: Item | null }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { data: site } = useQuery(qSite)
  const [titulo, setTitulo] = useState(item?.titulo ?? "")
  const [slug, setSlug] = useState(item?.slug ?? "")
  const [campos, setCampos] = useState<Record<string, unknown>>(item?.campos ?? {})
  const [publicado, setPublicado] = useState(item?.publicado ?? true)
  const [seo, setSeo] = useState(item?.seo ?? { titulo: null, descricao: null, imagem: null })
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)

  const urlPublica = item && def.pagina && def.rota && item.publicado ? def.rota.replace("{slug}", item.slug) : null

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErros({})
    const dados = { titulo, campos, publicado, ...(def.pagina ? { slug, seo } : {}) }
    try {
      const r = item ? await api.salvar(item.id, dados) : await api.criar({ tipo: def.id, ...dados })
      qc.setQueryData(qItem(r.item.id).queryKey, r)
      qc.invalidateQueries({ queryKey: ["itens", def.id] })
      toast.success(item ? "Alterações salvas." : "Salvo.")
      if (!item) navigate({ to: "/conteudo/$tipo/$id", params: { tipo: def.id, id: String(r.item.id) }, replace: true })
    } catch (err) {
      if (err instanceof ErroApi) {
        setErros(err.erros)
        toast.error(err.message)
      } else toast.error("Não foi possível salvar.")
    } finally {
      setSalvando(false)
    }
  }

  async function apagar() {
    if (!item) return
    try {
      await api.apagar(item.id)
      qc.invalidateQueries({ queryKey: ["itens", def.id] })
      avisarArquivado(qc, item.id, def.id)
      navigate({ to: "/conteudo/$tipo", params: { tipo: def.id } })
    } catch {
      toast.error("Não foi possível apagar.")
    }
  }

  return (
    <form onSubmit={salvar} className="mx-auto max-w-3xl p-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" render={def.unico ? <Link to="/" /> : <Link to="/conteudo/$tipo" params={{ tipo: def.id }} />} aria-label="Voltar">
            <ArrowLeftIcon />
          </Button>
          <h1 className="text-xl font-semibold">{item ? "Editar " : "Adicionar "}{(def.singular ?? "item").toLowerCase()}</h1>
        </div>
        {def.unico && site?.paginas?.[0] && (
          <Button variant="outline" size="sm" render={<Link to="/pagina/$id" params={{ id: site.paginas[0].id }} />}>
            <PanelsTopLeftIcon /> Editar vendo o site
          </Button>
        )}
        {urlPublica && (
          <Button variant="outline" size="sm" render={<a href={urlSite(site?.site.url, urlPublica)} target="_blank" rel="noopener" />}>
            <ExternalLinkIcon /> Ver no site
          </Button>
        )}
      </div>

      <div className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="titulo">{def.pagina ? "Título" : "Nome / título"} *</Label>
          <Input id="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} aria-invalid={!!erros.titulo} required />
          {erros.titulo && <p className="text-sm text-destructive">{erros.titulo}</p>}
        </div>

        {def.campos.map((c) => (
          <CampoForm
            key={c.nome}
            campo={c}
            valor={campos[c.nome]}
            erro={erros["campos." + c.nome]}
            onChange={(v) => setCampos((atual) => ({ ...atual, [c.nome]: v }))}
          />
        ))}

        <div className="flex items-center justify-between rounded-lg border p-4">
          <div>
            <Label htmlFor="publicado">Publicado</Label>
            <p className="text-sm text-muted-foreground">Desligado, o item fica oculto no site.</p>
          </div>
          <Switch id="publicado" checked={publicado} onCheckedChange={setPublicado} />
        </div>

        {def.pagina && (
          <>
            <Separator />
            <div className="space-y-4">
              <div>
                <h2 className="font-medium">Google e redes sociais</h2>
                <p className="text-sm text-muted-foreground">Opcional. Sem preencher, usamos o título, o resumo e a capa.</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="slug">Endereço</Label>
                <div className="flex items-center gap-1 text-sm text-muted-foreground">
                  <span className="shrink-0">{site?.site.url}{def.rota?.split("{slug}")[0]}</span>
                  <Input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="gerado-pelo-titulo" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="seo-titulo">Título para o Google</Label>
                <Input id="seo-titulo" value={seo.titulo ?? ""} onChange={(e) => setSeo({ ...seo, titulo: e.target.value })} maxLength={255} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seo-desc">Descrição para o Google</Label>
                <Textarea id="seo-desc" value={seo.descricao ?? ""} onChange={(e) => setSeo({ ...seo, descricao: e.target.value })} maxLength={500} rows={3} />
                <p className="text-xs text-muted-foreground">{(seo.descricao ?? "").length}/160 caracteres recomendados</p>
              </div>
              <div className="space-y-2">
                <Label>Imagem de compartilhamento</Label>
                <CampoImagem ajuste={COMPARTILHAR} valor={seo.imagem} onChange={(v) => setSeo({ ...seo, imagem: v })} />
              </div>
            </div>
          </>
        )}
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-between border-t bg-background py-4">
        {item ? (
          <AlertDialog>
            <AlertDialogTrigger render={<Button type="button" variant="ghost" className="text-destructive" />}>
              <Trash2Icon /> Apagar
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Apagar “{item.titulo}”?</AlertDialogTitle>
                <AlertDialogDescription>Ele sai do site na hora e vai para o Arquivo. Dá para restaurar quando quiser.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                <AlertDialogAction variant="destructive" onClick={apagar}>Apagar</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : <span />}
        <Button type="submit" disabled={salvando}>{salvando ? "Salvando…" : "Salvar"}</Button>
      </div>
    </form>
  )
}
