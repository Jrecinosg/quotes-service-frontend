// La lista de la Bitácora del equipo: empresa -> pestaña -> mes -> semana. Funciones puras sobre las tarjetas de GET /bitacora/projects.
import { APARTADOS, ORDEN_APARTADOS } from "../config/informes";
import { isDaily, isDone, isSupport, projectCounts, quotationNumber, todayGuatemala, toIsoDay } from "./bitacora";
import { sinTildes } from "./vigencia";

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// "AAAA-MM-DD" -> partes. A mediodía UTC para que ningún equipo lo corra un día.
const fecha = (dia) => new Date(`${dia}T12:00:00Z`);
export const partes = (dia) => { const f = fecha(dia); return { dia: f.getUTCDate(), mes: f.getUTCMonth(), anio: f.getUTCFullYear(), semana: DIAS[f.getUTCDay()] }; };
/** "lunes 21 de diciembre" (con año si no es el actual) */
export const diaLargo = (dia, hoy = todayGuatemala()) => {
  const p = partes(dia);
  return `${p.semana} ${p.dia} de ${MESES[p.mes]}${dia.slice(0, 4) === hoy.slice(0, 4) ? "" : ` de ${p.anio}`}`;
};
export const nombreMes = (mes) => `${mayuscula(MESES[Number(mes.slice(5, 7)) - 1])} ${mes.slice(0, 4)}`;

const sumar = (dia, n) => { const f = fecha(dia); f.setUTCDate(f.getUTCDate() + n); return f.toISOString().slice(0, 10); };
const lunesDe = (dia) => sumar(dia, -((fecha(dia).getUTCDay() + 6) % 7));
const rotuloSemana = (lunes, hoy) => {
  const este = lunesDe(hoy);
  if (lunes === este) return "Esta semana";
  if (sumar(lunes, 7) === este) return "Semana pasada";
  const a = partes(lunes);
  const b = partes(sumar(lunes, 6));
  return `Del ${a.dia}${a.mes !== b.mes ? ` de ${MESES[a.mes]}` : ""} al ${b.dia} de ${MESES[b.mes]}`;
};

// Día por el que se ordena: el del trabajo en un reporte diario; el de la última actividad en un proyecto o soporte.
const diaDe = (p) => (isDaily(p) ? toIsoDay(p.startDate) : todayGuatemala(new Date(p.lastActivityAt || p.startDate)));

