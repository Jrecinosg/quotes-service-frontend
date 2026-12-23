// Lo que la Bitácora del equipo ya trajo en esta sesión: al volver a una pantalla se ve al instante y se refresca por detrás.
// El servidor acepta 120 peticiones por minuto y por conexión (toda una oficina comparte ese cupo). Los textos y fotos de la lista
// son un adorno útil, no lo urgente: pasan por una cola que gasta como mucho POR_MINUTO y deja el resto libre para trabajar.
import { bitacoraService } from "../services/bitacora.service";
import { clientService } from "../services/client.service";

const POR_MINUTO = 45;
const A_LA_VEZ = 3;
const MINUTO = 60000;
const VIGENCIA_DETALLE = 10 * MINUTO;
const MAX_FOTOS = 90;

let cola = [];
let activas = 0;
let hechas = []; // hora de cada petición del último minuto
let reloj = null;

function despachar() {
  const ahora = Date.now();
  hechas = hechas.filter((t) => ahora - t < MINUTO);
  while (cola.length && activas < A_LA_VEZ && hechas.length < POR_MINUTO) {
    const sigue = cola.reduce((a, b) => (b.turno < a.turno ? b : a));
    cola = cola.filter((x) => x !== sigue);
    hechas.push(ahora);
    activas += 1;
    sigue.pedir().then(sigue.listo, sigue.mal).finally(() => { activas -= 1; despachar(); });
  }
  clearTimeout(reloj);
  if (cola.length && activas < A_LA_VEZ) reloj = setTimeout(despachar, MINUTO - (ahora - hechas[0]) + 50);
}
const enCola = (turno, pedir) => new Promise((listo, mal) => { cola.push({ turno, pedir, listo, mal }); despachar(); });

// turno: menor = antes. Las portadas de empresa van primero; de cada renglón, su texto y después sus fotos.
export const TURNO = { portada: 0, texto: 1, foto: 2, masFotos: 3 };

/** Al cerrar una empresa, lo que sus renglones esperaban ya no se pide (las portadas sí: siguen a la vista). */
export const soltarRenglones = () => {
  const fuera = cola.filter((x) => x.turno > TURNO.portada);
  cola = cola.filter((x) => x.turno === TURNO.portada);
  fuera.forEach((x) => x.mal(new Error("Ya no hace falta")));
};

let dueno = null;
let proyectos = null;
let logos = null;
const detalles = new Map(); // id -> { cuando, dato }
const fotos = new Map(); // id -> { promesa, lista }

/** Lo guardado es de una sola cuenta: si entra otra persona en la misma pestaña, se empieza de cero. */
export const memoriaDe = (uid) => {
  if (dueno === uid) return;
  dueno = uid;
  proyectos = null;
  logos = null;
  detalles.clear();
  fotos.clear();
};

export const proyectosGuardados = () => proyectos;
export const pedirProyectos = async () => { proyectos = await bitacoraService.getProjects(); return proyectos; };

export const detalleGuardado = (id) => {
  const d = detalles.get(Number(id));
  return d && Date.now() - d.cuando < VIGENCIA_DETALLE ? d.dato : null;
};
export const guardarDetalle = (p) => { detalles.set(p.id, { cuando: Date.now(), dato: p }); return p; };
export const olvidarDetalle = (id) => detalles.delete(Number(id));
const pidiendo = new Map(); // el mismo registro puede hacer falta en la portada y en su renglón: una sola petición
export const pedirDetalle = (id, turno) => {
  const guardado = detalleGuardado(id);
  if (guardado) return Promise.resolve(guardado);
  if (!pidiendo.has(id)) pidiendo.set(id, enCola(turno, () => bitacoraService.getProject(id)).then(guardarDetalle).finally(() => pidiendo.delete(id)));
  return pidiendo.get(id);
};

const guardarFoto = (id, pedida) => {
  const f = { lista: false, promesa: pedida };
  f.promesa.then(() => { f.lista = true; }, () => { if (fotos.get(id) === f) fotos.delete(id); });
  fotos.delete(id);
  fotos.set(id, f);
  if (fotos.size > MAX_FOTOS) fotos.delete(fotos.keys().next().value);
  return f.promesa;
};
/** Foto que alguien está viendo: sin cola. */
export const foto = (id) => (fotos.get(id)?.lista ? fotos.get(id).promesa : guardarFoto(id, bitacoraService.getPhotoBlob(id)));
const deLista = (turno) => (id) => fotos.get(id)?.promesa || guardarFoto(id, enCola(turno, () => bitacoraService.getPhotoBlob(id)));
export const fotoPortada = deLista(TURNO.portada);
export const fotoRenglon = deLista(TURNO.foto);
export const fotoExtra = deLista(TURNO.masFotos);

/** Logos por cliente: { id: imagen }. Pesan, así que se piden una sola vez; si fallan se ven las iniciales. */
export const pedirLogos = () => {
  logos ||= clientService.getAll()
    .then((l) => Object.fromEntries(l.filter((c) => c.logoBase64).map((c) => [c.id, c.logoBase64])))
    .catch((e) => { console.error("No se pudieron cargar los logos:", e); logos = null; return {}; });
  return logos;
};
