import { useState, type FormEvent } from "react"
import { createFileRoute } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CopyIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"
import { api, ErroApi, type Conta, type Usuario } from "@/lib/api"
import { qSessao, qUsuarios } from "@/lib/consultas"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export const Route = createFileRoute("/_app/usuarios")({ component: Usuarios })

const PAPEL: Record<Usuario["papel"], string> = { suporte: "Suporte", cliente: "Cliente" }

function Usuarios() {
  const { data, isLoading, isError } = useQuery(qUsuarios)
  const { data: sessao } = useQuery(qSessao)
  const eu = sessao?.usuario
  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Usuários</h1>
          <p className="mt-1 text-sm text-muted-foreground">Quem consegue entrar neste painel. Suporte é quem fez e cuida do site.</p>
        </div>
        {eu && <FormUsuario eu={eu} />}
      </div>
      {isLoading ? (
        <div className="space-y-2">{[0, 1].map((i) => <Skeleton key={i} className="h-16" />)}</div>
      ) : isError || !data ? (
        <p className="text-sm text-destructive">Não foi possível abrir a lista. Recarregue a página.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {data.usuarios.map((u) => (
            <li key={u.id} className="flex items-center gap-3 px-4 py-3">
              <div className="mr-auto min-w-0">
                <p className="flex items-center gap-2 font-medium">
                  <span className="truncate">{u.nome}</span>
                  <Badge variant={u.papel === "suporte" ? "secondary" : "outline"}>{PAPEL[u.papel]}</Badge>
                  {u.id === eu?.id && <span className="text-xs font-normal text-muted-foreground">você</span>}
                </p>
                <p className="truncate text-sm text-muted-foreground">{u.email}</p>
              </div>
              <p className="hidden text-right text-xs text-muted-foreground sm:block">
                {u.ultimo_login ? "Último acesso em " + new Date(u.ultimo_login).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "Nunca entrou"}
              </p>
              <div className="flex w-16 justify-end gap-1">
                {eu && u.pode_editar && <FormUsuario eu={eu} conta={u} />}
                {u.pode_remover && <Remover conta={u} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** 12 letras e números, sem os que se confundem (0/O, 1/l/I). */
function gerarSenha() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"
  let s = ""
  while (s.length < 12) {
    const [n] = crypto.getRandomValues(new Uint8Array(1))
    if (n < letras.length * 4) s += letras[n % letras.length]
  }
  return s
}

function FormUsuario({ eu, conta }: { eu: Usuario; conta?: Conta }) {
  const qc = useQueryClient()
  const ehEu = conta?.id === eu.id
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState("")
  const [email, setEmail] = useState("")
  const [papel, setPapel] = useState<Usuario["papel"]>("cliente")
  const [senha, setSenha] = useState("")
  const [senhaAtual, setSenhaAtual] = useState("")
  const [erros, setErros] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState(false)
  const pedeAtual = ehEu && (senha !== "" || email.trim().toLowerCase() !== conta?.email)

  function abrir(v: boolean) {
    if (v) {
      setNome(conta?.nome ?? "")
      setEmail(conta?.email ?? "")
      setPapel("cliente")
      setSenha("")
      setSenhaAtual("")
      setErros({})
    }
    setAberto(v)
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErros({})
    try {
      const r = conta
        ? await api.salvarUsuario(conta.id, { nome, email, senha, senha_atual: senhaAtual })
        : await api.criarUsuario({ nome, email, senha, papel })
      qc.setQueryData(qUsuarios.queryKey, r)
      if (ehEu) qc.invalidateQueries({ queryKey: qSessao.queryKey })
      toast.success(conta ? "Acesso atualizado." : "Acesso criado.")
      setAberto(false)
    } catch (err) {
      if (err instanceof ErroApi) setErros(err.erros)
      toast.error(err instanceof ErroApi ? err.message : "Não foi possível salvar.")
    } finally {
      setSalvando(false)
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(senha)
      toast.success("Senha copiada.")
    } catch {
      toast.error("Não consegui copiar. Selecione a senha e copie.")
    }
  }

  const erro = (k: string) => erros[k] && <p className="text-sm text-destructive">{erros[k]}</p>

  return (
    <Dialog open={aberto} onOpenChange={abrir}>
      {conta
        ? <DialogTrigger render={<Button size="icon-sm" variant="ghost" aria-label={"Editar " + conta.nome} title="Editar" />}><PencilIcon /></DialogTrigger>
        : <DialogTrigger render={<Button />}><PlusIcon /> Adicionar usuário</DialogTrigger>}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{conta ? (ehEu ? "Meu acesso" : "Editar acesso") : "Adicionar usuário"}</DialogTitle>
          <DialogDescription>
            {conta ? "Trocar a senha encerra as outras sessões abertas desta conta." : "A pessoa entra com este e-mail e senha. Nada é enviado por e-mail: mande você os dados para ela."}
          </DialogDescription>
        </DialogHeader>
        <form id="usuario" onSubmit={salvar} className="space-y-4" autoComplete="off">
          <div className="space-y-2">
            <Label htmlFor="u-nome">Nome</Label>
            <Input id="u-nome" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} maxLength={120} />
            {erro("nome")}
          </div>
          <div className="space-y-2">
            <Label htmlFor="u-email">E-mail</Label>
            <Input id="u-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={190} />
            {erro("email")}
          </div>
          {!conta && eu.papel === "suporte" && (
            <div className="space-y-2">
              <Label>Tipo de acesso</Label>
              <div className="flex gap-2" role="radiogroup">
                {(["cliente", "suporte"] as const).map((p) => (
                  <Button key={p} type="button" role="radio" aria-checked={papel === p} variant={papel === p ? "default" : "outline"} size="sm" onClick={() => setPapel(p)}>{PAPEL[p]}</Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">Os dois editam o site. Só o suporte mexe em contas de suporte e vê as atualizações.</p>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="u-senha">{conta ? "Nova senha" : "Senha"}</Label>
            <div className="flex gap-2">
              <Input id="u-senha" value={senha} onChange={(e) => setSenha(e.target.value)} required={!conta} minLength={8} autoComplete="off" spellCheck={false} placeholder={conta ? "Deixe vazio para manter" : ""} />
              <Button type="button" variant="outline" onClick={() => setSenha(gerarSenha())}>Gerar</Button>
              <Button type="button" variant="outline" size="icon" onClick={copiar} disabled={!senha} aria-label="Copiar senha" title="Copiar senha"><CopyIcon /></Button>
            </div>
            <p className="text-xs text-muted-foreground">Pelo menos 8 caracteres. Copie antes de salvar: ela não aparece de novo.</p>
            {erro("senha")}
          </div>
          {pedeAtual && (
            <div className="space-y-2">
              <Label htmlFor="u-atual">Sua senha atual</Label>
              <Input id="u-atual" type="password" autoComplete="current-password" value={senhaAtual} onChange={(e) => setSenhaAtual(e.target.value)} required />
              {erro("senha_atual")}
            </div>
          )}
        </form>
        <DialogFooter>
          <Button type="submit" form="usuario" disabled={salvando}>{salvando ? "Salvando…" : conta ? "Salvar" : "Criar acesso"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Remover({ conta }: { conta: Conta }) {
  const qc = useQueryClient()
  async function remover() {
    try {
      qc.setQueryData(qUsuarios.queryKey, await api.removerUsuario(conta.id))
      toast.success("Acesso removido.")
    } catch (e) {
      toast.error(e instanceof ErroApi ? e.message : "Não foi possível remover.")
    }
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={"Remover " + conta.nome} title="Remover acesso" />}>
        <Trash2Icon />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remover o acesso de {conta.nome}?</AlertDialogTitle>
          <AlertDialogDescription>{conta.email} deixa de entrar no painel na hora. O conteúdo do site não muda.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={remover}>Remover acesso</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
