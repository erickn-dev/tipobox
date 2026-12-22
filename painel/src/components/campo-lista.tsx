import { useEffect, useRef, useState } from "react"
import { PlusIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ItemOrdenavel, ListaOrdenavel } from "@/components/ordenavel"

interface Linha { id: string; texto: string }
interface Props { id: string; valor: string; onChange: (v: string) => void; invalido?: boolean }

let seq = 0
const nova = (texto: string): Linha => ({ id: "linha-" + ++seq, texto })
const separar = (v: string) => v.split(/\r?\n/).filter((t) => t.trim() !== "").map(nova)
const juntar = (l: Linha[]) => l.map((x) => x.texto.trim()).filter(Boolean).join("\n")

/** Lista de textos curtos: uma linha por item, que se arrasta. O valor é um texto com um item por linha. */
export function CampoLista({ id, valor, onChange, invalido }: Props) {
  const [linhas, setLinhas] = useState(() => separar(valor))
  const caixa = useRef<HTMLDivElement>(null)
  const focar = useRef<string | null>(null)

  // Mudou por fora (ex.: publicou e voltou do servidor): refaz. Linha vazia sendo escrita não conta
  useEffect(() => {
    if (valor !== juntar(linhas)) setLinhas(separar(valor))
  }, [valor])
  useEffect(() => {
    if (!focar.current) return
    caixa.current?.querySelector<HTMLInputElement>("#" + focar.current)?.focus()
    focar.current = null
  }, [linhas])

  function mudar(l: Linha[]) {
    setLinhas(l)
    if (juntar(l) !== valor) onChange(juntar(l))
  }
  function inserir(pos: number, textos: string[]) {
    const novas = textos.map(nova)
    focar.current = novas[novas.length - 1].id
    mudar([...linhas.slice(0, pos), ...novas, ...linhas.slice(pos)])
  }
  function remover(i: number) {
    focar.current = (linhas[i - 1] ?? linhas[i + 1])?.id ?? null
    mudar(linhas.filter((_, j) => j !== i))
  }

  return (
    <div ref={caixa} className="space-y-2">
      <ListaOrdenavel ids={linhas.map((l) => l.id)} onOrdenar={(ids) => mudar(ids.map((x) => linhas.find((l) => l.id === x)!))}>
        {linhas.map((l, i) => (
          <ItemOrdenavel key={l.id} id={l.id} nome={l.texto || "item " + (i + 1)} className={invalido ? "border-destructive" : "focus-within:border-ring"}>
            <input
              id={l.id}
              value={l.texto}
              aria-label={"Item " + (i + 1)}
              className="h-10 min-w-0 flex-1 bg-transparent outline-none"
              onChange={(e) => mudar(linhas.map((x) => (x.id === l.id ? { ...x, texto: e.target.value } : x)))}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === "Enter") {
                  e.preventDefault() // não envia o formulário: abre a próxima linha
                  if (l.texto.trim()) inserir(i + 1, [""])
                } else if (e.key === "Backspace" && l.texto === "") {
                  e.preventDefault()
                  remover(i)
                }
              }}
              onPaste={(e) => {
                const textos = e.clipboardData.getData("text").split(/\r?\n/).map((t) => t.trim()).filter(Boolean)
                if (textos.length < 2) return
                e.preventDefault()
                if (l.texto.trim()) inserir(i + 1, textos)
                else {
                  const novas = textos.map(nova)
                  focar.current = novas[novas.length - 1].id
                  mudar([...linhas.slice(0, i), ...novas, ...linhas.slice(i + 1)])
                }
              }}
            />
            <Button type="button" variant="ghost" size="icon-sm" className="mr-1 text-muted-foreground hover:text-destructive" onClick={() => remover(i)} aria-label={"Remover " + (l.texto || "item " + (i + 1))} title="Remover">
              <XIcon />
            </Button>
          </ItemOrdenavel>
        ))}
      </ListaOrdenavel>
      <Button id={id} type="button" variant="outline" size="sm" onClick={() => inserir(linhas.length, [""])}><PlusIcon /> Adicionar item</Button>
    </div>
  )
}
