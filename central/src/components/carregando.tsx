import { Giro } from "@/components/giro"

/** Em tela cheia é a abertura da central: logo e linha, igual à do /tb-admin. O CSS dela vai no <head> (abertura.ts), antes do resto. */
export function Carregando({ texto = "Carregando…", telaCheia = false }: { texto?: string; telaCheia?: boolean }) {
  if (telaCheia) {
    return (
      <div id="carregando" role="status" aria-label={texto}>
        <div className="caixa">
          <svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="7" /><path d="M9 10h14M16 10v13" strokeWidth="3.2" strokeLinecap="round" fill="none" /></svg>
          <div className="linha"><i /></div>
        </div>
      </div>
    )
  }
  return (
    <div role="status" aria-live="polite" className="grid min-h-[50svh] place-items-center text-sm text-muted-foreground">
      <div className="flex flex-col items-center gap-3">
        <Giro className="size-7 text-foreground" />
        <span>{texto}</span>
      </div>
    </div>
  )
}
