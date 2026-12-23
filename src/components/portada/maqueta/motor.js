// Motor de la maqueta 3D: WebGL2 directo, sin librerías. Se carga aparte y solo en la portada (ver ../Apertura.jsx).
// Hornea la luz una vez (sol suave + cielo, con sombra real) y después solo dibuja cuando algo se mueve: en reposo no gasta nada.
import { RAD, add, cross, len, look, mix, mix3, mm, mul, nor, sub } from "./mate";
import { construir } from "./piezas";
import { FUENTES, RESUMEN, SISTEMA } from "./pantallas";
import { PROGRAMAS } from "./sombreadores";
import { CAMARAS, GENERAL, TODO, VISTAS } from "./vistas";

const DIST = 19; // distancia de la cámara: larga, para que las verticales no se abran
const LUZ = 2048, SOMBRA = 2048; // lado del mapa de luz y del mapa de sombra
const MON_W = 1280, MON_H = 720; // monitor de cámaras
const SOL = nor([.5, .74, .62]);
const GIRO_ANTENA = 58 * RAD;

const suave = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const respiro = () => new Promise((r) => setTimeout(r)); // devuelve el hilo a la página entre una etapa y otra
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

/** 64 rayos de sol y 256 de cielo, mezclados para que la luz parcial ya se vea pareja. */
function luces() {
  const NS = 64, NC = 256, a = nor(cross(SOL, [0, 1, 0])), b = cross(SOL, a), dirs = [];
  for (let i = 0; i < NS; i++) {
    const r = Math.sqrt((i + .5) / NS) * .085, t = i * 2.39996;
    dirs.push([nor(add(SOL, add(mul(a, r * Math.cos(t)), mul(b, r * Math.sin(t))))), [.86 / NS, .82 / NS, .755 / NS]]);
  }
  for (let i = 0; i < NC; i++) {
    const y = .04 + .96 * (i + .5) / NC, r = Math.sqrt(1 - y * y), t = i * 2.39996;
    dirs.push([[r * Math.cos(t), y, r * Math.sin(t)], [1.0 / NC, 1.04 / NC, 1.12 / NC]]);
  }
  return dirs.map((_, i) => dirs[i * 197 % dirs.length]);
}

/** Reparte cada cara en el mapa de luz, por filas; si no caben, baja la densidad y vuelve a intentar. */
function empacar(caras) {
  const orden = [...caras];
  for (let ds = 1; ; ds *= .88) {
    for (const q of caras) {
      const lado = (a, b) => len(sub(q.p[a], q.p[b])), tope = q.m.t === 9 ? 512 : 300;
      const px = (l) => Math.min(tope, Math.max(2, Math.ceil(l * q.d * ds) + 1));
      q.w = px(Math.max(lado(0, 1), lado(3, 2)));
      q.h = px(Math.max(lado(0, 3), lado(1, 2)));
    }
    orden.sort((a, b) => b.h - a.h || b.w - a.w);
    let x = 0, y = 0, fila = 0;
    for (const q of orden) {
      if (x + q.w > LUZ) { x = 0; y += fila; fila = 0; }
      q.x = x; q.y = y; x += q.w; fila = Math.max(fila, q.h);
    }
    if (y + fila <= LUZ) return;
  }
}

/** Dos listas de triángulos: la que se ve y la que pinta el mapa de luz. */
function triangulos(caras) {
  const n = caras.length * 6, visibles = new Float32Array(n * 17), luz = new Float32Array(n * 8);
  const bil = (c, u, v) => mix3(mix3(c[0], c[1], u), mix3(c[3], c[2], u), v);
  let o = 0, b = 0;
  for (const q of caras) for (const i of [0, 1, 2, 0, 2, 3]) {
    const u = i === 1 || i === 2 ? 1 : 0, v = i >= 2 ? 1 : 0, eu = .5 / (q.w - 1), ev = .5 / (q.h - 1), nn = q.n[i];
    visibles.set([...q.p[i], ...nn, ...q.m.c, (q.x + .5 + u * (q.w - 1)) / LUZ, (q.y + .5 + v * (q.h - 1)) / LUZ, q.m.g, q.m.e, q.m.t, q.m.k, ...q.uv[i]], o);
    luz.set([...bil(q.p, u ? 1 + eu : -eu, v ? 1 + ev : -ev), ...nn, (q.x + u * q.w) / LUZ * 2 - 1, (q.y + v * q.h) / LUZ * 2 - 1], b);
    o += 17; b += 8;
  }
  return { n, visibles, luz };
}

