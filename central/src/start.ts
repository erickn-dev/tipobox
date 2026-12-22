import { createStart } from "@tanstack/react-start"

// A central é só do Erick e o login do Supabase fica no navegador: sem SSR, tudo roda no cliente,
// e o que precisa de servidor (arquivos, zip, SSH) vai por server functions autenticadas.
export const startInstance = createStart(() => ({
  defaultSsr: false,
}))
