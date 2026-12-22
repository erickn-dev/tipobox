import { Fragment, useEffect, useRef, useState } from "react"
import { Link, createFileRoute, redirect, useBlocker } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArchiveRestoreIcon, ArrowLeftIcon, ChevronRightIcon, ExternalLinkIcon, EyeIcon, EyeOffIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, ErroApi, type Bloco, type Campo, type DefBloco, type ItemLista, type RascunhoPagina, type Unico } from "@/lib/api"
import { qSessao, qSite } from "@/lib/consultas"
import { urlSite } from "@/lib/url-site"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { CampoForm } from "@/components/campo-form"
import { Carregando } from "@/components/carregando"
import { IconeTipo } from "@/components/icone-tipo"
import { ItemOrdenavel, ListaOrdenavel } from "@/components/ordenavel"
import { PreviaPagina } from "@/components/previa-pagina"

export const Route = createFileRoute("/pagina/$id")({
  beforeLoad: async ({ context }) => {
    const s = await context.queryClient.ensureQueryData(qSessao)
    if (!s.logado) throw redirect({ to: "/login" })
  },
  // Sempre do servidor: abrir o editor com uma versão antiga faria o "Publicar" ser recusado
  loader: async ({ context, params }) => {
    const [pagina] = await Promise.all([api.pagina(params.id), context.queryClient.ensureQueryData(qSite)])
    return pagina
  },
  gcTime: 0,
  pendingComponent: () => <Carregando texto="Abrindo a página…" telaCheia />,
  component: Editor,
})

