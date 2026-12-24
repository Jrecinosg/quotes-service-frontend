// Contorno naranja del equipo elegido, dibujado sobre la maqueta.
import { EQUIPOS } from "./vistas";

/** u: utilidades del motor { tex, fbo, pH, pO, VA, VF, n } (ver motor.js). */
export function crearContorno(gl, { tex, fbo, pH, pO, VA, VF, n }) {
  const muestras = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
  let silueta = null, color = null, fondo = null, plano = null, suave = null, hondo = null, hondoFb = null, delante = null, delanteFb = null, ancho = 0, alto = 0, hecha = "";

  function medidas(w, h) {
    if (ancho === w && alto === h) return;
    if (plano) { gl.deleteFramebuffer(plano); gl.deleteFramebuffer(suave); gl.deleteTexture(silueta); gl.deleteRenderbuffer(color); gl.deleteRenderbuffer(fondo); gl.deleteFramebuffer(hondoFb); gl.deleteFramebuffer(delanteFb); gl.deleteTexture(hondo); gl.deleteTexture(delante); }
    ancho = w; alto = h; hecha = "";
    // profundidad del equipo y de las personas: el contorno se borra solo donde alguien está por delante
    hondo = tex(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST); hondoFb = fbo(null, hondo); delante = tex(w, h, gl.DEPTH_COMPONENT24, gl.NEAREST); delanteFb = fbo(null, delante);
    silueta = tex(w, h, gl.R8, gl.LINEAR); plano = fbo(silueta); suave = fbo(); // silueta con bordes suavizados (multimuestra)
    const capa = (formato, sitio) => {
      const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, muestras, formato, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, sitio, gl.RENDERBUFFER, r); return r;
    };
    color = capa(gl.R8, gl.COLOR_ATTACHMENT0); fondo = capa(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  }

  /** marco: recuadro del equipo en pantalla [x0, y0, x1, y1] · R: puntos del lienzo por punto de pantalla · piezas: posición de las piezas que se mueven */
  return function contorno(V, { id, fuerza, marco: c, R, H, piezas, gente }) {
    const { width: w, height: h } = gl.canvas, equipo = EQUIPOS.indexOf(id) + 1;
    medidas(w, h);
    const clave = `${equipo},${V.join()}`;
    if (clave !== hecha) { // la silueta solo se rehace si cambió la vista o el equipo
      hecha = clave;
      gl.bindFramebuffer(gl.FRAMEBUFFER, suave); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pH.p); gl.uniformMatrix4fv(pH.V, false, V); gl.uniform1f(pH.ID, equipo); gl.uniform3fv(pH.G, piezas); gl.bindVertexArray(VA); gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, suave); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, plano); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, hondoFb); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    }
    const chico = Math.min(c[2] - c[0], c[3] - c[1]) < 60;
    gl.enable(gl.SCISSOR_TEST); // solo se trabaja alrededor del equipo
    gl.scissor(Math.floor((c[0] - 8) * R), Math.floor((H - c[3] - 8) * R), Math.ceil((c[2] - c[0] + 16) * R), Math.ceil((c[3] - c[1] + 16) * R));
    gl.bindFramebuffer(gl.FRAMEBUFFER, delanteFb); gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, false, false); gente(); gl.colorMask(true, true, true, true);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pO.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, silueta); gl.uniform1i(pO.T, 0); [[delante, pO.GD], [hondo, pO.ED]].forEach(([t, u], i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(u, 1 + i); }); gl.uniform2f(pO.S, 1 / w, 1 / h);
    gl.uniform2f(pO.R, (chico ? 1.3 : 1.6) * R, (chico ? 2.8 : 3.6) * R); gl.uniform1f(pO.K, fuerza); gl.bindVertexArray(VF); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST); gl.enable(gl.DEPTH_TEST);
  };
}
