import api from "./api";

// REGISTRO INTERNO DE ACTIVIDAD del portal del cliente (solo ADMIN; el servidor responde 403 a cualquier otro rol).
// Solo lectura: no existe ninguna llamada para editar ni borrar filas.
export const activityService = {
  /** filtros: { desde, hasta (AAAA-MM-DD), clientId, tipo (INGRESO|DESCARGA|SOLICITUD), page } */
  list: async (filtros = {}) => {
    const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v !== "" && v !== null && v !== undefined));
    return (await api.get("/portal-activity", { params })).data;
  },
};
