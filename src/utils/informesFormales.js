// Armado de los INFORMES FORMALES (funciones puras, sin React ni red). Lista blanca: fecha de cada trabajo, texto,
// fotos marcadas para el informe, personal técnico y firma. Nunca horas, pendientes ni datos de control interno.
import { APARTADOS, ORDEN_APARTADOS, TECNICOS, FUNCION_POR_DEFECTO, CODIGOS_CLIENTE, FUENTE } from "../config/informes";
import { sortEntries, toIsoDay, formatDateNoWeekday } from "./bitacora";
import { entryText, reportPhotos, photoFlagsComplete, monthName } from "./bitacoraReport";

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const ORANGE = "#F46B20";
const GRIS = "#6b7280";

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
 * issuedOn null = PDF para guardar (la fecha la estampa el servidor).
 * soloApartado (p. ej. "ALARMAS"): informe de ESE apartado únicamente (sin texto general ni otros apartados). Lo usa el
 * portal del cliente con el filtro por apartado; el equipo interno no lo pasa (null = informe completo).
 */
export function armarDiario({ project, entries, photoData = new Map(), issuedOn = null, firma, soloApartado = null }) {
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
    firma: { src: firma?.src || null, fecha: fechaLarga(dia) },
    sealGlyphs: !issuedOn && FUENTE.sello !== "Helvetica" ? "Guatemala, 0123456789 abcdefgijlmnoprstuvyz" : "",
  };
}

