/** Endereço público do site (tipobox.json → site.url). Em dev, o painel roda no Vite (5173) e o site no PHP (8080). */
export function urlSite(base: string | undefined, caminho = "/"): string {
  const b = (base ?? "").replace(/\/+$/, "")
  return (b || "") + (caminho.startsWith("/") ? caminho : "/" + caminho)
}
