import { useAtualizacao } from "@/lib/atualizacao"

/** Barra com o andamento da atualização, ou o erro. Some quando não há o que mostrar. */
export function BarraAtualizacao() {
  const { andando, pct, etapa, erro } = useAtualizacao()
  if (erro) return <p role="alert" className="text-sm text-destructive">{erro}</p>
  if (!andando) return null
  return (
    <div>
      <div className="mb-2 flex justify-between text-sm">
        <span aria-live="polite">{etapa}…</span>
        <span className="text-muted-foreground tabular-nums">{pct}%</span>
      </div>
      <div role="progressbar" aria-label="Atualização" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} className="h-2 overflow-hidden rounded-full bg-muted">
        <div className="h-full origin-left rounded-full bg-primary transition-transform duration-700 ease-out" style={{ transform: `scaleX(${pct / 100})` }} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Não feche esta página. Ela recarrega sozinha no fim.</p>
    </div>
  )
}
