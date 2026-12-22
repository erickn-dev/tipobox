import { useState } from "react"
import { useServerFn } from "@tanstack/react-start"
import { CheckCircle2Icon, CircleIcon } from "lucide-react"
import { verTarefa } from "@/lib/api"
import { ETAPAS, type Andamento, type TipoTarefa } from "@/lib/etapas"
import { Giro } from "@/components/giro"

/** Roda uma ação demorada acompanhando as etapas. "andamento" é null quando não há nada rodando. */
export function useTarefa(tipo: TipoTarefa) {
  const ver = useServerFn(verTarefa)
  const [andamento, setAndamento] = useState<Andamento | null>(null)

  async function rodar<T>(fazer: (tarefa: string) => Promise<T>): Promise<T> {
    const id = crypto.randomUUID()
    let rodando = true
    setAndamento({ atual: ETAPAS[tipo][0][0], pct: null, detalhe: null })
    void (async () => {
      while (rodando) {
        await new Promise((r) => setTimeout(r, 300))
        const a = rodando ? await ver({ data: { id } }).catch(() => null) : null
        if (rodando && a) setAndamento(a)
      }
    })()
    try {
      return await fazer(id)
    } finally {
      rodando = false
      setAndamento(null)
    }
  }
  return { andamento, rodar }
}

export function Barra({ pct, rotulo }: { pct: number; rotulo: string }) {
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div className="h-full origin-left rounded-full bg-primary transition-transform duration-300 ease-out" style={{ transform: "scaleX(" + pct / 100 + ")" }} />
    </div>
  )
}

/** Barra e lista de etapas. A barra anda por etapa concluída e, quando dá para medir, dentro da etapa. */
export function Progresso({ tipo, andamento }: { tipo: TipoTarefa; andamento: Andamento }) {
  const etapas = ETAPAS[tipo]
  const n = Math.max(0, etapas.findIndex(([id]) => id === andamento.atual))
  return (
    <div className="space-y-4 py-2">
      <div className="space-y-2">
        <p className="flex justify-between gap-4 text-sm"><span aria-live="polite">{etapas[n][1]}</span><span className="text-muted-foreground tabular-nums">{n + 1} de {etapas.length}</span></p>
        <Barra rotulo="Progresso" pct={((n + (andamento.pct ?? 0) / 100) / etapas.length) * 100} />
      </div>
      <ol className="space-y-2 text-sm">
        {etapas.map(([id, nome], i) => (
          <li key={id} className={"flex items-center gap-2 " + (i > n ? "text-muted-foreground" : "")}>
            {i < n ? <CheckCircle2Icon className="size-4 shrink-0 text-emerald-500" /> : i === n ? <Giro /> : <CircleIcon className="size-4 shrink-0" />}
            {nome}
            {i === n && andamento.pct !== null && <span className="ml-auto text-muted-foreground tabular-nums">{andamento.detalhe && andamento.detalhe + " · "}{andamento.pct}%</span>}
          </li>
        ))}
      </ol>
    </div>
  )
}
