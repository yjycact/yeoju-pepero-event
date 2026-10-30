"use client";

/**
 * Vercel 서버 요청 한도(약 4.5MB)를 넘지 않도록, 4MB를 넘는 사진만 브라우저에서 JPEG로 줄입니다.
 * (참가자는 최대 5MB 사진까지 선택 가능 / 스크린샷은 대부분 줄이지 않고 그대로 전송)
 */
export const DIRECT_UPLOAD_LIMIT = 4 * 1024 * 1024;
const MAX_SIDE = 2400;

async function loadImage(file: Blob): Promise<{ draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void; width: number; height: number; close: () => void }> {
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file);
      return { draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h), width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* 아래 방식으로 재시도 */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("decode failed"));
      el.src = url;
    });
    return { draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h), width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

export async function prepareProofImage(file: File): Promise<{ blob: Blob; name: string }> {
  if (file.size <= DIRECT_UPLOAD_LIMIT) return { blob: file, name: file.name || "proof" };
  const img = await loadImage(file);
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    img.draw(ctx, w, h);
    for (const q of [0.88, 0.8, 0.7, 0.6, 0.5]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= DIRECT_UPLOAD_LIMIT) return { blob, name: "proof.jpg" };
    }
    throw new Error("still too large");
  } finally {
    img.close();
  }
}
