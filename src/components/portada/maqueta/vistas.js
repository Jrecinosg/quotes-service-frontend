// Adónde mira la cámara en cada servicio.
// p: punto del equipo (ahí va su etiqueta). v: { az: giro, el: altura, c: caja que debe verse completa }. m: lo mismo para pantalla angosta.
export const GENERAL = { az: 29, el: 24 };
export const VISTAS = {
  video: { p: [-4.35, 2.66, .9], v: { az: 24, el: 5, c: [[-5.15, -.85, .5], [-.5, 3.02, 1.0]] }, m: { az: 40, el: 6, c: [[-5.6, .1, .5], [-1.0, 3.1, 1.6]] } },
  alarmas: { p: [-1.55, 2.62, .65], v: { az: 47, el: 7, c: [[-2.35, .92, -1.4], [-1, 3.0, .6]] }, m: { az: 53, el: 7, c: [[-3.9, .95, -1.4], [-1, 2.92, .6]] } },
  acceso: { p: [-1.62, 1.3, .62], v: { az: 1, el: 4, c: [[-3.58, .1, .5], [-1.12, 2.16, .55]] }, m: { az: 1, el: 4, c: [[-4.36, .26, .5], [-1.12, 2.28, .55]] } },
  redes: { p: [-.2, 1.88, -1.82], v: { az: 14, el: 9, c: [[-1.62, .85, -2.4], [.95, 2.95, -1.9]] }, m: { az: 12, el: 9, c: [[-.86, 1.28, -2.3], [.78, 2.3, -1.9]] } },
  enlaces: { p: [-3.05, 4.86, -1.25], v: { az: 20, el: 14, c: [[-4.85, 3.35, -1.6], [-1.3, 5.75, -.5]] } },
  firewall: { p: [-.2, 1.04, -1.82], v: { az: 17, el: 14, c: [[-1.0, .4, -2.3], [.75, 1.75, -1.6]] }, m: { az: 17, el: 12, c: [[-.9, .62, -2.0], [.65, 1.4, -1.6]] } },
  sistemas: { p: [4.12, 1.32, .06], v: { az: 3, el: 21, c: [[3.42, .9, 0], [4.98, 1.76, .3]] }, m: { az: 3, el: 20, c: [[3.3, .92, 0], [4.9, 1.7, .05]] } },
  ia: { p: [2.75, 2.05, -2.86], v: { az: 4, el: 21, c: [[1.3, 1.22, -2.9], [4.2, 2.8, -2.85]] } },
};
// Lo que debe caber en la vista general.
export const TODO = [[-5.3, -.4, 2.4], [5.3, -.4, 2.4], [5.3, -.4, -3.3], [-5.3, -.4, -3.3], [5.2, 3.3, -3.1], [-5.15, 3.3, .5], [-5.15, 3.3, -3.1], [-3.3, 5.74, -1.4]];
// Ojo, objetivo y apertura de lo que muestra el monitor: fachada, domo izquierdo, domo derecho y acercamiento de la fachada a la puerta.
export const CAMARAS = [[[-4.2, 2.59, 1.13], [-2.0, 1.1, 1.75], 1.05], [[.86, 2.68, -2.8], [2.9, .75, .3], 1.3], [[4.72, 2.68, -2.8], [-.3, 1.0, -.7], 1.35], [[-4.2, 2.59, 1.13], [-2.2, 1.15, .5], 2.2]];
