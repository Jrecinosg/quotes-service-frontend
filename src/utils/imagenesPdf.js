// Imágenes para los PDF, preparadas en el navegador: fotos nítidas sin volver a comprimir las que ya sirven, logo del
// cliente en PNG (el generador no admite WEBP) y firma sin peso de más.
import { resizeImage, blobToDataUrl } from "./imageResize";

const abrir = (src) => new Promise((ok, mal) => {
  const img = new Image();
  img.onload = () => ok(img);
  img.onerror = () => mal(new Error("La imagen no se pudo leer"));
  img.src = src;
});

const lienzo = (img, ancho, alto) => {
  const c = document.createElement("canvas");
  c.width = ancho;
  c.height = alto;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, ancho, alto);
  return [c, ctx];
};

/** Foto lista para el PDF: { src, width, height }. Si ya es un JPEG derecho y no excede `lado`, va tal cual (sin perder calidad). */
export async function fotoParaPdf(blob, lado) {
  if (blob.type === "image/jpeg") {
    const inicio = new TextDecoder("latin1").decode(await blob.slice(0, 65536).arrayBuffer());
    // Con datos EXIF puede venir girada: esas se vuelven a dibujar derechas.
    if (inicio.startsWith("\xff\xd8") && !inicio.includes("Exif\0")) {
      const src = await blobToDataUrl(blob);
      const img = await abrir(src);
      if (Math.max(img.naturalWidth, img.naturalHeight) <= lado) return { src, width: img.naturalWidth, height: img.naturalHeight };
    }
  }
  const r = await resizeImage(blob, { maxSide: lado, quality: 0.82 });
  return { src: await blobToDataUrl(r.blob), width: r.width, height: r.height };
}

/** Firma del servidor -> PNG de 800 px de ancho como mucho (en la hoja mide 5 cm). */
export async function firmaParaPdf(blob) {
  const src = await blobToDataUrl(blob);
  const img = await abrir(src);
  if (img.naturalWidth <= 800) return src;
  return lienzo(img, 800, Math.round((800 * img.naturalHeight) / img.naturalWidth))[0].toDataURL("image/png");
}

const LOGO = { ancho: 1200, alto: 420 }; // más de 500 puntos por pulgada en su recuadro de 150 x 52 pt
/**
 * Logo del cliente -> PNG sin el margen vacío que traiga el archivo (así queda alineado con el margen de la hoja).
 * Solo PNG, JPG o WEBP. Sin logo o si no se puede leer: null, y el documento sale sin él.
 */
export async function logoParaPdf(dataUrl) {
  if (!/^data:image\/(png|jpe?g|webp);base64,/.test(dataUrl || "")) return null;
  try {
    const img = await abrir(dataUrl);
    const escala = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const [w, h] = [Math.max(1, Math.round(img.naturalWidth * escala)), Math.max(1, Math.round(img.naturalHeight * escala))];
    const [entero, ctx] = lienzo(img, w, h);
    const px = ctx.getImageData(0, 0, w, h).data;
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const i = (y * w + x) * 4;
        if (px[i + 3] > 12 && Math.min(px[i], px[i + 1], px[i + 2]) < 244) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          y1 = y;
        }
      }
    }
    if (x1 < 0) return null; // todo blanco o transparente
    const [cw, ch] = [x1 - x0 + 1, y1 - y0 + 1];
    const k = Math.min(1, LOGO.ancho / cw, LOGO.alto / ch);
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(cw * k));
    c.height = Math.max(1, Math.round(ch * k));
    const salida = c.getContext("2d");
    salida.imageSmoothingQuality = "high";
    salida.drawImage(entero, x0, y0, cw, ch, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  } catch (e) {
    console.warn("El logo del cliente no se pudo poner en el PDF:", e?.message || e);
    return null;
  }
}
