import { Loader2Icon } from "lucide-react"
import { cn } from "@/lib/utils"

/** Tela de carregamento do painel (mesmo visual da que está no index.html). */
export function Carregando({ texto = "Carregando…", telaCheia = false }: { texto?: string; telaCheia?: boolean }) {
  return (
    <div role="status" aria-live="polite" className={cn("grid place-items-center text-sm text-muted-foreground", telaCheia ? "min-h-svh bg-muted/40" : "min-h-[50svh]")}>
      <div className="flex flex-col items-center gap-3">
        <Loader2Icon className="size-7 animate-spin text-foreground" />
        <span>{texto}</span>
      </div>
    </div>
  )
}