/** Empresas en orden alfabético, cada una con sus registros del más reciente al más antiguo (a cada registro se le anota `dia`). */
export function porEmpresa(projects) {
  const mapa = new Map();
  projects.forEach((p) => {
    const id = p.client?.id ?? 0;
    if (!mapa.has(id)) mapa.set(id, { id, name: p.client?.name || "Sin cliente", systems: p.client?.systems || [], items: [], abiertos: 0, vencidos: 0 });
    const e = mapa.get(id);
    const c = projectCounts(p);
    e.items.push({ ...p, dia: diaDe(p), abiertos: c.openPendings, vencidos: c.overduePendings, fotos: c.photos });
    e.abiertos += c.openPendings;
    e.vencidos += c.overduePendings;
  });
  mapa.forEach((e) => e.items.sort((a, b) => b.dia.localeCompare(a.dia) || b.id - a.id));
  return [...mapa.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

const TIPOS = [
  { key: "DIARIO", label: "Reportes diarios", es: isDaily },
  { key: "PROYECTO", label: "Proyectos", es: (p) => !isDaily(p) && !isSupport(p) },
  { key: "SOPORTE", label: "Soportes", es: isSupport },
];
/** Con apartados: Todos, cada sistema y, si los hay, proyectos y soportes. Sin apartados: por tipo. Nunca una pestaña vacía. */
export function pestanasDe(empresa) {
  const sistemas = ORDEN_APARTADOS.filter((k) => empresa.systems.includes(k));
  const lista = sistemas.length ? [
    { key: "TODOS", label: "Todos", es: () => true },
    ...sistemas.map((k) => ({ key: k, label: APARTADOS[k].corto, system: k, es: (p) => (p.systems || []).includes(k) })),
    ...TIPOS.slice(1),
  ] : TIPOS;
  return lista.map((t) => ({ ...t, items: empresa.items.filter(t.es) })).filter((t) => t.items.length);
}

export const ESTADOS = [["", "Todos"], ["EN_CURSO", "En curso"], ["CON_PENDIENTES", "Con pendientes"], ["TERMINADO", "Cerrados"]];
/** Un reporte diario nace cerrado: ahí solo tiene sentido buscar los que dejaron pendientes. */
export const estadosPara = (items) => (items.some((p) => !isDaily(p)) ? ESTADOS : ESTADOS.filter(([k]) => !k || k === "CON_PENDIENTES"));
export const conEstado = (items, estado) => {
  if (!estado) return items;
  return items.filter(estado === "CON_PENDIENTES" ? (p) => p.abiertos > 0 : (p) => p.status === estado);
};

/** [{ mes, total, semanas: [{ lunes, rotulo, items }] }] conservando el orden de `items`. */
export function porMes(items, hoy = todayGuatemala()) {
  const meses = [];
  items.forEach((p) => {
    const mes = p.dia.slice(0, 7);
    let m = meses.at(-1);
    if (m?.mes !== mes) meses.push(m = { mes, total: 0, semanas: [] });
    const lunes = lunesDe(p.dia);
    let s = m.semanas.at(-1);
    if (s?.lunes !== lunes) m.semanas.push(s = { lunes, rotulo: rotuloSemana(lunes, hoy), items: [] });
    s.items.push(p);
    m.total += 1;
  });
  return meses;
}

/** Los primeros `n` registros de `porMes`. Un mes plegado conserva su título y no cuenta. */
export function primeros(meses, n, plegado) {
  let quedan = n;
  return meses.flatMap((m) => {
    if (plegado(m.mes)) return [{ ...m, semanas: [] }];
    const semanas = m.semanas.flatMap((s) => {
      const items = s.items.slice(0, quedan);
      quedan -= items.length;
      return items.length ? [{ ...s, items }] : [];
    });
    return semanas.length ? [{ ...m, semanas }] : [];
  });
}

/** Busca en nombre, empresa, cotización y sistemas; y en el comienzo del trabajo si el servidor lo manda (`resumen`). */
export const coincideRegistro = (p, busca) => sinTildes([p.name, p.client?.name, quotationNumber(p), ...(p.systems || []).map((k) => APARTADOS[k]?.titulo), p.resumen].join(" ")).includes(busca);

const limpio = (t) => String(t || "").replace(/^[-*•]\s+/gm, "").replace(/\s+/g, " ").trim();
const deEntrada = (e, system) => limpio([system ? "" : e.body, ...(e.sections || []).filter((s) => !system || s.system === system).map((s) => s.body)].join(" "));

/** Qué se hizo, para el renglón: de la jornada más reciente con texto. `detalle` es el registro completo; sin él, lo que traiga la lista. */
export function textoDe(p, detalle, system) {
  if (!detalle) return limpio(system ? p.resumenes?.[system] : p.resumen);
  return [...(detalle.entries || [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).map((e) => deEntrada(e, system)).find(Boolean) || "";
}
const SIN_TITULO = "reporte diario"; // nombre que pone el servidor cuando no se escribe un título
/** { titulo, texto }: un reporte sin título propio se presenta con la primera frase de lo que se hizo. */
export function rotuloDe(p, detalle, system) {
  const texto = textoDe(p, detalle, system);
  if (sinTildes(p.name) !== SIN_TITULO || !texto) return { titulo: p.name, texto };
  const corte = texto.match(/^.{12,150}?[.:;](?=\s|$)/)?.[0];
  if (!corte) return texto.length <= 150 ? { titulo: texto, texto: "" } : { titulo: `${texto.slice(0, 110).replace(/\s+\S*$/, "")}…`, texto };
  return { titulo: corte.replace(/[.:;]$/, ""), texto: mayuscula(texto.slice(corte.length).trim()) };
}

export const tieneTexto = (entries) => (entries || []).some((e) => e.body?.trim() || (e.sections || []).some((s) => s.body?.trim()));

/** Fotos de un registro, de la jornada más reciente hacia atrás; con `system`, solo las de ese apartado. */
export const fotosDe = (detalle, system) => [...(detalle?.entries || [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
  .flatMap((e) => e.photos || []).filter((f) => !system || f.system === system);
/** La que mejor muestra el trabajo: terminado antes que en proceso. */
export const fotoDePortada = (entries) => {
  const e = [...(entries || [])].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).find((x) => x.photos?.length);
  return e && (e.photos.find((f) => f.stage === "DESPUES") || e.photos[0]);
};

/** Vencidos y con fecha más próxima primero; sin fecha al final. */
export const masUrgentes = (pendings) => pendings.filter((p) => !isDone(p)).sort((a, b) => (a.dueDate || "9").localeCompare(b.dueDate || "9"));
export const iniciales = (nombre) => String(nombre || "?").split(/\s+/).filter((w) => w.length > 3).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || String(nombre || "?").charAt(0).toUpperCase();
