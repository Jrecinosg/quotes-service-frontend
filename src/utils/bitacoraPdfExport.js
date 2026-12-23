import React from "react";
import { pdf } from "@react-pdf/renderer";
import { DiarioDocument, MensualDocument, ProyectoDocument, ajustarInforme } from "../components/InformeFormalPDF";
import { BitacoraPendientesDocument, ajustarPendientes } from "../components/BitacoraPendientesPDF";
import { bitacoraService } from "../services/bitacora.service";
import { clientService } from "../services/client.service";
import { firmaParaPdf, fotoParaPdf, logoParaPdf } from "./imagenesPdf";
import { pedirLogos } from "./bitacoraMemoria";
import { downloadBlob, safeFilePart, todayGuatemala, toIsoDay, isDaily } from "./bitacora";
import { buildCompanies } from "./bitacoraCompras";
import { selectEntries, photoCounts } from "./bitacoraReport";
import { armarDiario, armarMensual, armarProyecto, fotosInformeAutomatico, fotosDelInforme, textosDeInforme } from "./informesFormales";
import { scanFields, confirmInternalData } from "./bitacoraDetect";
import { FUENTE, ladoDeFoto, PDF_DISENO_VERSION, SELLO_EMISION } from "../config/informes";

// Fotos que van al informe: una a una, con la sesión, al tamaño que se ve nítido en la hoja y con aviso de avance.
async function loadPhotos(wanted, onProgress) {
  const photoData = new Map();
  const lado = ladoDeFoto(wanted.length);
  let loaded = 0;
  for (const ph of wanted) {
    onProgress({ step: "Preparando fotos", done: loaded, total: wanted.length });
    const raw = await bitacoraService.getPhotoBlob(ph.id, ({ waitMs }) =>
      onProgress({ step: `Servidor ocupado, reintentando (${Math.ceil(waitMs / 1000)} s)`, done: loaded, total: wanted.length }));
    photoData.set(ph.id, await fotoParaPdf(raw, lado));
    loaded += 1;
  }
  return photoData;
}

// Firma: vive en el servidor (solo equipo). Sin cargar -> el PDF sale con la línea de firma vacía y se avisa.
async function loadFirma() {
  const blob = await bitacoraService.getSignatureBlob();
  return blob ? { src: await firmaParaPdf(blob) } : { src: null };
}

// Logo de la empresa del cliente (de su ficha). Sin logo, o si no se puede leer, el PDF sale sin él.
const loadLogo = async (client) => logoParaPdf((await pedirLogos())[client?.id]);
// Para el PDF que se GUARDA se pide el logo de ahora; si la consulta falla, falla la generación (se reintenta al
// descargar) en vez de dejar guardado un PDF sin logo.
const loadLogoActual = async (client) => logoParaPdf((await clientService.getAll()).find((c) => c.id === client?.id)?.logoBase64);

const dibujar = (elemento) => pdf(elemento).toBlob();
const render = async (Component, data) => dibujar(React.createElement(Component, { data: await ajustarInforme(Component, data, dibujar) }));
const confirmar = async (data) => confirmInternalData(scanFields(textosDeInforme(data)), "Generar así");
const SELLO = { ...SELLO_EMISION, font: FUENTE.sello };

/**
 * REPORTE DIARIO guardado: el PDF se genera una vez y se guarda en el servidor; "Descargar" lo baja directo con la
 * fecha de hoy estampada por el servidor. Si el contenido cambió (o no existe), se genera, se guarda y se baja.
 * `revisar`: pedir el aviso de datos internos antes de generar (en descargas sí; al guardar el reporte ya se revisó).
 */
