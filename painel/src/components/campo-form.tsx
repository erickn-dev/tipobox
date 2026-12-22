import type { Campo } from "@/lib/api"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { CampoLista } from "@/components/campo-lista"
import { CampoImagem, CampoGaleria } from "@/components/campo-imagem"
import { lazy, Suspense } from "react"
import { Skeleton } from "@/components/ui/skeleton"

// O editor (Tiptap) só carrega quando um campo de texto rico aparece
const EditorRico = lazy(() => import("@/components/editor-rico").then((m) => ({ default: m.EditorRico })))

interface Props {
  campo: Campo
  valor: unknown
  erro?: string
  onChange: (v: unknown) => void
}

/** Monta o controle certo para cada tipo de campo do tipobox.json. */
export function CampoForm({ campo, valor, erro, onChange }: Props) {
  const id = "campo-" + campo.nome
  const rotulo = (campo.rotulo ?? campo.nome) + (campo.obrigatorio ? " *" : "")
  const texto = typeof valor === "string" || typeof valor === "number" ? String(valor) : ""

  if (campo.tipo === "sim_nao") {
    return (
      <div className="flex items-center justify-between rounded-lg border p-4">
        <div>
          <Label htmlFor={id}>{rotulo}</Label>
          {campo.ajuda && <p className="text-sm text-muted-foreground">{campo.ajuda}</p>}
        </div>
        <Switch id={id} checked={valor === true} onCheckedChange={(v) => onChange(v)} />
      </div>
    )
  }

  let controle: React.ReactNode
  switch (campo.tipo) {
    case "texto_longo":
      controle = <Textarea id={id} value={texto} onChange={(e) => onChange(e.target.value)} rows={4} aria-invalid={!!erro} />
      break
    case "lista":
      controle = <CampoLista id={id} valor={texto} onChange={onChange} invalido={!!erro} />
      break
    case "markdown":
      controle = (
        <Suspense fallback={<Skeleton className="h-96 rounded-lg" />}>
          <EditorRico id={id} valor={texto} onChange={onChange} invalido={!!erro} />
        </Suspense>
      )
      break
    case "numero":
      controle = <Input id={id} type="number" value={texto} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} aria-invalid={!!erro} />
      break
    case "data":
      controle = <Input id={id} type="date" value={texto} onChange={(e) => onChange(e.target.value)} aria-invalid={!!erro} />
      break
    case "link":
      controle = <Input id={id} type="text" inputMode="url" placeholder="https://" value={texto} onChange={(e) => onChange(e.target.value)} aria-invalid={!!erro} />
      break
    case "imagem":
      controle = <CampoImagem valor={typeof valor === "string" ? valor : null} onChange={onChange} />
      break
    case "galeria":
      controle = <CampoGaleria valor={Array.isArray(valor) ? (valor as string[]) : []} onChange={onChange} />
      break
    case "opcao":
      controle = (
        <Select value={texto || null} onValueChange={(v) => onChange(v)}>
          <SelectTrigger id={id} className="w-full" aria-invalid={!!erro}>
            <SelectValue placeholder="Escolha…" />
          </SelectTrigger>
          <SelectContent>
            {(campo.opcoes ?? []).map((o) => (
              <SelectItem key={o} value={o}>{o}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
      break
    default:
      controle = <Input id={id} value={texto} onChange={(e) => onChange(e.target.value)} aria-invalid={!!erro} />
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      {controle}
      {campo.ajuda && <p className="text-sm text-muted-foreground">{campo.ajuda}</p>}
      {erro && <p className="text-sm text-destructive">{erro}</p>}
    </div>
  )
}
