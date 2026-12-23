// Adónde mira la cámara. az: giro, el: altura, c: caja que debe verse completa en la ficha del servicio,
// al: 0 pega el equipo a la izquierda y 1 a la derecha, para que no asomen equipos cortados.
export const GENERAL = { az: 29, el: 24 };
export const VISTAS = {
  video: { az: 30, el: 6, al: 1, c: [[-5.1, .95, .5], [-1.05, 3.02, 1.2]] },
  alarmas: { az: 53, el: 7, al: 1, c: [[-1.75, 1.2, -1.55], [-1, 2.95, .6]] },
  acceso: { az: 1, el: 4, al: 1, c: [[-3.6, .26, .5], [-1.24, 2.28, .55]] },
  redes: { az: 12, el: 9, al: .1, c: [[-.86, 1.28, -2.3], [.78, 2.3, -1.9]] },
  enlaces: { az: 20, el: 14, c: [[-4.6, 3.75, -1.6], [-1.6, 5.4, -.5]] },
  firewall: { az: 17, el: 12, c: [[-.9, .62, -2.0], [.65, 1.4, -1.6]] },
  sistemas: { az: 3, el: 20, al: 0, c: [[3.4, .92, 0], [4.8, 1.7, .05]] },
  ia: { az: 4, el: 14, c: [[1.5, 1.2, -2.9], [4.0, 2.62, -2.85]] },
};
// Lo que debe caber en la vista general.
export const TODO = [[-5.3, -.4, 2.4], [5.3, -.4, 2.4], [5.3, -.4, -3.3], [-5.3, -.4, -3.3], [5.2, 3.3, -3.1], [-5.15, 3.3, .5], [-5.15, 3.3, -3.1], [-3.3, 5.74, -1.4]];
// Ojo, objetivo y apertura de lo que muestra el monitor: fachada, domo izquierdo, domo derecho y acercamiento de la fachada a la puerta.
export const CAMARAS = [[[-4.2, 2.59, 1.13], [-2.0, 1.1, 1.75], 1.05], [[.86, 2.68, -2.8], [2.9, .75, .3], 1.3], [[4.72, 2.68, -2.8], [-.3, 1.0, -.7], 1.35], [[-4.2, 2.59, 1.13], [-2.2, 1.15, .5], 2.2]];
// Orden con que cada pieza de la maqueta dice de qué servicio es (ver piezas.js).
export const EQUIPOS = ["video", "alarmas", "acceso", "redes", "enlaces", "firewall", "sistemas", "ia"];
