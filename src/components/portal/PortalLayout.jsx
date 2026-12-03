import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Home, BookOpen, ClipboardList, Sun, Moon } from "lucide-react";
import Aurora from "../Aurora";
import SlideSeg from "./SlideSeg";
import { PortalContext } from "./portalContext";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/theme";
import { portalService } from "../../services/portal.service";
import { armarPortal } from "../../utils/portalBitacora";
import appLogo from "../../assets/logo.png";
import "../../pages/portal/portal.css";

// Ambientes del PORTAL DEL CLIENTE: solo Claro y Noche (maqueta aprobada por el dueño el 2026-12-03). Es una decisión de
// diseño a propósito: el portal interno del equipo conserva sus tres ambientes (Cielo / Claro / Noche, ThemeSwitch.jsx).
// Si este navegador traía "Cielo" guardado, el portal del cliente lo pasa a Claro.
const TEMAS_CLIENTE = [
  { id: "claro", label: <><Sun size={13} aria-hidden="true" style={{ display: "inline", marginRight: 5, verticalAlign: -2 }} />Claro</> },
  { id: "noche", label: <><Moon size={13} aria-hidden="true" style={{ display: "inline", marginRight: 5, verticalAlign: -2 }} />Noche</> },
];

export function PortalThemeSeg({ style }) {
  const { theme, setTheme } = useTheme();
  return <SlideSeg options={TEMAS_CLIENTE} value={theme === "noche" ? "noche" : "claro"} onChange={setTheme} label="Ambiente visual" style={style} />;
}

const mensajeDeError = (err) => {
  if (err?.response?.data?.code === "SIN_EMPRESA") return "Su cuenta todavía no está vinculada a una empresa. Comuníquese con Grupo AC.";
  if (err?.response?.status === 403) return "Su cuenta no tiene acceso a la bitácora. Comuníquese con Grupo AC.";
  return "No se pudo cargar la bitácora. Revise su conexión e inténtelo de nuevo.";
};

// Estructura del portal del cliente: la bienvenida va SIN barra lateral; Bitácora y Solicitudes con barra lateral simple.
export default function PortalLayout() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const isHome = pathname === "/app" || pathname === "/app/";

  useEffect(() => {
    if (theme !== "claro" && theme !== "noche") setTheme("claro");
  }, [theme, setTheme]);

  const [state, setState] = useState({ loading: true, error: null, data: null });
  const [vuelta, setVuelta] = useState(0); // sube para volver a pedir los datos (botón Reintentar)
  useEffect(() => {
    let vivo = true;
    portalService.getBitacora()
      .then((raw) => { if (vivo) setState({ loading: false, error: null, data: armarPortal(raw) }); })
      .catch((err) => { if (vivo) setState({ loading: false, error: mensajeDeError(err), data: null }); });
    return () => { vivo = false; };
  }, [vuelta]);
  const cargar = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    setVuelta((v) => v + 1);
  }, []);

  const [toast, setToast] = useState("");
  const timer = useRef(null);
  const avisar = useCallback((texto) => {
    setToast(texto);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(""), 2800);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const value = useMemo(() => ({ ...state, reload: cargar, avisar }), [state, cargar, avisar]);
  const empresa = state.data?.client?.name || user?.client?.name || "";

  const salir = async () => {
    await logout();
    navigate("/login");
  };

  const nav = [
    { to: "/app", end: true, icon: Home, label: "Inicio" },
    { to: "/app/bitacora", icon: BookOpen, label: "Bitácora" },
    { to: "/app/requests", icon: ClipboardList, label: "Solicitudes" },
  ];

  return (
    <PortalContext.Provider value={value}>
      <div className="pt-root">
        <Aurora />
        <div className={`pt-app ${isHome ? "is-home" : ""}`}>
          {!isHome && (
            <aside className="pt-aside" aria-label="Menú del portal">
              <div className="pt-brand"><img src={appLogo} alt="Grupo AC" /></div>
              {nav.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `pt-nav ${isActive ? "is-on" : ""}`}>
                    <Icon size={17} aria-hidden="true" /> {item.label}
                  </NavLink>
                );
              })}
              <div className="pt-spacer" style={{ flex: 1 }} />
              <PortalThemeSeg />
              <p className="pt-who">{user?.name || user?.email}<br /><b>{empresa}</b></p>
              <button type="button" className="pt-link" onClick={salir}>Cerrar sesión</button>
            </aside>
          )}
          <main className="pt-main">
            <Outlet />
          </main>
        </div>
        <div className={`pt-toast ${toast ? "is-on" : ""}`} role="status" aria-live="polite">{toast}</div>
      </div>
    </PortalContext.Provider>
  );
}
