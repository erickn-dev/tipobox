import { createMiddleware } from "@tanstack/react-start"
import { getRequestHeader } from "@tanstack/react-start/server"

/**
 * A central não tem login: ela roda no computador de quem usa. O que protege as ações é só aceitar
 * pedido feito pela própria tela dela. Outro site aberto no navegador (até um site local, em outra porta) é recusado.
 */
export const soLocal = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const host = getRequestHeader("host") ?? ""
  const origem = getRequestHeader("origin")
  const deOnde = getRequestHeader("sec-fetch-site")
  if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) || (origem && origem !== "http://" + host) || (deOnde && deOnde !== "same-origin")) {
    throw new Error("Pedido recusado: só a tela da central pode fazer isso.")
  }
  return next()
})
