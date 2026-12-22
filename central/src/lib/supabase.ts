import { createClient } from "@supabase/supabase-js"

// No app do Windows vem da tela Conexões (app/servidor.mjs); no navegador, do .env
const app = (globalThis as { __TB?: { supabaseUrl: string; supabaseChave: string } }).__TB
const url = app?.supabaseUrl || (import.meta.env.VITE_SUPABASE_URL as string | undefined)
const anon = app?.supabaseChave || (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)

/** App instalado: PHP e Supabase se trocam na tela Conexões. */
export const appInstalado = Boolean(app)
export const supabaseConfigurado = Boolean(url && anon)

/** Só para a aba Produção (opcional): login e leitura/escrita das tabelas da central, com RLS. */
export const supabase = createClient(url || "http://localhost", anon || "sem-chave", {
  auth: { persistSession: true, autoRefreshToken: true },
})
