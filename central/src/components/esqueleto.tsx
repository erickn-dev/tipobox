import { Skeleton } from "@/components/ui/skeleton"

/** Linhas de uma lista ou tabela enquanto os dados não chegam. */
export function EsqueletoLinhas({ linhas = 4, className = "h-14" }: { linhas?: number; className?: string }) {
  return (
    <div role="status" aria-label="Carregando" className="space-y-2">
      {Array.from({ length: linhas }, (_, i) => <Skeleton key={i} className={className} />)}
    </div>
  )
}

/** Tela com título e lista, enquanto a rota carrega. */
export function EsqueletoTela() {
  return (
    <div className="mx-auto max-w-5xl p-8">
      <Skeleton className="mb-3 h-8 w-48" />
      <Skeleton className="mb-6 h-5 w-80 max-w-full" />
      <EsqueletoLinhas />
    </div>
  )
}