/**
 * Monta la maqueta dentro de `lienzo`. Devuelve { elegir(id), quitar() }, o null si el equipo no puede con ella (queda la imagen fija).
 *  escenario: recuadro donde debe caber la vista general · puntos: contenedor con un botón [data-id] por servicio
 *  altoFicha(): alto de la ficha en pantalla angosta · alListo() / alFallar(): para mostrar u ocultar la imagen fija
 */
export function montar({ lienzo, escenario, puntos, altoFicha, inicial = null, alListo, alFallar }) {
  const cv = document.createElement("canvas");
  cv.setAttribute("aria-hidden", "true");
  // Sin tarjeta gráfica el navegador la imitaría con el procesador y trabaría la página: mejor la imagen fija.
  const gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
  if (!gl) { alFallar(); return null; }
  lienzo.prepend(cv);

  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  const quieto = () => mq.matches;
  const bajas = new AbortController(), oye = { signal: bajas.signal };
  const btns = [...puntos.querySelectorAll("[data-id]")];

  const est = { az: 0, el: 0, k: 0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0 };
  let W = 1, H = 1, lento = false, malos = 0, visible = true;
  let sel = inicial, an = null, arr = null, mover = 0, gir = 0, pulso = -1, fxT = 0, onda = 0, puerta = 0, cajon = 0;
  let vivo = true, turno = 0, esc = null, listo = false, pide = 0, ult = 0, porCuadro = 4;

  /* ---------- Escena en la tarjeta gráfica ---------- */
  async function armar(sigue) {
    const flotante = gl.getExtension("EXT_color_buffer_float");
    if (!flotante && !gl.getExtension("EXT_color_buffer_half_float")) throw Error("sin mapas de luz");
    const f32 = !!flotante && !!gl.getExtension("EXT_float_blend"), ani = gl.getExtension("EXT_texture_filter_anisotropic");

    // Los programas se compilan en paralelo mientras se arma la geometría.
    const paralelo = gl.getExtension("KHR_parallel_shader_compile"), pr = {};
    for (const k in PROGRAMAS) {
      const p = gl.createProgram();
      PROGRAMAS[k].forEach((s, i) => {
        const h = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
        gl.shaderSource(h, "#version 300 es\nprecision highp float;precision highp sampler2DShadow;\n" + s);
        gl.compileShader(h); gl.attachShader(p, h);
      });
      gl.linkProgram(p); pr[k] = p;
    }
    await respiro(); if (!sigue()) return null;
    const { caras, desde } = construir();
    await respiro(); if (!sigue()) return null;
    empacar(caras);
    await respiro(); if (!sigue()) return null;
    const { n, visibles, luz } = triangulos(caras);
    await respiro(); if (!sigue()) return null;
    for (let i = 0; paralelo && i < 200 && Object.values(pr).some((p) => !gl.getProgramParameter(p, paralelo.COMPLETION_STATUS_KHR)); i++) {
      await espera(16); if (!sigue()) return null;
    }
    const prog = (k) => {
      const p = pr[k], u = { p };
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) || "programa " + k);
      for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const nom = gl.getActiveUniform(p, i).name.replace("[0]", ""); u[nom] = gl.getUniformLocation(p, nom); }
      return u;
    };
    const pS = prog("pS"), pB = prog("pB"), pC = prog("pC"), pM = prog("pM"), pF = prog("pF");

    const vao = (d, tam) => {
      const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      const paso = tam.reduce((x, y) => x + y) * 4; let off = 0;
      tam.forEach((t, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, paso, off); off += t * 4; });
      return a;
    };
    const tex = (w, h, fi, filt, mip) => {
      const x = gl.createTexture(), par = (a, b) => gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texStorage2D(gl.TEXTURE_2D, mip ? 1 + Math.floor(Math.log2(Math.max(w, h))) : 1, fi, w, h);
      par(gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : filt); par(gl.TEXTURE_MAG_FILTER, filt); par(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); par(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (mip && ani) gl.texParameterf(gl.TEXTURE_2D, ani.TEXTURE_MAX_ANISOTROPY_EXT, 8);
      return x;
    };
    const fbo = (c, d) => {
      const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0);
      if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0);
      return f;
    };
    const lienzoTex = ({ ancho, alto, dibuja }) => {
      const c = document.createElement("canvas"); c.width = ancho; c.height = alto; dibuja(c.getContext("2d"), ancho, alto);
      const t = tex(ancho, alto, gl.RGBA8, gl.LINEAR, true); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
      return t;
    };

    const VA = vao(visibles, [3, 3, 3, 2, 4, 2]), VB = vao(luz, [3, 3, 2]);
    const fb = gl.createBuffer(), VF = gl.createVertexArray(); gl.bindVertexArray(VF); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0);
    const smT = tex(SOMBRA, SOMBRA, gl.DEPTH_COMPONENT24, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); const smF = fbo(null, smT);
    const acT = tex(LUZ, LUZ, f32 ? gl.RGBA32F : gl.RGBA16F, gl.NEAREST), acF = fbo(acT);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw Error("mapa de luz no admitido");
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const lmT = tex(LUZ, LUZ, gl.RGBA16F, gl.LINEAR), lmF = fbo(lmT);
    const viT = tex(MON_W, MON_H, gl.RGBA8, gl.LINEAR, true), viD = tex(MON_W, MON_H, gl.DEPTH_COMPONENT24, gl.NEAREST), viF = fbo(viT, viD);
    await respiro(); if (!sigue()) return null;
    await Promise.race([Promise.all(FUENTES.map((f) => document.fonts.load(f))).catch(() => {}), espera(3000)]); // los monitores usan las letras de la página
    if (!sigue()) return null;
    const A1 = lienzoTex(SISTEMA), A2 = lienzoTex(RESUMEN);

    const dirs = luces(), abierta = dirs.reduce((s, [d, e]) => s + d[1] * (e[0] + e[1] + e[2]) / 3, 0); let hechas = 0;

    /** Suma `cuantas` luces al mapa. Devuelve true cuando ya están todas. */
    function hornear(cuantas) {
      gl.disable(gl.CULL_FACE);
      for (let z = 0; z < cuantas && hechas < dirs.length; z++, hechas++) {
        const [d, e] = dirs[hechas], c = [0, 1.4, -.2], r = 6.9, v = look(add(c, mul(d, 12)), c, Math.abs(d[1]) > .98 ? [0, 0, 1] : [0, 1, 0]);
        const V = mm(new Float32Array([1 / r, 0, 0, 0, 0, 1 / r, 0, 0, 0, 0, -2 / 24, 0, 0, 0, -1, 1]), v);
        gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.viewport(0, 0, SOMBRA, SOMBRA); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(pS.p); gl.uniformMatrix4fv(pS.V, false, V); gl.bindVertexArray(VA); gl.drawArrays(gl.TRIANGLES, desde * 6, n - desde * 6);
        gl.bindFramebuffer(gl.FRAMEBUFFER, acF); gl.viewport(0, 0, LUZ, LUZ); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(pB.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, smT); gl.uniform1i(pB.T, 0); gl.uniformMatrix4fv(pB.V, false, V); gl.uniform3fv(pB.D, d); gl.uniform3fv(pB.E, e);
        gl.bindVertexArray(VB); gl.drawArrays(gl.TRIANGLES, 0, n);
      }
      if (hechas < dirs.length) return false;
      gl.bindFramebuffer(gl.FRAMEBUFFER, lmF); gl.viewport(0, 0, LUZ, LUZ); gl.disable(gl.BLEND);
      gl.useProgram(pC.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, acT); gl.uniform1i(pC.T, 0); gl.uniform1f(pC.K, 1); gl.bindVertexArray(VF); gl.drawArrays(gl.TRIANGLES, 0, 3);
      for (const f of [smF, acF, lmF]) gl.deleteFramebuffer(f);
      for (const t of [smT, acT]) gl.deleteTexture(t); // ya no hacen falta: se libera la mayor parte de la memoria
      return true;
    }

    function escena(V, ojo, monitores) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pM.p); gl.uniformMatrix4fv(pM.V, false, V); gl.uniform3fv(pM.O, ojo); gl.uniform3fv(pM.SD, SOL);
      [lmT, A1, A2, monitores].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
      ["LM", "A1", "A2", "A3"].forEach((u, i) => gl.uniform1i(pM[u], i));
      const alarma = sel === "alarmas", acceso = sel === "acceso", flash = !alarma ? 0 : quieto() || fxT >= 3.2 ? .55 : Math.max(0, Math.sin(fxT * 6.2)) ** 2;
      gl.uniform1f(pM.EX, 1.13); gl.uniform1f(pM.OP, abierta); gl.uniform1f(pM.PU, pulso); gl.uniform1f(pM.SI, flash); gl.uniform1f(pM.LE, acceso ? 1 : 0);
      gl.uniform3fv(pM.LP, acceso ? [-1.62, 1.5, .85] : [-1.55, 2.5, 1.0]); gl.uniform3fv(pM.LC, acceso ? [.05, .7, .35] : mul([4.2, 1.7, .25], flash));
      gl.uniform3fv(pM.G, [0, 0, 0, -1.22 * puerta, 0, 0, 0, 0, .3 * cajon]);
      gl.bindVertexArray(VA); gl.drawArrays(gl.TRIANGLES, 0, n);
    }

    const fx = (V, datos, color) => {
      gl.useProgram(pF.p); gl.uniformMatrix4fv(pF.V, false, V); gl.uniform4fv(pF.C, color); gl.bindVertexArray(VF); gl.bindBuffer(gl.ARRAY_BUFFER, fb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(datos), gl.DYNAMIC_DRAW);
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, datos.length / 4); gl.depthMask(true);
    };
    const vidrio = (V) => { // hoja de vidrio de la entrada: se ve la recepción detrás
      const d = -1.22 * puerta, z = .27, f = (x0, x1, x2, x3) => [[x0, .14], [x1, .14], [x2, 2.14], [x0, .14], [x2, 2.14], [x3, 2.14]].flatMap(([x, y]) => [x + d, y, z, 1]);
      fx(V, f(-3.42, -2.18, -2.18, -3.42), [.45, .63, .74, .3]);
      fx(V, [...f(-3.3, -3.02, -2.42, -2.7), ...f(-2.92, -2.84, -2.24, -2.32)], [1, 1, 1, .17]);
    };

    const persp = (f, asp) => { const n0 = .1, f0 = 60; return new Float32Array([f / asp, 0, 0, 0, 0, f, 0, 0, 0, 0, (f0 + n0) / (n0 - f0), -1, 0, 0, 2 * f0 * n0 / (n0 - f0), 0]); };
    let puertaVista = -1;
    function camaras() { // lo que muestra el monitor es la propia maqueta, vista desde las cámaras instaladas
      gl.bindFramebuffer(gl.FRAMEBUFFER, viF); gl.viewport(0, 0, MON_W, MON_H); gl.clearColor(.07, .08, .12, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
      CAMARAS.forEach(([ojo, a, f], i) => {
        const g = 5, w = MON_W / 2, h = MON_H / 2, r = [(i % 2) * w + g, (1 - (i >> 1)) * h + g, w - 2 * g, h - 2 * g], V = mm(persp(f, w / h), look(ojo, a));
        gl.viewport(...r); gl.scissor(...r); gl.clearColor(.80, .83, .87, 1); gl.clear(gl.COLOR_BUFFER_BIT); escena(V, ojo, A1); vidrio(V);
      });
      gl.disable(gl.SCISSOR_TEST); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, viT); gl.generateMipmap(gl.TEXTURE_2D);
    }

    function dibujar() {
      const az = (est.az + gir) * RAD, el = est.el * RAD, t = [est.tx, est.ty, est.tz], ojo = add(t, mul([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], DIST));
      const zk = Math.exp(est.k), n0 = 4, f0 = 60, V = mm(new Float32Array([2 * zk / W, 0, 0, 0, 0, 2 * zk / H, 0, 0, 1 - 2 * est.ox / W, 2 * est.oy / H - 1, (f0 + n0) / (n0 - f0), -1, 0, 0, 2 * f0 * n0 / (n0 - f0), 0]), look(ojo, t));
      if (puertaVista !== puerta) { puertaVista = puerta; camaras(); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      escena(V, ojo, viT);
      vidrio(V);
      if (sel === "video" && onda > 0) { // lo que alcanza a ver la cámara
        const a = CAMARAS[0][0], q = [[-3.7, .05, .75], [-1.3, .05, .75], [-1.15, .05, 2.3], [-3.7, .05, 2.3]];
        fx(V, q.flatMap((p, i) => [...a, .85, ...p, .28, ...q[(i + 1) % 4], .28]), [1, .6, .16, .5 * onda]);
      }
      if (sel === "enlaces" && onda > 0) { // ondas del radioenlace
        const c = [-3.3, 4.86, -1.4], s = Math.sin(GIRO_ANTENA), k = Math.cos(GIRO_ANTENA);
        for (let j = 0; j < 4; j++) {
          const u = quieto() ? j / 4 + .1 : (fxT * .5 + j / 4) % 1, r = .24 + u * .26, o = add(c, mul([s, .07, k], .68 + u * 1.45)), d = [];
          const pt = (a, l) => [o[0] + k * Math.cos(a) * l, o[1] + Math.sin(a) * l, o[2] - s * Math.cos(a) * l, 1];
          for (let i = 0; i < 48; i++) { const a = i / 48 * 6.2832, b = (i + 1) / 48 * 6.2832, x = r - .012, y = r + .012; d.push(...pt(a, x), ...pt(b, x), ...pt(b, y), ...pt(a, x), ...pt(b, y), ...pt(a, y)); }
          fx(V, d, [.957, .42, .03, onda * Math.sin(Math.PI * u)]);
        }
      }
      for (const b of btns) {
        const q = VISTAS[b.dataset.id].p, e = (f) => V[f] * q[0] + V[4 + f] * q[1] + V[8 + f] * q[2] + V[12 + f], w = e(3);
        b.style.transform = `translate(${Math.round((e(0) / w * .5 + .5) * W)}px,${Math.round((.5 - e(1) / w * .5) * H)}px)`;
      }
    }
    return { hornear, dibujar };
  }

  /* ---------- Encuadre ---------- */
  function medir() {
    const c = lienzo.getBoundingClientRect(); W = c.width; H = c.height;
    // Al menos el doble de puntos para que se vea nítida; si el equipo no alcanza el ritmo, baja solo mientras se mueve.
    let R = lento && pide ? 1 : Math.min(Math.max(window.devicePixelRatio || 1, 2), 3);
    while (W * H * R * R > 9e6 && R > 1) R -= .25;
    const w = Math.round(W * R), h = Math.round(H * R);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  function vista(id) {
    const s = id && VISTAS[id], L = lienzo.getBoundingClientRect(), E = escenario.getBoundingClientRect(), movil = window.innerWidth <= 860;
    let x0 = E.left - L.left, x1 = E.right - L.left, y0 = E.top - L.top, y1 = E.bottom - L.top;
    if (s && movil) { y0 += 4; y1 = H - altoFicha() - 6; } else if (s) { x0 = W * .425 + 24; x1 = W - 24; y0 = 24; y1 = H - 24; }
    const v = s ? (movil && s.m) || s.v : GENERAL, c = v.c, pts = c ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [c[i & 1][0], c[i >> 1 & 1][1], c[i >> 2 & 1][2]]) : TODO, t = c ? mul(add(c[0], c[1]), .5) : [0, 1.5, 0];
    const az = v.az * RAD, el = v.el * RAD, m = look(add(t, mul([Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], DIST)), t); let a = [1e9, 1e9, -1e9, -1e9];
    for (const p of pts) {
      const e = (f) => m[f] * p[0] + m[4 + f] * p[1] + m[8 + f] * p[2] + m[12 + f], z = -e(2), x = e(0) / z, y = e(1) / z;
      a = [Math.min(a[0], x), Math.min(a[1], y), Math.max(a[2], x), Math.max(a[3], y)];
    }
    const k = Math.min((x1 - x0) / (a[2] - a[0]), (y1 - y0) / (a[3] - a[1]));
    return { az: v.az, el: v.el, tx: t[0], ty: t[1], tz: t[2], k: Math.log(k), ox: (x0 + x1) / 2 - k * (a[0] + a[2]) / 2, oy: (y0 + y1) / 2 + k * (a[1] + a[3]) / 2 };
  }

  /* ---------- Cuadros: solo se piden si algo cambia y la portada está a la vista ---------- */
  function pinta() { if (!pide && esc && visible) pide = requestAnimationFrame(cuadro); }
  function cuadro(t) {
    pide = 0; if (!esc) return;
    const real = t - ult, dt = Math.min(.05, real / 1000 || .016); ult = t;
    if (!listo) { // horneando: tantas luces por cuadro como aguante el equipo sin trabar la página
      if (real < 24) porCuadro = Math.min(24, porCuadro + 4); else if (real > 40) porCuadro = Math.max(1, porCuadro >> 1);
      if (esc.hornear(porCuadro)) { listo = true; medir(); an = null; Object.assign(est, vista(sel)); pulso = quieto() ? -1 : 0; esc.dibujar(); alListo(); } // releva a la imagen fija en la misma pose: nada salta
      pinta(); return;
    }
    let sigue = false;
    if (an) { const u = Math.min(1, (t - (an.t0 ??= t)) / 750), e = suave(u); for (const k in an.a) est[k] = mix(an.a[k], an.b[k], e); if (u < 1) sigue = true; else an = null; }
    const hacia = (v, m, s) => { if (quieto()) return m; const r = v + (m - v) * Math.min(1, dt * s); if (Math.abs(m - r) < .002) return m; sigue = true; return r; };
    puerta = hacia(puerta, sel === "acceso" ? 1 : 0, 5); cajon = hacia(cajon, sel === "firewall" ? 1 : 0, 6); onda = hacia(onda, sel === "video" || sel === "enlaces" ? 1 : 0, 6); gir = hacia(gir, arr ? arr.g : mover, arr ? 30 : 6);
    fxT += dt;
    if (!quieto()) {
      if (pulso >= 0) { pulso += dt * 4.6; if (pulso > 24) pulso = -1; sigue = true; }
      if ((sel === "alarmas" && fxT < 3.2) || (sel === "enlaces" && fxT < 8)) sigue = true;
    }
    if (real < 250) malos = real > 34 ? malos + 1 : Math.max(0, malos - 1);
    if (malos > 8) lento = true;
    if (sigue) pinta();
    if (lento) medir();
    esc.dibujar();
  }
  const ir = (b) => { if (quieto()) { Object.assign(est, b); an = null; } else an = { a: { ...est }, b }; pinta(); };

  function caer() { listo = false; esc = null; turno++; cancelAnimationFrame(pide); pide = 0; alFallar(); }
  async function arrancar() {
    const mio = ++turno;
    try {
      const e = await armar(() => vivo && turno === mio && !gl.isContextLost());
      if (!e) return;
      esc = e; ult = performance.now(); pinta();
    } catch (err) { if (vivo && turno === mio) { console.warn("Maqueta 3D no disponible, queda la imagen fija:", err.message); caer(); } }
  }

  /* ---------- Entradas ---------- */
  cv.addEventListener("pointerdown", (e) => { arr = { x: e.clientX, g0: gir, g: gir }; cv.setPointerCapture(e.pointerId); }, oye);
  cv.addEventListener("pointermove", (e) => {
    if (arr) arr.g = Math.max(-38, Math.min(34, arr.g0 - (e.clientX - arr.x) * .16));
    else if (e.pointerType === "mouse" && !quieto()) mover = (e.clientX / window.innerWidth - .7) * -9;
    else return;
    pinta();
  }, oye);
  for (const t of ["pointerup", "pointercancel"]) cv.addEventListener(t, () => { arr = null; pinta(); }, oye);
  // El teléfono puede quitarle la tarjeta gráfica a la página: queda la imagen fija y la maqueta vuelve cuando la devuelve.
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); caer(); }, oye);
  cv.addEventListener("webglcontextrestored", arrancar, oye);
  const ro = new ResizeObserver(() => { if (!listo) return; medir(); an = null; Object.assign(est, vista(sel)); esc.dibujar(); });
  ro.observe(lienzo);
  const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) { ult = performance.now(); pinta(); } else { cancelAnimationFrame(pide); pide = 0; } });
  io.observe(lienzo);
  arrancar();

  return {
    elegir(id) {
      if (id === sel) return;
      sel = id; fxT = 0; mover = 0; if (id && !quieto()) pulso = 0;
      if (listo) ir(vista(id));
    },
    quitar() {
      vivo = false; turno++; bajas.abort(); ro.disconnect(); io.disconnect(); cancelAnimationFrame(pide); esc = null;
      gl.getExtension("WEBGL_lose_context")?.loseContext(); // devuelve la memoria gráfica en el acto, sin esperar al recolector
      cv.remove();
    },
  };
}
