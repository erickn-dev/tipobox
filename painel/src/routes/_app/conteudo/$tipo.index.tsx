import { Link, createFileRoute, notFound, redirect } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, ErroApi, type Item } from "@/lib/api"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { qItens, qSite } from "@/lib/consultas"
import { avisarArquivado } from "@/lib/desfazer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ItemOrdenavel, ListaOrdenavel } from "@/components/ordenavel"

export const Route = createFileRoute("/_app/conteudo/$tipo/")({
  loader: async ({ context, params }) => {
    const site = await context.queryClient.ensureQueryData(qSite)
    const def = site.tipos.find((t) => t.id === params.tipo)
    if (!def) throw notFound()
    if (def.unico) {
      // Tipo de item único: vai direto para o formulário dele
      const { itens } = await context.queryClient.ensureQueryData(qItens(params.tipo))
      throw redirect({ to: "/conteudo/$tipo/$id", params: { tipo: params.tipo, id: itens[0] ? String(itens[0].id) : "novo" }, replace: true })
    }
    context.queryClient.prefetchQuery(qItens(params.tipo))
  },
  component: Lista,
})

function Lista() {
  const { tipo } = Route.useParams()
  const { data: site } = useQuery(qSite)
  const def = site?.tipos.find((t) => t.id === tipo)
  const { data, isLoading } = useQuery(qItens(tipo))
  const imagem = def?.campos.find((c) => c.tipo === "imagem")
  const qc = useQueryClient()
  const manual = def?.ordem === "manual"
  const ajudaOrdem = manual
    ? "Nesta ordem no site. Arraste para mudar."
    : def?.ordem === "recentes" ? "Os mais recentes aparecem primeiro no site." : def?.ordem_ajuda ?? "A ordem no site é automática."

  // Mostra a ordem nova na hora; se não gravar, volta a do servidor
  async function ordenar(ids: string[]) {
    const chave = qItens(tipo).queryKey
    await qc.cancelQueries({ queryKey: chave })
    qc.setQueryData(chave, (d) => d && { ...d, itens: ids.map((id) => d.itens.find((i) => String(i.id) === id)!) })
    try {
      await api.ordenar(tipo, ids.map(Number))
      toast.success("Ordem salva. O site já está assim.", { id: "ordem" })
    } catch (e) {
      toast.error(e instanceof ErroApi ? e.message : "Não foi possível salvar a ordem.", { id: "ordem" })
      qc.invalidateQueries({ queryKey: chave })
    }
  }

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{def?.nome}</h1>
        <Button render={<Link to="/conteudo/$tipo/$id" params={{ tipo, id: "novo" }} />}>
          <PlusIcon /> Adicionar {def?.singular?.toLowerCase() ?? "item"}
        </Button>
      </div>
      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</div>
      ) : !data?.itens.length ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
          Nada cadastrado ainda. Clique em “Adicionar” para começar.
        </div>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{ajudaOrdem}</p>
          {manual ? (
            <ListaOrdenavel ids={data.itens.map((i) => String(i.id))} onOrdenar={ordenar}>
              {data.itens.map((i) => <ItemOrdenavel key={i.id} id={String(i.id)} nome={i.titulo}><Linha item={i} imagem={imagem?.nome} /></ItemOrdenavel>)}
            </ListaOrdenavel>
          ) : (
            <div className="space-y-2">
              {data.itens.map((i) => <div key={i.id} className="flex items-center gap-1 rounded-lg border bg-card pl-3 text-sm"><Linha item={i} imagem={imagem?.nome} /></div>)}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function Linha({ item, imagem }: { item: Item; imagem?: string }) {
  const foto = imagem ? item.campos[imagem] : null
  return (
    <>
      <Link to="/conteudo/$tipo/$id" params={{ tipo: item.tipo, id: String(item.id) }} className="flex h-12 min-w-0 flex-1 items-center gap-3 font-medium">
        {typeof foto === "string" && <img src={foto} alt="" className="h-9 w-14 shrink-0 rounded object-cover" />}
        <span className={"truncate " + (item.publicado ? "" : "text-muted-foreground")}>{item.titulo}</span>
        {!item.publicado && <Badge variant="secondary">Oculto</Badge>}
        <span className="ml-auto hidden shrink-0 pr-2 font-normal text-muted-foreground tabular-nums sm:block" title="Última alteração">{new Date(item.atualizado_em).toLocaleDateString("pt-BR")}</span>
      </Link>
      <div className="flex shrink-0 gap-1 pr-1.5">
        <Button size="icon-sm" variant="ghost" aria-label={"Editar " + item.titulo} title="Editar" render={<Link to="/conteudo/$tipo/$id" params={{ tipo: item.tipo, id: String(item.id) }} />}><PencilIcon /></Button>
        <BotaoApagar item={item} />
      </div>
    </>
  )
}

function BotaoApagar({ item }: { item: Item }) {
  const qc = useQueryClient()
  async function apagar() {
    try {
      await api.apagar(item.id)
      avisarArquivado(qc, item.id, item.tipo)
      qc.invalidateQueries({ queryKey: ["itens", item.tipo] })
    } catch {
      toast.error("Não foi possível apagar.")
    }
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={"Apagar " + item.titulo} title="Apagar" />}>
        <Trash2Icon />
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
  )
}
