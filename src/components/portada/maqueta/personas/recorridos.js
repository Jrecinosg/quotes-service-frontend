// Las personas de la maqueta: quiénes son, por dónde caminan y cómo se mueve el cuerpo. No sabe nada de la tarjeta gráfica (ver figura.js).
// Se mueven todo el tiempo, cada una con su ronda y su paso.
import { RAD as G, cross as cruz, dot as punto, mix3 as mezcla, nor as uni } from "../mate";

const PIE = .082; // separación de cada pie al centro
const suma = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ARRIBA = [0, 1, 0], frente = (h) => [Math.sin(h), 0, Math.cos(h)], lado = (h) => [Math.cos(h), 0, -Math.sin(h)];
const ejes = (h, a = 0) => { const f = frente(h), c = Math.cos(a), s = Math.sin(a); return [lado(h), [f[0] * s, c, f[2] * s], [f[0] * c, -s, f[2] * c]]; };

/* ---------- Quiénes son, dónde pisan y dónde se detienen ---------- */
export const GENTE = {
  tecnico: { suelo: () => 3.062, paso: .5, tau: .57, desfase: 13, casco: 1, melena: 0, banda: 1, objeto: [.078, .108],
    ropa: ["#2B3A63", "#3F4453", "#A9805F", "#F7F7F5", "#252832", "#DCDEE0"],
    planos: [[[-4.99, 3.065, -2.99], [3.83, 0, 0], [0, 0, 3.335]]],
    fija: { x: -1.42, z: .02, mira: 18, hace: "tableta" }, // la ronda rodea la torre de la antena en una sola vuelta amplia
    ronda: [
      [-2.02, -1.45, -97, "antena", 1.1, [[-2.6, -1.86], [-3.25, -2.38], [-3.95, -2.1], [-4.25, -1.4], [-4.05, -.55], [-3.4, -.02], [-2.5, .06, "tableta", 3], [-1.75, -.1], [-1.42, -.6]]],
      [-1.5, -1.08, -158, "equipo", .9, [[-2.02, -1.45, "antena", 1.9], [-2.6, -1.86], [-3.25, -2.38], [-3.95, -2.1], [-4.25, -1.4], [-4.05, -.55], [-3.4, -.02], [-2.5, .06, "tableta", 3], [-1.75, -.1], [-1.42, -.6], [-1.5, -1.08, "equipo", 1.7]]],
    ] },
  oficina: { suelo: () => .036, paso: .49, tau: .52, desfase: 5.3, casco: 0, melena: 1, banda: 0, objeto: [.085, .115],
    ropa: ["#8FB0DA", "#2A3150", "#B98A68", "#35261F", "#20232D", "#FFFFFF"],
    planos: [[[-.95, .039, -2.97], [6.14, 0, 0], [0, 0, 5.23]], [[-.95, .04, -2.944], [6.14, 0, 0], [0, 3.24, 0]]],
    fija: { x: 2.95, z: -1.12, mira: 186, hace: "pantalla" },
    ronda: [
      [1.24, -1.1, 172, "gabinete", 1, [[1.58, -1.62], [2.1, -1.74], [2.75, -1.74, "pantalla", 2.6], [3.45, -1.72], [3.82, -1.57], [3.97, -1.22], [3.82, -.87], [3.45, -.72], [2.6, -.72, "tableta", 2.4], [1.8, -.68], [1.4, -.2], [1.34, .4, "escritorio", 1.8], [1.28, .86], [1.1, 1.2], [.76, 1.33], [.43, 1.18], [.33, .89], [.46, .58], [.76, .3], [1.08, .02], [1.26, -.5], [1.24, -1.1, "gabinete", 1.8], [1.58, -1.62], [2.1, -1.74]]],
      [2.75, -1.74, 90, "pantalla", 1, [[3.45, -1.72], [3.82, -1.57], [3.97, -1.22], [3.82, -.87], [3.45, -.72], [2.6, -.72], [1.8, -.68], [1.4, -.2], [1.34, .4, "escritorio", 1.8], [1.28, .86], [1.1, 1.2], [.76, 1.33, "tableta", 2.4], [.43, 1.18], [.33, .89], [.46, .58], [.76, .3], [1.08, .02], [1.26, -.5]]],
    ] },
  puerta: { suelo: (x, z) => (x > -3.75 && x < -1.9 && z > .52 && z < 1.25 ? .1 : .036), paso: .51, tau: .55, desfase: -3, casco: 0, melena: 0, banda: 0, objeto: [.036, .074],
    ropa: ["#F2F3F5", "#6F7890", "#A97A58", "#4A3224", "#2B2A30", "#FFFFFF"],
    planos: [[[-5.14, .039, .53], [4.13, 0, 0], [0, 0, 1.76]], [[-3.75, .103, .525], [1.85, 0, 0], [0, 0, .725]], [[-5.14, .1, .523], [4.14, 0, 0], [0, 3.18, 0], 1], [[-4.99, .039, -1.79], [3.83, 0, 0], [0, 0, 2.12]]],
    fija: { x: -3.3, z: 1.92, mira: 40, hace: "telefono" },
    ronda: [
      [-2.08, 1.14, 178, "lector", 1.45, [[-2.34, .68], [-2.6, .26], [-2.42, -.12]]],
      [-1.7, -.22, 90, "dentro", .9, [[-1.42, .0], [-1.75, .02], [-2.2, -.14], [-2.6, .02], [-2.74, .45], [-3.05, .98], [-3.5, 1.08], [-3.86, 1.26], [-4.04, 1.57], [-3.87, 1.92], [-3.45, 2.08, "telefono", 2.8], [-2.95, 2.03], [-2.42, 1.8]]],
    ] },
};

