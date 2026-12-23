import api from "./api";

const MAX_PHOTO_RETRIES = 5;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Repite una lectura ante 429 (limitador del servidor): respeta Retry-After
// (segundos o fecha HTTP) y, si no viene, espera de forma creciente (1,2,4,8,16 s).
async function insistir(pedir, { max = MAX_PHOTO_RETRIES, onRetry } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await pedir();
    } catch (err) {
      if (err?.response?.status !== 429 || attempt >= max) throw err;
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

// Módulo interno (ADMIN/USER). Las fotos NO van en JSON: se piden aparte por /photos/:id
// con la sesión (un <img src> directo no envía la cabecera Authorization).
export const bitacoraService = {
  getClients: async () => (await api.get("/bitacora/clients")).data,

  // Todas las páginas: con reportes diarios la lista pasa pronto de 300 y no se debe cortar en silencio.
  // vista "lista": cada registro trae además el comienzo de su texto y qué fotos mostrar (docs/bitacora.md del servidor).
  getProjects: async ({ clientId, status, vista } = {}) => {
    const all = [];
    for (let page = 1; ; page += 1) {
      const { data } = await api.get("/bitacora/projects", {
        params: { limit: 300, page, ...(clientId ? { clientId } : {}), ...(status ? { status } : {}), ...(vista ? { vista } : {}) }
      });
      all.push(...data.data);
      if (page >= (data.totalPages || 1)) return all;
    }
  },
  // Ids de TODOS los registros cuyo texto contiene `q` (2 a 100 caracteres). No mira empresa ni cotización: eso ya viene en la lista.
  buscarProyectos: async (q, signal) => (await api.get("/bitacora/projects/buscar", { params: { q }, signal, timeout: 20000 })).data.ids,
  createReport: async (payload) => (await api.post("/bitacora/reports", payload)).data,
  archiveProject: async (id) => (await api.delete(`/bitacora/projects/${id}`)).data,

  getProject: async (id) => (await api.get(`/bitacora/projects/${id}`)).data,
  createProject: async (payload) => (await api.post("/bitacora/projects", payload)).data,
  updateProject: async (id, payload) => (await api.put(`/bitacora/projects/${id}`, payload)).data,
  closeProject: async (id, payload) => (await api.post(`/bitacora/projects/${id}/close`, payload)).data,
  reopenProject: async (id) => (await api.post(`/bitacora/projects/${id}/reopen`)).data,

  createEntry: async (projectId, payload) => (await api.post(`/bitacora/projects/${projectId}/entries`, payload)).data,
  updateEntry: async (id, payload) => (await api.put(`/bitacora/entries/${id}`, payload)).data,
  deleteEntry: async (id) => (await api.delete(`/bitacora/entries/${id}`)).data,

  // Un archivo por petición (el servidor las procesa de una en una)
  uploadPhoto: async (entryId, blob, { caption, sortOrder, includeInReport, stage, system } = {}) => {
    const form = new FormData();
    form.append("photo", blob, "foto.jpg");
    if (caption) form.append("caption", caption);
    if (includeInReport === false) form.append("includeInReport", "false");
    if (stage) form.append("stage", stage);
    if (system) form.append("system", system);
    if (sortOrder !== undefined) form.append("sortOrder", String(sortOrder));
    return (await api.post(`/bitacora/entries/${entryId}/photos`, form)).data;
  },
  getPhotoBlob: (photoId, onRetry) => insistir(async () => (await api.get(`/bitacora/photos/${photoId}`, { responseType: "blob" })).data, { onRetry }),
  // Hasta 60 fotos reducidas en una petición. Map id -> Blob; la que no viene fue archivada o no se pudo reducir. tam: mini | portada
  getMiniaturas: async (ids, tam) => {
    const { data, headers } = await insistir(() => api.get("/bitacora/photos/miniaturas", { params: { ids: ids.join(","), tam }, responseType: "blob", timeout: 45000 }), { max: 2 });
    const indice = headers["x-miniaturas"];
    if (indice === undefined) throw new Error("Respuesta sin índice de miniaturas");
    let inicio = 0;
    return new Map(indice.split(",").filter(Boolean).map((trozo) => {
      const [id, bytes] = trozo.split(":").map(Number);
      inicio += bytes;
      return [id, data.slice(inicio - bytes, inicio, "image/jpeg")];
    }));
  },
  updatePhoto: async (id, payload) => (await api.put(`/bitacora/photos/${id}`, payload)).data,
  deletePhoto: async (id) => (await api.delete(`/bitacora/photos/${id}`)).data,

  // Pendientes V2 (por cliente, con o sin proyecto). status: abiertos | hechos | todos; projectId: id | "none" (sueltos)
  // Devuelve { items, total, hasMore } leyendo X-Total-Count / X-Has-More (nunca corta en silencio).
  getPendings: async ({ clientId, projectId, status = "abiertos", origin, limit = 200, offset = 0 } = {}) => {
    const response = await api.get("/bitacora/pendings", {
      params: { ...(clientId ? { clientId } : {}), ...(projectId ? { projectId } : {}), status, ...(origin ? { origin } : {}), limit, offset }
    });
    const data = response.data;
    const items = Array.isArray(data) ? data : data?.data || [];
    const total = Number(response.headers?.["x-total-count"]);
    return {
      items,
      total: Number.isFinite(total) ? total : offset + items.length,
      hasMore: String(response.headers?.["x-has-more"]) === "true",
    };
  },
  // Todas las páginas (para el PDF: nunca sale incompleto).
  getAllPendings: async (filters = {}) => {
    const all = [];
    for (let guard = 0; guard < 50; guard += 1) {
      const page = await bitacoraService.getPendings({ ...filters, limit: 1000, offset: all.length });
      all.push(...page.items);
      if (!page.hasMore || page.items.length === 0) break;
    }
    return all;
  },
  createPendingV2: async (payload) => (await api.post("/bitacora/pendings", payload)).data,
  resolvePending: async (id, { resolvedInEntryId } = {}) =>
    (await api.post(`/bitacora/pendings/${id}/resolve`, resolvedInEntryId ? { resolvedInEntryId } : {})).data,

  createPending: async (projectId, payload) => (await api.post(`/bitacora/projects/${projectId}/pendings`, payload)).data,
  updatePending: async (id, payload) => (await api.put(`/bitacora/pendings/${id}`, payload)).data,
  deletePending: async (id) => (await api.delete(`/bitacora/pendings/${id}`)).data,

  // Firma del informe (solo equipo). null si aún no está cargada en el servidor (404).
  getSignatureBlob: async () => {
    try {
      return (await api.get("/bitacora/signature", { responseType: "blob" })).data;
    } catch (err) {
      if (err?.response?.status === 404) return null;
      throw err;
    }
  },

  // PDF guardado del reporte diario. Devuelve { blob } o { stale: true, contentKey } (409: hay que generarlo de nuevo).
  getReportPdf: async (projectId, version) => {
    try {
      const r = await api.get(`/bitacora/projects/${projectId}/pdf`, { params: { v: version }, responseType: "blob" });
      return { blob: r.data };
    } catch (err) {
      if (err?.response?.status !== 409) throw err;
      let body = {};
      try { body = JSON.parse(await err.response.data.text()); } catch { body = {}; }
      return { stale: true, contentKey: body.contentKey || null };
    }
  },
  // Guarda el PDF generado. `stamp` = dónde estampa el servidor la fecha de emisión ({ x, y, size, font, color }).
  // Devuelve { stored: true } o { stale: true, contentKey } si el reporte cambió mientras se generaba.
  putReportPdf: async (projectId, blob, { version, contentKey, stamp }) => {
    try {
      await api.put(`/bitacora/projects/${projectId}/pdf`, blob, {
        params: { v: version, key: contentKey, sx: stamp.x, sy: stamp.y, ss: stamp.size, sf: stamp.font, sc: stamp.color },
        headers: { "Content-Type": "application/pdf" },
      });
      return { stored: true };
    } catch (err) {
      if (err?.response?.status === 409) return { stale: true, contentKey: err.response.data?.contentKey || null };
      throw err;
    }
  },
};
