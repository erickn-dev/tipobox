import { useState } from "react"
import { useRouter } from "@tanstack/react-router"
import { useServerFn } from "@tanstack/react-start"
import { PlayIcon, SquareIcon } from "lucide-react"
import { Giro } from "@/components/giro"
import { toast } from "sonner"
import { ligarDesligar } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

/** Liga ou desliga o site local (localhost). */
export function useNoAr(slug: string, noAr: boolean) {
  const router = useRouter()
  const fn = useServerFn(ligarDesligar)
  const [ocupado, setOcupado] = useState(false)

  async function alternar() {
    setOcupado(true)
    try {
      const r = await fn({ data: { slug, ligar: !noAr } })
      if (r.noAr && "porta" in r) {
        const url = "http://localhost:" + r.porta
        toast.success("No ar em " + url, {
          description: r.trocou ? "A porta " + r.trocou + " estava ocupada por outro programa. O site passou para a " + r.porta + "." : undefined,
          action: { label: "Abrir", onClick: () => window.open(url, "_blank") },
        })
      }
      router.invalidate()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Falhou.")
    } finally {
      setOcupado(false)
    }
  }
  return { ocupado, alternar }
}

/** Só em desenvolvimento: mostra se o site local (localhost) está no ar e liga/desliga o PHP dele. */
export function BotaoNoAr({ slug, noAr }: { slug: string; noAr: boolean }) {
  const { ocupado, alternar } = useNoAr(slug, noAr)

  return (
    <span className="inline-flex items-center gap-2">
      <Badge variant={noAr ? "default" : "secondary"}>{noAr ? "no ar" : "desligado"}</Badge>
      <Button type="button" variant="outline" size="xs" onClick={alternar} disabled={ocupado}>
        {ocupado ? <Giro /> : noAr ? <SquareIcon /> : <PlayIcon />}
        {noAr ? "Desligar" : "Ligar"}
      </Button>
    </span>
  )
}
