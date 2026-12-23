// Descargas del PORTAL DEL CLIENTE. El PDF lo arma el SERVIDOR (mismo diseño que el del equipo) con la imagen de la
// firma incrustada: la imagen nunca viaja sola al navegador del cliente ni está en el código del portal.
// Si el servidor todavía no tiene el generador (503), se usa el respaldo del navegador (portalPdfNavegador.js, sin
// imagen de firma), cargado solo en ese caso. `logo`: el de la empresa de la sesión, solo lo usa ese respaldo.
import { portalService } from "../services/portal.service";
import { downloadBlob, safeFilePart, todayGuatemala } from "./bitacora";
import { APARTADOS } from "../config/informes";

const respaldo = () => import("./portalPdfNavegador");
const reintento = (onProgress) => ({ waitMs }) => onProgress({ step: `Servidor ocupado, reintentando (${Math.ceil(waitMs / 1000)} s)`, done: 0, total: 0 });

/**
 * PDF de UN reporte (un registro, un día). `soloApartado`: solo ese apartado (Alpasa con filtro).
 */
export async function descargarReporte(report, { soloApartado = null, logo = "" } = {}, onProgress = () => {}) {
  const { project, day } = report;
  onProgress({ step: "Preparando el informe", done: 0, total: 0 });
  const r = await portalService.getDayPdf(project.id, day, soloApartado, reintento(onProgress));
  if (r.unavailable) return (await respaldo()).descargarReporte(report, { soloApartado, logo }, onProgress);
  if (r.empty) return { empty: true };
  const sufijo = soloApartado ? `_${safeFilePart(APARTADOS[soloApartado].corto).toLowerCase()}` : "";
  const ref = project.kind === "DIARIO" ? "" : `_${safeFilePart(project.name).slice(0, 40)}`;
  downloadBlob(r.blob, `Informe_diario_${safeFilePart(project.client?.name)}${ref}_${day}${sufijo}.pdf`);
  return { empty: false };
}

/** Reporte MENSUAL (sin fotos) de la empresa, de todos los apartados o de uno. month = "AAAA-MM". */
export async function descargarMes({ client, projects, month, soloApartado = null, logo = "" }) {
  const r = await portalService.getMonthPdf(month, soloApartado);
  if (r.unavailable) return (await respaldo()).descargarMes({ client, projects, month, soloApartado, logo });
  if (r.empty) return { empty: true };
  const sufijo = soloApartado ? `_${soloApartado.toLowerCase()}` : "";
  downloadBlob(r.blob, `Reporte_mensual_${safeFilePart(client?.name)}_${month}${sufijo}_${todayGuatemala()}.pdf`);
  return { empty: false };
}

/** Informe de AVANCE (avance por fecha) o FINAL (antes y después) si el proyecto ya terminó. */
export async function descargarProyecto(project, onProgress = () => {}, { logo = "" } = {}) {
  onProgress({ step: "Preparando el informe", done: 0, total: 0 });
  const r = await portalService.getProjectPdf(project.id, reintento(onProgress));
  if (r.unavailable) return (await respaldo()).descargarProyecto(project, onProgress, { logo });
  const variant = project.status === "TERMINADO" ? "final" : "avance";
  downloadBlob(r.blob, `Informe_${variant}_${safeFilePart(project.client?.name)}_${safeFilePart(project.name).slice(0, 40)}_${todayGuatemala()}.pdf`);
  return { empty: false };
}
