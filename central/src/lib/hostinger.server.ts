/**
 * Implantação 100% automática na Hostinger (plano de hospedagem de sites), pela API oficial:
 * cria o site → gera o pacote → sobe os arquivos → na primeira visita o site se instala sozinho (SQLite) com o conteúdo.
 * O token da API fica só em ~/.tipobox-central/config.json (nunca no repo, no Supabase ou no navegador).
 */
import fs from "node:fs/promises"
import path from "node:path"
import os from "node:os"
import crypto from "node:crypto"
import { RAIZ, tipobox } from "./sites.server"

const API = process.env.TIPOBOX_HOSTINGER_API || "https://developers.hostinger.com"
const DADOS = process.env.TIPOBOX_CENTRAL_DADOS || path.join(os.homedir(), ".tipobox-central")
const CONFIG = path.join(DADOS, "config.json")

async function lerConfig(): Promise<Record<string, unknown>> {
  return JSON.parse(await fs.readFile(CONFIG, "utf8").catch(() => "{}"))
}

export async function temToken(): Promise<boolean> {
  return typeof (await lerConfig()).hostinger_token === "string"
}

export async function salvarToken(token: string) {
  const cfg = await lerConfig()
  cfg.hostinger_token = token.trim()
  await fs.mkdir(DADOS, { recursive: true, mode: 0o700 })
  await fs.writeFile(CONFIG, JSON.stringify(cfg, null, 2) + "\n", { mode: 0o600 })
  await fs.chmod(CONFIG, 0o600)
}

class ErroFatal extends Error {}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Chamada à API com espera automática em 429/409 (Retry-After). */
async function api<T = any>(metodo: string, caminho: string, corpo?: unknown, tentativas = 5): Promise<T> {
  const token = (await lerConfig()).hostinger_token
  if (typeof token !== "string") throw new Error("Configure o token da API da Hostinger.")
  for (let i = 0; ; i++) {
    const r = await fetch(API + caminho, {
      method: metodo,
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", Accept: "application/json" },
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
      signal: AbortSignal.timeout(60_000),
    })
    if ((r.status === 429 || r.status === 409) && i < tentativas) {
      await esperar(Math.min(60, Number(r.headers.get("retry-after")) || 10) * 1000)
      continue
    }
    const texto = await r.text()
    const json = texto ? JSON.parse(texto) : null
    if (!r.ok) {
      const msg = json?.message || json?.error || texto || "HTTP " + r.status
      throw new Error("Hostinger (" + r.status + "): " + (typeof msg === "string" ? msg : JSON.stringify(msg)))
    }
    return json as T
  }
}

export interface Plano { id: number; nome: string; status: string }

export async function listarPlanos(): Promise<Plano[]> {
  const r = await api<{ data: any[] }>("GET", "/api/hosting/v1/orders?per_page=100")
  return (r.data ?? []).map((o) => ({ id: o.id, nome: o.plan?.name ?? "Plano " + o.id, status: o.status ?? "" }))
}

async function siteHostinger(dominio: string) {
  const r = await api<{ data: any[] }>("GET", "/api/hosting/v1/websites?domain=" + encodeURIComponent(dominio))
  return (r.data ?? []).find((w) => w.domain === dominio) ?? null
}

/** Sobe um arquivo para public_html/ (protocolo TUS da Hostinger). */
async function subirArquivo(username: string, dominio: string, nome: string, conteudo: Uint8Array) {
  const u = await api<{ url: string; auth_key: string; rest_auth_key: string }>("POST", "/api/hosting/v1/files/upload-urls", { username, domain: dominio }, 30)
  const destino = u.url.replace(/\/$/, "") + "/" + nome + "?override=true"
  const h = { "X-Auth": u.auth_key, "X-Auth-Rest": u.rest_auth_key, "Tus-Resumable": "1.0.0" }
  const c = await fetch(destino, { method: "POST", headers: { ...h, "Upload-Length": String(conteudo.byteLength), "Upload-Offset": "0" } })
  if (c.status !== 201) throw new Error("Upload de " + nome + " recusado (" + c.status + "): " + (await c.text()))
  const p = await fetch(destino, {
    method: "PATCH",
    headers: { ...h, "Content-Type": "application/offset+octet-stream", "Upload-Offset": "0" },
    body: new Blob([conteudo as Uint8Array<ArrayBuffer>]),
    signal: AbortSignal.timeout(10 * 60_000),
  })
  if (p.status !== 204) throw new Error("Upload de " + nome + " falhou (" + p.status + "): " + (await p.text()))
}

