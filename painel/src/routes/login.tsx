import { useState, type FormEvent } from "react"
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { KeyRoundIcon } from "lucide-react"
import { api, ErroApi } from "@/lib/api"
import { qSessao } from "@/lib/consultas"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Carregando } from "@/components/carregando"
import { SeletorTema } from "@/components/seletor-tema"
import { Logo } from "@/components/logo"

export const Route = createFileRoute("/login")({
  beforeLoad: async ({ context }) => {
    const s = await context.queryClient.ensureQueryData(qSessao)
    if (s.logado) throw redirect({ to: "/" })
  },
  pendingComponent: () => <Carregando texto="Carregando o painel…" telaCheia />,
  component: Login,
})

function Login() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const { data: sessao } = useQuery(qSessao)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setEnviando(true)
    try {
      const s = await api.login(email, senha)
      qc.setQueryData(qSessao.queryKey, s)
      navigate({ to: "/" })
    } catch (err) {
      setErro(err instanceof ErroApi ? err.message : "Não foi possível entrar.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="relative grid min-h-svh place-items-center bg-muted/40 p-4">
      <div className="absolute top-4 right-4"><SeletorTema /></div>
      <form onSubmit={entrar} className="w-full max-w-sm space-y-5 rounded-xl border bg-background p-6">
        <Logo comNome />
        <div>
          <h1 className="text-lg font-semibold">Entrar no painel</h1>
          <p className="text-sm text-muted-foreground">Use o e-mail e a senha do seu site.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className="space-y-2">
          <Label htmlFor="senha">Senha</Label>
          <Input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        {erro && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </Button>
        {sessao?.primeiro_acesso && (
          <div className="space-y-3 border-t pt-5">
            <div>
              <p className="text-sm font-medium">É o seu primeiro acesso?</p>
              <p className="text-sm text-muted-foreground">Crie o seu login para cuidar do conteúdo do site.</p>
            </div>
            <Button variant="outline" className="w-full" render={<Link to="/primeiro-acesso" />}>
              <KeyRoundIcon /> Criar meu acesso
            </Button>
          </div>
        )}
      </form>
    </div>
  )
}
