import { useState, type FormEvent } from "react"
import { useServerFn } from "@tanstack/react-start"
import { useQueryClient } from "@tanstack/react-query"
import { CopyIcon } from "lucide-react"
import { toast } from "sonner"
import { mudarSupabase } from "@/lib/api"
import { noApp } from "@/lib/app"
import { appInstalado, supabase, supabaseConfigurado } from "@/lib/supabase"
import { Giro } from "@/components/giro"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Aba Produção sem login: explica para que serve e deixa entrar. O resto da central não precisa disto. */
export function EntrarSupabase() {
  const qc = useQueryClient()
  const [erro, setErro] = useState("")
  const [enviando, setEnviando] = useState(false)

  async function entrar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setErro("")
    setEnviando(true)
    const { error } = await supabase.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("senha")) })
    setEnviando(false)
    if (error) return setErro(error.message === "Invalid login credentials" ? "E-mail ou senha incorretos." : error.name === "AuthRetryableFetchError" ? "Sem conexão com o Supabase." : error.message)
    qc.invalidateQueries({ queryKey: ["sites-db"] })
  }

  return (
    <div className="mx-auto max-w-lg space-y-5 rounded-xl border p-6">
      <div>
        <h2 className="font-medium">Acompanhar os sites no ar</h2>
        <p className="text-sm text-muted-foreground">Opcional. Guarda o domínio de cada cliente no seu Supabase e mostra aqui se o site está no ar e em qual versão. Criar, editar e publicar não precisam disto.</p>
      </div>
      {supabaseConfigurado ? (
        <form onSubmit={entrar} className="space-y-4">
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><Input id="email" name="email" type="email" autoComplete="username" required /></div>
          <div className="space-y-2"><Label htmlFor="senha">Senha</Label><Input id="senha" name="senha" type="password" autoComplete="current-password" required /></div>
          {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
          <Button type="submit" disabled={enviando}>{enviando && <Giro />} Entrar no Supabase</Button>
        </form>
      ) : appInstalado ? <Button onClick={() => noApp?.abrirConexoes()}>Conectar Supabase</Button>
        : <TrocarSupabase texto="Conectar Supabase" />}
    </div>
  )
}

/** Aponta a central para outro projeto do Supabase (só rodando pelo código; no app instalado é a tela Conexões). */
export function TrocarSupabase({ texto }: { texto: string }) {
  const mudar = useServerFn(mudarSupabase)
  const [aberto, setAberto] = useState(false)
  const [estado, setEstado] = useState<"" | "enviando" | "trocando">("")
  const [erro, setErro] = useState("")
  const [falta, setFalta] = useState<{ faltamTabelas: string; editor: string } | null>(null)

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    const v = (n: string) => String(f.get(n) ?? "")
    setErro("")
    setEstado("enviando")
    try {
      const r = await mudar({ data: { url: v("url"), chave: v("chave"), email: v("email"), senha: v("senha") } })
      if ("faltamTabelas" in r) { setFalta(r); setEstado(""); return }
      setEstado("trocando")
      await supabase.auth.signOut({ scope: "local" })
      // A central reinicia com o projeto novo; o login é dele
      setTimeout(() => { location.href = "/producao" }, 4000)
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Falhou.")
      setEstado("")
    }
  }

  if (!aberto) return <Button variant="outline" size="sm" onClick={() => setAberto(true)}>{texto}</Button>
  return (
    <form onSubmit={enviar} className="space-y-4 rounded-lg bg-muted/50 p-4">
      <p className="text-sm text-muted-foreground">No Supabase, abra o projeto e clique em Connect: a URL e a chave publicável estão lá. A lista de Produção é de cada projeto e não vai junto.</p>
      <div className="space-y-2"><Label htmlFor="s-url">URL do projeto</Label><Input id="s-url" name="url" placeholder="https://abcd.supabase.co" required autoFocus /></div>
      <div className="space-y-2"><Label htmlFor="s-chave">Chave publicável</Label><Input id="s-chave" name="chave" placeholder="sb_publishable_..." autoComplete="off" required /></div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="s-email">E-mail de login no projeto novo</Label><Input id="s-email" name="email" type="email" autoComplete="off" required /></div>
        <div className="space-y-2"><Label htmlFor="s-senha">Senha desse login</Label><Input id="s-senha" name="senha" type="password" autoComplete="new-password" required /></div>
      </div>
      {falta && (
        <div className="space-y-2 rounded-md border bg-background p-3 text-sm">
          <p>Esse projeto ainda não tem as tabelas da central. Cole o SQL no editor, clique em Run e tente de novo aqui.</p>
          <Button type="button" size="sm" variant="outline" onClick={() => { void navigator.clipboard.writeText(falta.faltamTabelas).then(() => toast.success("SQL copiado.")); window.open(falta.editor, "_blank") }}><CopyIcon /> Copiar SQL e abrir o editor</Button>
        </div>
      )}
      {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" disabled={!!estado}>{estado && <Giro />} {estado === "trocando" ? "Trocando, já vai pedir o login" : estado ? "Conferindo" : "Conferir e trocar"}</Button>
        <Button type="button" size="sm" variant="ghost" disabled={!!estado} onClick={() => { setAberto(false); setErro(""); setFalta(null) }}>Cancelar</Button>
      </div>
    </form>
  )
}
