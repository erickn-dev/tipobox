import { useState, type FormEvent } from "react"
import { Link, createFileRoute, useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { CheckIcon, ExternalLinkIcon, ExpandIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"
import { criarSite, listarModelos, listarSites } from "@/lib/api"
import type { SiteEntregue } from "@/lib/sites.server"
import { slugify } from "@/lib/slug"
import { SitePronto } from "@/components/entrega"
import { Progresso, useTarefa } from "@/components/progresso"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { BotaoNoAr } from "@/components/botao-no-ar"
import { TrazerGithub } from "@/components/trazer-github"
import { ImportarSite } from "@/components/importar-site"
import { ApagarSite } from "@/components/apagar-site"
import { useQuery } from "@tanstack/react-query"
import { registrarSite, sitesDb } from "@/lib/sites-db"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export const Route = createFileRoute("/_app/")({
  loader: () => listarSites(),
  component: Sites,
})

function Sites() {
  const sites = Route.useLoaderData()
  const { data: db } = useQuery({ queryKey: ["sites-db"], queryFn: sitesDb })
  const dominio = (slug: string) => db?.find((d) => d.slug === slug)?.dominio ?? null
  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Desenvolvimento</h1>
          <p className="text-muted-foreground">Sites neste computador. Todo site novo nasce de um modelo, já com conteúdo de exemplo.</p>
        </div>
        <div className="flex gap-2">
          <TrazerGithub />
          <ImportarSite />
          <NovoSite />
        </div>
      </div>
      {sites.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">Nenhum site local. Crie o primeiro em "Novo site".</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {sites.map((s) => (
            <Card key={s.slug} className="transition-colors hover:bg-accent/40">
              <CardHeader>
                <CardTitle className="flex items-center justify-between gap-2">
                  <Link to="/sites/$slug" params={{ slug: s.slug }} className="hover:underline">{s.nome}</Link>
                  <a href={s.url} target="_blank" rel="noopener" className="text-muted-foreground hover:text-foreground" aria-label="Abrir site">
                    <ExternalLinkIcon className="size-4" />
                  </a>
                </CardTitle>
                <CardDescription>{s.slug} · {s.tipos} tipos de conteúdo</CardDescription>
              </CardHeader>
              <CardFooter className="justify-between gap-2">
                <span className="flex items-center gap-2 text-xs text-muted-foreground">
                  {s.url}
                  {dominio(s.slug) && <Badge variant="outline">em produção</Badge>}
                </span>
                <span className="flex items-center gap-1">
                  {s.local && <BotaoNoAr slug={s.slug} noAr={s.noAr} />}
                  <ApagarSite slug={s.slug} temProducao={!!dominio(s.slug)} />
                </span>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function NovoSite() {
  const router = useRouter()
  const criar = useServerFn(criarSite)
  const { andamento, rodar } = useTarefa("criar")
  const modelosFn = useServerFn(listarModelos)
  const [aberto, setAberto] = useState(false)
  const { data: modelos } = useQuery({ queryKey: ["modelos"], queryFn: () => modelosFn(), enabled: aberto, staleTime: 60_000 })
  const [modelo, setModelo] = useState("saas")
  const [ampliado, setAmpliado] = useState<{ nome: string; src: string } | null>(null)
  const [nome, setNome] = useState("")
  const [slug, setSlug] = useState("")
  const [porta, setPorta] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [pronto, setPronto] = useState<SiteEntregue | null>(null)
  const slugAuto = slugify(nome)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    try {
      const r = await rodar((tarefa) => criar({ data: { nome, slug: slug || slugAuto, porta: Number(porta) || undefined, modelo, tarefa } }))
      // Registra o site no Supabase da central (o domínio de produção entra depois, na página do site)
      await registrarSite(slug || slugAuto, nome, null).catch((e: Error) => toast.warning("Site criado, mas não foi registrado no Supabase: " + e.message))
      setPronto(r)
      setNome("")
      setSlug("")
      setPorta("")
      router.invalidate()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => { if (enviando) return; setAberto(v); if (!v) setPronto(null) }}>
      <DialogTrigger render={<Button />}><PlusIcon /> Novo site</DialogTrigger>
      <DialogContent className={"max-h-[92svh] overflow-y-auto " + (pronto || andamento ? "sm:max-w-lg" : "sm:max-w-4xl")}>
        <DialogHeader>
          <DialogTitle>{pronto ? "Site criado" : "Novo site"}</DialogTitle>
          <DialogDescription>{pronto ? "Agora é trocar o conteúdo de exemplo pelo do cliente." : andamento ? nome : "O site já nasce com um conteúdo de exemplo para você trocar."}</DialogDescription>
        </DialogHeader>
        {pronto ? (
          <SitePronto r={pronto} />
        ) : andamento ? <Progresso tipo="criar" andamento={andamento} /> : (
          <form id="novo-site" onSubmit={enviar} className="space-y-5">
            <div className="space-y-2">
              <Label>Modelo</Label>
              <div className="grid gap-3 sm:grid-cols-3" role="radiogroup">
                {(modelos ?? []).map((m) => (
                  <div key={m.id} role="radio" aria-checked={modelo === m.id} tabIndex={0}
                    onClick={() => setModelo(m.id)} onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); setModelo(m.id) } }}
                    className={"group relative cursor-pointer overflow-hidden rounded-xl border text-left transition " + (modelo === m.id ? "border-primary ring-2 ring-primary/30" : "hover:border-foreground/30")}>
                    <div className="relative aspect-[16/10] overflow-hidden bg-muted">
                      {m.preview ? <img src={m.preview} alt={"Preview do modelo " + m.nome} className="size-full object-cover object-top transition duration-500 group-hover:scale-[1.03]" /> : <div className="grid size-full place-items-center text-xs text-muted-foreground">sem preview</div>}
                      {m.inteira && (
                        <button type="button" onClick={(e) => { e.stopPropagation(); setAmpliado({ nome: m.nome, src: m.inteira! }) }}
                          className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs font-medium shadow-sm opacity-0 transition group-hover:opacity-100 focus:opacity-100">
                          <ExpandIcon className="size-3" /> Ver página
                        </button>
                      )}
                      {modelo === m.id && <span className="absolute top-2 left-2 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground"><CheckIcon className="size-4" /></span>}
                    </div>
                    <div className="space-y-1 p-3">
                      <div className="text-sm font-medium">{m.nome}</div>
                      <p className="line-clamp-3 text-xs text-muted-foreground">{m.descricao}</p>
                    </div>
                  </div>
                ))}
                {!modelos && [0, 1, 2].map((i) => <div key={i} className="aspect-[16/14] animate-pulse rounded-xl bg-muted" />)}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="nome">Nome do site</Label>
              <Input id="nome" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} autoFocus />
            </div>
            <div className="grid grid-cols-[1fr_120px] gap-3">
              <div className="space-y-2">
                <Label htmlFor="slug">Pasta (slug)</Label>
                <Input id="slug" value={slug} placeholder={slugAuto || "meu-cliente"} onChange={(e) => setSlug(e.target.value)} pattern="[a-z0-9][a-z0-9-]{1,40}" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="porta">Porta local</Label>
                <Input id="porta" value={porta} placeholder="automática" onChange={(e) => setPorta(e.target.value)} inputMode="numeric" />
              </div>
            </div>
          </form>
        )}
        <DialogFooter>
          {pronto ? (
            <Button variant="outline" onClick={() => { setAberto(false); setPronto(null) }}>Fechar</Button>
          ) : (
            <Button type="submit" form="novo-site" disabled={enviando}>{enviando ? "Criando…" : "Criar site"}</Button>
          )}
        </DialogFooter>
      </DialogContent>
      <Dialog open={!!ampliado} onOpenChange={(v) => { if (!v) setAmpliado(null) }}>
        <DialogContent className="max-h-[92svh] overflow-y-auto p-0 sm:max-w-5xl">
          <DialogHeader className="sticky top-0 z-10 border-b bg-background p-4">
            <DialogTitle>Modelo {ampliado?.nome}</DialogTitle>
            <DialogDescription>Página inicial com o conteúdo de exemplo.</DialogDescription>
          </DialogHeader>
          {ampliado && <img src={ampliado.src} alt={"Página inteira do modelo " + ampliado.nome} className="w-full" />}
        </DialogContent>
      </Dialog>
    </Dialog>
  )
}
