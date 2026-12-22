import { useState, type FormEvent } from "react"
import { Link, createFileRoute } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { ExternalLinkIcon, LogOutIcon, PlusIcon, RefreshCwIcon } from "lucide-react"
import { toast } from "sonner"
import { listarSites } from "@/lib/api"
import { salvarDominio, sitesDb, useLogado } from "@/lib/sites-db"
import { supabase } from "@/lib/supabase"
import { EntrarSupabase } from "@/components/supabase"
import { slugify } from "@/lib/slug"
import { SeloProducao } from "@/components/producao"
import { EsqueletoLinhas } from "@/components/esqueleto"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export const Route = createFileRoute("/_app/producao")({
  loader: () => listarSites(),
  component: Producao,
})

/** Sites no ar na Hostinger. A central só acompanha: não liga, não desliga, não apaga. */
function Producao() {
  const locais = Route.useLoaderData()
  const qc = useQueryClient()
  const logado = useLogado()
  const { data: db, isLoading, error } = useQuery({ queryKey: ["sites-db"], queryFn: sitesDb })
  const sites = (db ?? []).filter((s) => s.dominio).sort((a, b) => a.nome.localeCompare(b.nome))
  const temLocal = (slug: string) => locais.some((l) => l.slug === slug)

  return (
    <div className="mx-auto max-w-5xl p-8">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Produção</h1>
          <p className="text-muted-foreground">Sites no ar. Aqui a central só acompanha: eles nunca são desligados daqui.</p>
        </div>
        {logado && <div className="flex gap-2">
          <Button variant="outline" onClick={() => qc.invalidateQueries({ queryKey: ["producao"] })}><RefreshCwIcon /> Checar todos</Button>
          <NovoDominio />
          <Button variant="ghost" size="icon" aria-label="Sair do Supabase" title="Sair do Supabase" onClick={async () => { await supabase.auth.signOut({ scope: "local" }); qc.removeQueries({ queryKey: ["sites-db"] }) }}><LogOutIcon /></Button>
        </div>}
      </div>
      {logado === false ? <EntrarSupabase /> : logado === null || isLoading ? (
        <EsqueletoLinhas />
      ) : error ? (
        <div className="rounded-xl border border-destructive/50 p-6 text-destructive">{error.message}</div>
      ) : sites.length === 0 ? (
        <div className="rounded-xl border border-dashed p-12 text-center text-muted-foreground">
          Nenhum site em produção ainda. Depois de subir um site, adicione o domínio dele aqui.
        </div>
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Site</TableHead>
                <TableHead>Domínio</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Abrir</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sites.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">
                    {temLocal(s.slug) ? <Link to="/sites/$slug" params={{ slug: s.slug }} className="hover:underline">{s.nome}</Link> : s.nome}
                    <div className="text-xs font-normal text-muted-foreground">{temLocal(s.slug) ? "tem cópia local" : "sem cópia local"}</div>
                  </TableCell>
                  <TableCell>{s.dominio}</TableCell>
                  <TableCell><SeloProducao dominio={s.dominio!} /></TableCell>
                  <TableCell className="text-right">
                    <Button variant="ghost" size="sm" render={<a href={"https://" + s.dominio} target="_blank" rel="noopener" />}><ExternalLinkIcon /> Site</Button>
                    <Button variant="ghost" size="sm" render={<a href={"https://" + s.dominio + "/tb-admin"} target="_blank" rel="noopener" />}><ExternalLinkIcon /> /tb-admin</Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

/** Adiciona um site que já está no ar (mesmo sem cópia local). */
function NovoDominio() {
  const qc = useQueryClient()
  const [aberto, setAberto] = useState(false)
  const [nome, setNome] = useState("")
  const [dominio, setDominio] = useState("")
  const [enviando, setEnviando] = useState(false)

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const limpo = dominio.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(limpo)) return toast.error("Domínio inválido, ex.: cliente.com.br")
    setEnviando(true)
    try {
      await salvarDominio(slugify(nome), nome, limpo)
      qc.invalidateQueries({ queryKey: ["sites-db"] })
      toast.success("Site adicionado.")
      setAberto(false)
      setNome("")
      setDominio("")
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falhou.")
    } finally {
      setEnviando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={setAberto}>
      <DialogTrigger render={<Button />}><PlusIcon /> Adicionar</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adicionar site em produção</DialogTitle>
          <DialogDescription>Para um site local, dá para salvar o domínio também na página dele, em Desenvolvimento. Use o mesmo nome do site local para os dois ficarem ligados.</DialogDescription>
        </DialogHeader>
        <form id="novo-dominio" onSubmit={salvar} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pnome">Nome do site</Label>
            <Input id="pnome" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} />
            {nome && <p className="text-xs text-muted-foreground">slug: {slugify(nome)}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="pdominio">Domínio</Label>
            <Input id="pdominio" value={dominio} onChange={(e) => setDominio(e.target.value)} placeholder="cliente.com.br" required />
          </div>
        </form>
        <DialogFooter>
          <Button type="submit" form="novo-dominio" disabled={enviando}>{enviando ? "Salvando…" : "Adicionar"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
