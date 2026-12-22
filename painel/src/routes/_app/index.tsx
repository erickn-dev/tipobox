import { Link, createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { qSite } from "@/lib/consultas"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { PanelsTopLeftIcon } from "lucide-react"
import { AlertaAtualizacao } from "@/components/alerta-atualizacao"
import { IconeTipo } from "@/components/icone-tipo"

export const Route = createFileRoute("/_app/")({ component: Inicio })

function Inicio() {
  const { data } = useQuery(qSite)
  return (
    <div className="mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-semibold">Olá!</h1>
      <p className="mb-8 text-muted-foreground">O que você quer atualizar no site hoje?</p>
      <AlertaAtualizacao />
      <div className="grid gap-4 sm:grid-cols-2">
        {data?.paginas?.map((p) => (
          <Link key={p.id} to="/pagina/$id" params={{ id: p.id }} className="sm:col-span-2">
            <Card className="transition-colors hover:bg-accent/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><PanelsTopLeftIcon className="size-4" /> {p.nome}</CardTitle>
                <CardDescription>Mude a ordem das seções e os textos vendo o resultado ao lado</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
        {data?.tipos.map((t) => (
          <Link key={t.id} to="/conteudo/$tipo" params={{ tipo: t.id }}>
            <Card className="transition-colors hover:bg-accent/50">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <IconeTipo nome={t.icone} className="size-4" /> {t.nome}
                </CardTitle>
                <CardDescription>{t.unico ? "Um formulário só, com todos os campos" : t.pagina ? "Cada item vira uma página no site" : "Aparece em listas no site"}</CardDescription>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
