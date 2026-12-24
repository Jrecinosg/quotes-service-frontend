// Las tres personas de la maqueta. En pantalla angosta la de la oficina no se dibuja: ahí la sala es chica y taparía el gabinete.
import { GENTE, abierta, daPaso, pose } from "./recorridos";
export { FIGURA } from "./figura";

// Segundo del reloj en que empieza la escena: ahí las tres van caminando 4 s seguidos y la puerta está cerrada, como en la imagen fija.
// Si cambia una ronda hay que volver a buscarlo.
export const ARRANQUE = 31.7;
const ANGOSTA = 860;
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
for (const P of Object.values(GENTE)) P.color = P.ropa.flatMap(lin);
const presentes = () => Object.keys(GENTE).filter((q) => q !== "oficina" || window.innerWidth > ANGOSTA);

/* Lo que pregunta el motor. t: reloj de las personas en segundos · quietos: movimiento reducido */
export const puertaAbierta = (t, quietos) => (quietos ? 0 : abierta(t));
export const lectorDaPaso = (t, quietos) => !quietos && daPaso(t);

export function crearPersonas(gl, sol, prog) {
  const cuerpo = prog("pQ"), piso = prog("pR"), vacio = gl.createVertexArray();
  const usar = (u, V) => { gl.useProgram(u.p); gl.uniformMatrix4fv(u.V, false, V); gl.uniform3fv(u.SD, sol); };
  const poner = (u, P, e) => { gl.uniform3fv(u.J, e.J); gl.uniformMatrix3fv(u.F, false, e.F); gl.uniform3fv(u.B, e.B); gl.uniform4f(u.G, P.casco, P.melena, P.banda, 0); gl.uniform2fv(u.OB, P.objeto); };
  return {
    /** px: metros por punto del lienzo, para suavizar el borde de la figura. */
    dibujar(V, ojo, px, t, quietos) {
      const hay = presentes().map((q) => [GENTE[q], pose(q, t, quietos)]).filter(([, e]) => !e.oculto);
      gl.bindVertexArray(vacio); gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false); usar(piso, V);
      for (const [P, e] of hay) { poner(piso, P, e); for (const [a, b, c, hueco] of P.planos) { gl.uniform3fv(piso.Q, [...a, ...b, ...c]); gl.uniform1f(piso.HU, hueco || 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
      gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); usar(cuerpo, V); gl.uniform3fv(cuerpo.O, ojo); gl.uniform1f(cuerpo.PX, px);
      for (const [P, e] of hay) { poner(cuerpo, P, e); gl.uniform3fv(cuerpo.K, P.color); gl.drawArrays(gl.TRIANGLES, 0, 36); }
      gl.disable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    },
  };
}