function Editor() {
  const inicial = Route.useLoaderData()
  const { data: site } = useQuery(qSite)
  const qc = useQueryClient()
  const { pagina, catalogo } = inicial
  const [base, setBase] = useState(inicial)
  const [rascunho, setRascunho] = useState<RascunhoPagina>({ blocos: inicial.blocos, unicos: inicial.unicos, ordens: {} })
  const [mudou, setMudou] = useState(false)
  const [publicando, setPublicando] = useState(false)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [sel, setSel] = useState<string | null>(null)
  const [html, setHtml] = useState<string | null>(null)

  const def = (b: Bloco) => catalogo.find((c) => c.tipo === b.tipo)!
  const aberto = rascunho.blocos.find((b) => b.id === sel)

  // Arquivadas: as já guardadas no site e as que saíram agora (só vão para o arquivo ao publicar)
  const arquivadas = [
    ...base.blocos.map((bloco, posicao) => ({ bloco, posicao })),
    ...base.arquivadas,
  ].filter(({ bloco }) => !rascunho.blocos.some((b) => b.id === bloco.id || (b.tipo === bloco.tipo && def(b).unico)))

  const mudar = (f: (r: RascunhoPagina) => RascunhoPagina) => { setRascunho(f); setMudou(true) }
  const mudarBlocos = (f: (b: Bloco[]) => Bloco[]) => mudar((r) => ({ ...r, blocos: f(r.blocos) }))

  // Prévia: espera parar de digitar e ignora resposta atrasada
  const pedido = useRef(0)
  useEffect(() => {
    const n = ++pedido.current
    const t = setTimeout(() => {
      api.previaPagina(pagina.id, rascunho).then(
        (r) => { if (n === pedido.current) setHtml(r.html) },
        (e: Error) => { if (n === pedido.current) toast.error("A prévia falhou: " + e.message, { id: "previa" }) },
      )
    }, html === null ? 0 : 300)
    return () => clearTimeout(t)
  }, [rascunho])

  const saida = useBlocker({ shouldBlockFn: () => mudou, enableBeforeUnload: () => mudou, withResolver: true })

  async function publicar() {
    setPublicando(true)
    setErros({})
    try {
      const r = await api.publicarPagina(pagina.id, { blocos: rascunho.blocos, unicos: unicosMexidos(rascunho.unicos, base.unicos), ordens: rascunho.ordens, versao: base.versao })
      setBase(r)
      // O formulário completo (Topo do site etc.) edita os mesmos dados: não pode abrir com a cópia antiga
      qc.removeQueries({ queryKey: ["item"] })
      qc.removeQueries({ queryKey: ["itens"] })
      setRascunho({ blocos: r.blocos, unicos: r.unicos, ordens: {} })
      setMudou(false)
      toast.success("Publicado no site.")
    } catch (e) {
      if (!(e instanceof ErroApi)) { toast.error("Não foi possível publicar."); return }
      setErros(e.erros)
      toast.error(e.message)
      // Abre a primeira seção com erro
      const [grupo, chave, campo] = (Object.keys(e.erros)[0] ?? "").split(".")
      const alvo = grupo === "blocos" ? chave : rascunho.blocos.find((b) => def(b).conteudo.some((c) => c.tipo === chave && (!c.campos || c.campos.includes(campo))))?.id
      if (alvo) setSel(alvo)
    } finally {
      setPublicando(false)
    }
  }

  function adicionar(tipo: string) {
    const d = catalogo.find((c) => c.tipo === tipo)!
    const id = tipo + "-" + Date.now().toString(36)
    const campos = Object.fromEntries(d.campos.map((c) => [c.nome, (c as Campo & { padrao?: unknown }).padrao ?? null]))
    mudarBlocos((l) => [...l, { id, tipo, oculto: false, campos }])
    setSel(id)
  }

  function remover(b: Bloco) {
    const antes = rascunho.blocos
    mudarBlocos((l) => l.filter((x) => x.id !== b.id))
    setSel(null)
    toast("Seção arquivada.", { action: { label: "Desfazer", onClick: () => mudarBlocos((l) => {
      const nova = [...l]
      nova.splice(antes.findIndex((x) => x.id === b.id), 0, b)
      return nova
    }) } })
  }

  function restaurar(b: Bloco, posicao: number) {
    mudarBlocos((l) => [...l.slice(0, posicao), b, ...l.slice(posicao)])
    setSel(b.id)
    toast("Seção de volta. Publique para aparecer no site.")
  }

  return (
    <div className="flex h-svh flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
        <Button variant="ghost" size="icon" render={<Link to="/" />} aria-label="Voltar"><ArrowLeftIcon /></Button>
        <h1 className="mr-auto font-semibold">{pagina.nome}</h1>
        <Button variant="ghost" size="sm" render={<a href={urlSite(site?.site.url, pagina.rota)} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Ver site</Button>
        <Button size="sm" disabled={!mudou || publicando} onClick={publicar}>{publicando ? "Publicando…" : mudou ? "Publicar" : "Publicado"}</Button>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="w-full shrink-0 overflow-y-auto border-r p-4 md:w-[380px]">
          {aberto ? (
            <div className="space-y-5">
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon-sm" onClick={() => setSel(null)} aria-label="Voltar para as seções"><ArrowLeftIcon /></Button>
                <h2 className="mr-auto font-medium">{def(aberto).nome}</h2>
                {!def(aberto).unico && (
                  <Button variant="ghost" size="icon-sm" className="text-destructive" onClick={() => remover(aberto)} aria-label="Arquivar seção" title="Arquivar"><Trash2Icon /></Button>
                )}
              </div>
              <Campos
                key={aberto.id}
                bloco={aberto}
                def={def(aberto)}
                rascunho={rascunho}
                listas={base.listas ?? {}}
                erros={erros}
                onOrdem={(tipo, ids) => mudar((r) => ({ ...r, ordens: { ...r.ordens, [tipo]: ids } }))}
                onBloco={(nome, v) => mudarBlocos((l) => l.map((b) => (b.id === aberto.id ? { ...b, campos: { ...b.campos, [nome]: v } } : b)))}
                onUnico={(tipo, nome, v) => mudar((r) => {
                  const u = r.unicos[tipo]
                  return { ...r, unicos: { ...r.unicos, [tipo]: nome === "titulo" ? { ...u, titulo: String(v ?? "") } : { ...u, campos: { ...u.campos, [nome]: v } } } }
                })}
              />
            </div>
          ) : (
            <>
              <p className="mb-3 text-sm text-muted-foreground">De cima para baixo, como aparece no site. Arraste para mudar a ordem, clique para editar.</p>
              <ListaOrdenavel ids={rascunho.blocos.map((b) => b.id)} onOrdenar={(ids) => mudarBlocos((l) => ids.map((id) => l.find((b) => b.id === id)!))}>
                {rascunho.blocos.map((b) => (
                  <ItemOrdenavel key={b.id} id={b.id} nome={def(b).nome}>
                    <button type="button" onClick={() => setSel(b.id)} className={"flex h-11 min-w-0 flex-1 items-center gap-2 text-left " + (b.oculto ? "text-muted-foreground" : "")}>
                      <IconeTipo nome={def(b).icone} className="size-4 shrink-0 text-muted-foreground" />
                      <span className={"truncate " + (b.oculto ? "line-through" : "")}>{!def(b).unico && b.campos.titulo ? String(b.campos.titulo) : def(b).nome}</span>
                      <ChevronRightIcon className="ml-auto size-4 shrink-0 text-muted-foreground" />
                    </button>
                    <Button
                      variant="ghost" size="icon-sm" className="mr-1"
                      onClick={() => mudarBlocos((l) => l.map((x) => (x.id === b.id ? { ...x, oculto: !x.oculto } : x)))}
                      aria-label={(b.oculto ? "Mostrar " : "Ocultar ") + def(b).nome} title={b.oculto ? "Mostrar no site" : "Ocultar do site"}
                    >
                      {b.oculto ? <EyeOffIcon /> : <EyeIcon />}
                    </Button>
                  </ItemOrdenavel>
                ))}
              </ListaOrdenavel>
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="outline" className="mt-3 w-full" />}><PlusIcon /> Adicionar seção</DropdownMenuTrigger>
                <DropdownMenuContent>
                  {catalogo.filter((c) => !c.unico || !rascunho.blocos.some((b) => b.tipo === c.tipo)).map((c) => (
                    <DropdownMenuItem key={c.tipo} onClick={() => adicionar(c.tipo)}><IconeTipo nome={c.icone} /> {c.nome}</DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              {arquivadas.length > 0 && (
                <div className="mt-6">
                  <h2 className="mb-1 text-sm font-medium">Arquivadas</h2>
                  <p className="mb-2 text-xs text-muted-foreground">Fora do site, com os textos guardados.</p>
                  <ul className="divide-y rounded-lg border">
                    {arquivadas.map(({ bloco: b, posicao }) => (
                      <li key={b.id} className="flex h-11 items-center gap-2 pr-1 pl-3 text-sm text-muted-foreground">
                        <IconeTipo nome={def(b).icone} className="size-4 shrink-0" />
                        <span className="mr-auto truncate">{b.campos.titulo ? String(b.campos.titulo) : def(b).nome}</span>
                        <Button variant="ghost" size="sm" onClick={() => restaurar(b, posicao)}><ArchiveRestoreIcon /> Restaurar</Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </aside>
        <div className="hidden min-w-0 flex-1 md:block">
          <PreviaPagina html={html} selecionado={sel} onSelecionar={setSel} />
        </div>
      </div>

      <AlertDialog open={saida.status === "blocked"} onOpenChange={(v) => { if (!v) saida.reset?.() }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Sair sem publicar?</AlertDialogTitle>
            <AlertDialogDescription>O que você mudou nesta página ainda não foi para o site e vai se perder.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continuar editando</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => saida.proceed?.()}>Sair sem publicar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

/** Só o que foi editado: mudar a ordem não pode esbarrar num campo antigo que ninguém tocou. */
function unicosMexidos(atual: Record<string, Unico>, base: Record<string, Unico>) {
  return Object.fromEntries(Object.entries(atual).filter(([t, u]) => u !== base[t]))
}

interface PropsCampos {
  bloco: Bloco
  def: DefBloco
  rascunho: RascunhoPagina
  listas: Record<string, ItemLista[]>
  onOrdem: (tipo: string, ids: number[]) => void
  erros: Record<string, string>
  onBloco: (campo: string, v: unknown) => void
  onUnico: (tipo: string, campo: string, v: unknown) => void
}

function Campos({ bloco, def, rascunho, listas, erros, onBloco, onUnico, onOrdem }: PropsCampos) {
  const { data: site } = useQuery(qSite)
  return (
    <>
      {def.campos.map((c) => (
        <CampoForm key={c.nome} campo={c} valor={bloco.campos[c.nome]} erro={erros["blocos." + bloco.id + "." + c.nome]} onChange={(v) => onBloco(c.nome, v)} />
      ))}
      {def.conteudo.map((ct) => {
        const tipo = site?.tipos.find((t) => t.id === ct.tipo)
        if (!tipo) return null
        if (!ct.unico) {
          const itens = listas[ct.tipo] ?? []
          const ids = rascunho.ordens[ct.tipo] ?? itens.map((i) => i.id)
          return (
            <div key={ct.tipo} className="space-y-2">
              {tipo.ordem === "manual" && itens.length > 1 && (
                <>
                  <p className="text-sm font-medium">{tipo.nome}</p>
                  <ListaOrdenavel ids={ids.map(String)} onOrdenar={(l) => onOrdem(ct.tipo, l.map(Number))}>
                    {ids.map((id) => {
                      const i = itens.find((x) => x.id === id)!
                      return (
                        <ItemOrdenavel key={id} id={String(id)} nome={i.titulo}>
                          <Link to="/conteudo/$tipo/$id" params={{ tipo: ct.tipo, id: String(id) }} className={"flex h-10 min-w-0 flex-1 items-center gap-2 pr-3 " + (i.publicado ? "" : "text-muted-foreground")}>
                            <span className="truncate">{i.titulo}</span>
                            {i.publicado ? <ChevronRightIcon className="ml-auto size-4 shrink-0 text-muted-foreground" /> : <span className="ml-auto shrink-0 text-xs">Oculto</span>}
                          </Link>
                        </ItemOrdenavel>
                      )
                    })}
                  </ListaOrdenavel>
                </>
              )}
              <Button variant="outline" className="w-full justify-between" render={<Link to="/conteudo/$tipo" params={{ tipo: ct.tipo }} />}>
                <span className="flex items-center gap-2"><IconeTipo nome={tipo.icone} /> Editar {tipo.nome.toLowerCase()}</span> <ChevronRightIcon />
              </Button>
            </div>
          )
        }
        const u = rascunho.unicos[ct.tipo]
        const campos: Campo[] = [{ nome: "titulo", rotulo: "Título", tipo: "texto", obrigatorio: true }, ...tipo.campos]
        return (
          <Fragment key={ct.tipo}>
            {(ct.campos ? ct.campos.flatMap((n) => campos.find((c) => c.nome === n) ?? []) : campos).map((c) => (
              <CampoForm
                key={c.nome}
                campo={c}
                valor={c.nome === "titulo" ? u.titulo : u.campos[c.nome]}
                erro={erros["unicos." + ct.tipo + "." + c.nome]}
                onChange={(v) => onUnico(ct.tipo, c.nome, v)}
              />
            ))}
            <Button variant="outline" className="w-full justify-between" render={<Link to="/conteudo/$tipo" params={{ tipo: ct.tipo }} />}>
              <span className="flex items-center gap-2"><IconeTipo nome={tipo.icone} /> Abrir no formulário completo</span> <ChevronRightIcon />
            </Button>
          </Fragment>
        )
      })}
    </>
  )
}