async function generarYGuardarDiario(projectId, contentKey, onProgress, { revisar }) {
  const project = await bitacoraService.getProject(projectId);
  const entries = project.entries || [];
  const wanted = fotosDelInforme(project, entries);
  const firma = await loadFirma();
  if (revisar) {
    const borrador = armarDiario({ project, entries, photoData: new Map(wanted.map((p) => [p.id, { src: "", width: 1, height: 1 }])), firma });
    if (!(await confirmar(borrador))) return { cancelled: true };
  }
  const photoData = await loadPhotos(wanted, onProgress);
  onProgress({ step: "Generando PDF", done: wanted.length, total: wanted.length });
  const blob = await render(DiarioDocument, armarDiario({ project, entries, photoData, issuedOn: null, firma, logo: await loadLogoActual(project.client) }));
  onProgress({ step: "Guardando PDF", done: wanted.length, total: wanted.length });
  const r = await bitacoraService.putReportPdf(projectId, blob, { version: PDF_DISENO_VERSION, contentKey, stamp: SELLO });
  return { ...r, project, firmaMissing: !firma.src };
}

/** Genera y guarda el PDF de un reporte diario recién guardado (sin descargarlo). Reintenta una vez si cambió en medio. */
export async function guardarPdfDiario(projectId, onProgress = () => {}) {
  for (let intento = 0; intento < 2; intento += 1) {
    const actual = await bitacoraService.getReportPdf(projectId, PDF_DISENO_VERSION);
    if (actual.blob) return { stored: true };
    const r = await generarYGuardarDiario(projectId, actual.contentKey, onProgress, { revisar: false });
    if (r.stored) return r;
  }
  return { stored: false };
}

/** Descarga el reporte diario (guardado o recién generado) con la fecha de emisión de hoy. */
export async function downloadDiarioGuardado(project, onProgress = () => {}) {
  let firmaMissing = false;
  for (let intento = 0; intento < 3; intento += 1) {
    onProgress({ step: "Buscando el PDF guardado", done: 0, total: 0 });
    const actual = await bitacoraService.getReportPdf(project.id, PDF_DISENO_VERSION);
    if (actual.blob) {
      const day = toIsoDay(project.entries?.[0]?.date || project.startDate);
      downloadBlob(actual.blob, `Informe_diario_${safeFilePart(project.client?.name)}_${day}.pdf`);
      return { cancelled: false, firmaMissing };
    }
    const r = await generarYGuardarDiario(project.id, actual.contentKey, onProgress, { revisar: intento === 0 });
    if (r.cancelled) return { cancelled: true };
    firmaMissing = r.firmaMissing;
  }
  throw new Error("El reporte cambia mientras se genera el PDF; inténtalo en un momento.");
}

/**
 * INFORME de un proyecto o soporte: "dia" (formato diario con las jornadas de ese día), "avance" o "final"
 * (resumen, avance por fecha y hasta 8 fotos elegidas). Un REPORTE DIARIO usa siempre su PDF guardado.
 */
export async function downloadInformePdf(project, { variant = "final", day } = {}, onProgress = () => {}) {
  if (isDaily(project)) return downloadDiarioGuardado(project, onProgress);
  const today = todayGuatemala();
  const firma = await loadFirma();
  if (variant === "dia") {
    const entries = selectEntries(project, { variant, day });
    const wanted = fotosDelInforme(project, entries);
    const borrador = armarDiario({ project, entries, photoData: new Map(wanted.map((p) => [p.id, { src: "", width: 1, height: 1 }])), issuedOn: today, firma });
    if (!(await confirmar(borrador))) return { cancelled: true };
    const photoData = await loadPhotos(wanted, onProgress);
    onProgress({ step: "Generando PDF", done: wanted.length, total: wanted.length });
    const blob = await render(DiarioDocument, armarDiario({ project, entries, photoData, issuedOn: today, firma, logo: await loadLogo(project.client) }));
    downloadBlob(blob, `Informe_diario_${safeFilePart(project.client?.name)}_${safeFilePart(project.name).slice(0, 40)}_${day}.pdf`);
    return { cancelled: false, firmaMissing: !firma.src, ...photoCounts(project, { variant, day }) };
  }
  const wanted = fotosInformeAutomatico(project);
  const borrador = armarProyecto({ project, variant, photoData: new Map(wanted.map((p) => [p.id, { src: "", width: 1, height: 1 }])), issuedOn: today, firma });
  if (!(await confirmar(borrador))) return { cancelled: true };
  const photoData = await loadPhotos(wanted, onProgress);
  onProgress({ step: "Generando PDF", done: wanted.length, total: wanted.length });
  const blob = await render(ProyectoDocument, armarProyecto({ project, variant, photoData, issuedOn: today, firma, logo: await loadLogo(project.client) }));
  downloadBlob(blob, `Informe_${variant === "final" ? "final" : "avance"}_${safeFilePart(project.client?.name)}_${safeFilePart(project.name).slice(0, 40)}_${today}.pdf`);
  return { cancelled: false, firmaMissing: !firma.src, ...photoCounts(project, { variant: "final" }) };
}

