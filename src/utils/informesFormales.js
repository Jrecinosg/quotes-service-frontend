// Armado de los INFORMES FORMALES (funciones puras, sin React ni red). Lista blanca: fecha de cada trabajo, texto,
// fotos marcadas para el informe, personal técnico y firma. Nunca horas, pendientes ni datos de control interno.
import { APARTADOS, ORDEN_APARTADOS, TECNICOS, FUNCION_POR_DEFECTO, CODIGOS_CLIENTE, FUENTE } from "../config/informes";
import { sortEntries, toIsoDay, formatDateNoWeekday } from "./bitacora";
import { entryText, reportPhotos, photoFlagsComplete, monthName } from "./bitacoraReport";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const ORANGE = "#F46C1F";

/** "AAAA-MM-DD" -> "3 de diciembre de 2026" */
export const fechaLarga = (iso) => formatDateNoWeekday(`${iso}T12:00:00.000Z`);
/** "AAAA-MM-DD" -> "Guatemala, 3 de diciembre de 2026" */
export const lineaGuatemala = (iso) => `Guatemala, ${fechaLarga(iso)}`;
/** "AAAA-MM-DD" -> "01 dic" */
export const fechaCorta = (iso) => `${iso.slice(8, 10)} ${MESES_CORTOS[Number(iso.slice(5, 7)) - 1]}`;

/** Nombre completo y función de un técnico guardado como "Carlos" (config/informes.js). Desconocido: tal cual. */
export const tecnico = (guardado) => {
  const nombre = String(guardado || "").trim();
  const primero = sinTildes(nombre.split(/\s+/)[0]).toLowerCase();
  const clave = Object.keys(TECNICOS).find((k) => sinTildes(k).toLowerCase() === primero);
  if (clave && (nombre.split(/\s+/).length === 1 || sinTildes(TECNICOS[clave].nombre).toLowerCase() === sinTildes(nombre).toLowerCase())) return { ...TECNICOS[clave] };
  return { nombre, funcion: FUNCION_POR_DEFECTO };
};
/** "Carlos Flores" -> "C. Flores" (un solo nombre: tal cual). */
export const abreviado = (nombreCompleto) => {
  const partes = String(nombreCompleto || "").trim().split(/\s+/);
  return partes.length > 1 ? `${partes[0].charAt(0)}. ${partes.slice(1).join(" ")}` : partes[0] || "";
};
const personalUnico = (entries) => {
  const vistos = new Map();
  for (const e of entries) for (const n of Array.isArray(e.personnel) ? e.personnel : []) {
    const t = tecnico(n);
    if (t.nombre && !vistos.has(t.nombre)) vistos.set(t.nombre, t);
  }
  return [...vistos.values()];
};
const personalCorto = (entry) => personalUnico([entry]).map((t) => abreviado(t.nombre)).join(", ");

/** Siglas del cliente para el código del documento. */
export const siglasCliente = (client) => {
  if (client?.id != null && CODIGOS_CLIENTE[client.id]) return CODIGOS_CLIENTE[client.id];
  const palabra = sinTildes(client?.name || "").replace(/\bS\.?\s?A\.?\b/gi, "").replace(/[^A-Za-z ]/g, " ").trim().split(/\s+/)[0] || "CLI";
  return palabra.slice(0, 3).toUpperCase().padEnd(3, "X");
};
/** AC-ALP-D-20261208 · AC-ALP-M-202612 · AC-ALP-P-31-20261203 */
export const codigoDocumento = (tipo, client, fecha, extra = "") =>
  `AC-${siglasCliente(client)}-${tipo}-${extra ? `${extra}-` : ""}${String(fecha).replace(/-/g, "")}`;

const apartadosDelCliente = (client) => (Array.isArray(client?.systems) ? ORDEN_APARTADOS.filter((k) => client.systems.includes(k)) : []);
const textoSeccion = (entry, sistema) => (entry.sections || []).find((x) => x.system === sistema)?.body?.trim() || "";

// Fotos numeradas "Fig. N" en orden de aparición. photoData: Map(id -> { src, width, height }).
const numerador = (photoData) => {
  let n = 0;
  return (list) => list.filter((ph) => photoData.has(ph.id)).map((ph) => {
    n += 1;
    const d = photoData.get(ph.id);
    return { number: n, src: d.src, width: d.width, height: d.height, caption: ph.caption || "" };
  });
};

/** Fotos que van al informe de las entradas dadas (solo las marcadas, si el servidor informa la marca). */
export const fotosDelInforme = (project, entries) => {
  const strict = photoFlagsComplete(project);
  return entries.flatMap((e) => reportPhotos(e, strict));
};