function senhaForte(n = 24) {
  const a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  const b = crypto.randomBytes(n)
  let s = Array.from(b, (x) => a[x % a.length]).join("")
  return "A" + s.slice(3) + "a7" // garante maiúscula, minúscula e número
}

// ---------- Job de implantação (fica em memória da central; a tela acompanha) ----------

export type StatusEtapa = "pendente" | "rodando" | "ok" | "erro"
export interface Publicacao {
  slug: string
  status: "rodando" | "ok" | "erro"
  etapas: { id: string; nome: string; status: StatusEtapa; detalhe?: string }[]
  erro?: string
  resultado?: { dominio: string; url: string; admin: { email: string; senha: string }; primeiroAcesso: string; versao: string; log: string[] }
  // estado para retomar
  ctx: { planoId?: number; dominio?: string; username?: string; enviado?: boolean; token?: string; emailAdmin: string; senhaAdmin: string; convite?: string }
}

const ETAPAS: [string, string][] = [
  ["site", "Criar o site na Hostinger"],
  ["pacote", "Gerar o pacote"],
  ["envio", "Enviar os arquivos"],
  ["instalar", "Instalar e colocar o conteúdo"],
]

const g = globalThis as typeof globalThis & { __tbPublicacoes?: Map<string, Publicacao> }
const jobs = (g.__tbPublicacoes ??= new Map())

/** Visão para o navegador: sem segredos de banco/token. */
export function verPublicacao(slug: string) {
  const j = jobs.get(slug)
  if (!j) return null
  const { ctx, ...resto } = j
  return { ...resto, dominio: ctx.dominio ?? null }
}

export function iniciarPublicacao(slug: string, opcoes: { planoId: number; dominio?: string; emailAdmin: string }) {
  const atual = jobs.get(slug)
  if (atual?.status === "rodando") throw new Error("Já tem uma publicação deste site em andamento.")
  // Retoma de onde parou se for o mesmo destino; senão começa do zero
  const mesmo = atual && atual.status === "erro" && atual.ctx.planoId === opcoes.planoId && (!opcoes.dominio || atual.ctx.dominio === opcoes.dominio)
  const job: Publicacao = mesmo
    ? { ...atual!, status: "rodando", erro: undefined }
    : {
        slug,
        status: "rodando",
        etapas: ETAPAS.map(([id, nome]) => ({ id, nome, status: "pendente" })),
        ctx: { planoId: opcoes.planoId, dominio: opcoes.dominio || undefined, emailAdmin: opcoes.emailAdmin, senhaAdmin: senhaForte(16), convite: senhaForte(24) },
      }
  job.ctx.emailAdmin = opcoes.emailAdmin
  job.ctx.convite ??= senhaForte(24)
  jobs.set(slug, job)
  rodar(job).catch(() => {})
}

async function etapa(job: Publicacao, id: string, fn: () => Promise<string | void>) {
  const e = job.etapas.find((x) => x.id === id)!
  if (e.status === "ok") return
  e.status = "rodando"
  e.detalhe = undefined
  try {
    e.detalhe = (await fn()) || undefined
    e.status = "ok"
  } catch (err) {
    e.status = "erro"
    e.detalhe = err instanceof Error ? err.message : String(err)
    throw err
  }
}

