// Figuras de cubos: el dibujo de la marca en la pantalla de entrar, las de cuenta y el gafete del perfil. Solo aspecto.
// Cada figura se escribe por filas: n = naranja, a = celeste, b = blanco, B = blanco alto, . = piso.
const COLOR = { n: ["#FFB733", "#FF8A00", "#E65400"], a: ["#63D2FF", "#1296FF", "#0A55E6"], b: ["#FFFFFF", "#C4D8F5", "#86A9DC"] };
COLOR.B = COLOR.b;
const ALTO = { n: 0.95, a: 0.95, b: 0.6, B: 1.9 };
const PISO = ["#15345C", "#183B67", "#132F54", "#1B4273"];
const PARED = ["#15345C", "#183B67", "#132F54", "#17375F"];

// Letras de 5 x 7: cada número es una fila en binario
const LETRA = { A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30], E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17], I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31], M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], Q: [14, 17, 17, 17, 21, 19, 15], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17], Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31] };
// La primera letra en naranja y la segunda en celeste
const escribir = (letras, espacio) => Array.from({ length: 7 }, (_, fila) =>
  letras.map((l, k) => [...LETRA[l][fila].toString(2).padStart(5, "0")].map((b) => (b === "1" ? "na"[k] : ".")).join("")).join(espacio));

