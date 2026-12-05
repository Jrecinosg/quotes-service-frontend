// RESPALDO del portal del cliente: arma el PDF en el NAVEGADOR (etapa 1). Solo se usa si el servidor responde que aún no
// tiene el generador de PDF (503 PDF_SERVIDOR_NO_DISPONIBLE); lo normal es portalPdf.js -> PDF armado por el servidor.
// Se carga bajo demanda (import dinámico) para no sumar @react-pdf al portal cuando no hace falta.
//
// FIRMA: la imagen de la firma NO se sirve a cuentas CLIENT ni va en el código del portal. Por eso aquí:
//  - el reporte diario COMPLETO usa el PDF que el equipo ya guardó en el servidor (ese sí trae la firma) cuando existe;
//  - lo demás sale con nombre, cargo y línea de firma, pero sin la imagen.
import React from "react";
import { pdf } from "@react-pdf/renderer";
import { DiarioDocument, MensualDocument, ProyectoDocument, ajustarInforme } from "../components/InformeFormalPDF";
import { armarDiario, armarMensual, armarProyecto, fotosInformeAutomatico } from "./informesFormales";
import { portalService } from "../services/portal.service";
import { resizeImage, blobToDataUrl } from "./imageResize";
import { downloadBlob, safeFilePart, todayGuatemala } from "./bitacora";
import { PDF_DISENO_VERSION, APARTADOS } from "../config/informes";

const SIN_IMAGEN_DE_FIRMA = { src: null };
const dibujar = (elemento) => pdf(elemento).toBlob();
const render = async (Component, data) => dibujar(React.createElement(Component, { data: await ajustarInforme(Component, data, dibujar) }));

async function cargarFotos(lista, onProgress) {
  const photoData = new Map();
  let n = 0;
  for (const ph of lista) {
    onProgress({ step: "Preparando fotos", done: n, total: lista.length });
    const raw = await portalService.getPhotoBlob(ph.id, ({ waitMs }) =>
      onProgress({ step: `Servidor ocupado, reintentando (${Math.ceil(waitMs / 1000)} s)`, done: n, total: lista.length }));
    const { blob, width, height } = await resizeImage(raw, { maxSide: 1000, quality: 0.8 });
    photoData.set(ph.id, { src: await blobToDataUrl(blob), width, height });
    n += 1;
  }
  return photoData;
}

/**
 * PDF de UN reporte (un registro, un día). `soloApartado`: solo ese apartado (Alpasa con filtro).
 * Devuelve { guardado: true } si se bajó el PDF guardado por el equipo, o { guardado: false } si se armó aquí.
 */
export async function descargarReporte(report, { soloApartado = null } = {}, onProgress = () => {}) {
  const { project, entries, day } = report;
  const empresa = safeFilePart(project.client?.name);
  if (!soloApartado && project.kind === "DIARIO") {
    onProgress({ step: "Buscando el informe", done: 0, total: 0 });
    const r = await portalService.getReportPdf(project.id, PDF_DISENO_VERSION);
    if (r.blob) {
      downloadBlob(r.blob, `Informe_diario_${empresa}_${day}.pdf`);
      return { guardado: true };
    }
  }
  const fotos = entries.flatMap((e) => e.photos || []).filter((f) => !soloApartado || f.system === soloApartado);
  const photoData = await cargarFotos(fotos, onProgress);
  onProgress({ step: "Generando PDF", done: fotos.length, total: fotos.length });
  const data = armarDiario({ project, entries, photoData, issuedOn: todayGuatemala(), firma: SIN_IMAGEN_DE_FIRMA, soloApartado });
  const blob = await render(DiarioDocument, data);
  const sufijo = soloApartado ? `_${safeFilePart(APARTADOS[soloApartado].corto).toLowerCase()}` : "";
  const ref = project.kind === "DIARIO" ? "" : `_${safeFilePart(project.name).slice(0, 40)}`;
  downloadBlob(blob, `Informe_diario_${empresa}${ref}_${day}${sufijo}.pdf`);
  return { guardado: false };
}

/** Reporte MENSUAL (sin fotos) de la empresa, de todos los apartados o de uno. month = "AAAA-MM". */
export async function descargarMes({ client, projects, month, soloApartado = null }) {
  const hoy = todayGuatemala();
  const data = armarMensual({ client, projects, month, issuedOn: hoy, soloApartado, firma: SIN_IMAGEN_DE_FIRMA });
  if (data.empty) return { empty: true };
  const blob = await render(MensualDocument, data);
  const sufijo = soloApartado ? `_${soloApartado.toLowerCase()}` : "";
  downloadBlob(blob, `Reporte_mensual_${safeFilePart(client?.name)}_${month}${sufijo}_${hoy}.pdf`);
  return { empty: false };
}

/** Informe de AVANCE (o FINAL si el proyecto ya terminó), automático: avance por fecha / antes y después. */
export async function descargarProyecto(project, onProgress = () => {}) {
  const hoy = todayGuatemala();
  const variant = project.status === "TERMINADO" ? "final" : "avance";
  const photoData = await cargarFotos(fotosInformeAutomatico(project, variant), onProgress);
  onProgress({ step: "Generando PDF", done: photoData.size, total: photoData.size });
  const data = armarProyecto({ project, variant, photoIds: null, photoData, issuedOn: hoy, firma: SIN_IMAGEN_DE_FIRMA });
  const blob = await render(ProyectoDocument, data);
  downloadBlob(blob, `Informe_${variant}_${safeFilePart(project.client?.name)}_${safeFilePart(project.name).slice(0, 40)}_${hoy}.pdf`);
}
