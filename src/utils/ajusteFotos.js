// Reparto del anexo fotográfico hoja por hoja (reglas del dueño: ninguna hoja a medio llenar, ninguna foto recortada).
// En una fila todas las fotos llevan el mismo alto y llegan a los dos márgenes; el alto se ajusta para llenar cada hoja.
// Lo normal son 3 por fila; 4 (solo verticales), 2 o 1 se usan para no dejar una foto suelta. Función pura.
import { renglones } from "./anchoTexto";

export const GAP = 9;
export const PIE = { tamano: 9.5, renglon: 12.8, arriba: 4, abajo: 9 };
const TOPE_ALTO = { 1: 260, 2: 300, 3: 300, 4: 300 };
const CASTIGO = { 1: 9, 2: 3, 3: 0, 4: 7 }; // por usar filas que no son de 3
const COSTO_HOJA = 14;

const aspecto = (p) => (p.width > 0 && p.height > 0 ? Math.min(3.2, Math.max(0.35, p.width / p.height)) : 4 / 3);
export const textoPie = (p) => `Fig. ${p.number}.${p.caption ? ` ${p.caption}` : ""}`;

/** Medidas de una fila con fotos de alto `h`: anchos, ancho de cada pie, separación, renglones de pie y alto total. */
export function medidasFila(fotos, h, contentW) {
  const anchos = fotos.map((p) => h * aspecto(p));
  const total = anchos.reduce((a, b) => a + b, 0);
  const n = fotos.length;
  // Fila corta (1 o 2 fotos): se separan como si fuera de 3, para que sigan las columnas de la fila de arriba.
  const columnas = n >= 3 ? n : 3;
  const gap = Math.max(GAP, (contentW - (total / n) * columnas) / (columnas - 1));
  const gapReal = n > 1 && total + gap * (n - 1) > contentW ? Math.max(GAP, (contentW - total) / (n - 1)) : gap;
  // El pie puede ocupar su columna completa (foto + separación, menos un respiro), sin pasar del margen derecho.
  let x = 0;
  const pies = anchos.map((w) => {
    const libre = Math.min(w + gapReal - GAP, contentW - x);
    x += w + gapReal;
    return Math.max(w, libre);
  });
  const filasPie = Math.max(...fotos.map((p, i) => renglones(textoPie(p), pies[i], PIE.tamano)));
  return { anchos, pies, gap: gapReal, filasPie, alto: h + PIE.arriba + filasPie * PIE.renglon + PIE.abajo };
}

function limites(fotos, contentW) {
  const suma = fotos.reduce((t, p) => t + aspecto(p), 0);
  const natural = Math.min(TOPE_ALTO[fotos.length], (contentW - (fotos.length - 1) * GAP) / suma);
  return { max: natural, min: natural <= 150 ? natural * 0.85 : Math.max(140, natural * 0.5), suma };
}

/**
 * bloques: [{ fotos: [{ width, height, caption, number }], lead, cont, mt }]
 *   lead = alto del título; cont = alto del título "(continuación)"; mt = aire antes del título si no abre la hoja.
 * alto = alto útil de una hoja; primera = lo que queda libre en la hoja donde termina el texto.
 * Devuelve [[{ blk, from, count, h, lead: 'full'|'cont'|null }]] (la primera lista es para la hoja del texto y puede ir vacía).
 */
export function planearPaginas(bloques, { alto, primera, contentW }) {
  const memo = new Map();
  const fin = (b) => b >= bloques.length;

  // Mayor alto de fotos que cabe en la hoja (t = 1: tamaño natural; 0: el mínimo legible).
  const ajustar = (filas, capacidad) => {
    for (let paso = 20; paso >= 0; paso -= 1) {
      const t = paso / 20;
      let usado = 0;
      const pies = [];
      const hs = filas.map((f) => {
        const h = f.min + t * (f.max - f.min);
        const m = medidasFila(f.fotos, h, contentW);
        pies.push(m.filasPie);
        usado += f.fijo + m.alto;
        return h;
      });
      if (usado <= capacidad) return { hs, usado, pies };
    }
    return null;
  };

  const mejorDesde = (b, p, esPrimera) => {
    if (fin(b)) return { costo: 0, paginas: [] };
    const llave = `${b}:${p}:${esPrimera}`;
    if (memo.has(llave)) return memo.get(llave);
    const capacidad = esPrimera ? primera : alto;
    let mejor = null;

    const cerrar = (filas, nb, np) => {
      const a = ajustar(filas, capacidad);
      if (!a) return;
      const resto = mejorDesde(nb, np, false);
      if (!resto) return;
      const hueco = Math.max(0, capacidad - a.usado) / alto;
      let costo = hueco * hueco * (fin(nb) ? 60 : 100) + COSTO_HOJA + resto.costo;
      filas.forEach((f, i) => {
        const n = f.fotos.length;
        const suelta = f.termina && n < 3; // ya no quedaban más fotos en su grupo
        const aire = 1 - (f.suma * a.hs[i] + (n - 1) * GAP) / contentW;
        costo += suelta ? (bloques[f.blk].fotos.length > n ? CASTIGO[n] : 0) : CASTIGO[n] + 110 * aire * aire;
        costo += 2 * Math.max(0, a.pies[i] - 4); // pies de muchos renglones bajo una foto angosta
      });
      if (!mejor || costo < mejor.costo) {
        mejor = { costo, paginas: [filas.map((f, i) => ({ blk: f.blk, from: f.from, count: f.fotos.length, lead: f.lead, h: a.hs[i] })), ...resto.paginas] };
      }
    };

    const llenar = (bi, pi, filas, usadoMin) => {
      if (filas.length) cerrar(filas, bi, pi);
      if (fin(bi)) return;
      const bloque = bloques[bi];
      const total = bloque.fotos.length;
      const abre = !filas.length && !esPrimera;
      const lead = pi === 0 ? "full" : filas.length === 0 ? "cont" : null;
      const fijo = lead === "full" ? bloque.lead + (abre ? 0 : bloque.mt) : lead === "cont" ? bloque.cont : 0;
      for (const k of [3, 4, 2, 1]) {
        if (pi + k > total) continue;
        const fotos = bloque.fotos.slice(pi, pi + k);
        const m = limites(fotos, contentW);
        if (k === 4 && m.max < 140) continue; // cuatro horizontales saldrían diminutas
        const minimo = usadoMin + fijo + medidasFila(fotos, m.min, contentW).alto;
        if (minimo > capacidad) continue;
        const termina = pi + k === total;
        llenar(termina ? bi + 1 : bi, termina ? 0 : pi + k, [...filas, { ...m, fotos, blk: bi, from: pi, lead, fijo, termina }], minimo);
      }
    };

    llenar(b, p, [], 0);
    // La hoja del texto puede quedarse como está si no cabe ni una fila debajo.
    if (esPrimera) {
      const resto = mejorDesde(b, p, false);
      const costo = resto ? resto.costo + 100 * (primera / alto) ** 2 : Infinity;
      if (resto && (!mejor || costo < mejor.costo)) mejor = { costo, paginas: [[], ...resto.paginas] };
    }
    memo.set(llave, mejor);
    return mejor;
  };

  return mejorDesde(0, 0, true)?.paginas || null;
}
