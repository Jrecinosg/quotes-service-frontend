// Ajuste de fotos hoja por hoja (regla del dueño, 2026-12-04): ningún informe con fotos debe quedar con hojas a medio
// llenar. Con las alturas MEDIDAS del texto y la firma, decide cuántas fotos van en cada fila (3, 2 o 1) y qué alto
// lleva cada una para llenar cada hoja, sin recortar ni deformar. Función pura: no depende de React ni del navegador.

export const GAP = 9;
const CAPTION_LINE = 10;
const GRID_TOP = 6.5;
// Por cantidad de fotos en la fila: alto mínimo, alto máximo y "costo" de usar filas con menos de 3.
const MIN = { 3: 150, 2: 165, 1: 210 };
const CAP = { 3: 300, 2: 320, 1: 340 };
const PREF = { 3: 0, 2: 1.2, 1: 4 };
const PAGE_COST = 14;

export const anchoColumna = (k, contentW) => (k === 1 ? Math.min(contentW, 2 * ((contentW - 2 * GAP) / 3) + GAP) : (contentW - (k - 1) * GAP) / k);
const aspecto = (p) => (p.width > 0 && p.height > 0 ? p.width / p.height : 4 / 3);

function medidasDeFila(fotos, contentW) {
  const k = fotos.length;
  const w = anchoColumna(k, contentW);
  const natural = Math.max(...fotos.map((p) => w / aspecto(p))); // más alto que esto solo agregaría fondo gris
  const max = Math.min(natural, CAP[k]);
  const min = Math.min(MIN[k], max);
  const lineas = Math.max(...fotos.map((p) => Math.ceil(((String(p.caption || '').length + 14) * 3.9) / w)));
  return { k, min, max, extra: GRID_TOP + Math.max(1, lineas) * CAPTION_LINE + 3.5 };
}

/**
 * bloques: [{ fotos: [{ width, height, caption }], lead, cont, tail, fijo }]
 *   lead = alto del título + texto; cont = alto del título "(continuación)"; tail = alto de la firma (solo el último);
 *   fijo = alto de un bloque sin fotos.
 * Devuelve [[{ blk, from, count, h, lead: 'full'|'cont'|null, tail }]] (una lista por hoja) o null si no se puede ajustar.
 */
export function planearPaginas(bloques, { alto, primera, contentW }) {
  const memo = new Map();
  const fin = (b) => b >= bloques.length;

  const mejorDesde = (b, p, esPrimera) => {
    if (fin(b)) return { costo: 0, paginas: [] };
    const llave = `${b}:${p}:${esPrimera}`;
    if (memo.has(llave)) return memo.get(llave);
    const capacidad = alto - (esPrimera ? primera : 0);
    let mejor = null;

    const cerrar = (items, usadoMax, pref, nb, np) => {
      const resto = mejorDesde(nb, np, false);
      if (!resto) return;
      const hueco = Math.max(0, capacidad - usadoMax) / alto;
      const peso = fin(nb) ? 70 : 100;
      const costo = hueco * hueco * peso + pref + PAGE_COST + resto.costo;
      if (!mejor || costo < mejor.costo) mejor = { costo, paginas: [items, ...resto.paginas] };
    };

    const llenar = (bi, pi, items, usadoMin, usadoMax, pref) => {
      if (items.length) cerrar(items, usadoMax, pref, bi, pi);
      if (fin(bi)) return;
      const bloque = bloques[bi];
      const total = bloque.fotos.length;
      if (!total) {
        const h = bloque.fijo;
        if (usadoMin + h <= capacidad) llenar(bi + 1, 0, [...items, { blk: bi, count: 0, fijo: h }], usadoMin + h, usadoMax + h, pref);
        return;
      }
      const lead = pi === 0 ? 'full' : items.length === 0 ? 'cont' : null;
      const altoLead = lead === 'full' ? bloque.lead : lead === 'cont' ? bloque.cont : 0;
      for (const k of [3, 2, 1]) {
        if (pi + k > total) continue;
        const m = medidasDeFila(bloque.fotos.slice(pi, pi + k), contentW);
        const termina = pi + k === total;
        const tail = termina ? bloque.tail : 0;
        const fijo = altoLead + m.extra + tail;
        if (usadoMin + fijo + m.min > capacidad) continue;
        // Última fila incompleta porque ya no quedan fotos: no se castiga.
        const castigo = k < 3 && !(termina && total - pi === k) ? PREF[k] : PREF[k] / 3;
        const item = { blk: bi, from: pi, count: k, min: m.min, max: m.max, fijo, lead, tail: termina && bloque.tail > 0 };
        llenar(termina ? bi + 1 : bi, termina ? 0 : pi + k, [...items, item], usadoMin + fijo + m.min, usadoMax + fijo + m.max, pref + castigo);
      }
    };

    llenar(b, p, [], 0, 0, 0);
    // La primera hoja puede quedarse solo con el encabezado si ni una fila cabe debajo.
    if (!mejor && esPrimera) {
      const resto = mejorDesde(b, p, false);
      if (resto) mejor = { costo: resto.costo + 100, paginas: [[], ...resto.paginas] };
    }
    memo.set(llave, mejor);
    return mejor;
  };

  const plan = mejorDesde(0, 0, true);
  if (!plan) return null;
  return plan.paginas.map((items, i) => {
    const capacidad = alto - (i === 0 ? primera : 0);
    const fijo = items.reduce((t, x) => t + x.fijo, 0);
    const filas = items.filter((x) => x.count);
    const min = filas.reduce((t, x) => t + x.min, 0);
    const holgura = filas.reduce((t, x) => t + (x.max - x.min), 0);
    const t = holgura > 0 ? Math.max(0, Math.min(1, (capacidad - fijo - min) / holgura)) : 0;
    return items.map((x) => (x.count ? { ...x, h: x.min + t * (x.max - x.min) } : x));
  });
}
