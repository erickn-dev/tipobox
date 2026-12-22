import { Link, type ErrorComponentProps } from "@tanstack/react-router"
import { RotateCwIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Quando uma tela quebra. O menu continua lá se o erro foi só no conteúdo. */
export function TelaErro({ error }: ErrorComponentProps) {
  const msg = error instanceof Error ? error.message : String(error)
  // Aba aberta desde antes de uma atualização: os arquivos antigos não existem mais
  const desatualizada = /dynamically imported module|module script|preload/i.test(msg)
  const semSupabase = msg.includes("Sem conexão com o Supabase")
  return (
    <div role="alert" className="grid min-h-[70svh] place-items-center p-8">
      <div className="w-full max-w-md space-y-4">
        <h1 className="text-xl font-semibold">{desatualizada ? "Tem uma versão nova" : semSupabase ? "Sem conexão com o Supabase" : "Não consegui abrir esta tela"}</h1>
        <p className="text-muted-foreground">{desatualizada ? "Recarregue para continuar." : semSupabase ? "Confira a internet. Projeto gratuito parado por uma semana é pausado: nesse caso, reative no site do Supabase." : "Algo saiu errado aqui na central. O que já estava salvo continua salvo."}</p>
        <div className="flex gap-2">
          <Button onClick={() => location.reload()}><RotateCwIcon /> {desatualizada ? "Recarregar" : "Tentar de novo"}</Button>
          <Button variant="outline" render={<Link to="/" reloadDocument />}>Ir para o início</Button>
        </div>
        {!desatualizada && !semSupabase && (
          <details className="text-sm text-muted-foreground">
            <summary className="cursor-pointer">Detalhes para o suporte</summary>
            <p className="mt-2 rounded-md bg-muted p-3 font-mono text-xs break-words">{location.pathname}<br />{msg}</p>
          </details>
        )}
      </div>
    </div>
  )
}
