import { cn } from "@/lib/utils"

/** Logo do TipoBox (o mesmo desenho do favicon). Acompanha o tema claro/escuro. */
export function Logo({ className, comNome = false }: { className?: string; comNome?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="7" className="fill-foreground" />
        <path d="M9 10h14M16 10v13" className="stroke-background" strokeWidth="3.2" strokeLinecap="round" fill="none" />
      </svg>
      {comNome && <span className="font-semibold tracking-tight">TipoBox</span>}
    </span>
  )
}