/* ---------- Rondas ---------- */
/** Curva continua por varios puntos, con rumbo de salida y de llegada. Nadie gira en su sitio: el cuerpo mira siempre hacia donde avanza.
    Mide también un "largo de paso" E que crece en las curvas y junto a las paradas: pasos más cortos ahí, y la velocidad baja y sube sola. */
function camino(p, h0, h1) {
  const n = p.length, c = p.slice(1).map((q, i) => Math.hypot(q[0] - p[i][0], q[1] - p[i][1])), M = [], nudo = [0];
  const T = p.map((q, i) => (i === 0 ? [Math.sin(h0), Math.cos(h0)] : i === n - 1 ? [Math.sin(h1), Math.cos(h1)] : [0, 1].map((k) => ((q[k] - p[i - 1][k]) / c[i - 1] * c[i] + (p[i + 1][k] - q[k]) / c[i] * c[i - 1]) / (c[i - 1] + c[i]))));
  for (let i = 0; i < n - 1; i++) {
    for (let j = i ? 1 : 0; j <= 40; j++) {
      const u = j / 40, w = u * u, y = w * u, a = [2 * y - 3 * w + 1, y - 2 * w + u, 3 * w - 2 * y, y - w], b = [6 * w - 6 * u, 3 * w - 4 * u + 1, 6 * u - 6 * w, 3 * w - 2 * u], f = (z, k) => z[0] * p[i][k] + z[1] * T[i][k] * c[i] + z[2] * p[i + 1][k] + z[3] * T[i + 1][k] * c[i];
      const m = { x: f(a, 0), z: f(a, 1), h: Math.atan2(f(b, 0), f(b, 1)), s: 0 }, o = M[M.length - 1]; if (o) { m.s = o.s + Math.hypot(m.x - o.x, m.z - o.z); m.h = o.h + Math.atan2(Math.sin(m.h - o.h), Math.cos(m.h - o.h)); } M.push(m);
    }
    nudo.push(M[M.length - 1].s);
  }
  const L = M[M.length - 1].s; let E = 0;
  M.forEach((m, i) => { const a = M[Math.max(0, i - 7)], b = M[Math.min(M.length - 1, i + 7)]; m.curva = Math.abs(b.h - a.h) / (b.s - a.s || 1); if (i) E += (m.s - M[i - 1].s) * (1 + .26 * Math.min(m.curva, 3.4) + .5 * (1 - ss(0, .45, Math.min(m.s, L - m.s)))); m.e = E; });
  const busca = (v, k) => { let a = 0, b = M.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (M[m][k] <= v) a = m; else b = m; } const x = M[a], y = M[b], w = lim((v - x[k]) / (y[k] - x[k] || 1)); return { x: x.x + (y.x - x.x) * w, z: x.z + (y.z - x.z) * w, h: x.h + (y.h - x.h) * w, s: x.s + (y.s - x.s) * w }; };
  return { L, E, nudo, M, en: (s) => busca(s, "s"), aqui: (e) => busca(e, "e").s };
}
/** Cuánto ha avanzado (en largo de paso) a los u segundos: arranque y freno suaves, ritmo parejo en medio. */
const avance = (s, tau, u) => { const v = s.ruta.E / s.N / tau, T = s.dura; return u < tau ? v * u * u / (2 * tau) : u > T - tau ? s.ruta.E - v * (T - u) ** 2 / (2 * tau) : v * (u - tau / 2); };
/* Cada quien lleva su propio reloj y su ronda. Casi todos los gestos van caminando; las paradas son una o dos, cortas, y se sale de ellas en arco. */
for (const k in GENTE) {
  const P = GENTE[k]; let t = 0; P.pista = []; P.gestos = []; P.paradas = P.ronda.map(([x, z, mira, hace, dura, por]) => ({ x, z, mira, hace, dura, por }));
  P.paradas.forEach((p, i) => {
    const q = P.paradas[(i + 1) % P.paradas.length], justo = p.hace === "lector"; P.pista.push({ t: "para", ini: t, dura: p.dura, p }); P.gestos.push({ hace: p.hace, ini: justo ? t : t - .6, dura: justo ? p.dura : p.dura + 1.2 }); t += p.dura;
    const ruta = camino([[p.x, p.z], ...p.por, [q.x, q.z]], p.mira * G, q.mira * G), N = Math.max(2, Math.round(ruta.E / P.paso)), s = { t: "anda", ini: t, ruta, N, dura: (N + 1) * P.tau }; P.pista.push(s);
    p.por.forEach(([, , hace, d], j) => { if (!hace) return; let u = 0; while (u < s.dura && ruta.aqui(avance(s, P.tau, u)) < ruta.nudo[j + 1]) u += .02; P.gestos.push({ hace, ini: t + u - d / 2, dura: d }); });
    t += s.dura;
  });
  P.ciclo = t; P.gestos.sort((a, b) => a.ini - b.ini); // un gesto termina antes de que empiece el siguiente
  P.gestos.forEach((g, i) => { const o = P.gestos[(i + 1) % P.gestos.length], sig = o.ini + (i === P.gestos.length - 1 ? t : 0); g.dura = Math.min(g.dura, sig - g.ini); });
}
const pisa = (P, x, z, h) => { const f = frente(h); return Math.max(P.suelo(x + f[0] * .13, z + f[2] * .13), P.suelo(x - f[0] * .07, z - f[2] * .07)); };
const planta = (P, c, i) => { const l = lado(c.h), k = i ? PIE * .85 : -PIE * .85, x = c.x + l[0] * k, z = c.z + l[2] * k; return { x, z, h: c.h, sube: 0, a: 0, g: pisa(P, x, z, c.h) }; };

