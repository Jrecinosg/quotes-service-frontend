// Cuántos renglones ocupa un texto en Open Sans, sin navegador ni React (los pies de foto se calculan antes de dibujar).
// Anchos de la letra regular (1/1000 del tamaño) para los caracteres 32..126, tomados del archivo de la letra.
const ANCHOS = [260, 264, 398, 646, 572, 827, 729, 219, 295, 295, 551, 572, 259, 322, 263, 367, 572, 572, 572, 572, 572, 572, 572, 572, 572, 572, 263, 263, 572, 572, 572, 432, 896, 632, 646, 630, 726, 556, 516, 727, 737, 279, 269, 612, 522, 899, 753, 778, 602, 778, 617, 548, 551, 729, 596, 923, 578, 559, 572, 327, 367, 327, 572, 438, 277, 556, 612, 479, 612, 562, 336, 543, 613, 252, 252, 525, 252, 926, 613, 602, 612, 612, 409, 477, 356, 613, 500, 775, 523, 501, 469, 375, 549, 375, 572];
const HOLGURA = 1.03; // la seminegrita ("Fig. 3.") es un poco más ancha

export const anchoTexto = (texto, tamano) => {
  let n = 0;
  for (const c of String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "")) n += ANCHOS[c.charCodeAt(0) - 32] ?? 620;
  return (n * tamano * HOLGURA) / 1000;
};

export const renglones = (texto, ancho, tamano) => {
  let filas = 1;
  let x = 0;
  const espacio = anchoTexto(" ", tamano);
  for (const palabra of String(texto || "").split(/\s+/).filter(Boolean)) {
    const w = anchoTexto(palabra, tamano);
    if (x > 0 && x + espacio + w > ancho) { filas += 1; x = 0; }
    if (w > ancho) { filas += Math.ceil(w / ancho) - 1; x = w % ancho; } else x += (x > 0 ? espacio : 0) + w;
  }
  return filas;
};
