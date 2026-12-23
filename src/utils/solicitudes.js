import { numeroDeDia } from "./vigencia";

// Etapas de una solicitud y sus tiempos, para las pantallas del equipo. Solo usa lo que el servidor ya manda.
export const ETAPAS = ["PENDING", "IN_PROGRESS", "DONE"];
export const NOMBRE = { PENDING: "Pendiente", IN_PROGRESS: "En proceso", DONE: "Finalizado" };
export const MAX_TITULO = 200; // los mismos topes del servidor
export const MAX_TEXTO = 5000;

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// "13 dic"; con año solo si no es el actual
export const dia = (valor) => {
  const d = new Date(valor);
  const anio = d.getFullYear() === new Date().getFullYear() ? "" : `\u00a0${d.getFullYear()}`;
  return `${d.getDate()}\u00a0${MESES[d.getMonth()]}${anio}`;
};
export const hora = (valor) => {
  const d = new Date(valor);
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")}\u00a0${h < 12 ? "a.\u00a0m." : "p.\u00a0m."}`;
};

// Días en la etapa actual: updatedAt cambia al cambiar de estado (las observaciones no lo tocan).
export const diasDe = (r) => Math.max(0, numeroDeDia(new Date()) - numeroDeDia(r.status === "PENDING" ? r.createdAt : r.updatedAt));

// Primero lo que nadie ha tomado y más espera; luego lo que está en proceso; al final lo terminado, lo reciente arriba.
export const porAtencion = (a, b) => ETAPAS.indexOf(a.status) - ETAPAS.indexOf(b.status)
  || (a.status === "DONE" ? new Date(b.updatedAt) - new Date(a.updatedAt) : diasDe(b) - diasDe(a))
  || a.id - b.id;

export const quien = (persona) => persona?.name || persona?.email || "desconocido";

// Vista elegida por la persona; se recuerda en este equipo.
export const vistaGuardada = () => (localStorage.getItem("requests-view") === "board" ? "board" : "list");
export const guardarVista = (vista) => localStorage.setItem("requests-view", vista);
