import { useEffect, useState, type FormEvent } from "react"
import { createFileRoute, useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { EyeIcon, EyeOffIcon, PencilIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react"
import { toast } from "sonner"
import { criarPagina, ordenarSecoes, ordenarTipos, salvarTipo, verSite } from "@/lib/api"
import { slugify } from "@/lib/slug"
import { CartaoProducao } from "@/components/producao"
import { CabecalhoSite } from "@/components/cabecalho-site"
import { useQuery } from "@tanstack/react-query"
import { sitesDb, useLogado } from "@/lib/sites-db"
import { ItemOrdenavel, ListaOrdenavel } from "@/components/ordenavel"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Separator } from "@/components/ui/separator"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export const Route = createFileRoute("/_app/sites/$slug")({
  loader: ({ params }) => verSite({ data: { slug: params.slug } }),
  component: Site,
})

type Campo = { nome: string; rotulo?: string; tipo: string; obrigatorio?: boolean; ajuda?: string; opcoes?: string[] }
type Tipo = { nome: string; singular?: string; icone?: string; pagina?: boolean; rota?: string; campos: Campo[] }
type Secao = { id: string; nome: string; titulo: string; oculto: boolean }

const TIPOS_CAMPO: Record<string, string> = {
  texto: "Texto curto", texto_longo: "Texto longo", markdown: "Texto formatado", imagem: "Imagem", galeria: "Galeria",
  link: "Link", numero: "Número", data: "Data", sim_nao: "Sim / não", opcao: "Escolha entre opções", lista: "Lista de textos",
}

function Site() {
  const { slug, json, rotas, secoes, noAr, local } = Route.useLoaderData()
  const { data: db } = useQuery({ queryKey: ["sites-db"], queryFn: sitesDb })
  const logado = useLogado()
  const registro = db?.find((d) => d.slug === slug)
  const rotasLista = Array.from(rotas.matchAll(/'([^']+)'\s*=>\s*'([^']+)'/g)).map((m) => ({ caminho: m[1], arquivo: m[2] }))

  return (
    <div className="mx-auto max-w-5xl space-y-8 p-8">
      <CabecalhoSite slug={slug} nome={json.site.nome} url={json.site.url} noAr={noAr} local={local} dominio={registro?.dominio ?? null} />

      {logado && db && <CartaoProducao key={registro?.dominio ?? ""} slug={slug} nome={json.site.nome} dominio={registro?.dominio ?? null} />}

      {(secoes.lista || secoes.erro) && (
        <>
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold">Seções da página inicial</h2>
                <p className="text-sm text-muted-foreground">A ordem em que aparecem no site. Arraste para mudar; o olho oculta.</p>
              </div>
              {secoes.lista && (
                <Button variant="outline" render={<a href={json.site.url.replace(/\/$/, "") + "/tb-admin/pagina/inicio"} target="_blank" rel="noopener" />}><PencilIcon /> Editar textos</Button>
              )}
            </div>
            {secoes.lista
              ? <SecoesOrdenaveis slug={slug} secoes={secoes.lista} />
              : <p className="text-sm text-destructive">Não consegui ler as seções: {secoes.erro}</p>}
          </section>
          <Separator />
        </>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Tipos de conteúdo</h2>
            <p className="text-sm text-muted-foreground">O que o cliente cadastra no /tb-admin. A ordem daqui é a do menu do painel, não a do site.</p>
          </div>
          <EditorTipo slug={slug} />
        </div>
        <TiposOrdenaveis slug={slug} tipos={json.tipos} />
      </section>

      <Separator />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Páginas</h2>
            <p className="text-sm text-muted-foreground">Rotas do tema (tema/rotas.php).</p>
          </div>
          <NovaPagina slug={slug} />
        </div>
        <div className="divide-y rounded-xl border text-sm">
          {rotasLista.map((r) => (
            <div key={r.caminho} className="flex items-center justify-between px-4 py-2.5">
              <code>{r.caminho}</code>
              <span className="text-muted-foreground">tema/{r.arquivo}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function EditorTipo({ slug, id, tipo }: { slug: string; id?: string; tipo?: Tipo }) {
  const router = useRouter()
  const salvar = useServerFn(salvarTipo)
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState(tipo?.nome ?? "")
  const [singular, setSingular] = useState(tipo?.singular ?? "")
  const [pagina, setPagina] = useState(tipo?.pagina ?? false)
  const [rota, setRota] = useState(tipo?.rota ?? "")
  const [campos, setCampos] = useState<Campo[]>(tipo?.campos ?? [])
  const [enviando, setEnviando] = useState(false)
  const idFinal = id ?? slugify(nome).replaceAll("-", "_")

  // Reabre com o que está salvo: edição cancelada não pode parecer gravada
  function abrir(v: boolean) {
    if (v) {
      setNome(tipo?.nome ?? "")
      setSingular(tipo?.singular ?? "")
      setPagina(tipo?.pagina ?? false)
      setRota(tipo?.rota ?? "")
      setCampos(tipo?.campos ?? [])
    }
    setAberto(v)
  }

  function mudarCampo(i: number, novo: Partial<Campo>) {
    setCampos((cs) => cs.map((c, j) => (j === i ? { ...c, ...novo } : c)))
  }

  async function enviar(e: FormEvent, apagar = false) {
    e.preventDefault()
    setEnviando(true)
    try {
      await salvar({
        data: {
          slug, id: idFinal, apagar,
          tipo: {
            nome, singular: singular || undefined, pagina, icone: tipo?.icone,
            rota: pagina ? rota || "/" + slugify(nome) + "/{slug}" : undefined,
            campos: campos.map((c) => ({
              ...c,
              rotulo: c.rotulo || undefined,
              opcoes: c.tipo === "opcao" ? (c.opcoes ?? []).filter(Boolean) : undefined,
            })) as never,
          },
        },
      })
      toast.success(apagar ? "Tipo removido." : "Tipo salvo.")
      setAberto(false)
      router.invalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={abrir}>
      <DialogTrigger render={id ? <Button variant="ghost" size="icon-sm" aria-label="Editar tipo" /> : <Button variant="outline" />}>
        {id ? <PencilIcon /> : <><PlusIcon /> Novo tipo</>}
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{id ? "Editar tipo" : "Novo tipo de conteúdo"}</DialogTitle>
          <DialogDescription>O título já existe em todo tipo. Adicione os outros campos.</DialogDescription>
        </DialogHeader>
        <form id={"tipo-" + (id ?? "novo")} onSubmit={enviar} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2"><Label>Nome (plural)</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Produtos" required /></div>
            <div className="space-y-2"><Label>Singular</Label><Input value={singular} onChange={(e) => setSingular(e.target.value)} placeholder="Produto" /></div>
          </div>
          <div className="flex items-center justify-between rounded-lg border p-3">
            <div><Label>Cada item vira uma página</Label><p className="text-xs text-muted-foreground">Ganha endereço próprio, SEO e entra no sitemap.</p></div>
            <Switch checked={pagina} onCheckedChange={setPagina} />
          </div>
          {pagina && (
            <div className="space-y-2">
              <Label>Endereço</Label>
              <Input value={rota} onChange={(e) => setRota(e.target.value)} placeholder={"/" + (slugify(nome) || "produtos") + "/{slug}"} />
              <p className="text-xs text-muted-foreground">O tema precisa de um template para essa rota.</p>
            </div>
          )}
          <Separator />
          <div className="space-y-3">
            {campos.map((c, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_150px_auto_auto] items-end gap-2">
                <div className="space-y-1"><Label className="text-xs">Rótulo</Label><Input value={c.rotulo ?? ""} onChange={(e) => mudarCampo(i, { rotulo: e.target.value, ...(c.nome ? {} : {}) })} placeholder="Preço" /></div>
                <div className="space-y-1"><Label className="text-xs">Nome interno</Label><Input value={c.nome} onChange={(e) => mudarCampo(i, { nome: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_") })} placeholder="preco" required /></div>
                <div className="space-y-1">
                  <Label className="text-xs">Tipo</Label>
                  <Select value={c.tipo} onValueChange={(v) => mudarCampo(i, { tipo: String(v) })}>
                    <SelectTrigger className="w-full"><SelectValue>{(v: string) => TIPOS_CAMPO[v] ?? v}</SelectValue></SelectTrigger>
                    <SelectContent>{Object.entries(TIPOS_CAMPO).map(([v, r]) => <SelectItem key={v} value={v}>{r}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="flex h-8 items-center gap-1.5" title="Obrigatório"><Switch checked={!!c.obrigatorio} onCheckedChange={(v) => mudarCampo(i, { obrigatorio: v })} /><span className="text-xs">obrig.</span></div>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setCampos((cs) => cs.filter((_, j) => j !== i))} aria-label="Remover campo"><XIcon /></Button>
                {c.tipo === "opcao" && (
                  <Input className="col-span-5" value={(c.opcoes ?? []).join(", ")} onChange={(e) => mudarCampo(i, { opcoes: e.target.value.split(",").map((s) => s.trim()) })} placeholder="Opções separadas por vírgula" />
                )}
              </div>
            ))}
            <Button type="button" variant="outline" size="sm" onClick={() => setCampos((cs) => [...cs, { nome: "", tipo: "texto" }])}><PlusIcon /> Campo</Button>
          </div>
        </form>
        <DialogFooter className="sm:justify-between">
          {id ? (
            <Button type="button" variant="ghost" className="text-destructive" disabled={enviando}
              onClick={(e) => { if (confirm("Remover o tipo? O conteúdo já cadastrado fica no banco, mas some do painel.")) enviar(e as unknown as FormEvent, true) }}>
              <Trash2Icon /> Remover
            </Button>
          ) : <span />}
          <Button type="submit" form={"tipo-" + (id ?? "novo")} disabled={enviando || !idFinal}>{enviando ? "Salvando…" : "Salvar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function NovaPagina({ slug }: { slug: string }) {
  const router = useRouter()
  const criar = useServerFn(criarPagina)
  const [aberto, setAberto] = useState(false)
  const [modo, setModo] = useState<"conteudo" | "especial">("conteudo")
  const [titulo, setTitulo] = useState("")
  const [caminho, setCaminho] = useState("")
  const [enviando, setEnviando] = useState(false)
  const caminhoFinal = caminho || "/" + slugify(titulo)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      const r = await criar({ data: { slug, modo, titulo, caminho: caminhoFinal } })
      toast.success("arquivo" in r && r.arquivo ? "Criado: " + r.arquivo : (r as { aviso?: string }).aviso ?? "Pronto.", { duration: 8000 })
      setAberto(false)
      router.invalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger render={<Button variant="outline" />}><PlusIcon /> Nova página</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova página</DialogTitle>
          <DialogDescription>Escolha se o cliente edita pelo /tb-admin ou se você desenha no código.</DialogDescription>
        </DialogHeader>
        <form id="nova-pagina" onSubmit={enviar} className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["conteudo", "especial"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setModo(m)}
                className={"rounded-lg border p-3 text-left text-sm transition-colors " + (modo === m ? "border-foreground bg-accent" : "hover:bg-accent/50")}>
                <strong className="block">{m === "conteudo" ? "De conteúdo" : "Especial"}</strong>
                <span className="text-muted-foreground">{m === "conteudo" ? "Sobre, Serviços… o cliente edita texto e imagens." : "Layout próprio: cria o arquivo no tema."}</span>
              </button>
            ))}
          </div>
          <div className="space-y-2"><Label>Título</Label><Input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Sobre" required /></div>
          <div className="space-y-2"><Label>Endereço</Label><Input value={caminho} onChange={(e) => setCaminho(e.target.value)} placeholder={caminhoFinal} /></div>
        </form>
        <DialogFooter><Button type="submit" form="nova-pagina" disabled={enviando}>{enviando ? "Criando…" : "Criar"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Lista que salva sozinha ao soltar: mostra a ordem nova na hora e volta atrás se a gravação falhar. */
function useListaSalva<T>(doServidor: T[], gravar: (nova: T[]) => Promise<unknown>, aviso: string) {
  const router = useRouter()
  const [lista, setLista] = useState(doServidor)
  const chave = JSON.stringify(doServidor)
  useEffect(() => setLista(doServidor), [chave])

  async function aplicar(nova: T[]) {
    const antes = lista
    setLista(nova)
    try {
      await gravar(nova)
      toast.success(aviso, { id: "ordem" })
      await router.invalidate()
    } catch (e) {
      setLista(antes)
      toast.error(e instanceof Error ? e.message : "Não foi possível salvar.", { id: "ordem" })
    }
  }
  return [lista, aplicar] as const
}

/** Seções da página inicial: a ordem daqui é a ordem do site. */
function SecoesOrdenaveis({ slug, secoes }: { slug: string; secoes: Secao[] }) {
  const ordenar = useServerFn(ordenarSecoes)
  const [lista, aplicar] = useListaSalva(
    secoes,
    (nova) => ordenar({ data: { slug, ordem: nova.map(({ id, oculto }) => ({ id, oculto })) } }),
    "Salvo. O site já está assim.",
  )
  return (
    <ListaOrdenavel ids={lista.map((s) => s.id)} onOrdenar={(ids) => aplicar(ids.map((id) => lista.find((s) => s.id === id)!))}>
      {lista.map((s, n) => (
        <ItemOrdenavel key={s.id} id={s.id} nome={s.nome}>
          <Numero n={n + 1} />
          <span className={"shrink-0 font-medium " + (s.oculto ? "text-muted-foreground line-through" : "")}>{s.nome}</span>
          <span className="ml-2 min-w-0 flex-1 truncate text-muted-foreground">{s.titulo !== s.nome && s.titulo}</span>
          <Button
            variant="ghost" size="icon-sm" className="mr-1.5"
            onClick={() => aplicar(lista.map((x) => (x.id === s.id ? { ...x, oculto: !x.oculto } : x)))}
            aria-label={(s.oculto ? "Mostrar " : "Ocultar ") + s.nome} title={s.oculto ? "Mostrar no site" : "Ocultar do site"}
          >
            {s.oculto ? <EyeOffIcon /> : <EyeIcon />}
          </Button>
        </ItemOrdenavel>
      ))}
    </ListaOrdenavel>
  )
}

/** Tipos de conteúdo: a ordem daqui é só a do menu do /tb-admin. */
function TiposOrdenaveis({ slug, tipos }: { slug: string; tipos: Record<string, Tipo> }) {
  const ordenar = useServerFn(ordenarTipos)
  const [ordem, aplicar] = useListaSalva(
    Object.keys(tipos),
    (nova) => ordenar({ data: { slug, ordem: nova } }),
    "Salvo. É a ordem do menu do /tb-admin.",
  )
  return (
    <ListaOrdenavel ids={ordem} onOrdenar={aplicar}>
      {ordem.filter((id) => tipos[id]).map((id, n) => {
        const t = tipos[id]
        return (
          <ItemOrdenavel key={id} id={id} nome={t.nome}>
            <Numero n={n + 1} />
            <span className="truncate font-medium">{t.nome}</span>
            {t.pagina && <Badge variant="secondary" className="ml-1">página</Badge>}
            <span className="ml-auto shrink-0 pr-1 text-muted-foreground">{t.campos.length} {t.campos.length === 1 ? "campo" : "campos"}{t.rota ? " · " + t.rota : ""}</span>
            <span className="mr-1.5"><EditorTipo slug={slug} id={id} tipo={t} /></span>
          </ItemOrdenavel>
        )
      })}
    </ListaOrdenavel>
  )
}

function Numero({ n }: { n: number }) {
  return <span className="w-6 shrink-0 pr-1 text-right text-muted-foreground tabular-nums">{n}</span>
}
