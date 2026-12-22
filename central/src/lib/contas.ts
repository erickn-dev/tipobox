import { useServerFn } from "@tanstack/react-start"
import { useQuery } from "@tanstack/react-query"
import { verContas } from "./api"

/** Contas e programas deste computador (Configurações e barra lateral usam a mesma consulta). */
export function useContas() {
  const ver = useServerFn(verContas)
  return useQuery({ queryKey: ["contas"], queryFn: () => ver(), staleTime: 10 * 60_000, retry: false })
}
