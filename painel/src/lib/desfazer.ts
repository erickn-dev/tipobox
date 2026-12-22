import type { QueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { api } from "./api"

/** Aviso depois de apagar um item, com o "Desfazer". O item arquivado mantém o mesmo id. */
export function avisarArquivado(qc: QueryClient, id: number, tipo: string) {
  toast.success("Foi para o Arquivo.", {
    action: {
      label: "Desfazer",
      onClick: async () => {
        try {
          await api.restaurar(id)
          qc.invalidateQueries({ queryKey: ["itens", tipo] })
          qc.invalidateQueries({ queryKey: ["arquivo"] })
          toast.success("Restaurado.")
        } catch (e) {
          toast.error((e as Error).message)
        }
      },
    },
  })
}
