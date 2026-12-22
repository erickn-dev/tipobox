import { useEffect, useState } from "react"
import { noApp, type Atualizacao } from "@/lib/app"
import { Button } from "@/components/ui/button"

/** Aviso no pé da barra lateral: versão nova baixando ou pronta para instalar. */
export function AvisoAtualizacao() {
  const [estado, setEstado] = useState<Atualizacao | null>(null)
  const [saindo, setSaindo] = useState(false)
  useEffect(() => {
    void noApp?.atualizacao?.ver().then(setEstado)
    return noApp?.atualizacao?.aoMudar(setEstado)
  }, [])

  if (!estado || estado.fase === "nada") return null
  if (estado.fase === "baixando") {
    return (
      <div className="space-y-2 border-t p-3 text-xs text-muted-foreground">
        <p className="flex justify-between"><span>Baixando a versão {estado.versao}</span><span className="tabular-nums">{estado.pct}%</span></p>
        <div role="progressbar" aria-label="Baixando a atualização" aria-valuenow={estado.pct} aria-valuemin={0} aria-valuemax={100} className="h-1 overflow-hidden rounded-full bg-muted">
          <div className="h-full bg-primary transition-[width]" style={{ width: estado.pct + "%" }} />
        </div>
      </div>
    )
  }
  return (
    <div className="space-y-2 border-t p-3 text-sm" role="status">
      <p className="font-medium">Versão {estado.versao} pronta</p>
      <p className="text-xs text-muted-foreground">Seus sites e textos ficam como estão.</p>
      <Button size="sm" className="w-full" disabled={saindo} onClick={() => { setSaindo(true); void noApp?.atualizacao?.instalar().catch(() => setSaindo(false)) }}>
        {saindo ? "Reiniciando…" : "Reiniciar e atualizar"}
      </Button>
    </div>
  )
}