/**
 * REPORTE DIARIO de una jornada (o de todas las del mismo día de un proyecto). Bloques: texto general (si hay) y luego
 * cada apartado con contenido, en orden fijo; las fotos sin apartado van con el texto general.
 * logo: imagen PNG/JPG (data URL) de la empresa del cliente, o null.
 * issuedOn null = PDF para guardar (la fecha la estampa el servidor).
 * soloApartado (p. ej. "ALARMAS"): informe de ESE apartado únicamente (sin texto general ni otros apartados). Lo usa el
 * portal del cliente con el filtro por apartado; el equipo interno no lo pasa (null = informe completo).
 */
export function armarDiario({ project, entries, photoData = new Map(), issuedOn = null, firma, logo = null, soloApartado = null }) {
  const lista = sortEntries(entries);
  const strict = photoFlagsComplete(project);
  const dia = toIsoDay(lista[0]?.date);
  const sistemas = apartadosDelCliente(project?.client);
  const solo = soloApartado && sistemas.includes(soloApartado) ? soloApartado : null;
  const fotos = lista.flatMap((e) => reportPhotos(e, strict));
  const numerar = numerador(photoData);
  const blocks = [];
  const general = lista.map(entryText).filter(Boolean).join("\n\n");
  const fotosGenerales = fotos.filter((p) => !p.system || !sistemas.includes(p.system));
  if (!solo && (general || fotosGenerales.length)) blocks.push({ key: "GENERAL", title: "Trabajos realizados", color: ORANGE, text: general, photos: numerar(fotosGenerales) });
  for (const k of sistemas) {
    if (solo && k !== solo) continue;
    const text = lista.map((e) => textoSeccion(e, k)).filter(Boolean).join("\n\n");
    const propias = fotos.filter((p) => p.system === k);
    if (text || propias.length) blocks.push({ key: k, title: APARTADOS[k].titulo, color: APARTADOS[k].color, text, photos: numerar(propias) });
  }
  const nombre = String(project?.name || "").trim();
  const referencia = nombre && nombre !== "Reporte diario" ? nombre : project?.quotation?.number ? `Cotización ${project.quotation.number}` : "";
  const extra = [];
  if (referencia) extra.push(["Referencia", referencia]);
  if (solo) {
    extra.push(["Apartado", APARTADOS[solo].titulo]);
  } else if (sistemas.length) {
    const atendidos = blocks.filter((b) => b.key !== "GENERAL").length;
    extra.push(["Sistemas", `${atendidos} ${atendidos === 1 ? "atendido" : "atendidos"}`]);
  }
  return {
    code: codigoDocumento("D", project?.client, dia, solo ? APARTADOS[solo].sufijo : ""),
    issuedLine: issuedOn ? lineaGuatemala(issuedOn) : null,
    clientName: project?.client?.name || "Cliente",
    workDate: fechaLarga(dia),
    extraRows: extra.length ? [extra] : [],
    personal: personalUnico(lista),
    blocks,
    logo,
    firma: { src: firma?.src || null, fecha: fechaLarga(dia) },
    sealGlyphs: !issuedOn && FUENTE.sello !== "Helvetica" ? "Guatemala, 0123456789 abcdefgijlmnoprstuvyz" : "",
  };
}

