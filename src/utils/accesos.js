import { Activity, BookOpen, ClipboardList, FileText, House, LayoutDashboard, ShieldCheck, User, Users } from "lucide-react";
import { sinTildes } from "./vigencia";

// Tipos de acceso y a qué entra cada uno. Las secciones son las de los menús reales (Sidebar.jsx, PortalLayout.jsx) y las guardas de App.jsx.
export const ACCESOS = { USER: "Operador", ADMIN: "Administrador", CLIENT: "Cliente" };

const DEL_EQUIPO = [["Dashboard", LayoutDashboard], ["Clientes", Users], ["Cotizaciones", FileText], ["Solicitudes", ClipboardList], ["Garantías", ShieldCheck], ["Bitácora", BookOpen]];
const DE_ADMIN = [["Gestión de usuarios", User], ["Actividad del portal", Activity]];
export const SECCIONES = [...DEL_EQUIPO, ...DE_ADMIN];

export const ALCANCE = {
  USER: { titulo: `Entra a ${DEL_EQUIPO.length} de ${SECCIONES.length} secciones`, nota: "Ve los datos de todos los clientes.", entra: DEL_EQUIPO, noEntra: DE_ADMIN },
  ADMIN: { titulo: "Entra a todo", nota: "Invita y quita personas, y fusiona clientes duplicados.", entra: SECCIONES, noEntra: [] },
  CLIENT: { titulo: "Entra a su portal", nota: "Solo ve lo de su empresa.", entra: [["Inicio", House], ["Bitácora", BookOpen], ["Solicitudes", ClipboardList]], noEntra: [["Sistema de trabajo", LayoutDashboard]] },
};

export const esCliente = (u) => u.role === "CLIENT";
export const mismoCorreo = (a, b) => String(a ?? "").trim().toLowerCase() === String(b ?? "").trim().toLowerCase();
export const coincide = (u, busca) => !busca || sinTildes(u.email).includes(busca) || sinTildes(u.client?.name).includes(busca);

export const SIN_EMPRESA = "Sin empresa asignada";
export const EQUIPO = "equipo";

// El equipo primero; después cada empresa con su gente, por nombre. clave: EQUIPO, el id de la empresa o "" si no tiene.
export const agrupar = (usuarios) => {
  const equipo = usuarios.filter((u) => !esCliente(u));
  const empresas = new Map();
  usuarios.filter(esCliente).forEach((u) => {
    const clave = u.clientId || "";
    if (!empresas.has(clave)) empresas.set(clave, { clave, nombre: u.client?.name || SIN_EMPRESA, gente: [] });
    empresas.get(clave).gente.push(u);
  });
  return [
    ...(equipo.length ? [{ clave: EQUIPO, nombre: "Equipo interno", gente: equipo }] : []),
    ...[...empresas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
  ];
};
