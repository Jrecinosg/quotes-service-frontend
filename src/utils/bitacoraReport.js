// Datos comunes del INFORME AL CLIENTE (funciones puras, sin React ni red). El armado de cada documento formal
// (diario, mensual, proyecto) está en informesFormales.js. NO viajan horas, pendientes ni datos de control interno.
import { sortEntries, toIsoDay } from "./bitacora";

export const VARIANTS = {
  dia: { label: "Informe del día", kicker: "INFORME DEL DÍA", short: "dia" },
  avance: { label: "Informe de avance", kicker: "INFORME DE AVANCE", short: "avance" },
  final: { label: "Informe final", kicker: "INFORME FINAL", short: "final" },
  mensual: { label: "Informe mensual", kicker: "INFORME MENSUAL", short: "mensual" },
};

/** Texto de una jornada tal como sale en el informe: trabajos y, si los hay, pruebas y resultados. */
export const entryText = (e) => [
  String(e?.body || "").trim(),
  String(e?.tests || "").trim() && `Pruebas realizadas:\n${String(e.tests).trim()}`,
  String(e?.results || "").trim() && `Resultados:\n${String(e.results).trim()}`,
].filter(Boolean).join("\n\n");

/** Entradas que entran al informe: las del día elegido (variante "dia") o todas hasta hoy. */
export const selectEntries = (project, { variant, day }) => {
  const all = sortEntries(project?.entries);
  if (variant === "dia") return all.filter((e) => toIsoDay(e.date) === day);
  return all;
};

/** ¿Todas las fotos del proyecto traen el campo `includeInReport` (booleano)? Si no, el servidor es de versión vieja. */
export const photoFlagsComplete = (project) => {
  const photos = (project?.entries || []).flatMap((e) => e.photos || []);
  return photos.every((p) => typeof p.includeInReport === "boolean");
};

/**
 * Fotos de una entrada que van al informe. Con el campo en todas las fotos se usa `=== true` (estricto: solo entra
 * lo marcado). Si el servidor no lo trae (versión vieja) no se excluye nada; la pantalla avisa.
 */
export const reportPhotos = (entry, strict = true) => (entry?.photos || []).filter((p) => (strict ? p.includeInReport === true : true));

/** Conteo de fotos de las entradas elegidas: cuántas van y cuántas se excluyen. */
export const photoCounts = (project, opts) => {
  const strict = photoFlagsComplete(project);
  const entries = selectEntries(project, opts);
  const all = entries.reduce((n, e) => n + (e.photos || []).length, 0);
  const included = entries.reduce((n, e) => n + reportPhotos(e, strict).length, 0);
  return { included, excluded: all - included, strict };
};

/** Días (AAAA-MM-DD) que tienen entradas, para elegir en "Informe del día". */
export const entryDays = (project) => [...new Set(sortEntries(project?.entries).map((e) => toIsoDay(e.date)))].reverse();

export const monthName = (month) => {
  const [y, m] = month.split("-").map(Number);
  const name = new Intl.DateTimeFormat("es-GT", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
  return `${name} de ${y}`;
};

// Frase corta de "qué se hizo" para el mensaje de WhatsApp: la primera oración del resumen o del último trabajo.
// Si trae fechas, horas, montos o es muy larga, se usa una frase genérica (nunca se cuelan datos internos).
const RISKY = /\d{1,2}[:/.-]\d{1,2}|\b\d{4}\b|\b(?:lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|inicio|fin|horas?|d[ií]as?)\b|[Qq$]\s?\d|\bGTQ\b|\bUSD\b|\bprecio|\bcosto/i;

const firstSentence = (text) => {
  const clean = String(text || "").replace(/^[-*•]\s+/gm, "").replace(/\s+/g, " ").trim();
  const m = clean.match(/^(.+?[.!?])(\s|$)/);
  return (m ? m[1] : clean).replace(/[.!?]+$/, "").trim();
};

export function whatsappText({ project, variant, entries }) {
  const name = project?.name || "el servicio";
  // día: el reporte de ESE día. final: el resumen del proyecto. avance: solo el resumen si existe (nunca el último reporte suelto).
  const last = entries[entries.length - 1];
  // Con apartados el texto general puede venir vacío: se usa el primer apartado con texto.
  const source = variant === "dia" ? [last?.body, ...(last?.sections || []).map((s) => s.body)].find((x) => String(x || "").trim()) : project?.finalSummary;
  let line = firstSentence(source);
  if (!line || line.length > 160 || RISKY.test(line)) line = "";
  const what = line ? `${line.charAt(0).toLowerCase()}${line.slice(1)}` : "";
  const doc = variant === "final" ? "el informe final" : variant === "avance" ? "el informe de avance" : "el informe del trabajo realizado";
  const subject = variant === "final" ? `Ya terminamos ${name}.` : variant === "avance" ? `Te comparto cómo vamos con ${name}.` : `Te comparto lo realizado en ${name}.`;
  return [
    "Hola, buen día.",
    what ? `${subject} En resumen: ${what}.` : subject,
    `Te adjunto ${doc} con las fotos.`,
    "Quedo atento a cualquier duda. ¡Gracias!",
  ].join("\n");
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch { ok = false; }
    document.body.removeChild(area);
    return ok;
  }
}