// Una línea de tabla: texto sin saltos ni viñetas. Los renglones sin puntuación final se separan con punto y coma.
const enUnaLinea = (t) => String(t || "").split(/\r?\n/).map((l) => l.trim().replace(/^[-*•]\s+/, "")).filter(Boolean)
  .map((l, i, todas) => (i < todas.length - 1 && /[\p{L}\p{N}%)»"]$/u.test(l) ? `${l};` : l)).join(" ");
const SOLO_FOTOS = "Registro fotográfico (ver informe diario).";
const diasTexto = (isos) => {
  const d = [...new Set(isos)].sort().map((x) => String(Number(x.slice(8, 10))));
  return d.length <= 1 ? d.join("") : `${d.slice(0, -1).join(", ")} y ${d[d.length - 1]}`;
};

/**
 * Filas Fecha / Actividad / Personal por apartado (o una sola tabla si el cliente no usa apartados).
 * items: [{ entry, project, strict }] ya ordenados. `soloApartado`: limita a ese apartado.
 * Devuelve [{ key, title, color, rows, days }] solo con tablas que tienen filas.
 */
export function tablasDeActividad(items, sistemas, { soloApartado = null } = {}) {
  const tablas = new Map();
  const agregar = (key, title, color, iso, actividad, personal, texto) => {
    if (!tablas.has(key)) tablas.set(key, { key, title, color, rows: [], days: [], textos: [] });
    const t = tablas.get(key);
    t.rows.push([fechaCorta(iso), actividad, personal]);
    t.days.push(iso);
    t.textos.push(texto || actividad); // el texto con sus viñetas, para el informe de proyecto
  };
  for (const { entry, project, strict } of items) {
    const iso = toIsoDay(entry.date);
    const prefijo = project && project.kind !== "DIARIO" && project.name ? `${project.name}: ` : "";
    const personal = personalCorto(entry);
    const fotos = reportPhotos(entry, strict);
    if (sistemas.length) {
      for (const k of sistemas) {
        if (soloApartado && soloApartado !== k) continue;
        const texto = enUnaLinea(textoSeccion(entry, k));
        const conFotos = fotos.some((p) => p.system === k);
        if (texto || conFotos) agregar(k, APARTADOS[k].titulo, APARTADOS[k].color, iso, `${prefijo}${texto || SOLO_FOTOS}`, personal, textoSeccion(entry, k));
      }
      const general = enUnaLinea(entry.body);
      const fotosSueltas = fotos.some((p) => !p.system);
      if (!soloApartado && (general || fotosSueltas)) agregar("GENERAL", "Otros trabajos", ORANGE, iso, `${prefijo}${general || SOLO_FOTOS}`, personal, entry.body);
    } else {
      // Sin apartados: los reportes diarios en una tabla y cada proyecto en la suya, para no mezclarlos.
      const general = enUnaLinea(entry.body);
      if (!general && !fotos.length) continue;
      if (project?.kind === "PROYECTO") {
        const estado = project.status === "TERMINADO" ? "terminado" : "en curso";
        agregar(`P${project.id}`, `Proyecto: ${project.name} (${estado})`, ORANGE, iso, general || SOLO_FOTOS, personal, entry.body);
      } else {
        agregar("GENERAL", "Reportes diarios", ORANGE, iso, `${prefijo}${general || SOLO_FOTOS}`, personal, entry.body);
      }
    }
  }
  const orden = [...ORDEN_APARTADOS, "GENERAL"];
  const pos = (k) => (orden.includes(k) ? orden.indexOf(k) : orden.length); // los proyectos van al final
  return [...tablas.values()].sort((a, b) => pos(a.key) - pos(b.key));
}

/** Jornadas de un mes ("AAAA-MM") de todos los registros de un cliente, por fecha. */
export const jornadasDelMes = (projects, month) => (projects || [])
  .flatMap((p) => {
    const strict = photoFlagsComplete(p);
    return (p.entries || []).filter((e) => toIsoDay(e.date).startsWith(`${month}-`)).map((entry) => ({ entry, project: p, strict }));
  })
  .sort((a, b) => toIsoDay(a.entry.date).localeCompare(toIsoDay(b.entry.date)) || (a.entry.id || 0) - (b.entry.id || 0));

const ultimoDia = (month) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};

/** REPORTE MENSUAL de un cliente (todos los apartados o uno). Sin fotos. */
export function armarMensual({ client, projects, month, issuedOn, soloApartado = null, firma, logo = null }) {
  const sistemas = apartadosDelCliente(client);
  const tablas = tablasDeActividad(jornadasDelMes(projects, month), sistemas, { soloApartado });
  const nombreMes = monthName(month);
  const [y] = month.split("-");
  const summary = tablas.map((t) => ({ title: t.title, color: t.color, activities: t.rows.length, days: diasTexto(t.days) }));
  return {
    code: codigoDocumento("M", client, month, soloApartado ? APARTADOS[soloApartado].sufijo : ""),
    issuedLine: lineaGuatemala(issuedOn),
    issuedDate: fechaLarga(issuedOn),
    title: `Reporte del mes de ${nombreMes}`,
    subtitle: soloApartado ? `Trabajos realizados en ${APARTADOS[soloApartado].titulo.toLowerCase()}, por fecha` : sistemas.length ? "Trabajos realizados, ordenados por sistema y fecha" : "Trabajos realizados, ordenados por fecha",
    // Mes en curso: el período llega hasta el día de la descarga.
    period: `1 al ${String(issuedOn).startsWith(`${month}-`) ? Number(String(issuedOn).slice(8, 10)) : ultimoDia(month)} de ${nombreMes.replace(` de ${y}`, "")} de ${y}`,
    clientName: client?.name || "Cliente",
    summaryLabel: sistemas.length ? "Sistema" : "Tipo de trabajo",
    summary,
    tables: tablas.map(({ key, title, color, rows }) => ({ key, title, color, rows })),
    logo,
    firma: { src: firma?.src || null, fecha: fechaLarga(issuedOn) },
    empty: tablas.length === 0,
  };
}

/** Topes del informe de proyecto AUTOMÁTICO (plan punto 6, aprobado por el dueño). */

/** "AAAA-MM-DD" -> "2 de diciembre" (o "2 de diciembre de 2025" si no es del año de emisión). */
const diaTitulo = (iso, issuedOn) => (String(issuedOn).slice(0, 4) === iso.slice(0, 4) ? fechaLarga(iso).replace(/ de \d{4}$/, "") : fechaLarga(iso));
/** Lleva la etapa al pie: "Cableado sin ordenar, antes". La fecha no se repite: ya está en el título de su grupo. */
const conEtapa = (ph, etapa) => {
  const pie = String(ph.caption || "").trim();
  return { ...ph, caption: !etapa ? pie : pie ? `${pie.replace(/[.,;]$/, "")}, ${etapa.toLowerCase()}` : etapa };
};
/**
 * Fotos de un informe de proyecto (avance o final): TODAS las marcadas para el informe, por fecha (regla del dueño,
 * 2026-12-09: en un proyecto no se eligen ni se recortan fotos). Sirve para cargarlas antes de armar.
 */
export function fotosInformeAutomatico(project) {
  const strict = photoFlagsComplete(project);
  return sortEntries(project?.entries).flatMap((e) => reportPhotos(e, strict).map((p) => ({ ...p, _dia: toIsoDay(e.date) })));
}

/**
 * INFORME DE PROYECTO (avance o final). Igual para el equipo y para el portal del cliente, con TODAS las fotos:
 *   avance -> fechas trabajadas (el texto sale una sola vez, en la tabla) y anexo fotográfico por fecha.
 *   final  -> resumen + fechas trabajadas y anexo fotográfico por fecha; las fotos Antes/Después lo dicen en su pie.
 */
export function armarProyecto({ project, variant, photoData = new Map(), issuedOn, firma, logo = null }) {
  const sistemas = apartadosDelCliente(project?.client);
  const strict = photoFlagsComplete(project);
  const entries = sortEntries(project?.entries);
  const tablas = tablasDeActividad(entries.map((entry) => ({ entry, project: { ...project, name: "" }, strict })), sistemas);
  const final = variant === "final";
  const numerar = numerador(photoData);
  const etapa = { ANTES: "Antes", DESPUES: "Después" };
  const fotos = fotosInformeAutomatico(project);
  const dias = [...new Set(entries.map((e) => toIsoDay(e.date)).filter(Boolean))];
  const blocks = dias.map((d) => {
    const pie = (p) => conEtapa(p, final ? etapa[p.stage] : "");
    return { key: d, title: diaTitulo(d, issuedOn), text: "", photos: numerar(fotos.filter((p) => p._dia === d).map(pie)) };
  }).filter((b) => b.photos.length);
  const qn = project?.quotation?.number || "";
  const rows = [[["Cliente", project?.client?.name || "Cliente"], ["Fecha de emisión", fechaLarga(issuedOn)]]];
  rows.push(qn && !String(project?.name || "").includes(qn) ? [["Proyecto", project?.name || ""], ["Cotización", qn]] : [["Proyecto", project?.name || ""]]);
  const tituloTabla = (title) => (tablas.length === 1 && !sistemas.length ? "Fechas trabajadas" : title);
  return {
    code: codigoDocumento("P", project?.client, issuedOn, String(project?.id || "")),
    kindLabel: final ? "Informe final de proyecto" : "Informe de avance de proyecto",
    title: final ? "Informe final de proyecto" : "Informe de avance de proyecto",
    lead: final ? "Resumen, fechas trabajadas y registro fotográfico" : `Avance al ${fechaLarga(issuedOn)}, ordenado por fecha`,
    issuedLine: lineaGuatemala(issuedOn),
    dataRows: rows,
    summary: String(project?.finalSummary || "").trim(),
    tables: tablas.map(({ key, title, color, rows: r, days, textos }) => ({ key, title: tituloTabla(title), color, rows: r, fechas: days.map((d) => diaTitulo(d, issuedOn)), textos: textos.map((t) => (t === SOLO_FOTOS ? "Registro fotográfico en el anexo de este informe." : t)) })),
    photos: [],
    blocks,
    logo,
    firma: { src: firma?.src || null, fecha: fechaLarga(issuedOn) },
  };
}

/** Textos que irán al PDF, para el aviso de datos internos: [{ label, text }]. */
export const textosDeInforme = (data) => [
  ...(data.blocks || []).map((b) => ({ label: b.title, text: b.text })),
  ...(data.blocks || []).flatMap((b) => [...(b.photos || []), ...(b.groups || []).flatMap((g) => g.photos)]).map((p) => ({ label: `Pie de la Fig. ${p.number}`, text: p.caption })),
  ...(data.tables || []).flatMap((t) => t.rows.map((r) => ({ label: `${t.title} (${r[0]})`, text: r[1] }))),
  ...(data.photos || []).map((p) => ({ label: `Pie de la Fig. ${p.number}`, text: p.caption })),
  { label: "Resumen", text: data.summary || "" },
];
