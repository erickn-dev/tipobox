import { createFileRoute } from "@tanstack/react-router"

/** Endereço que a IA usa (lib/ia.server.ts). Só atende com a chave da aba IA. */
export const Route = createFileRoute("/mcp")({
  server: {
    handlers: {
      POST: async ({ request }) => (await import("@/lib/ia.server")).atenderMcp(request),
      GET: () => new Response(null, { status: 405, headers: { Allow: "POST" } }),
    },
  },
})