/* ---------- Qué hace cada quien en cada momento ---------- */
const MIRA = { antena: [-3.05, 4.86, -1.25], equipo: [-1.9, 3.4, -2.25], gabinete: [.1, 1.6, -1.95], pantalla: [2.75, 1.9, -2.87], escritorio: [2.52, 1.2, 0], lector: [-1.65, 1.25, .65] };
function gesto(hace, u, d) {
  const e = ss(0, .55, u) * (1 - ss(d - .55, d, u)), luego = ss(d * .5, d * .68, u) * e, r = { mece: e, mirar: MIRA[hace], peso: 0 };
  if (hace === "tableta") { r.sujeta = e; r.cabeza = 6 + 22 * e; r.toca = e; }
  if (hace === "telefono") { r.sujeta = .85 * e; r.cabeza = 6 + 20 * e; r.toca = .8 * e; }
  if (hace === "antena") { r.peso = e; r.sujeta = .5 * e; r.inclina = 2.5 - 4 * e; }
  if (hace === "equipo") { r.peso = e; r.sujeta = .45 * e; }
  if (hace === "gabinete" || hace === "pantalla" || hace === "escritorio") { r.peso = e - luego; r.sujeta = e; r.cabeza = 6 + 20 * luego; r.toca = luego; }
  if (hace === "lector") { const v = ss(0, .5, u) * (1 - ss(d - .55, d, u)); r.credencial = v; r.peso = .8 * v; }
  return r;
}
const FIJA = { sujeta: 0, cabeza: 6, inclina: 2.5, alcanza: 0, toca: 0, mece: 0, credencial: 0, anda: 0, peso: 0, yaw: 0 };
/** Vista y cuello: miran un poco antes hacia donde va la curva, o al equipo que está revisando. */
function mira(r) {
  if (r.peso) { const [x, y, z] = r.mirar, a = Math.atan2(x - r.x, z - r.z) - r.h, c = lim((r.pies[0].g + r.pies[1].g) / 2 + 1.62 - y, -9, 9), v = Math.atan2(c, Math.hypot(x - r.x, z - r.z)) / G; r.yaw += (lim(Math.atan2(Math.sin(a), Math.cos(a)), -1.15, 1.15) - r.yaw) * r.peso; r.cabeza += (lim(v, -42, 26) - r.cabeza) * r.peso; }
  return r;
}
function estado(quien, t, quieto) {
  const P = GENTE[quien], C = P.ciclo, r = { ...FIJA, t }; let s, u;
  if (quieto) { s = { t: "para", p: P.fija }; u = 2; r.t = 2; Object.assign(r, gesto(P.fija.hace, 2, 9)); }
  else {
    t += P.desfase; for (s of P.pista) { u = (((t - s.ini) % C) + C) % C; if (u < s.dura) break; }
    for (const g of P.gestos) { const w = (((t - g.ini) % C) + C) % C; if (w < g.dura) { Object.assign(r, gesto(g.hace, w, g.dura)); break; } }
  }
  r.oculto = quien === "puerta" && !quieto && s.t === "para" && s.p.hace === "dentro";
  if (s.t === "para") { const c = { x: s.p.x, z: s.p.z, h: s.p.mira * G }; return mira(Object.assign(r, c, { pies: [0, 1].map((i) => planta(P, c, i)) })); }
  // caminar: los pies pisan en puntos fijos de la curva, cada uno ya orientado hacia ella; el cuerpo avanza sin detenerse
  const { N, ruta } = s, L = ruta.E, TAU = P.tau, T = s.dura, q = u / TAU, aqui = ruta.aqui(avance(s, TAU, u)), c = ruta.en(aqui), anda = ss(0, TAU, u) * (1 - ss(T - TAU, T, u));
  Object.assign(r, { x: c.x, z: c.z, h: c.h, anda, ritmo: q, yaw: lim(ruta.en(aqui + .38).h - c.h, -.7, .7) * .75 }); r.oculto = quien === "puerta" && c.z < .06 && c.x > -2;
  const huella = (d, i) => planta(P, ruta.en(ruta.aqui(d)), i);
  r.pies = [0, 1].map((i) => {
    let de = 0, hasta = 0, e = 0, w = 0, sube = 0, a = 0;
    for (let j = i + 1; j <= N + 1; j += 2) {
      const x = q - (j - 1), amp = j === 1 || j === N + 1 ? .55 : 1; if (x < -.28) continue;
      w = lim((x - .02) / .94); de = Math.max(0, j - 2) * L / N; hasta = Math.min(j, N) * L / N; e = .35 * w + .65 * w * w * (3 - 2 * w); sube = .045 * amp * Math.sin(Math.PI * w);
      a = (27 * amp * ss(-.28, .04, x) * (1 - ss(.1, .72, w)) - 17 * amp * ss(.5, .92, w) * (1 - ss(.96, 1.16, x))) * G;
    }
    const f = huella(de + (hasta - de) * e, i), g0 = huella(de, i).g, g1 = huella(hasta, i).g; f.g = g1 > g0 ? g0 + (g1 - g0) * ss(.1, .55, w) : g0 + (g1 - g0) * ss(.45, .95, w);
    return Object.assign(f, { sube, a });
  });
  return mira(r);
}
/* La puerta corrediza sigue a la persona. Su ronda empieza (t = 0) al llegar al lector. */
const CICLO = GENTE.puerta.ciclo, local = (t) => (((t + GENTE.puerta.desfase) % CICLO) + CICLO) % CICLO, cuando = (t, f) => { while (t < CICLO && !f(estado("puerta", t - GENTE.puerta.desfase).z)) t += .02; return t; };
const ABRE1 = .55, CIERRA1 = cuando(1.5, (z) => z < -.05) + .4, SALE = cuando(CIERRA1, (z) => z > .1), ABRE2 = SALE - 1.35, CIERRA2 = cuando(SALE, (z) => z > .95) + .35;
export const abierta = (t) => { t = local(t); return ss(ABRE1, ABRE1 + .95, t) * (1 - ss(CIERRA1, CIERRA1 + 1.1, t)) + ss(ABRE2, ABRE2 + .9, t) * (1 - ss(CIERRA2, CIERRA2 + 1.1, t)); };