async function rodar(job: Publicacao) {
  const c = job.ctx
  try {
    await etapa(job, "site", async () => {
      if (c.dominio) {
        const existe = await siteHostinger(c.dominio)
        if (existe) {
          c.username = existe.username
          return "Já existia: " + c.dominio
        }
      }
      const inicio = await api<any>("POST", "/api/hosting/v1/orders/" + c.planoId + "/onboardings", c.dominio ? { domain: c.dominio } : {})
      c.dominio = inicio.domain
      for (let i = 0; i < 90; i++) {
        const lista = await api<any[]>("GET", "/api/hosting/v1/onboardings?order_id=" + c.planoId + "&domain=" + encodeURIComponent(c.dominio!))
        const o = (Array.isArray(lista) ? lista : (lista as any)?.data ?? []).find((x: any) => x.domain === c.dominio)
        if (o?.status === "completed") { c.username = o.username; break }
        if (o?.status === "failed") throw new Error(o.error?.message ?? "A Hostinger não conseguiu criar o site.")
        await esperar(10_000)
      }
      if (!c.username) c.username = (await siteHostinger(c.dominio!))?.username
      if (!c.username) throw new Error("O site ainda está sendo criado na Hostinger. Tente de novo em alguns minutos.")
      return c.dominio
    })

    let zip = ""
    await etapa(job, "pacote", async () => {
      const saida = await tipobox(["pacote", job.slug, "--url=https://" + c.dominio, "--admin-email=" + c.emailAdmin], { TIPOBOX_ADMIN_SENHA: c.senhaAdmin, TIPOBOX_CONVITE: c.convite! })
      zip = /Pacote gerado: (.+\.zip)/.exec(saida)?.[1] ?? ""
      if (!zip) throw new Error(saida)
      return path.basename(zip)
    })

    await etapa(job, "envio", async () => {
      if (!zip) {
        const saida = await tipobox(["pacote", job.slug, "--url=https://" + c.dominio, "--admin-email=" + c.emailAdmin], { TIPOBOX_ADMIN_SENHA: c.senhaAdmin, TIPOBOX_CONVITE: c.convite! })
        zip = /Pacote gerado: (.+\.zip)/.exec(saida)?.[1] ?? ""
      }
      c.token = crypto.randomBytes(32).toString("hex")
      const hash = crypto.createHash("sha256").update(c.token).digest("hex")
      const expira = Math.floor(Date.now() / 1000) + 2 * 3600
      const script = (await fs.readFile(path.join(RAIZ, "nucleo/raiz/tb-implantar.php"), "utf8"))
        .replace("__TOKEN_HASH__", hash)
        .replace("__EXPIRA__", String(expira))
      const bytes = await fs.readFile(zip)
      await subirArquivo(c.username!, c.dominio!, "tipobox-pacote.zip", bytes)
      await subirArquivo(c.username!, c.dominio!, "tb-implantar.php", new TextEncoder().encode(script))
      return (bytes.byteLength / 1024 / 1024).toFixed(1) + " MB enviados"
    })

    await etapa(job, "instalar", async () => {
      // Domínio novo pode levar uns minutos para responder (DNS/SSL): tenta https e http por até ~5 min
      let ultimoErro = ""
      let base = ""
      for (let i = 0; i < 20 && !base; i++) {
        for (const proto of ["https://", "http://"]) {
          try {
            const r = await fetch(proto + c.dominio + "/tb-implantar.php", {
              method: "POST",
              headers: { "X-TB-Token": c.token! },
              signal: AbortSignal.timeout(300_000),
            })
            const j = await r.json().catch(() => null)
            if (r.ok && j?.ok) { base = proto + c.dominio; break }
            ultimoErro = j?.erro ? String(j.erro) : "HTTP " + r.status
            if (r.status === 403 || r.status === 410 || r.status === 500) throw new ErroFatal(ultimoErro)
            // 404 depois de já ter extraído numa tentativa anterior: segue para a visita
            if (r.status === 404 && j?.erro) { base = proto + c.dominio; break }
          } catch (err) {
            if (err instanceof ErroFatal) throw err
            ultimoErro = proto + ": " + (err instanceof Error ? (err.cause as Error)?.message || err.message : String(err))
          }
        }
        if (!base) await esperar(15_000)
      }
      if (!base) throw new Error("O domínio não respondeu (" + ultimoErro + "). Se o domínio é novo, confira se o DNS já aponta para a Hostinger e clique em Tentar de novo.")

      // Primeira visita: o site se instala sozinho (SQLite + admin + conteúdo)
      const r = await fetch(base + "/api/sessao", { signal: AbortSignal.timeout(120_000) })
      const texto = await r.text()
      if (!r.ok) throw new Error("O site respondeu " + r.status + ": " + texto.slice(0, 300))
      const versao = (JSON.parse(texto) as { versao?: string }).versao ?? ""
      job.resultado = { dominio: c.dominio!, url: base, admin: { email: c.emailAdmin, senha: c.senhaAdmin }, primeiroAcesso: base + "/tb-admin/primeiro-acesso?c=" + c.convite, versao, log: ["Instalado na primeira visita (SQLite)."] }
      return "No ar em " + base
    })

    job.status = "ok"
    c.token = undefined
  } catch (err) {
    job.status = "erro"
    job.erro = err instanceof Error ? err.message : String(err)
  }
}
