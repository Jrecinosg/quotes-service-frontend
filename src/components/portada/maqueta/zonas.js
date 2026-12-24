// Los botones invisibles sobre la maqueta: cada equipo es su propio botón (44 px como mínimo) y lleva un rótulo que no tapa a nadie.
import { EQUIPOS } from "./vistas";

const hecho = new WeakMap();
const VECINOS = [["alarmas", "acceso", .5], ["redes", "firewall", .85], ["ia", "sistemas", .5]];

/**
 * Dónde puede ir el rótulo de cada equipo en pantalla ancha, en puntos desde la esquina de su botón y en orden de preferencia.
 * Todos los lugares quedan fuera de la ronda de las personas. m: puntos por metro.
 */
function lugares(id, { an, al, w, h, y, m }) {
  const centro = (w - an) / 2, medio = (h - al) / 2, arriba = -al - 6;
  if (id === "video") return [[w + 8 - an, arriba]];
  if (id === "alarmas") return [[w / 2 + .3 * m, h / 2 + .24 * m], [-an - 1, medio]]; // abajo a la derecha, sin tapar la esquina del gabinete; o a la izquierda, sobre la fachada
  if (id === "acceso") return [[Math.min(centro - .5 * m, w / 2 + 1.1 * m - an), h / 2 + 1.72 * m]]; // al frente de la banqueta, delante de quien usa el lector
  if (id === "redes") return [[0, arriba]]; // hacia la derecha: lejos de la azotea
  if (id === "enlaces") return [[w + 12, -al * .52]]; // a la derecha del plato, fuera de la ronda del técnico
  if (id === "firewall") return [[-an - 6, medio], [w / 2 + .8 * m, h / 2 - 1.5 * m - al]]; // a la izquierda, o arriba del gabinete
  return [[centro, id === "sistemas" || y <= 44 ? h + 6 : arriba]];
}
const tapa = (x, y, an, al, z) => x < z.x + z.w / 2 && x + an > z.x - z.w / 2 && y < z.y + z.h / 2 && y + al > z.y - z.h / 2;

/**
 * Pone cada botón sobre su equipo y su rótulo donde no tape a otro. En pantalla angosta todos los rótulos comparten un lugar:
 * el hueco bajo la esquina izquierda de la base.
 * marcos: recuadro [x0, y0, x1, y1] de cada equipo en pantalla, en el orden de EQUIPOS · base: los dos extremos del borde de enfrente
 */
export function ubicar(botones, marcos, { W, unidad, base: [a, b] }) {
  const zona = {};
  EQUIPOS.forEach((id, i) => { const a = marcos[i]; zona[id] = { x: (a[0] + a[2]) / 2, y: (a[1] + a[3]) / 2, w: Math.max(44, a[2] - a[0] + 14), h: Math.max(44, a[3] - a[1] + 14) }; });
  // Zonas que no se pisan: si dos equipos quedan muy juntos, primero se ajustan a 44 px y luego se separan.
  for (const [arriba, abajo, parte] of VECINOS) {
    const A = zona[arriba], C = zona[abajo];
    let falta = A.y + A.h / 2 - (C.y - C.h / 2) + 2;
    if (falta <= 0 || Math.abs(A.x - C.x) >= (A.w + C.w) / 2) continue;
    const ra = Math.min(A.h - 44, falta / 2); A.h -= ra; A.y -= ra / 2; falta -= ra;
    const rc = Math.min(C.h - 44, falta); C.h -= rc; C.y += rc / 2; falta -= rc;
    A.y -= falta * parte; C.y += falta * (1 - parte);
  }
  const clave = [window.innerWidth, W, ...marcos.flat()].map(Math.round).join(), talla = `${window.innerWidth},${W},${unidad.toFixed(2)}`, antes = hecho.get(botones);
  if (clave === antes?.clave) return; // nada se movió
  const lugar = antes?.talla === talla ? antes.lugar : {}; // al girar la maqueta con el mouse los rótulos la siguen, pero no cambian de lado
  hecho.set(botones, { clave, talla, lugar });
  const rotulos = botones.map((b) => b.firstElementChild), tallas = rotulos.map((r) => [r.offsetWidth, r.offsetHeight]);
  const ancha = window.innerWidth > 860; // igual que los estilos: cuenta la barra de desplazamiento, que W no incluye
  const izq = ancha ? W * .41 + 6 : 8, der = W - 8; // la columna del texto llega al 41 %
  const fx = Math.max(izq, a[0]), fy = a[1] + (b[1] - a[1]) * (fx + Math.max(...tallas.map(([an]) => an)) - a[0]) / (b[0] - a[0]) + 8;
  botones.forEach((boton, i) => {
    const id = boton.dataset.id, s = zona[id], [an, al] = tallas[i], w = Math.round(s.w), h = Math.round(s.h), x = Math.round(s.x - w / 2), y = Math.round(s.y - h / 2);
    boton.style.cssText = `width:${w}px;height:${h}px;transform:translate(${x}px,${y}px)`;
    const posibles = lugares(id, { an, al, w, h, y, m: unidad }).map(([rx, ry]) => [Math.min(Math.max(x + rx, izq), der - an), Math.max(y + ry, 4), x + rx]);
    lugar[id] ??= posibles.findIndex(([px, py, ideal]) => Math.abs(px - ideal) < .2 * unidad && !EQUIPOS.some((o) => o !== id && tapa(px, py, an, al, zona[o])));
    const [rx, ry] = posibles[lugar[id]] ?? (ancha ? [fx, fy] : [der - an, 4]); // en celular, arriba a la derecha: abajo chocaba con la guía
    rotulos[i].style.cssText = `left:${Math.round(rx - x)}px;top:${Math.round(ry - y)}px`;
  });
}
