import { useRef, useState } from "react"
import { ImagePlusIcon, XIcon } from "lucide-react"
import { Giro } from "@/components/giro"
import { toast } from "sonner"
import { api, ErroApi } from "@/lib/api"
import { ajustarImagem, type Ajuste } from "@/lib/ajustar-imagem"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { FotoOrdenavel, ListaOrdenavel } from "@/components/ordenavel"

function useEnvio() {
  const [enviando, setEnviando] = useState(false)
  async function enviar(arquivo: File, ajuste?: Ajuste): Promise<string | null> {
    setEnviando(true)
    try {
      if (ajuste) {
        try {
          arquivo = await ajustarImagem(arquivo, ajuste)
        } catch {
          toast.error("Não consegui abrir esta imagem. Tente um JPG ou PNG.")
          return null
        }
      }
      return (await api.enviarMidia(arquivo)).midia.url
    } catch (err) {
      toast.error(err instanceof ErroApi ? err.message : "Falha no envio.")
      return null
    } finally {
      setEnviando(false)
    }
  }
  return { enviando, enviar }
}

/** Com "ajuste", a imagem é redimensionada para o tamanho pedido antes de enviar. */
export function CampoImagem({ valor, onChange, ajuste }: { valor: string | null; onChange: (v: string | null) => void; ajuste?: Ajuste }) {
  const input = useRef<HTMLInputElement>(null)
  const { enviando, enviar } = useEnvio()

  return (
    <div className="flex items-start gap-3">
      {valor ? (
        <div className="relative">
          <img src={valor} alt="" className={cn("rounded-lg border", ajuste?.modo === "conter" ? "size-20 object-contain p-2" : "h-28 object-cover", !ajuste && "w-44", ajuste?.modo === "cobrir" && "w-auto")} />
          <Button type="button" size="icon-xs" variant="secondary" className="absolute top-1 right-1" onClick={() => onChange(null)} aria-label="Remover imagem">
            <XIcon />
          </Button>
        </div>
      ) : null}
      <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={enviando}>
        {enviando ? <Giro /> : <ImagePlusIcon />}
        {valor ? "Trocar" : "Enviar imagem"}
      </Button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ""
          if (f) {
            const url = await enviar(f, ajuste)
            if (url) onChange(url)
          }
        }}
      />
    </div>
  )
}

export function CampoGaleria({ valor, onChange }: { valor: string[]; onChange: (v: string[]) => void }) {
  // A mesma foto pode aparecer duas vezes: o número diz qual repetição é
  const ids = valor.map((url, i) => url + "#" + valor.slice(0, i).filter((u) => u === url).length)
  const input = useRef<HTMLInputElement>(null)
  const { enviando, enviar } = useEnvio()

  return (
    <div className="space-y-3">
      {valor.length > 0 && (
        <ListaOrdenavel grade className="flex flex-wrap gap-2" ids={ids} onOrdenar={(novos) => onChange(novos.map((id) => valor[ids.indexOf(id)]))}>
          {valor.map((url, i) => (
            <FotoOrdenavel key={ids[i]} id={ids[i]} nome={"foto " + (i + 1)}>
              <img src={url} alt="" className="h-24 w-24 rounded-lg border object-cover" />
              <Button type="button" size="icon-xs" variant="secondary" className="absolute top-1 right-1"
                onClick={() => onChange(valor.filter((_, j) => j !== i))} aria-label="Remover">
                <XIcon />
              </Button>
            </FotoOrdenavel>
          ))}
        </ListaOrdenavel>
      )}
      <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={enviando}>
        {enviando ? <Giro /> : <ImagePlusIcon />} Adicionar imagens
      </Button>
      <input
        ref={input}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        className="hidden"
        onChange={async (e) => {
          const arquivos = Array.from(e.target.files ?? [])
          e.target.value = ""
          const novas: string[] = []
          for (const f of arquivos) {
            const url = await enviar(f)
            if (url) novas.push(url)
          }
          if (novas.length) onChange([...valor, ...novas])
        }}
      />
    </div>
  )
}
