// La maqueta: una empresa armada con cajas, tornos y tubos. Todo se genera por código, sin modelos ni descargas.
// Medidas en metros; x hacia la derecha, y hacia arriba, z hacia quien mira. En naranja, lo que instala Grupo AC.
import { sub, add, mul, dot, cross, len, nor, mix3, RAD } from "./mate";
import { EQUIPOS } from "./vistas";

export const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const M = (c, gloss = 0, x = {}) => ({ c: lin(c), g: gloss, e: 0, t: 0, k: 0, ...x });
const MURO = M("#F3F2EF"), LOSA = M("#F1F1EF"), PISO = M("#B9BEC8", .25), PATIO = M("#CDD1D8"), FACHADA = M("#30343F", .12), GRAF = M("#1E212C", .35), ACERO = M("#A3A9B6", .5),
  NAR = M("#F47B0E", .4), NARM = M("#F47B0E", .15), CABLE = M("#F47B0E", .3, { t: 5 }), MADERA = M("#CDB896", .1), MARINO = M("#2A3468", .1), HOJA = M("#3E8059", .1), VIDRIO = M("#33475A", 1), NEGRO = M("#0C0E15", .9), BLANCO = M("#FAFAF8", .3), VERDE = M("#35D08A", 0, { e: 1 }), AMBAR = M("#FFB45A", 0, { e: 1 }), CARTON = M("#C7A27A");

