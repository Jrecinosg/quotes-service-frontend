import { portalService } from "../services/portal.service";

// Fotos que el cliente ya vio en esta visita: al ampliarlas o volver a la pantalla se ven al instante y no se piden otra vez.
const MAX_FOTOS = 90;
const fotos = new Map(); // id -> promesa de los bytes

export const fotoPortal = (id) => {
  const promesa = fotos.get(id) || portalService.getPhotoBlob(id);
  fotos.delete(id);
  fotos.set(id, promesa);
  promesa.catch(() => { if (fotos.get(id) === promesa) fotos.delete(id); });
  if (fotos.size > MAX_FOTOS) fotos.delete(fotos.keys().next().value);
  return promesa;
};
/** Al salir del portal: lo que vio una cuenta no se queda para la siguiente. */
export const olvidarFotos = () => fotos.clear();
