import { useState, type FormEvent } from "react"
import { Link, createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useQueryClient } from "@tanstack/react-query"
import { api, ErroApi } from "@/lib/api"
import { qSessao } from "@/lib/consultas"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Carregando } from "@/components/carregando"
import { SeletorTema } from "@/components/seletor-tema"
import { Logo } from "@/components/logo"

/** Primeiro acesso do cliente: cria a conta dele (só enquanto o site não tem nenhuma conta de cliente). */
export const Route = createFileRoute("/primeiro-acesso")({
  validateSearch: (s: Record<string, unknown>): { c?: string } => (typeof s.c === "string" ? { c: s.c } : {}),
  beforeLoad: async ({ context }) => {
    const s = await context.queryClient.fetchQuery(qSessao)
    if (s.logado) throw redirect({ to: "/" })
    if (!s.primeiro_acesso) throw redirect({ to: "/login" })
    return { pedeCodigo: s.primeiro_acesso.pede_codigo }
  },
  pendingComponent: () => <Carregando texto="Carregando o painel…" telaCheia />,
  component: PrimeiroAcesso,
})

function PrimeiroAcesso() {
  const { c } = Route.useSearch()
  const { pedeCodigo } = Route.useRouteContext()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [nome, setNome] = useState("")
  const [email, setEmail] = useState("")
  const [senha, setSenha] = useState("")
  const [confirmar, setConfirmar] = useState("")
  const [codigo, setCodigo] = useState(c ?? "")
  const [erro, setErro] = useState<string | null>(null)
  const [erros, setErros] = useState<Record<string, string>>({})
  const [enviando, setEnviando] = useState(false)

  async function criar(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setErros({})
    if (senha !== confirmar) {
      setErros({ confirmar: "As senhas não são iguais." })
      return
    }
    setEnviando(true)
    try {
      const s = await api.primeiroAcesso({ nome, email, senha, codigo })
      qc.setQueryData(qSessao.queryKey, s)
      navigate({ to: "/" })
    } catch (err) {
      if (err instanceof ErroApi) {
        setErro(err.message)
        setErros(err.erros)
      } else setErro("Não foi possível criar o acesso.")
    } finally {
      setEnviando(false)
    }
  }

  const campoErro = (k: string) => erros[k] && <p className="text-sm text-destructive">{erros[k]}</p>

  return (
    <div className="relative grid min-h-svh place-items-center bg-muted/40 p-4">
      <div className="absolute top-4 right-4"><SeletorTema /></div>
      <form onSubmit={criar} className="w-full max-w-sm space-y-5 rounded-xl border bg-background p-6">
        <Logo comNome />
        <div>
          <h1 className="text-lg font-semibold">Criar meu acesso</h1>
          <p className="text-sm text-muted-foreground">Com ele você edita textos, imagens e páginas do seu site. Guarde bem a senha.</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="nome">Seu nome</Label>
          <Input id="nome" autoComplete="name" value={nome} onChange={(e) => setNome(e.target.value)} required autoFocus />
          {campoErro("nome")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          {campoErro("email")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="senha">Senha</Label>
          <Input id="senha" type="password" autoComplete="new-password" minLength={8} value={senha} onChange={(e) => setSenha(e.target.value)} required />
          <p className="text-xs text-muted-foreground">Pelo menos 8 caracteres.</p>
          {campoErro("senha")}
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmar">Repita a senha</Label>
          <Input id="confirmar" type="password" autoComplete="new-password" value={confirmar} onChange={(e) => setConfirmar(e.target.value)} required />
          {campoErro("confirmar")}
        </div>
        {pedeCodigo && !c && (
          <div className="space-y-2">
            <Label htmlFor="codigo">Código de acesso</Label>
            <Input id="codigo" value={codigo} onChange={(e) => setCodigo(e.target.value)} required autoComplete="off" />
            <p className="text-xs text-muted-foreground">Está no link que você recebeu de quem fez o site.</p>
          </div>
        )}
        {erro && Object.keys(erros).length === 0 && <p className="text-sm text-destructive">{erro}</p>}
        <Button type="submit" className="w-full" disabled={enviando}>
          {enviando ? "Criando…" : "Criar acesso e entrar"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Já tem acesso? <Link to="/login" className="text-foreground underline underline-offset-4">Entrar</Link>
        </p>
      </form>
    </div>
  )
}
