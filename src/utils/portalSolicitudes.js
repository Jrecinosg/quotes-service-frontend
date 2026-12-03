import { requestService } from "../services/request.service";

// Todas las solicitudes de la empresa (el servidor ya filtra por la sesión), página por página: nunca se cuentan a medias.
export async function todasLasSolicitudes() {
  const todas = [];
  for (let page = 1; page <= 50; page += 1) {
    const r = await requestService.getAll(page, 300, "");
    todas.push(...(r.data || []));
    if (page >= (r.totalPages || 1) || !(r.data || []).length) break;
  }
  return todas;
}
