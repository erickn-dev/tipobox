import type { ComponentProps } from "react"
import { cn } from "@/lib/utils"

/** Ícone de carregando. Use no lugar de qualquer ícone com animate-spin. */
export function Giro({ className, ...props }: ComponentProps<"svg">) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true" className={cn("size-4 shrink-0", className)} {...props}>
      <circle cx="12" cy="12" r="9" opacity="0.2" />
      <circle cx="12" cy="12" r="9" pathLength="100" strokeDasharray="28 72" className="giro-traco" />
    </svg>
  )
}
