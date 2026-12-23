import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { LayoutDashboard, Users, FileText, User, Activity, ClipboardList, ShieldCheck, BookOpen, Menu, X, CircleUserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import logo from "../assets/logo-transparente.webp";
import ThemeSwitch from "./ThemeSwitch";

// Menú del equipo (ADMIN y USER). Una cuenta CLIENT nunca llega aquí: App.jsx le da PortalLayout.
const MENU = [
    { path: "/app", icon: LayoutDashboard, label: "Dashboard", exacta: true },
    { path: "/app/clients", icon: Users, label: "Clientes" },
    { path: "/app/quotations", icon: FileText, label: "Cotizaciones" },
    { path: "/app/requests", icon: ClipboardList, label: "Solicitudes" },
    { path: "/app/warranties", icon: ShieldCheck, label: "Garantías" },
    { path: "/app/bitacora", icon: BookOpen, label: "Bitácora" },
];
const MENU_ADMIN = [
    { path: "/app/admin", icon: User, label: "Gestión de usuarios", exacta: true },
    { path: "/app/admin/actividad", icon: Activity, label: "Actividad del portal" },
];
// En celular no hay barra superior: el perfil se abre desde aquí.
const PERFIL = { path: "/app/profile", icon: CircleUserRound, label: "Mi perfil", movil: true };

export default function Sidebar() {
    const { logout, user } = useAuth();
    const { pathname } = useLocation();
    const [abierto, setAbierto] = useState(false);

    const opciones = [...MENU, ...(user?.role === "ADMIN" ? MENU_ADMIN : []), PERFIL];
    // También queda marcada dentro de una sección (p. ej. al ver o editar una cotización)
    const activa = (o) => pathname === o.path || (!o.exacta && pathname.startsWith(`${o.path}/`));

    return (
        <aside className={`plat-lat sobre-marino ${abierto ? "is-abierto" : ""}`} style={{ viewTransitionName: "sidebar" }}
            onKeyDown={(e) => { if (e.key === "Escape") setAbierto(false); }}>
            <img className="plat-logo" src={logo} alt="Grupo AC, Tecnoseguridad e Informática" width="708" height="502" />
            <span className="plat-marca tit">GRUPO AC</span>
            <button type="button" className="plat-menu" aria-label={abierto ? "Cerrar menú" : "Abrir menú"} aria-expanded={abierto} aria-controls="plat-opciones" onClick={() => setAbierto((v) => !v)}>
                {abierto ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
            </button>

            <nav id="plat-opciones" className="plat-navs" aria-label="Secciones">
                {opciones.map((o) => {
                    const Icono = o.icon;
                    return (
                        <Link key={o.path} to={o.path} viewTransition onClick={() => setAbierto(false)}
                            className={`plat-nav ${o.movil ? "plat-solo-movil" : ""}`} aria-current={activa(o) ? "page" : undefined}>
                            <Icono aria-hidden="true" />{o.label}
                        </Link>
                    );
                })}
            </nav>

            <span className="plat-aire" />
            <ThemeSwitch />
            <button type="button" className="plat-salir" onClick={logout}>Cerrar sesión</button>
        </aside>
    );
}