// Una línea de tabla: texto sin saltos ni viñetas.
const enUnaLinea = (t) => String(t || "").split(/\r?\n/).map((l) => l.trim().replace(/^[-*•]\s+/, "")).filter(Boolean).join(" ");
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
  const agregar = (key, title, color, iso, actividad, personal) => {
    if (!tablas.has(key)) tablas.set(key, { key, title, color, rows: [], days: [] });
    const t = tablas.get(key);
    t.rows.push([fechaCorta(iso), actividad, personal]);
    t.days.push(iso);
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
        if (texto || conFotos) agregar(k, APARTADOS[k].titulo, APARTADOS[k].color, iso, `${prefijo}${texto || SOLO_FOTOS}`, personal);
      }
      const general = enUnaLinea(entry.body);
      const fotosSueltas = fotos.some((p) => !p.system);
      if (!soloApartado && (general || fotosSueltas)) agregar("GENERAL", "Otros trabajos", GRIS, iso, `${prefijo}${general || SOLO_FOTOS}`, personal);
    } else {
      // Sin apartados: los reportes diarios en una tabla y cada proyecto en la suya, para no mezclarlos.
      const general = enUnaLinea(entry.body);
      if (!general && !fotos.length) continue;
      if (project?.kind === "PROYECTO") {
        const estado = project.status === "TERMINADO" ? "terminado" : "en curso";
        agregar(`P${project.id}`, `Proyecto: ${project.name} (${estado})`, "#0066D6", iso, general || SOLO_FOTOS, personal);
      } else {
        agregar("GENERAL", "Reportes diarios", ORANGE, iso, `${prefijo}${general || SOLO_FOTOS}`, personal);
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
export function armarMensual({ client, projects, month, issuedOn, soloApartado = null, firma }) {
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
    tables: tablas.map(({ title, color, rows }) => ({ title, color, rows })),
    firma: { src: firma?.src || null, fecha: fechaLarga(issuedOn) },
    empty: tablas.length === 0,
  };
}

/** Topes del informe de proyecto AUTOMÁTICO (plan punto 6, aprobado por el dueño). */
export const FOTOS_POR_DIA_AVANCE = 6;
export const FOTOS_INFORME_FINAL = 12;

/** "AAAA-MM-DD" -> "2 dic" (pie de foto con la fecha). */
const diaCorto = (iso) => `${Number(iso.slice(8, 10))} ${MESES_CORTOS[Number(iso.slice(5, 7)) - 1]}`;
/** "AAAA-MM-DD" -> "2 de diciembre" (o "2 de diciembre de 2025" si no es del año de emisión). */
const diaTitulo = (iso, issuedOn) => (String(issuedOn).slice(0, 4) === iso.slice(0, 4) ? fechaLarga(iso).replace(/ de \d{4}$/, "") : fechaLarga(iso));
/** Lleva la fecha al pie: "Cableado sin ordenar · 2 dic". */
const conFecha = (ph, iso) => ({ ...ph, caption: [String(ph.caption || "").trim(), diaCorto(iso)].filter(Boolean).join(" · ") });
/** `n` elementos repartidos a lo largo de la lista (incluye el primero y el último). */
const repartidas = (lista, n) => {
  if (lista.length <= n) return lista;
  if (n <= 1) return lista.slice(0, n);
  return Array.from({ length: n }, (_, i) => lista[Math.round((i * (lista.length - 1)) / (n - 1))]);
};

/**
 * Fotos que el informe AUTOMÁTICO de un proyecto necesita (para cargarlas antes de armar). Mismo criterio que
 * armarProyecto en modo automático: avance = hasta 6 por día; final = Antes y Después (o registro repartido), hasta 12.
 */
export function fotosInformeAutomatico(project, variant) {
  const strict = photoFlagsComplete(project);
  const entries = sortEntries(project?.entries);
  if (variant !== "final") {
    const porDia = new Map();
    for (const e of entries) {
      const d = toIsoDay(e.date);
      porDia.set(d, [...(porDia.get(d) || []), ...reportPhotos(e, strict)]);
    }
    return [...porDia.entries()].flatMap(([d, fotos]) => fotos.slice(0, FOTOS_POR_DIA_AVANCE).map((p) => ({ ...p, _dia: d })));
  }
  const todas = entries.flatMap((e) => reportPhotos(e, strict).map((p) => ({ ...p, _dia: toIsoDay(e.date) })));
  const antes = todas.filter((p) => p.stage === "ANTES");
  const despues = todas.filter((p) => p.stage === "DESPUES");
  if (!antes.length && !despues.length) return repartidas(todas, FOTOS_INFORME_FINAL).map((p) => ({ ...p, _grupo: "" }));
  // Mitad y mitad; si un lado tiene menos, el otro ocupa los lugares libres (tope total 12).
  const mitad = FOTOS_INFORME_FINAL / 2;
  const nAntes = Math.min(antes.length, Math.max(mitad, FOTOS_INFORME_FINAL - despues.length));
  const nDespues = Math.min(despues.length, FOTOS_INFORME_FINAL - nAntes);
  return [
    ...repartidas(antes, nAntes).map((p) => ({ ...p, _grupo: "Antes" })),
    ...repartidas(despues, nDespues).map((p) => ({ ...p, _grupo: "Después" })),
  ];
}

/**
 * INFORME DE PROYECTO (avance o final): resumen y fechas trabajadas, más las fotos.
 * - photoIds = lista (equipo interno, ventana "elegir fotos"): hasta 8 fotos elegidas en "Registro fotográfico".
 * - photoIds = null (AUTOMÁTICO; lo usa el servidor para el portal del cliente):
 *     avance -> una sección por fecha con su texto y hasta 6 fotos, pie con la fecha (EJEMPLO_1).
 *     final  -> sección "Antes y después" con hasta 12 fotos (sin fotos marcadas Antes/Después: registro repartido).
 */
export function armarProyecto({ project, variant, photoIds = [], photoData = new Map(), issuedOn, firma }) {
  const sistemas = apartadosDelCliente(project?.client);
  const strict = photoFlagsComplete(project);
  const entries = sortEntries(project?.entries);
  const tablas = tablasDeActividad(entries.map((entry) => ({ entry, project: { ...project, name: "" }, strict })), sistemas);
  const final = variant === "final";
  const auto = photoIds === null;
  const numerar = numerador(photoData);
  let photos = [];
  let blocks = null;
  if (!auto) {
    const disponibles = new Map(entries.flatMap((e) => reportPhotos(e, strict)).map((p) => [p.id, p]));
    photos = numerar(photoIds.map((id) => disponibles.get(id)).filter(Boolean));
  } else if (!final) {
    const fotos = fotosInformeAutomatico(project, "avance");
    const dias = [...new Set(entries.map((e) => toIsoDay(e.date)).filter(Boolean))];
    blocks = dias.map((d) => {
      const delDia = entries.filter((e) => toIsoDay(e.date) === d);
      const texto = [
        ...delDia.map(entryText),
        ...sistemas.flatMap((k) => delDia.map((e) => textoSeccion(e, k))),
      ].filter(Boolean).join("\n\n");
      return { key: d, title: diaTitulo(d, issuedOn), text: texto, photos: numerar(fotos.filter((p) => p._dia === d).map((p) => conFecha(p, d))) };
    }).filter((b) => b.text || b.photos.length);
  } else {
    const fotos = fotosInformeAutomatico(project, "final");
    const grupos = ["Antes", "Después", ""].map((g) => ({ label: g, photos: numerar(fotos.filter((p) => p._grupo === g).map((p) => conFecha(p, p._dia))) })).filter((g) => g.photos.length);
    const conEtapas = grupos.some((g) => g.label);
    blocks = grupos.length ? [{ key: "AD", title: conEtapas ? "Antes y después" : "Registro fotográfico", text: "", photos: [], groups: grupos }] : [];
  }
  const qn = project?.quotation?.number || "";
  const rows = [[["Cliente", project?.client?.name || "Cliente"], ["Fecha de emisión", fechaLarga(issuedOn)]]];
  rows.push(qn && !String(project?.name || "").includes(qn) ? [["Proyecto", project?.name || ""], ["Cotización", qn]] : [["Proyecto", project?.name || ""]]);
  const tituloTabla = (title) => (tablas.length === 1 && !sistemas.length ? (auto ? "Fechas trabajadas" : "Avance por fecha") : title);
  return {
    code: codigoDocumento("P", project?.client, issuedOn, String(project?.id || "")),
    kindLabel: final ? "Informe final de proyecto" : "Informe de avance de proyecto",
    title: final ? "Informe final de proyecto" : "Informe de avance de proyecto",
    lead: auto
      ? (final ? "Resumen, fechas trabajadas y registro de antes y después" : `Avance al ${fechaLarga(issuedOn)}, ordenado por fecha`)
      : "Resumen, avance por fecha y registro fotográfico",
    issuedLine: lineaGuatemala(issuedOn),
    dataRows: rows,
    summary: String(project?.finalSummary || "").trim(),
    tables: tablas.map(({ title, color, rows: r }) => ({ title: tituloTabla(title), color, rows: r })),
    photos,
    blocks,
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
