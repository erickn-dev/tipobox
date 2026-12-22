import { useEffect, useState } from "react"
import { supabase } from "./supabase"

const logado = async () => (await supabase.auth.getSession()).data.session !== null

/** Entrou no Supabase? null enquanto não se sabe. Sem login, só a aba Produção fica de fora. */
export function useLogado(): boolean | null {
  const [v, setV] = useState<boolean | null>(null)
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, sessao) => setV(sessao !== null))
    return () => data.subscription.unsubscribe()
  }, [])
  return v
}

export interface SiteDb { id: string; slug: string; nome: string; dominio: string | null; versao_tipobox: string | null }

/** Sites cadastrados no Supabase da central (produção). Sem login, nenhum. */
export async function sitesDb(): Promise<SiteDb[]> {
  if (!(await logado())) return []
  const { data, error } = await supabase.from("sites").select("id, slug, nome, dominio, versao_tipobox")
  if (error) throw new Error(error.message)
  return data ?? []
}

/** Tira o site do Supabase, mas só se ele não tem domínio de produção (esse continua sendo acompanhado). */
export async function esquecerSeSemProducao(slug: string): Promise<boolean> {
  if (!(await logado())) return false
  const { data, error } = await supabase.from("sites").delete().eq("slug", slug).is("dominio", null).select("id")
  if (error) throw new Error(error.message)
  return (data?.length ?? 0) > 0
}

/** Depois de publicar: grava o domínio e a versão e registra no histórico de deploys. */
export async function registrarPublicacao(slug: string, nome: string, dominio: string, versao: string, log: string) {
  if (!(await logado())) return
  const { data, error } = await supabase
    .from("sites")
    .upsert({ slug, nome, dominio, versao_tipobox: versao, hospedagem: "hostinger", atualizado_em: new Date().toISOString() }, { onConflict: "slug" })
    .select("id")
    .single()
  if (error) throw new Error(error.message)
  const { data: u } = await supabase.auth.getUser()
  const r = await supabase.from("deploys").insert({ site_id: data.id, tipo: "hostinger", status: "ok", versao, log, criado_por: u.user?.email ?? null })
  if (r.error) throw new Error(r.error.message)
}

/** Registro automático (criou, importou, gerou zip): sem login não faz nada. */
export async function registrarSite(slug: string, nome: string, dominio: string | null) {
  if (await logado()) await salvarDominio(slug, nome, dominio)
}

/** Grava (ou cria) o site no Supabase com o domínio de produção. */
export async function salvarDominio(slug: string, nome: string, dominio: string | null) {
  const { error } = await supabase
    .from("sites")
    .upsert({ slug, nome, dominio: dominio || null, atualizado_em: new Date().toISOString() }, { onConflict: "slug" })
  if (error) throw new Error(error.message)
}
