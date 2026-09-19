/** Lê um arquivo de imagem; preserva GIFs animados e otimiza os demais formatos. */
export async function fileToAvatarDataUrl(file: File, size = 256, quality = 0.85) {
  if (!file.type.startsWith("image/")) throw new Error("Selecione um arquivo de imagem.");
  if (file.size > 10 * 1024 * 1024) throw new Error("Imagem muito grande (máx. 10MB).");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.onerror = () => reject(new Error("Falha ao ler o arquivo."));
    fr.readAsDataURL(file);
  });

  // Canvas mantém apenas o primeiro quadro. O GIF precisa permanecer original.
  if (file.type === "image/gif") {
    if (file.size > 3 * 1024 * 1024) throw new Error("GIF muito grande (máx. 3MB).");
    return dataUrl;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Imagem inválida."));
    el.src = dataUrl;
  });

  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Navegador sem suporte a canvas.");
  ctx.drawImage(
    img,
    (img.width - side) / 2,
    (img.height - side) / 2,
    side,
    side,
    0,
    0,
    size,
    size,
  );
  return canvas.toDataURL("image/jpeg", quality);
}
