import { Link, createFileRoute, notFound, redirect, useNavigate } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, type Item } from "@/lib/api"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { qItens, qSite } from "@/lib/consultas"
import { avisarArquivado } from "@/lib/desfazer"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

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
  const navigate = useNavigate()
  const abrir = (id: number) => navigate({ to: "/conteudo/$tipo/$id", params: { tipo, id: String(id) } })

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
          Nada cadastrado ainda. Clique em “Novo” para começar.
        </div>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                {imagem && <TableHead className="w-20" />}
                <TableHead>Título</TableHead>
                <TableHead className="w-32">Situação</TableHead>
                <TableHead className="w-44">Atualizado</TableHead>
                <TableHead className="w-24"><span className="sr-only">Ações</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.itens.map((i) => (
                <TableRow key={i.id} className="cursor-pointer" onClick={() => abrir(i.id)}>
                  {imagem && (
                    <TableCell>
                      {typeof i.campos[imagem.nome] === "string" && (
                        <img src={i.campos[imagem.nome] as string} alt="" className="h-10 w-16 rounded object-cover" />
                      )}
                    </TableCell>
                  )}
                  <TableCell className="font-medium">
                    <Link to="/conteudo/$tipo/$id" params={{ tipo, id: String(i.id) }} className="hover:underline" onClick={(e) => e.stopPropagation()}>
                      {i.titulo}
                    </Link>
                  </TableCell>
                  <TableCell>
                    {i.publicado ? <Badge>Publicado</Badge> : <Badge variant="secondary">Oculto</Badge>}
                  </TableCell>
                  <TableCell className="text-muted-foreground">{new Date(i.atualizado_em).toLocaleString("pt-BR")}</TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" aria-label={"Editar " + i.titulo} title="Editar" render={<Link to="/conteudo/$tipo/$id" params={{ tipo, id: String(i.id) }} />}>
                        <PencilIcon />
                      </Button>
                      <BotaoApagar item={i} />
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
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
