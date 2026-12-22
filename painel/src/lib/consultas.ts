import { queryOptions } from "@tanstack/react-query"
import { api } from "./api"
import { consultarVersao } from "./atualizacao"

export const qSessao = queryOptions({ queryKey: ["sessao"], queryFn: api.sessao, staleTime: 60_000 })
export const qSite = queryOptions({ queryKey: ["site"], queryFn: api.site, staleTime: 5 * 60_000 })
export const qItens = (tipo: string) => queryOptions({ queryKey: ["itens", tipo], queryFn: () => api.itens(tipo) })
export const qItem = (id: number) => queryOptions({ queryKey: ["item", id], queryFn: () => api.item(id) })
export const qUsuarios = queryOptions({ queryKey: ["usuarios"], queryFn: api.usuarios, staleTime: 0 })
export const qConfiguracoes = queryOptions({ queryKey: ["configuracoes"], queryFn: api.configuracoes, staleTime: 0, refetchOnWindowFocus: false })
export const qArquivo = queryOptions({ queryKey: ["arquivo"], queryFn: api.arquivo, staleTime: 0 })
export const qVersao = queryOptions({ queryKey: ["versao"], queryFn: () => consultarVersao(), staleTime: 60 * 60_000 })