// Iniciales de un nombre (dos como máximo), sin tildes. Sin letras del alfabeto queda solo la pared.
const iniciales = (nombre) => String(nombre ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().split(/\s+/).map((p) => p.replace(/[^A-Z]/g, "")[0]).filter(Boolean).slice(0, 2);
export const figuraDeNombre = (nombre) => escribir(iniciales(nombre), "..");

const CUERPO = Array(8).fill("nnnnnnnnnnn");
const ARCO = ["...aaaaa...", "..aaaaaaa..", ".aaa...aaa.", ".aa.....aa.", ".aa.....aa.", ".aa.....aa."];
export const FIGURAS = {
  ac: escribir(["A", "C"], "."),
  // de pie sobre el piso, de arriba hacia abajo
  candado: { pie: [...ARCO, ...CUERPO] },
  abierto: { pie: [...ARCO, ".aa........", ".aa........", ".aa........", ...CUERPO] },
  sobre: ["nnnnnnnnnnn", "bnnnnnnnnnb", "bbnnnnnnnbb", "bbbnnnnnbbb", "bbbbnnnbbbb", "bbbbbnbbbbb", "bbbbbbbbbbb", "bbbbbbbbbbb"],
  visto: [".....nn", ".....nn", ".....nn", ".....nn", ".....nn", ".....nn", "aaaaann", "aaaaann"],
  roto: ["nnnn...aaaa", "n.........a", "n.nn...aa.a", "n.........a", "nnnn...aaaa"],
  alto: ["....nnnn....", "..nnnnnnnn..", ".nnnnnnnnnn.", ".nnnnnnnnnn.", "nnnnnnnnnnnn", "nnBBBBBBBBnn", "nnBBBBBBBBnn", "nnnnnnnnnnnn", ".nnnnnnnnnn.", ".nnnnnnnnnn.", "..nnnnnnnn..", "....nnnn...."],
};

// Tono fijo para cada cuadro: el piso sale igual siempre, sin azar.
const tono = (i, j) => {
  let h = 2166136261;
  for (const c of `grupoac${i},${j}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % 4;
};
const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const variable = (el, nombre) => parseFloat(getComputedStyle(el).getPropertyValue(nombre)) || 0;
const ajustar = (lienzo, cx, W, H) => {
  const r = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
  lienzo.width = Math.round(W * r);
  lienzo.height = Math.round(H * r);
  cx.setTransform(r, 0, 0, r, 0, 0);
};
const trazar = (cx, puntos) => {
  cx.beginPath();
  puntos.forEach((p, i) => (i ? cx.lineTo(...p) : cx.moveTo(...p)));
  cx.closePath();
};

// Letras de frente sobre una pared del mismo cubo (gafete). --res: ancho que tapa la franja a la derecha.
export function montarFrente(lienzo, inicial) {
  const cx = lienzo.getContext("2d");
  let fig = inicial;
  const cara = (color, ...puntos) => { cx.fillStyle = color; trazar(cx, puntos); cx.fill(); };
  const pintar = () => {
    const W = lienzo.clientWidth;
    const H = lienzo.clientHeight;
    if (!W || !H) return;
    ajustar(lienzo, cx, W, H);
    const w = fig[0].length;
    const util = W - variable(lienzo, "--res");
    const c = Math.max(1, Math.floor(Math.min((util * 0.82) / Math.max(w, 7), (H * 0.66) / 7)));
    const canto = Math.round(c * 0.3);
    const x0 = Math.round((util - w * c - canto) / 2);
    const y0 = Math.round((H - 7 * c + canto) / 2);
    cx.fillStyle = "#0E2645";
    cx.fillRect(0, 0, W, H);
    for (let i = -Math.ceil(x0 / c); x0 + i * c < W; i++) {
      for (let j = -Math.ceil(y0 / c); y0 + j * c < H; j++) { cx.fillStyle = PARED[tono(i, j)]; cx.fillRect(x0 + i * c, y0 + j * c, c - 1, c - 1); }
    }
    const cubos = fig.flatMap((fila, j) => [...fila].flatMap((k, i) => (k === "." ? [] : [[x0 + i * c, y0 + j * c, COLOR[k]]])));
    cubos.forEach(([x, y, k]) => {
      cara(k[2], [x + c, y], [x + c + canto, y - canto], [x + c + canto, y + c - canto], [x + c, y + c]);
      cara(k[2], [x, y], [x + canto, y - canto], [x + c + canto, y - canto], [x + c, y]);
    });
    cubos.forEach(([x, y, k]) => { cx.fillStyle = k[0]; cx.fillRect(x, y, c, c); });
  };
  pintar();
  const ojo = new ResizeObserver(pintar);
  ojo.observe(lienzo);
  return { figura(f) { fig = f; pintar(); }, quitar() { ojo.disconnect(); } };
}

// Piso de cubos en perspectiva con una figura encima. Al llegar, la figura sube; el piso responde al cursor.
// --dy: cuánto baja el centro (fracción del alto). tapado(): alto que ocupa la franja de arriba.
export function montarPiso(lienzo, inicial, tapado) {
  const cx = lienzo.getContext("2d");
  const zona = lienzo.parentElement;
  const MINIMO = 18;
  let fig = inicial;
  let W = 0, H = 0, a = 1, cuadros = [], cuadro = 0, cursor = null, onda = null;

  const cara = (color, ...puntos) => { cx.fillStyle = color; trazar(cx, puntos); cx.fill(); cx.stroke(); };

  function medir() {
    W = lienzo.clientWidth;
    H = lienzo.clientHeight;
    cuadros = [];
    if (!W || !H) return;
    ajustar(lienzo, cx, W, H);
    const plana = fig.pie ? [] : fig;
    const fw = plana[0]?.length || 0;
    const fh = plana.length;
    const dy = variable(lienzo, "--dy");
    const libre = H * (1 - 2 * Math.abs(dy));
    a = Math.min((W * 0.86) / Math.max(MINIMO, fw + fh), (libre * 0.86) / (Math.max(MINIMO - 1, fw + fh) / 2 + 1));
    const oi = Math.floor(fw / 2);
    const oj = Math.floor(fh / 2);
    const di = (fw - 1) / 2 - oi;
    const dj = (fh - 1) / 2 - oj;
    const X = W / 2 - (di - dj) * a;
    const Y = H * (0.5 + dy) + a * 0.45 - ((di + dj) * a) / 2;
    const n = Math.ceil((W / a + (2 * H * (1 + 2 * Math.abs(dy))) / a) / 2) + 3;
    for (let q = -2 * n; q <= 2 * n; q++) {
      for (let i = -n; i <= n; i++) {
        const j = q - i;
        if (j < -n || j > n) continue;
        const x = X + (i - j) * a;
        const y = Y + (q * a) / 2;
        if (x < -a || x > W + a || y < -a || y > H + a * 3) continue;
        const c = plana[j + oj]?.[i + oi];
        const k = c && c !== "." ? c : null;
        cuadros.push({ x, y, k, base: k ? a * ALTO[k] : 0, z: 0, t: tono(i, j) });
      }
    }
  }

  function pintar() {
    cx.fillStyle = "#0F2747";
    cx.fillRect(0, 0, W, H);
    cx.lineJoin = "round";
    cx.lineWidth = Math.max(0.6, a * 0.045);
    const b = a / 2;
    for (const { x, y, z, k: clave, t } of cuadros) {
      const k = clave ? COLOR[clave] : [PISO[t], "#0E2A4C", "#0B2240"];
      cx.strokeStyle = clave ? k[2] : "#0C2140";
      if (z > 0.4) {
        cara(k[1], [x - a, y - z], [x, y + b - z], [x, y + b], [x - a, y]);
        cara(k[2], [x + a, y - z], [x, y + b - z], [x, y + b], [x + a, y]);
      }
      if (clave) cx.strokeStyle = k[1];
      cara(k[0], [x, y - b - z], [x + a, y - z], [x, y + b - z], [x - a, y - z]);
    }
    if (fig.pie) pintarDePie(fig.pie);
  }

  // Figura de pie (el candado): los mismos cubos apilados, dos de fondo, en lo que queda libre bajo la franja.
  function pintarDePie(filas) {
    const n = filas.length;
    const w = filas[0].length;
    const fondo = 2;
    const arriba = tapado() + 38;
    const s = Math.min((W * 0.5) / (w + fondo), (H - arriba - 18) / (n * 1.1 + (w + fondo) / 2 - 1.5));
    if (s <= 0) return;
    const h = s * 1.1;
    const X = W / 2 - ((w - fondo) * s) / 2;
    const Y = arriba + (H - 18 - arriba + (n * 1.1 - (w + fondo) / 2 - 1.5) * s) / 2;
    const punto = (i, j, z) => [X + (i - j) * s, Y + ((i + j) * s) / 2 - z * h];
    const hay = (i, z) => (filas[n - 1 - z]?.[i] || ".") !== ".";
    cx.fillStyle = "#081A31";
    trazar(cx, [punto(-0.5, -0.2, 0), punto(w + 0.3, -0.2, 0), punto(w + 0.3, fondo + 0.9, 0), punto(-0.5, fondo + 0.9, 0)]);
    cx.fill();
    cx.lineWidth = Math.max(0.6, s * 0.05);
    const cubos = [];
    for (let j = 0; j < fondo; j++) for (let i = 0; i < w; i++) for (let z = 0; z < n; z++) if (hay(i, z)) cubos.push([i, j, z]);
    cubos.sort((p, q) => p[0] + p[1] + p[2] - q[0] - q[1] - q[2]);
    for (const [i, j, z] of cubos) {
      const k = COLOR[filas[n - 1 - z][i]];
      cx.strokeStyle = k[2];
      if (!hay(i, z + 1)) cara(k[0], punto(i, j, z + 1), punto(i + 1, j, z + 1), punto(i + 1, j + 1, z + 1), punto(i, j + 1, z + 1));
      if (!hay(i + 1, z)) cara(k[2], punto(i + 1, j, z), punto(i + 1, j + 1, z), punto(i + 1, j + 1, z + 1), punto(i + 1, j, z + 1));
      if (j === fondo - 1) { cx.strokeStyle = k[0]; cara(k[1], punto(i, fondo, z), punto(i + 1, fondo, z), punto(i + 1, fondo, z + 1), punto(i, fondo, z + 1)); }
    }
    // el ojo de la cerradura, en la cara del frente
    const ojo = punto(w / 2, fondo, 5);
    cx.save();
    cx.transform(s, s / 2, 0, h, ojo[0], ojo[1]);
    cx.fillStyle = "#0A1A2F";
    cx.beginPath();
    cx.arc(0, 0, 1.4, 0, 7);
    cx.fill();
    trazar(cx, [[-0.5, 0.8], [0.5, 0.8], [0.85, 3.2], [-0.85, 3.2]]);
    cx.fill();
    cx.restore();
  }

  function paso(ahora) {
    let sigue = false;
    for (const t of cuadros) {
      let meta = t.base;
      if (cursor) meta += a * 1.5 * Math.exp(-((Math.hypot(t.x - cursor[0], (t.y - cursor[1]) * 2) / a) ** 2) / 9);
      if (onda) {
        const e = (ahora - onda[2]) / 1000;
        const d = Math.hypot(t.x - onda[0], (t.y - onda[1]) * 2) / a;
        meta += a * 1.6 * Math.exp(-((d - e * 22) ** 2) / 7) * Math.max(0, 1 - e);
        if (e < 1) sigue = true;
      }
      t.z += (meta - t.z) * 0.2;
      if (Math.abs(meta - t.z) > 0.15) sigue = true;
      else t.z = meta;
    }
    if (onda && ahora - onda[2] > 1000) onda = null;
    pintar();
    cuadro = sigue ? requestAnimationFrame(paso) : 0;
  }
  const mover = () => { if (!cuadro && W && H) cuadro = requestAnimationFrame(paso); };
  // Sin transición: cada cubo en su lugar de una vez.
  const fijar = () => {
    cancelAnimationFrame(cuadro);
    cuadro = 0;
    cuadros.forEach((t) => { t.z = t.base; });
    if (W && H) pintar();
  };

  const donde = (e) => { const r = lienzo.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const alMover = (e) => { if (quieto()) return; cursor = donde(e); mover(); };
  const alSalir = () => { if (!cursor) return; cursor = null; mover(); };
  const alTocar = (e) => { if (quieto()) return; onda = [...donde(e), performance.now()]; mover(); };
  zona.addEventListener("pointermove", alMover);
  zona.addEventListener("pointerleave", alSalir);
  zona.addEventListener("pointercancel", alSalir);
  zona.addEventListener("pointerdown", alTocar);

  medir();
  if (quieto()) fijar();
  else { if (W && H) pintar(); mover(); }
  // Con la pestaña oculta no hay animación: la figura queda puesta igual.
  const seguro = setTimeout(() => { if (!cursor) fijar(); }, 1500);
  const ojo = new ResizeObserver(() => {
    if (lienzo.clientWidth === W && lienzo.clientHeight === H) return;
    medir();
    fijar();
  });
  ojo.observe(lienzo);

  return {
    figura(f) { fig = f; medir(); fijar(); },
    ondear() { if (quieto() || !W) return; onda = [W / 2, H * (0.5 + variable(lienzo, "--dy")), performance.now()]; mover(); },
    quitar() {
      cancelAnimationFrame(cuadro);
      clearTimeout(seguro);
      ojo.disconnect();
      zona.removeEventListener("pointermove", alMover);
      zona.removeEventListener("pointerleave", alSalir);
      zona.removeEventListener("pointercancel", alSalir);
      zona.removeEventListener("pointerdown", alTocar);
    },
  };
}
