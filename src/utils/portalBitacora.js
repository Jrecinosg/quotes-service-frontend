// Bitácora vista por el CLIENTE (portal): funciones puras, sin React ni red. Reciben lo que devuelve /api/portal/bitacora,
// que ya viene filtrado por el servidor (solo la empresa de la sesión, sin pendientes ni fotos internas).
import { APARTADOS, ORDEN_APARTADOS } from "../config/informes";
import { sortEntries, toIsoDay } from "./bitacora";
import { entryText } from "./bitacoraReport";
import { tecnico } from "./informesFormales";

export const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
export const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const pad = (n) => String(n).padStart(2, "0");

/** Sin tildes y en minúsculas (búsqueda por palabra). */
export const normalizar = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** "AAAA-MM-DD" -> "3 de diciembre de 2026" / "Jueves" / "3 de diciembre" */
const partes = (day) => day.split("-").map(Number);
export const fechaLarga = (day) => { const [y, m, d] = partes(day); return `${d} de ${MESES[m - 1]} de ${y}`; };
export const fechaSinAnio = (day) => { const [, m, d] = partes(day); return `${d} de ${MESES[m - 1]}`; };
export const diaSemana = (day) => { const [y, m, d] = partes(day); return DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]; };

/** Apartados de la empresa en el orden fijo (Alpasa: los 3; las demás: ninguno). */
export const sistemasDe = (client) => ORDEN_APARTADOS.filter((k) => Array.isArray(client?.systems) && client.systems.includes(k));

/** Nombre corto del apartado para botones ("solo alarmas"). */
export const CORTO = { VIDEOVIGILANCIA: "video y accesos", ALARMAS: "alarmas", HIGROMETROS: "higrómetros" };
/** Etiqueta del filtro (maqueta aprobada). */
export const FILTRO = { VIDEOVIGILANCIA: "Videovigilancia y accesos", ALARMAS: "Alarmas", HIGROMETROS: "Higrómetros" };

/** Bloques de un reporte en pantalla: texto general (si hay) y cada apartado con contenido (mismo criterio que el PDF diario). */
export function bloques(entries, sistemas) {
  const fotos = entries.flatMap((e) => e.photos || []);
  const out = [];
  const general = entries.map(entryText).filter(Boolean).join("\n\n");
  const fotosGenerales = fotos.filter((f) => !f.system || !sistemas.includes(f.system));
  if (general || fotosGenerales.length) out.push({ key: "GENERAL", title: "Trabajos realizados", text: general, photos: fotosGenerales });
  for (const k of sistemas) {
    const text = entries.map((e) => (e.sections || []).find((s) => s.system === k)?.body?.trim() || "").filter(Boolean).join("\n\n");
    const photos = fotos.filter((f) => f.system === k);
    if (text || photos.length) out.push({ key: k, title: APARTADOS[k].titulo, text, photos });
  }
  return out;
}

/** Personal técnico (nombre completo) de las jornadas, sin repetir. */
export const personalDe = (entries) => {
  const vistos = new Set();
  for (const e of entries) for (const n of Array.isArray(e.personnel) ? e.personnel : []) {
    const t = tecnico(n);
    if (t.nombre) vistos.add(t.nombre);
  }
  return [...vistos];
};

/** Referencia que se muestra en la tarjeta: nada en un reporte diario; el nombre en un proyecto o soporte. */
export const referenciaDe = (project) => (project?.kind === "DIARIO" ? "" : String(project?.name || "").trim());

/**
 * Arma lo que muestra el portal:
 * - reports: un reporte por (registro, día), del más reciente al más antiguo. Con apartados (Alpasa) entran TODOS los
 *   registros (diarios, soporte y proyectos) porque esa empresa no usa la pestaña Proyectos; sin apartados, los
 *   proyectos van aparte (pestaña Proyectos) y aquí quedan diarios y soporte (igual que el reporte mensual).
 * - proyectos: solo empresas sin apartados.
 */
export function armarPortal(data) {
  const client = data?.client || null;
  const sistemas = sistemasDe(client);
  const conApartados = sistemas.length > 0;
  const projects = (data?.projects || []).map((p) => ({ ...p, client: p.client || client }));
  const reports = [];
  for (const p of projects) {
    if (!conApartados && p.kind === "PROYECTO") continue;
    const porDia = new Map();
    for (const e of sortEntries(p.entries)) {
      const d = toIsoDay(e.date);
      if (!d) continue;
      if (!porDia.has(d)) porDia.set(d, []);
      porDia.get(d).push(e);
    }
    for (const [day, entries] of porDia) {
      const bl = bloques(entries, sistemas);
      if (bl.length) reports.push({ key: `${p.id}-${day}`, day, project: p, entries, blocks: bl, personal: personalDe(entries) });
    }
  }
  reports.sort((a, b) => b.day.localeCompare(a.day) || b.project.id - a.project.id);
  const proyectos = conApartados ? [] : projects
    .filter((p) => p.kind === "PROYECTO")
    .map((p) => {
      const dias = [...new Set(sortEntries(p.entries).map((e) => toIsoDay(e.date)).filter(Boolean))];
      const avance = dias.map((day) => {
        const entries = sortEntries(p.entries).filter((e) => toIsoDay(e.date) === day);
        return { key: `${p.id}-${day}`, day, project: p, entries, blocks: bloques(entries, sistemas), personal: personalDe(entries) };
      }).reverse();
      return { ...p, dias, avance, ultimo: dias[dias.length - 1] || null };
    })
    .sort((a, b) => (a.status === b.status ? String(b.ultimo || "").localeCompare(String(a.ultimo || "")) : a.status === "EN_CURSO" ? -1 : 1));
  return { client, sistemas, conApartados, projects, reports, proyectos };
}

/** Bloques visibles con el filtro de apartado ("" = todos). */
export const bloquesVisibles = (report, solo) => (solo ? report.blocks.filter((b) => b.key === solo) : report.blocks);
/** ¿El reporte tiene contenido del apartado elegido? */
export const tieneApartado = (report, solo) => !solo || report.blocks.some((b) => b.key === solo);

/** Texto donde se busca (sin tildes): lo visible con el filtro, pies de foto y la referencia. */
export const textoDeBusqueda = (report, solo) => normalizar([
  ...bloquesVisibles(report, solo).flatMap((b) => [b.text, ...b.photos.map((f) => f.caption || "")]),
  referenciaDe(report.project),
].join(" "));

/** Resumen para la bienvenida: último reporte y cuántos van este mes. */
export function resumenBitacora(portal, hoy) {
  const ultimo = portal?.reports?.[0] || null;
  const mes = String(hoy || "").slice(0, 7);
  const esteMes = (portal?.reports || []).filter((r) => r.day.startsWith(`${mes}-`)).length;
  const enCurso = (portal?.proyectos || []).filter((p) => p.status === "EN_CURSO").length;
  return { ultimo, esteMes, enCurso };
}
