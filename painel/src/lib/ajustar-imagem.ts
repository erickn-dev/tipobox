export interface Ajuste { largura: number; altura: number; modo: "cobrir" | "conter" }

/** 1200 x 630 em JPG: o formato que WhatsApp, Facebook, LinkedIn e X mostram grande. */
export const COMPARTILHAR: Ajuste = { largura: 1200, altura: 630, modo: "cobrir" }
export const ICONE: Ajuste = { largura: 512, altura: 512, modo: "conter" }

/** Redimensiona no navegador, antes de enviar. "cobrir" corta no centro (JPG); "conter" mostra tudo com fundo transparente (PNG). */
export async function ajustarImagem(arquivo: File, { largura, altura, modo }: Ajuste): Promise<File> {
  const img = await createImageBitmap(arquivo)
  const tela = document.createElement("canvas")
  tela.width = largura
  tela.height = altura
  const c = tela.getContext("2d")!
  const cobrir = modo === "cobrir"
  if (cobrir) {
    c.fillStyle = "#fff"
    c.fillRect(0, 0, largura, altura)
  }
  const escala = (cobrir ? Math.max : Math.min)(largura / img.width, altura / img.height)
  const [w, h] = [img.width * escala, img.height * escala]
  c.imageSmoothingQuality = "high"
  c.drawImage(img, (largura - w) / 2, (altura - h) / 2, w, h)
  img.close()
  const tipo = cobrir ? "image/jpeg" : "image/png"
  const blob = await new Promise<Blob | null>((ok) => tela.toBlob(ok, tipo, 0.86))
  if (!blob) throw new Error("Não foi possível preparar a imagem.")
  return new File([blob], arquivo.name.replace(/\.\w+$/, "") + (cobrir ? ".jpg" : ".png"), { type: tipo })
}
