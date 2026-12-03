import api from "./api";

// PORTAL DEL CLIENTE (cuentas CLIENT). Solo lectura. La empresa la decide el SERVIDOR con la sesión
// (nunca se manda un clientId desde aquí): /api/portal/* responde solo con lo de la empresa de la cuenta.

const MAX_RETRIES = 5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Reintenta ante 429 (limitador del servidor) respetando Retry-After; si no viene, espera 1,2,4,8,16 s.
async function conReintentos(pedir, onRetry) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await pedir();
    } catch (err) {
      if (err?.response?.status !== 429 || attempt >= MAX_RETRIES) throw err;
      const header = err.response.headers?.["retry-after"];
      let wait = Number(header) * 1000;
      if (!Number.isFinite(wait) && header) wait = new Date(header).getTime() - Date.now();
      if (!Number.isFinite(wait) || wait <= 0) wait = 1000 * 2 ** attempt;
      wait = Math.min(Math.max(wait, 500), 30000) + Math.random() * 250;
      if (onRetry) onRetry({ attempt: attempt + 1, waitMs: wait });
      await sleep(wait);
    }
  }
}

export const portalService = {
  /** { client: { id, name, systems }, projects: [...] } de la empresa de la sesión. */
  getBitacora: async () => (await api.get("/portal/bitacora")).data,

  /** Bytes de una foto del informe (las internas no existen para el cliente). */
  getPhotoBlob: (photoId, onRetry) =>
    conReintentos(async () => (await api.get(`/portal/bitacora/photos/${photoId}`, { responseType: "blob" })).data, onRetry),

  /** PDF guardado de un reporte diario: { blob } o { notReady: true } (204: aún no hay PDF guardado; se arma en el navegador). */
  getReportPdf: async (projectId, version) => {
    const r = await conReintentos(() => api.get(`/portal/bitacora/reports/${projectId}/pdf`, { params: { v: version }, responseType: "blob" }));
    if (r.status === 204 || !r.data || !r.data.size) return { notReady: true };
    return { blob: r.data };
  },

  // PDF ARMADOS POR EL SERVIDOR (con la firma incrustada). Devuelven { blob } | { empty: true } (sin trabajos con ese
  // filtro) | { unavailable: true } (el servidor aún no tiene el generador: el portal lo arma aquí, sin imagen de firma).
  /** Un registro en un día (`system`: solo ese apartado). */
  getDayPdf: (projectId, day, system, onRetry) => pdfDelServidor(`/portal/bitacora/projects/${projectId}/day-pdf`, { day, system: system || undefined }, onRetry),
  /** Reporte mensual ("AAAA-MM"). */
  getMonthPdf: (month, system, onRetry) => pdfDelServidor("/portal/bitacora/monthly-pdf", { month, system: system || undefined }, onRetry),
  /** Informe de avance (en curso) o final (terminado) de un proyecto. */
  getProjectPdf: (projectId, onRetry) => pdfDelServidor(`/portal/bitacora/projects/${projectId}/report-pdf`, {}, onRetry),
};

// El cuerpo de un error con responseType "blob" llega como Blob: se lee el JSON para ver el código.
async function codigoDeError(err) {
  try {
    const data = err?.response?.data;
    const texto = data && typeof data.text === "function" ? await data.text() : "";
    return texto ? JSON.parse(texto).code || null : null;
  } catch {
    return null;
  }
}

async function pdfDelServidor(url, params, onRetry) {
  try {
    const r = await conReintentos(() => api.get(url, { params, responseType: "blob" }), onRetry);
    return { blob: r.data };
  } catch (err) {
    const status = err?.response?.status;
    const code = await codigoDeError(err);
    if (status === 503 && code === "PDF_SERVIDOR_NO_DISPONIBLE") return { unavailable: true };
    if (status === 404 && code === "SIN_TRABAJOS") return { empty: true };
    throw err;
  }
}
