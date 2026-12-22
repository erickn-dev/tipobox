import { useState } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ArchiveRestoreIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, type Arquivado } from "@/lib/api"
import { qArquivo } from "@/lib/consultas"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { IconeTipo } from "@/components/icone-tipo"

export const Route = createFileRoute("/_app/arquivo")({ component: Arquivo })

function Arquivo() {
  const { data, isLoading, isError } = useQuery(qArquivo)
  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-semibold">Arquivo</h1>
      <p className="mt-1 mb-6 text-sm text-muted-foreground">O que você apaga fica guardado aqui, fora do site, até você restaurar ou apagar de vez.</p>
      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14" />)}</div>
      ) : isError ? (
        <p className="text-sm text-destructive">Não foi possível abrir o arquivo. Recarregue a página.</p>
      ) : !data?.arquivo.length ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">Nada arquivado.</div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {data.arquivo.map((a) => <Linha key={a.id} a={a} />)}
        </ul>
      )}
    </div>
  )
}

function Linha({ a }: { a: Arquivado }) {
  const qc = useQueryClient()
  const [ocupado, setOcupado] = useState(false)

  async function fazer(acao: () => Promise<unknown>, aviso: string) {
    setOcupado(true)
    try {
      await acao()
      toast.success(aviso)
      qc.removeQueries({ queryKey: ["itens"] })
      qc.removeQueries({ queryKey: ["item"] })
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setOcupado(false)
      qc.invalidateQueries({ queryKey: ["arquivo"] })
    }
  }

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <IconeTipo nome={a.icone ?? undefined} className="size-4 shrink-0 text-muted-foreground" />
      <div className="mr-auto min-w-0">
        <p className="truncate font-medium">{a.titulo}</p>
        <p className="truncate text-xs text-muted-foreground">{a.onde} · {new Date(a.arquivado_em).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}</p>
      </div>
      <Button variant="outline" size="sm" disabled={ocupado} onClick={() => fazer(() => api.restaurar(a.id), "Restaurado. Já voltou para o lugar dele.")}>
        <ArchiveRestoreIcon /> Restaurar
      </Button>
      <AlertDialog>
        <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" disabled={ocupado} className="text-muted-foreground hover:text-destructive" aria-label={"Apagar de vez " + a.titulo} title="Apagar de vez" />}>
          <Trash2Icon />
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar “{a.titulo}” de vez?</AlertDialogTitle>
            <AlertDialogDescription>Some do Arquivo e não dá para recuperar.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={() => fazer(() => api.apagarDeVez(a.id), "Apagado de vez.")}>Apagar de vez</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  )
}