/* ---------- Del estado al cuerpo ---------- */
function dobla(a, b, l1, l2, d) {
  let v = suma(b, a, -1), D = Math.hypot(...v); const n = uni(v); D = lim(D, .05, l1 + l2 - .003); b = suma(a, n, D);
  const x = (l1 * l1 - l2 * l2 + D * D) / (2 * D), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), p = uni(suma(d, n, -punto(d, n))); return [suma(suma(a, n, x), p, y), b];
}
export function pose(quien, t, quieto) {
  const e = estado(quien, t, quieto), f = frente(e.h), l = lado(e.h), J = [], F = [], MUSLO = .41, PIERNA = .405, base = (e.pies[0].g + e.pies[1].g) / 2;
  const pies = e.pies.map((p) => { const pf = frente(p.h), z = p.a >= 0 ? .11 : -.06, c = Math.cos(p.a), s = Math.sin(p.a); return { o: suma([p.x, p.g + p.sube + .09 * c + z * s, p.z], pf, z + .09 * s - z * c), M: ejes(p.h, p.a) }; });
  const vaiven = e.anda ? Math.cos(Math.PI * e.ritmo) : 0, carga = .02 * vaiven * e.anda + .012 * e.mece * Math.sin(e.t * .9), cx = e.x + l[0] * carga, cz = e.z + l[2] * carga; let alto = base + .899;
  for (const p of pies) { const hz = Math.hypot(p.o[0] - cx, p.o[2] - cz), m = p.o[1] + Math.sqrt(Math.max(.01, (MUSLO + PIERNA - .0035) ** 2 - hz * hz)), k = .016, w = lim(.5 + (m - alto) / (2 * k)); alto = m * (1 - w) + alto * w - k * w * (1 - w); }
  const giro = .1 * vaiven * e.anda, P = ejes(e.h - giro, 0), T = ejes(e.h + giro * .9 + e.yaw * .28, (e.inclina + 2 * e.anda) * G), pel = [cx, alto + .03, cz], pecho = suma(pel, T[1], .345 + .004 * Math.sin(e.t * 1.7)), H = ejes(e.h + giro * .2 + e.yaw, e.cabeza * G), cab = suma(suma(pecho, T[1], .24), H[1], .115);
  const pierna = [0, 1].map((i) => { const c = suma(suma(pel, P[0], i ? .082 : -.082), ARRIBA, -.03), [r, k] = dobla(c, pies[i].o, MUSLO, PIERNA, suma(frente(e.pies[i].h), l, i ? .12 : -.12)); return [c, r, k]; });
  const atras = e.pies.map((p) => (p.x - cx) * f[0] + (p.z - cz) * f[2]), chico = GENTE[quien].objeto[0] < .05;
  const tab = suma(suma(suma(pecho, T[2], .29), T[1], chico ? .0 : -.1), T[0], chico ? -.06 : -.03), nT = uni(suma(suma([0, 0, 0], T[1], .72), T[2], -.69)), aT = uni(cruz(nT, T[0])), vista = [T[0], aT[1] < 0 ? aT.map((x) => -x) : aT, nT], [ox] = GENTE[quien].objeto;
  const brazo = [0, 1].map((i) => {
    const s = i ? 1 : -1, hom = suma(suma(pecho, T[0], .162 * s), T[1], .108), ang = atras[1 - i] * 1.35 * (i || chico ? 1 : .55), dob = .28 + .5 * Math.max(0, ang) + (i || chico ? 0 : .12), dir = (a) => uni(suma(suma(suma([0, 0, 0], T[1], -Math.cos(a)), T[2], Math.sin(a)), T[0], .13 * s));
    let mano = suma(suma(hom, dir(ang), .275), dir(ang + dob), .245); const pico = e.toca * Math.max(0, Math.sin(e.t * 7.3)) * Math.max(0, Math.sin(e.t * 1.9));
    const sost = i ? suma(suma(suma(tab, vista[0], ox * .9), vista[1], -.05), nT, .055 - .03 * pico) : suma(suma(tab, vista[0], chico ? -.02 : -.085), vista[1], chico ? -.1 : -.09), k = i ? Math.min(e.sujeta, .25 + .75 * e.toca) * ss(0, .6, e.sujeta) * (chico ? e.toca : 1) : e.sujeta; mano = mezcla(mano, sost, k);
    if (i && e.alcanza) mano = mezcla(mano, suma(suma(suma(hom, T[2], .4), ARRIBA, -.26), T[0], -.03), e.alcanza);
    if (!i && e.credencial) mano = mezcla(mano, [-1.69, 1.2, .79], e.credencial); // acerca el teléfono al lector
    const [codo, m] = dobla(hom, mano, .275, .25, suma(suma(suma([0, 0, 0], T[2], -.7), ARRIBA, -.5), T[0], .45 * s)), d1 = uni(suma(m, codo, -1)); return [hom, codo, m, suma(m, d1, .068)];
  });
  const k = ss(0, 1, e.sujeta), cuelga = uni(suma(brazo[0][2], brazo[0][1], -1)), y0 = mezcla(cuelga.map((x) => -x), vista[1], k), nn = uni(mezcla(T[0].map((x) => -x), vista[2], k)), xx = uni(cruz(y0, nn)), yy = cruz(nn, xx), centro = mezcla(suma(suma(brazo[0][3], cuelga, chico ? .03 : .045), T[0], -.012), tab, k);
  J.push(pel, pecho, cab, ...pierna[0], ...pierna[1], ...brazo[0], ...brazo[1], centro); F.push(P, T, H, pies[0].M, pies[1].M, [xx, yy, nn]);
  return { J: J.flat(), F: F.flat(2), B: [cx, base + .93, cz], oculto: e.oculto, e };
}

export const daPaso = (t) => { t = local(t); return t > .45 && t < 2.6; }; // el lector acaba de reconocer a quien llega
