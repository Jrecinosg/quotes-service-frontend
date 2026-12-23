// Lo que la Bitácora del equipo ya trajo en esta sesión: al volver a una pantalla se ve al instante y se refresca por detrás.
import { bitacoraService } from "../services/bitacora.service";
import { clientService } from "../services/client.service";

const VIGENCIA_DETALLE = 10 * 60000;
const MAX_FOTOS = 90;

let dueno = null;
let proyectos = null;
let logos = null;
let hallazgo = null; // { q, ids } de la última búsqueda, para volver a ella con Atrás
const detalles = new Map(); // id -> { cuando, dato }
const fotos = new Map(); // id -> { promesa, lista }

/** Lo guardado es de una sola cuenta: si entra otra persona en la misma pestaña, se empieza de cero. */
export const memoriaDe = (uid) => {
  if (dueno === uid) return;
  dueno = uid;
  proyectos = null;
  logos = null;
  hallazgo = null;
  detalles.clear();
  fotos.clear();
  vaciarReducidas();
};

export const proyectosGuardados = () => proyectos;
export const pedirProyectos = async () => { proyectos = await bitacoraService.getProjects({ vista: "lista" }); return proyectos; };

export const busquedaGuardada = () => hallazgo;
export const buscarEnTexto = async (q, signal) => { hallazgo = { q, ids: new Set(await bitacoraService.buscarProyectos(q, signal)) }; return hallazgo; };

export const detalleGuardado = (id) => {
  const d = detalles.get(Number(id));
  return d && Date.now() - d.cuando < VIGENCIA_DETALLE ? d.dato : null;
};
export const guardarDetalle = (p) => { detalles.set(p.id, { cuando: Date.now(), dato: p }); return p; };
export const olvidarDetalle = (id) => detalles.delete(Number(id));

/** Foto completa que alguien está viendo dentro de un proyecto. */
export const foto = (id) => {
  if (fotos.get(id)?.lista) return fotos.get(id).promesa;
  const f = { lista: false, promesa: bitacoraService.getPhotoBlob(id) };
  f.promesa.then(() => { f.lista = true; }, () => { if (fotos.get(id) === f) fotos.delete(id); });
  fotos.delete(id);
  fotos.set(id, f);
  if (fotos.size > MAX_FOTOS) fotos.delete(fotos.keys().next().value);
  return f.promesa;
};

/* ---------- fotos reducidas (lista y portadas): muchas en una sola petición ---------- */
// El servidor acepta 120 peticiones por minuto y por conexión (toda una oficina comparte ese cupo) y reduce las fotos de una en una:
// por tandas se gasta poco cupo y lo que está a la vista no espera a lo demás.
const TANDA = { mini: 24, portada: 6 };
const A_LA_VEZ = 3;
const MAX_REDUCIDAS = 600;
const reducidas = new Map(); // "mini-12" -> { estado: "espera" | "lista" | "falta" | "fallo", url }
const oyentes = new Set();
let fila = []; // { clave, tam, id, sola, luego }
let orden = []; // las mini de la lista que se está viendo, de arriba abajo
let enCamino = 0;
let fallidas = 0;

const contarAviso = () => {
  fallidas = [...reducidas.values()].filter((f) => f.estado === "fallo").length;
  oyentes.forEach((f) => f());
};
function vaciarReducidas() {
  reducidas.forEach((f) => { if (f.url) URL.revokeObjectURL(f.url); });
  reducidas.clear();
  fila = [];
  contarAviso();
}
function despachar() {
  while (fila.length && enCamino < A_LA_VEZ) {
    const [{ tam, sola, luego }] = fila;
    const tanda = sola ? [fila[0]] : fila.filter((f) => f.tam === tam && f.luego === luego).slice(0, TANDA[tam]);
    fila = fila.filter((f) => !tanda.includes(f));
    enCamino += 1;
    const poner = (dato) => tanda.forEach((f) => { if (reducidas.get(f.clave) === f.dato) reducidas.set(f.clave, dato(f)); }); // si se vació mientras tanto, ya no va
    bitacoraService.getMiniaturas(tanda.map((f) => f.id), tam).then(
      (mapa) => poner(({ id }) => (mapa.has(id) ? { estado: "lista", url: URL.createObjectURL(mapa.get(id)) } : { estado: "falta" })),
      (e) => { console.error("No cargaron las fotos reducidas:", e); poner(() => ({ estado: "fallo" })); },
    ).finally(() => { enCamino -= 1; contarAviso(); despachar(); });
  }
}
/** Pide las que falten; todo lo que se pida en el mismo instante viaja junto. sola: va primero y sin compañía (la portada que se está viendo). */
export const pedirReducidas = (tam, ids, sola = false, luego = false) => {
  const nuevas = ids.map((id) => ({ clave: `${tam}-${id}`, tam, id, sola, luego })).filter((f) => !reducidas.has(f.clave));
  if (!nuevas.length) return;
  nuevas.forEach((f) => { f.dato = { estado: "espera" }; reducidas.set(f.clave, f.dato); });
  fila = sola ? [...nuevas, ...fila] : [...fila, ...nuevas];
  queueMicrotask(despachar);
};
// Al bajar, los renglones se acercan de uno en uno: en vez de una petición por renglón, se trae de una vez la tanda que sigue.
export const ordenarReducidas = (ids) => { orden = ids; };
export const adelantarReducidas = (id) => {
  const i = orden.indexOf(id) + 1;
  if (i && orden.slice(i, i + TANDA.mini / 2).some((x) => !reducidas.has(`mini-${x}`))) pedirReducidas("mini", orden.slice(i, i + TANDA.mini), false, true);
};
export const reintentarReducidas = () => {
  const otra = [...reducidas].filter(([, f]) => f.estado === "fallo").map(([clave]) => clave);
  otra.forEach((clave) => reducidas.delete(clave));
  otra.forEach((clave) => { const [tam, id] = clave.split("-"); pedirReducidas(tam, [Number(id)]); });
  contarAviso();
};
/** Al salir de la lista: solo se guardan las últimas (nadie está viendo las que se sueltan). */
export const podarReducidas = () => {
  for (const [clave, f] of reducidas) {
    if (reducidas.size <= MAX_REDUCIDAS) break;
    if (f.estado === "espera") continue;
    if (f.url) URL.revokeObjectURL(f.url);
    reducidas.delete(clave);
  }
};
export const oirReducidas = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
export const reducida = (tam, id) => reducidas.get(`${tam}-${id}`);
export const reducidasFallidas = () => fallidas;

/** Logos por cliente: { id: imagen }. Pesan, así que se piden una sola vez; si fallan se ven las iniciales. */
export const pedirLogos = () => {
  logos ||= clientService.getAll()
    .then((l) => Object.fromEntries(l.filter((c) => c.logoBase64).map((c) => [c.id, c.logoBase64])))
    .catch((e) => { console.error("No se pudieron cargar los logos:", e); logos = null; return {}; });
  return logos;
};
/** Al guardar o fusionar un cliente: la próxima vez se piden de nuevo. */
export const olvidarLogos = () => { logos = null; };