/** Arma la maqueta y devuelve { caras, desde }: las primeras `desde` caras reciben sombra pero no la dan. */
export function construir() {
  const P = []; let MT = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, 0], 1];
  const tp = (p) => { const [x, y, z, t, s] = MT; return [0, 1, 2].map((i) => (x[i] * p[0] + y[i] * p[1] + z[i] * p[2]) * s + t[i]); };
  const tn = (p) => { const [x, y, z] = MT; return nor([0, 1, 2].map((i) => x[i] * p[0] + y[i] * p[1] + z[i] * p[2])); };
  function en(t, { ry = 0, rx = 0, rz = 0, s = 1 }, fn) {
    const o = MT, R = (v) => { let [x, y, z] = v, a = rz * RAD, c = Math.cos(a), n = Math.sin(a); [x, y] = [x * c - y * n, x * n + y * c]; a = rx * RAD; c = Math.cos(a); n = Math.sin(a); [y, z] = [y * c - z * n, y * n + z * c]; a = ry * RAD; c = Math.cos(a); n = Math.sin(a); [x, z] = [x * c + z * n, -x * n + z * c]; return [x, y, z]; };
    const nt = tp(t), ax = [R([1, 0, 0]), R([0, 1, 0]), R([0, 0, 1])].map(tn);
    MT = [...ax, nt, o[4] * s]; fn(); MT = o;
  }
  // Lo que se arma después de eq(id) es el equipo de ese servicio: el que se contornea y se toca. eq() vuelve a lo que no es de ninguno.
  let equipo = 0; const eq = (id) => { equipo = EQUIPOS.indexOf(id) + 1; };
  function quad(ps, ns, m, uv, d = 40) { P.push({ equipo, p: ps.map(tp), n: ns.map(tn), m, uv: uv || [[0, 0], [1, 0], [1, 1], [0, 1]], d }); }
  const plano = (ps, n, m, uv, d) => quad(ps, [n, n, n, n], m, uv, d);
  function caja(a, b, r, m, d) {
    const c = mul(add(a, b), .5), h = mul(sub(b, a), .5), A = (o) => { const v = [0, 0, 0]; for (const [i, x] of o) v[i] = c[i] + x; return v; }, E = (i, s) => { const v = [0, 0, 0]; v[i] = s; return v; };
    r = Math.min(r, h[0] * .9, h[1] * .9, h[2] * .9);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const u = (i + 1) % 3, v = (i + 2) % 3, U = h[u] - r, V = h[v] - r; plano([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => A([[i, s * h[i]], [u, x * U], [v, y * V]])), E(i, s), m, null, d); }
    if (!r) return;
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3, K = h[k] - r; for (const s of [-1, 1]) for (const t of [-1, 1]) quad([A([[i, s * h[i]], [j, t * (h[j] - r)], [k, -K]]), A([[i, s * h[i]], [j, t * (h[j] - r)], [k, K]]), A([[i, s * (h[i] - r)], [j, t * h[j]], [k, K]]), A([[i, s * (h[i] - r)], [j, t * h[j]], [k, -K]])], [E(i, s), E(i, s), E(j, t), E(j, t)], m, null, d); }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) { const s = [x, y, z], pt = (i) => A([0, 1, 2].map((q) => [q, s[q] * (h[q] - (q === i ? 0 : r))])); const z2 = pt(2); quad([pt(0), pt(1), z2, z2], [E(0, x), E(1, y), E(2, z), E(2, z)], m, null, d); }
  }
  function torno(perfil, seg, m) {
    const ns = perfil.slice(1).map((b, i) => { const a = perfil[i], dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1; return [dy / l, -dr / l]; });
    const j = (a, b) => (b && a[0] * b[0] + a[1] * b[1] > .55 ? [a[0] + b[0], a[1] + b[1]] : a);
    ns.forEach((n, i) => { const a = perfil[i], b = perfil[i + 1], na = j(n, ns[i - 1]), nb = j(n, ns[i + 1]);
      for (let s = 0; s < seg; s++) { const t0 = s / seg * 2 * Math.PI, t1 = (s + 1) / seg * 2 * Math.PI, q = (r, t, y) => [r * Math.cos(t), y, r * Math.sin(t)]; quad([q(a[0], t0, a[1]), q(a[0], t1, a[1]), q(b[0], t1, b[1]), q(b[0], t0, b[1])], [q(na[0], t0, na[1]), q(na[0], t1, na[1]), q(nb[0], t1, nb[1]), q(nb[0], t0, nb[1])], m); } });
  }
  const cil = (r, h, m, seg = 20, b = .015) => torno([[0, 0], [r - b, 0], [r, b], [r, h - b], [r - b, h], [0, h]], seg, m);
  function tubo(pts, r, m, rad = .12, lados = 8, s0 = 0) {
    const q = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) { const a = pts[i - 1], b = pts[i], c = pts[i + 1], ra = Math.min(rad, len(sub(b, a)) / 2.01), rc = Math.min(rad, len(sub(c, b)) / 2.01), A = add(b, mul(nor(sub(a, b)), ra)), C = add(b, mul(nor(sub(c, b)), rc)); for (let k = 0; k <= 6; k++) { const t = k / 6; q.push(mix3(mix3(A, b, t), mix3(b, C, t), t)); } }
    q.push(pts[pts.length - 1]);
    let s = s0, u = null; const rings = q.map((p, i) => { const t = nor(sub(q[Math.min(i + 1, q.length - 1)], q[Math.max(i - 1, 0)])); u = u || (Math.abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); u = nor(sub(u, mul(t, dot(u, t)))); const v = cross(t, u); if (i) s += len(sub(p, q[i - 1])); return { p, s, d: Array.from({ length: lados }, (_, k) => { const a = k / lados * 2 * Math.PI; return add(mul(u, Math.cos(a)), mul(v, Math.sin(a))); }) }; });
    for (let i = 1; i < rings.length; i++) { const a = rings[i - 1], b = rings[i]; if (b.s - a.s < 1e-4) continue; for (let k = 0; k < lados; k++) { const n = [a.d[k], a.d[(k + 1) % lados], b.d[(k + 1) % lados], b.d[k]]; quad([add(a.p, mul(n[0], r)), add(a.p, mul(n[1], r)), add(b.p, mul(n[2], r)), add(b.p, mul(n[3], r))], n, m, [[a.s, 0], [a.s, 1], [b.s, 1], [b.s, 0]]); } }
    return s;
  }
  function hoja(base, ang, alto, ancho, caida) { // hoja curva, dos caras
    const d = [Math.cos(ang), 0, Math.sin(ang)], l = [-d[2], 0, d[0]], N = 5; let pr = null;
    for (let i = 0; i <= N; i++) { const t = i / N, c = add(base, [d[0] * caida * t * t, alto * (t - .28 * t * t * caida / .4), d[2] * caida * t * t]), w = ancho * Math.sin(Math.PI * Math.min(1, .12 + t * .88)) ** .8 * .5 + .004, a = add(c, mul(l, -w)), b = add(c, mul(l, w)); if (pr) { const n = nor(cross(sub(pr[1], pr[0]), sub(a, pr[0]))), m = mul(n, -1); plano([pr[0], pr[1], b, a], n, HOJA); plano([pr[0], pr[1], b, a].map((p) => add(p, mul(m, .004))), m, HOJA); } pr = [a, b]; }
  }

  /* suelo que solo recibe sombra: se funde con el color de la página */
  plano([[-17, -.4, 13], [17, -.4, 13], [17, -.4, -13], [-17, -.4, -13]], [0, 1, 0], M("#ffffff", 0, { t: 9 }), null, 15);
  caja([-5.05, 2.95, -3.05], [-1.1, 3.06, .4], .01, M("#D9DCE1")); // azotea: recibe sombra pero no la da, para que la recepción tenga luz natural
  const SINSOMBRA = P.length;
  caja([-5.3, -.4, -3.3], [5.3, 0, 2.4], .05, LOSA);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) caja([-5.14 + i * 1.03, 0, .56 + j * .87], [-5.14 + i * 1.03 + 1, .035, 1.4 + j * .87], .012, PATIO);
  caja([-.95, 0, -3.02], [5.2, .035, 2.27], .012, PISO);

  /* edificio de la entrada */
  caja([-5.15, 0, .35], [-3.5, 3.3, .52], .02, FACHADA); caja([-2.1, 0, .35], [-1, 3.3, .52], .02, FACHADA); caja([-3.52, 2.25, .352], [-2.08, 3.298, .518], .01, FACHADA);
  caja([-5.15, 0, -3.15], [-5, 3.3, .36], .02, FACHADA); caja([-1.15, 0, -3.15], [-1, 3.3, .36], .02, MURO); caja([-5.05, 0, -3.15], [-1.1, 3.3, -3], .02, FACHADA);
  /* recepción, visible tras el vidrio */
  { const L = { e: .16 }; caja([-5, 0, -1.9], [-1.15, 2.94, -1.8], 0, M("#F1F0EC", 0, L)); caja([-5, 0, -1.8], [-1.15, .035, .34], 0, M("#C6CBD4", .3, L));
    for (let i = 0; i < 22; i++) caja([-3.72 + i * .1, .04, -1.8], [-3.72 + i * .1 + .066, 2.4, -1.76], .006, M("#D3BE9C", .1, L));
    caja([-3.62, .03, -1.0], [-2.02, .12, -.62], .01, M("#2A2E3B", 0, L)); caja([-3.66, .12, -1.04], [-1.98, .98, -.58], .025, M("#F7F7F5", .2, L)); caja([-3.72, .98, -1.1], [-1.92, 1.04, -.5], .015, M("#D3BE9C", .2, L)); caja([-3.67, .5, -.582], [-1.97, .515, -.574], 0, M("#8E95A5", 0, L));
    en([-2.5, 1.04, -.82], { ry: 188 }, () => { caja([-.09, 0, -.06], [.09, .012, .06], .004, GRAF); caja([-.015, 0, -.01], [.015, .16, .01], .003, GRAF); caja([-.23, .1, -.012], [.23, .39, .012], .01, GRAF); });
    for (const x of [-3.25, -2.45]) { en([x, 2.02, -.8], {}, () => torno([[.02, .16], [.13, .02], [.14, 0], [.12, 0]], 24, GRAF)); en([x, 2.018, -.8], {}, () => torno([[.12, 0], [0, .001]], 20, M("#FFE9C8", 0, { e: 1 }))); tubo([[x, 2.17, -.8], [x, 2.95, -.8]], .006, GRAF, .1, 5); } }
  caja([-3.56, 0, .33], [-3.48, 2.27, .55], .01, ACERO); caja([-2.12, 0, .33], [-2.04, 2.27, .55], .01, ACERO); caja([-3.56, 2.2, .33], [-2.04, 2.28, .55], .01, ACERO);
  const pta = { k: 1 };
  for (const [a, b] of [[[-3.6, .01], [-3.4, 2.26]], [[-2.2, .01], [-2.06, 2.26]], [[-3.6, .01], [-2.06, .16]], [[-3.6, 2.12], [-2.06, 2.26]]]) caja([...a, .22], [...b, .32], .008, { ...ACERO, ...pta });
  caja([-2.32, .85, .31], [-2.27, 1.55, .36], .02, { ...GRAF, ...pta });
  caja([-3.75, 2.42, .5], [-2.0, 2.49, 1.0], .015, BLANCO);
  caja([-3.75, .02, .52], [-1.9, .1, 1.25], .02, LOSA);
  /* equipos de fachada */
  eq("acceso");
  en([-1.62, 1.3, .52], {}, () => { caja([-.17, -.27, 0], [.17, .27, .07], .035, NAR); caja([-.125, -.02, .05], [.125, .225, .082], .015, NEGRO); en([0, -.14, .07], { rx: 90 }, () => { torno([[0, .012], [.05, .012], [.06, .02], [.075, .02], [.08, 0]], 24, NEGRO); }); caja([-.1, .245, .06], [.1, .256, .076], 0, { ...VERDE, k: 0, t: 6 }); });
  /* sirena exterior: caja metálica con tapa, rejilla y barra estroboscópica */
  eq("alarmas");
  en([-1.55, 2.62, .52], {}, () => { caja([-.25, -.2, 0], [.25, .2, .1], .025, M("#E4E6EA", .25)); caja([-.225, -.075, .09], [.225, .18, .13], .018, BLANCO); for (let i = 0; i < 6; i++) caja([-.13, .0 + i * .024, .128], [.13, .011 + i * .024, .132], 0, GRAF);
    for (const x of [-.195, .195]) for (const y of [-.045, .15]) en([x, y, .128], { rx: 90 }, () => cil(.009, .006, ACERO, 10, .002)); caja([-.205, -.17, .09], [.205, -.095, .148], .026, { ...NAR, g: .9, t: 7 }); });
  /* teclado y sensor de movimiento en la pared interior */
  eq();
  en([-1.0, 1.5, -.35], { ry: 90, s: 1.25 }, () => { caja([-.2, -.15, 0], [.2, .15, .045], .018, BLANCO); caja([.165, -.151, -.001], [.202, .151, .048], .012, NAR); caja([-.17, .035, .04], [.13, .115, .049], .006, NEGRO); caja([-.15, .062, .049], [-.02, .072, .051], 0, VERDE); caja([-.15, .084, .049], [.05, .092, .051], 0, M("#D5DAE6", 0, { e: 1 }));
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) caja([-.168 + i * .061, -.125 + j * .047, .043], [-.12 + i * .061, -.09 + j * .047, .053], .005, M("#CBD0DA", .1)); });
  en([-1.0, 2.5, -1.35], { ry: 90, s: 1.2 }, () => { caja([-.07, -.12, 0], [.07, .12, .07], .025, BLANCO); caja([-.052, -.06, .06], [.052, .06, .088], .02, M("#DCE1E8", .8)); caja([-.052, .078, .06], [.052, .1, .078], .006, NAR); });
  const CAM = [-4.5, 2.8, .52], CAMARA = (o, ry, rx, s) => en(o, { ry, rx, s }, () => {
      en([0, 0, -.3], { rx: 90 }, () => torno([[0, 0], [.12, 0], [.145, .03], [.145, .56], [.135, .58], [.135, .6]], 30, NAR));
      en([0, 0, .28], { rx: 90 }, () => { torno([[.135, .02], [.115, .02], [.112, 0], [0, 0]], 30, NEGRO); torno([[.07, 0], [.07, .015], [.05, .03], [0, .04]], 24, { ...VIDRIO, c: lin("#101C2B") }); });
      for (let i = 0; i < 10; i++) { const a = i / 10 * 2 * Math.PI; caja([Math.cos(a) * .092 - .008, Math.sin(a) * .092 - .008, .28], [Math.cos(a) * .092 + .008, Math.sin(a) * .092 + .008, .287], 0, M("#6E2A20", .5)); }
      caja([-.16, .148, -.26], [.16, .172, .4], .01, BLANCO); caja([-.16, .06, -.22], [-.145, .16, .34], .006, BLANCO); caja([.145, .06, -.22], [.16, .16, .34], .006, BLANCO);
  });
  en(CAM, {}, () => { en([0, 0, 0], { rx: 90 }, () => cil(.085, .045, BLANCO, 24)); tubo([[0, 0, .04], [0, 0, .34], [.03, -.03, .46]], .022, BLANCO); });
  eq("video");
  CAMARA([-4.44, 2.72, 1.01], 62, 26, .92);
  eq();
  /* azotea: enlace */
  caja([-3.68, 3.06, -1.78], [-2.92, 3.13, -1.02], .015, M("#B9BEC8"));
  { // torre triangular de celosía
    const T = [-3.3, 0, -1.4], pt = (i, y) => { const a = i / 3 * 2 * Math.PI + .5, r = .2; return [T[0] + r * Math.cos(a), y, T[2] + r * Math.sin(a)]; }, N = 6, h = .37;
    for (let i = 0; i < 3; i++) { tubo([pt(i, 3.12), pt(i, 3.12 + N * h)], .017, ACERO, .1, 8); for (let j = 0; j < N; j++) { tubo([pt(i, 3.12 + (j + 1) * h), pt((i + 1) % 3, 3.12 + (j + 1) * h)], .009, ACERO, .1, 6); tubo([pt(i, 3.12 + j * h + (j % 2 ? h : 0)), pt((i + 1) % 3, 3.12 + j * h + (j % 2 ? 0 : h))], .009, ACERO, .1, 6); } }
    tubo([[T[0], 5.3, T[2]], [T[0], 5.72, T[2]]], .01, ACERO, .1, 6);
  }
  /* radioenlace profesional: antena de tambor con radomo y su radio detrás */
  eq("enlaces");
  en([-3.3, 4.86, -1.4], { ry: 58, rx: -2 }, () => { caja([-.05, -.13, .12], [.05, .13, .25], .01, GRAF); caja([-.13, -.12, .0], [.13, .12, .13], .015, BLANCO); for (let i = 0; i < 6; i++) caja([-.115 + i * .042, -.115, -.03], [-.1 + i * .042, .115, .01], 0, M("#D9DDE4"));
    en([0, 0, .24], { rx: 90 }, () => { torno([[0, 0], [.12, 0], [.3, .07], [.315, .08], [.315, .3], [.325, .305], [.325, .33], [.305, .335]], 44, NAR); torno([[.305, .33], [.22, .35], [.1, .36], [0, .362]], 40, BLANCO); }); });
  /* panel plano para una segunda sede */
  eq();
  en([-3.3, 4.08, -1.4], { ry: 22 }, () => { caja([-.03, -.06, .14], [.03, .06, .27], .005, GRAF); caja([-.17, -.17, .26], [.17, .17, .3], .02, NAR); caja([-.155, -.155, .295], [.155, .155, .325], .02, BLANCO); });
  /* fibra óptica: carrete de reserva parado sobre su tapa (tapas sólidas y el cable enrollado entre ellas) y caja de empalme */
  en([-4.5, 3.06, -1.58], {}, () => {
    const TAPA = M("#C3C8D2", .15), n = 6, paso = .042, y0 = .03; cil(.27, .03, TAPA, 40, .008);
    torno([[.17, y0], ...Array.from({ length: n }, (_, k) => [[.205, y0 + k * paso], [.226, y0 + (k + .25) * paso], [.226, y0 + (k + .75) * paso]]).flat(), [.17, y0 + n * paso]], 40, NAR);
    en([0, y0 + n * paso, 0], {}, () => { cil(.27, .03, TAPA, 40, .008); en([0, .03, 0], {}, () => cil(.055, .012, GRAF, 24, .004)); });
  });
  en([-4.32, 3.06, -.75], { ry: 40 }, () => { for (const x of [-.13, .15]) caja([x - .03, 0, -.03], [x + .03, .11, .12], .008, ACERO);
    en([-.24, .17, .06], { rz: -90 }, () => { torno([[0, 0], [.06, 0], [.075, .02], [.075, .1], [.085, .11], [.085, .16], [.075, .17], [.075, .42], [.055, .48], [0, .49]], 26, GRAF); torno([[.086, .115], [.09, .12], [.09, .15], [.086, .155]], 26, NAR); }); });
  caja([-2.3, 3.06, -2.6], [-1.5, 3.42, -1.9], .03, BLANCO); en([-1.9, 3.42, -2.25], {}, () => { cil(.27, .03, GRAF, 28); });
  caja([-4.8, 3.06, -2.7], [-4.2, 3.3, -2.2], .03, BLANCO);
  /* plantas */
  caja([-5.04, .03, .72], [-4.32, .42, 1.12], .025, LOSA); { let s = 7; const R = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 34; i++) hoja([-4.94 + R() * .52, .38, .8 + R() * .24], R() * 6.28, .32 + R() * .3, .07, .1 + R() * .16);
    en([4.72, .03, -2.45], {}, () => torno([[0, 0], [.2, 0], [.24, .03], [.29, .5], [.27, .52], [.25, .46], [0, .46]], 28, BLANCO)); for (let i = 0; i < 24; i++) { const t = R(); hoja([4.72 + (R() - .5) * .14, .48, -2.45 + (R() - .5) * .14], i * 2.4, .7 + t * .75, .15, .3 + (1 - t) * .35); } }

  /* sala técnica y oficina */
  caja([-1.02, 0, -3.16], [5.2, 3.3, -3], .02, MURO); caja([-1, .03, -3], [5.19, .15, -2.97], .005, M("#D3D6DC"));
  for (let i = 0; i < 26; i++) caja([1.12 + i * .125, .15, -3.0], [1.12 + i * .125 + .085, 3.12, -2.95], .01, MADERA);
  eq("ia");
  caja([1.5, 1.2, -2.955], [4.0, 2.62, -2.87], .02, GRAF); caja([1.5, 1.165, -2.955], [4.0, 1.205, -2.865], .012, NAR); plano([[1.545, 1.245, -2.866], [3.955, 1.245, -2.866], [3.955, 2.575, -2.866], [1.545, 2.575, -2.866]], [0, 0, 1], M("#ffffff", .5, { t: 2 }));
  eq();
  /* gabinete de red */
  const X0 = -.78, X1 = .38, Z0 = -2.92, Z1 = -1.95;
  caja([X0, .035, Z0], [X1, .16, Z1], .015, GRAF); caja([X0, 2.42, Z0], [X1, 2.5, Z1], .015, GRAF); caja([X0, .1, Z0], [X0 + .04, 2.45, Z1], .01, GRAF); caja([X0, .1, Z0], [X1, 2.45, Z0 + .04], .01, GRAF);
  caja([X1 - .05, .1, Z1 - .08], [X1, 2.45, Z1], .01, GRAF); caja([X1 - .05, .1, Z0], [X1, 2.45, Z0 + .08], .01, GRAF); caja([X0, .1, Z1 - .08], [X0 + .05, 2.45, Z1], .01, GRAF);
  const U = (y, h, m, fn) => { caja([X0 + .07, y, Z0 + .15], [X1 - .07, y + h, Z1 - .015], .008, m); fn && fn(y, h, Z1 - .015); };
  const puertos = (y, h, z) => { for (let f = 0; f < 2; f++) for (let i = 0; i < 12; i++) { const x = X0 + .17 + i * .071; caja([x, y + .035 + f * .08, z - .01], [x + .05, y + .085 + f * .08, z + .004], 0, NEGRO); } for (let i = 0; i < 12; i++) if (i % 5 !== 3) caja([X0 + .185 + i * .071, y + h - .022, z], [X0 + .2 + i * .071, y + h - .012, z + .005], 0, VERDE); };
  U(.2, .26, M("#3A3F4E", .3), (y, h, z) => { for (let i = 0; i < 8; i++) { caja([X0 + .13 + i * .108, y + .03, z - .005], [X0 + .22 + i * .108, y + h - .03, z + .012], .006, GRAF); caja([X0 + .195 + i * .108, y + .2, z + .012], [X0 + .205 + i * .108, y + .21, z + .015], 0, AMBAR); } });
  U(.5, .26, M("#3A3F4E", .3), (y, h, z) => { for (let i = 0; i < 4; i++) { caja([X0 + .13 + i * .216, y + .03, z - .005], [X0 + .33 + i * .216, y + h - .03, z + .012], .006, GRAF); caja([X0 + .3 + i * .216, y + .2, z + .012], [X0 + .312 + i * .216, y + .212, z + .015], 0, VERDE); } });
  eq("firewall");
  { const f = { k: 2 }; const o = { ...NAR, e: .3 }, y = .92, h = .24, z = Z1 - .005; caja([X0 + .07, y, Z0 + .2], [X1 - .07, y + h, z], .015, { ...o, ...f }); caja([X0 + .2, y + .05, z - .01], [X0 + .52, y + h - .05, z + .006], .004, { ...NEGRO, ...f }); for (let i = 0; i < 4; i++) caja([X0 + .24 + i * .06, y + .08, z + .006], [X0 + .275 + i * .06, y + .08 + .03 + i * .017, z + .01], 0, { ...AMBAR, ...f }); for (let i = 0; i < 6; i++) caja([X0 + .6 + i * .068, y + .08, z - .01], [X0 + .65 + i * .068, y + .15, z + .005], 0, { ...NEGRO, ...f }); for (const x of [X0 + .1, X1 - .13]) caja([x, y + .05, z], [x + .03, y + h - .05, z + .06], .01, { ...ACERO, ...f }); }
  eq(); U(1.24, .05, GRAF);
  eq("redes"); U(1.34, .2, M("#2B303E", .4), puertos); U(1.58, .2, M("#2B303E", .4), puertos); U(1.82, .2, M("#E8E9EC", .3), puertos); U(2.08, .2, M("#E8E9EC", .3), puertos);
  for (let i = 0; i < 12; i++) { const x = X0 + .195 + i * .071, z = Z1 - .012; if (i % 4 !== 2) tubo([[x, 1.88, z], [x, 1.86, z + .13 + (i % 3) * .02], [x, 1.69, z + .13 + (i % 3) * .02], [x, 1.7, z]], .013, NARM, .06, 6); if (i % 3 !== 1) tubo([[x, 2.14, z], [x + .012, 2.1, z + .2 - (i % 3) * .02], [x + .012, 1.42, z + .2 - (i % 3) * .02], [x, 1.4, z]], .013, NARM, .07, 6); }
  eq();
  /* escritorio */
  caja([1.8, .72, -.35], [4.98, .78, .75], .015, BLANCO); for (const x of [1.9, 4.8]) { caja([x, .035, -.28], [x + .06, .73, -.22], .01, GRAF); caja([x, .035, .62], [x + .06, .73, .68], .01, GRAF); caja([x, .66, -.28], [x + .06, .72, .68], .01, GRAF); }
  caja([4.1, .16, -.2], [4.72, .7, .6], .02, MARINO); for (let i = 0; i < 3; i++) caja([4.14, .2 + i * .168, .6], [4.68, .355 + i * .168, .615], .005, BLANCO);
  const monitor = (x, ry, t) => en([x, .78, 0], { ry }, () => { caja([-.17, 0, -.12], [.17, .02, .12], .01, GRAF); caja([-.03, 0, -.06], [.03, .35, -.03], .01, GRAF); caja([-.62, .18, -.03], [.62, .9, .02], .018, GRAF); caja([-.62, .16, -.03], [.62, .185, .024], .008, NAR); plano([[-.598, .202, .0215], [.598, .202, .0215], [.598, .878, .0215], [-.598, .878, .0215]], [0, 0, 1], M("#ffffff", .5, { t })); });
  monitor(2.52, 7, 3);
  eq("sistemas"); monitor(4.1, -3, 1); eq();
  for (const x of [2.52, 4.08]) { caja([x - .3, .78, .36], [x + .24, .8, .54], .008, GRAF); for (let r = 0; r < 3; r++) caja([x - .28, .8, .375 + r * .052], [x + .22, .806, .415 + r * .052], .002, M("#4A4F60")); }
  en([3.3, .78, .36], {}, () => torno([[0, 0], [.045, 0], [.05, .01], [.05, .12], [.044, .12], [.044, .02], [0, .02]], 20, BLANCO));
  const silla = (x, z, ry) => en([x, .035, z], { ry }, () => { for (let i = 0; i < 5; i++) en([0, .04, 0], { ry: i * 72 }, () => caja([-.02, 0, 0], [.02, .035, .3], .01, GRAF)); cil(.03, .42, ACERO, 12, .004); caja([-.27, .42, -.26], [.27, .52, .27], .045, MARINO); caja([-.25, .62, -.3], [.25, 1.12, -.22], .035, MARINO); caja([-.03, .44, -.33], [.03, .8, -.28], .01, GRAF); });
  silla(2.35, 1.4, 200); silla(4.3, 1.7, 152);
  /* sensor y domo interior */
  for (const x of [.82, 4.78]) en([x, 2.8, -2.99], { s: .82 }, () => { en([0, 0, 0], { rx: 90 }, () => torno([[0, 0], [.13, 0], [.14, .02], [.13, .07], [.1, .08]], 26, NAR)); en([0, 0, .07], { rx: 90 }, () => torno([[.1, 0], [.095, .05], [.07, .09], [.035, .11], [0, .115]], 24, NEGRO)); });
  /* punto de acceso Wi-Fi */
  en([4.78, 2.28, -2.99], { rx: 90 }, () => { torno([[0, 0], [.14, 0], [.15, .012], [.15, .03]], 32, NAR); torno([[.15, .03], [.135, .05], [.08, .062], [0, .065]], 32, BLANCO); });

  /* cable naranja: todo nace en el gabinete */
  { const r = .017, e = .011; // interior, exterior
    tubo([[-.3, 2.48, -2.6], [-.3, 3.325, -2.6], [-1.42, 3.325, -2.6], [-1.42, 3.075, -2.6], [-1.42, 3.075, -1.3], [-3.0, 3.075, -1.3], [-3.12, 3.2, -1.3], [-3.12, 4.7, -1.3]], e, CABLE, .08);
    tubo([[-.24, 2.48, -2.5], [-.24, 3.325, -2.5], [-1.36, 3.325, -2.5], [-1.36, 3.075, -2.5], [-1.36, 3.075, -.62], [-3.75, 3.075, -.7], [-3.95, 3.23, -.98], [-4.1, 3.23, -.86]], e, CABLE, .08); tubo([[-4.46, 3.232, -.555], [-4.58, 3.232, -.46], [-4.75, 3.2, -.66], [-4.725, 3.19, -1.56]], e, CABLE, .1);
    const y = .535, s = tubo([[-.12, 2.48, -2.4], [-.12, 3.325, -2.4], [-1.22, 3.325, -2.4], [-1.22, 3.325, y], [-1.22, 3.12, y]], e, CABLE, .06);
    tubo([[-1.22, 3.13, y], [-1.22, 2.95, y], [-1.55, 2.95, y], [-1.55, 2.8, y]], e, CABLE, .04, 8, s);
    tubo([[-1.22, 3.13, y], [-1.22, 3.08, y], [-4.5, 3.08, y], [-4.5, 2.86, y]], e, CABLE, .04, 8, s);
    tubo([[-1.22, 3.0, y], [-1.22, 1.3, y], [-1.46, 1.3, y]], e, CABLE, .05, 8, s);
    tubo([[-.45, 2.48, -2.75], [-.45, 2.86, -2.75], [-.983, 2.86, -2.75], [-.983, 2.86, -.35], [-.983, 1.67, -.35]], e, CABLE, .06); tubo([[-.983, 2.86, -1.35], [-.983, 2.63, -1.35]], e, CABLE, .04, 8, 3);
    tubo([[.02, 2.48, -2.6], [.02, 2.93, -2.98], [.82, 2.93, -2.98], [.82, 2.86, -2.98]], r, CABLE, .06);
    tubo([[.1, 2.48, -2.7], [.1, 3.05, -2.98], [.4, 3.05, -2.93], [4.78, 3.17, -2.93], [4.78, 2.42, -2.98]], r, CABLE, .1); tubo([[2.75, 3.11, -2.93], [2.75, 2.62, -2.93]], r, CABLE, .1, 8, 3);
    tubo([[.25, .1, -1.93], [.25, .062, -1.3], [1.3, .062, -1.3], [1.3, .062, -.18], [2.01, .062, -.18], [2.01, .7, -.18], [2.52, .7, -.2], [2.52, .82, -.1]], r, CABLE, .14);
    tubo([[2.01, .7, -.24], [4.1, .7, -.24], [4.1, .84, -.1]], r, CABLE, .1, 8, 5); }

  return { caras: P, desde: SINSOMBRA };
}