/**
 * REPORTE MENSUAL de un cliente (sin fotos): todas sus jornadas del mes ("AAAA-MM"), de todos los apartados o de uno
 * (`system`). El detalle de cada registro se pide uno a uno (si alguno falla, falla todo: nunca sale incompleto).
 */
export async function downloadInformeMensualPdf({ client, projectIds, month, system = null }, onProgress = () => {}) {
  const projects = [];
  for (const id of projectIds) {
    onProgress({ step: "Leyendo registros", done: projects.length, total: projectIds.length });
    projects.push(await bitacoraService.getProject(id));
  }
  const fullClient = projects[0]?.client || client;
  const today = todayGuatemala();
  const borrador = armarMensual({ client: fullClient, projects, month, issuedOn: today, soloApartado: system, firma: { src: null } });
  if (borrador.empty) return { empty: true };
  if (!(await confirmar(borrador))) return { cancelled: true };
  onProgress({ step: "Generando PDF", done: projectIds.length, total: projectIds.length });
  const firma = await loadFirma();
  const blob = await render(MensualDocument, armarMensual({ client: fullClient, projects, month, issuedOn: today, soloApartado: system, firma, logo: await loadLogo(fullClient) }));
  downloadBlob(blob, `Reporte_mensual_${safeFilePart(fullClient?.name)}_${month}${system ? `_${system.toLowerCase()}` : ""}_${today}.pdf`);
  return { cancelled: false, firmaMissing: !firma.src };
}

/** PENDIENTES PARA EL PERSONAL de un cliente (uso interno): PENDIENTES (por proyecto/soporte/sueltos) y COMPRAS aparte. */
export async function downloadPendientesPdf({ clientName, filterLabel, pendings, includeDone = false }) {
  const name = clientName || "Cliente";
  const data = {
    mode: "cliente",
    clientName: name,
    filterLabel: filterLabel || "",
    companies: buildCompanies(pendings, () => name, { includeDone }),
    generatedAt: new Date(),
  };
  const blob = await dibujar(React.createElement(BitacoraPendientesDocument, { data: await ajustarPendientes(data, dibujar) }));
  downloadBlob(blob, `Pendientes_${safeFilePart(name)}_${todayGuatemala()}.pdf`);
}

/**
 * PENDIENTES DE TODAS LAS EMPRESAS (o de una selección): resumen por empresa, una sección por empresa en orden
 * alfabético (PENDIENTES por proyecto/soporte/sueltos y COMPRAS aparte) y lista de compras consolidada al final.
 * `selectionCount`: si viene, el encabezado dice "Selección de N pendientes" (los hechos se marcan como hechos).
 */
export async function downloadPendientesTodosPdf({ pendings, companyName, selectionCount = null }) {
  const includeDone = selectionCount !== null;
  const data = {
    mode: "todos",
    seleccion: selectionCount !== null,
    title: selectionCount !== null ? `Selección de ${selectionCount} ${selectionCount === 1 ? "pendiente" : "pendientes"}` : "Pendientes de todas las empresas",
    subtitle: selectionCount !== null ? "Solo los pendientes elegidos, ordenados por empresa" : "Todos los pendientes abiertos, ordenados por empresa",
    companies: buildCompanies(pendings, companyName, { includeDone }),
    generatedAt: new Date(),
  };
  const blob = await dibujar(React.createElement(BitacoraPendientesDocument, { data: await ajustarPendientes(data, dibujar) }));
  downloadBlob(blob, `Pendientes_${selectionCount !== null ? "seleccion" : "todas_las_empresas"}_${todayGuatemala()}.pdf`);
}
