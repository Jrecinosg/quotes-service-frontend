import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate, useNavigationType } from "react-router-dom";
import { Home, BookOpen, ClipboardList } from "lucide-react";
import PortalThemeSeg from "./PortalThemeSeg";
import { LogoEmpresa } from "./Franja";
import { PortalContext } from "./portalContext";
import AvisosProvider from "../plataforma/AvisosProvider";
import { useAvisos } from "../plataforma/avisos";
import { useAuth } from "../../context/AuthContext";
import { portalService } from "../../services/portal.service";
import { armarPortal } from "../../utils/portalBitacora";
import { olvidarFotos } from "../../utils/portalFotos";
import logoGrupoAc from "../../assets/logo-transparente.webp";
import "../../pages/portal/portal.css";

const mensajeDeError = (err) => {
  if (err?.response?.data?.code === "SIN_EMPRESA") return "Su cuenta todavía no está vinculada a una empresa. Comuníquese con Grupo AC.";
  if (err?.response?.status === 403) return "Su cuenta no tiene acceso a la bitácora. Comuníquese con Grupo AC.";
  return "No se pudo cargar la bitácora. Revise su conexión e inténtelo de nuevo.";
};

const NAV = [
  { to: "/app", end: true, icon: Home, label: "Inicio" },
  { to: "/app/bitacora", icon: BookOpen, label: "Bitácora" },
  { to: "/app/requests", icon: ClipboardList, label: "Solicitudes" },
];

// Portal del cliente (cuentas CLIENT): el equipo sigue con Layout.jsx, sin cambios. La bienvenida (/app) va
// SIN barra lateral; Bitácora y Solicitudes con barra lateral simple.
export default function PortalLayout() {
  // Mismos ambientes y piezas que la plataforma del equipo (styles/plataforma.css), solo mientras el portal está abierto.
  useLayoutEffect(() => {
    document.documentElement.classList.add("plataforma");
    return () => document.documentElement.classList.remove("plataforma");
  }, []);
  useEffect(() => olvidarFotos, []);
  return <AvisosProvider><Portal /></AvisosProvider>;
}

function Portal() {
  const { user, logout } = useAuth();
  const { avisar } = useAvisos();
  const { pathname } = useLocation();
  const tipo = useNavigationType();
  const navigate = useNavigate();
  const isHome = pathname === "/app" || pathname === "/app/";

  // Cada pantalla abre desde arriba; con Atrás o Adelante el navegador conserva su lugar.
  const previa = useRef(pathname);
  useEffect(() => {
    if (previa.current === pathname) return;
    previa.current = pathname;
    if (tipo !== "POP") window.scrollTo(0, 0);
  }, [pathname, tipo]);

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

  const empresa = state.data?.client?.name || user?.client?.name || "";
  const logo = user?.client?.logoBase64 || "";
  const salir = useCallback(async () => {
    await logout();
    navigate("/login");
  }, [logout, navigate]);
  const value = useMemo(() => ({ ...state, reload: cargar, avisar, empresa, logo, salir }), [state, cargar, avisar, empresa, logo, salir]);

  // La cascada es solo para llegar a una pantalla. Desde que la persona la toca, lo que se abre aparece al instante.
  const quieto = (e) => { e.currentTarget.dataset.quieto = ""; };

  return (
    <PortalContext.Provider value={value}>
      <div className={`pt-root ${isHome ? "is-home" : ""}`}>
        <div className="plat-luz" aria-hidden="true"><i /><i /><i /></div>
        {!isHome && (
          <aside className="pt-aside sobre-marino" aria-label="Menú del portal">
            <img className="pt-marca" src={logoGrupoAc} alt="Grupo AC, Tecnoseguridad e Informática" width="708" height="502" />
            {NAV.map((o) => {
              const Icono = o.icon;
              return <NavLink key={o.to} to={o.to} end={o.end} className="plat-nav pt-nav"><Icono aria-hidden="true" />{o.label}</NavLink>;
            })}
            <span className="pt-aire" />
            <div className="pt-quien">
              <LogoEmpresa logo={logo} nombre={empresa} />
              <p>{user?.name || user?.email}<br /><b>{empresa}</b></p>
            </div>
            <PortalThemeSeg />
            <button type="button" className="plat-salir" onClick={salir}>Cerrar sesión</button>
          </aside>
        )}
        <main className="pt-main">
          <div key={pathname} className="pantalla" onPointerDownCapture={quieto} onKeyDownCapture={quieto}>
            <Outlet />
          </div>
        </main>
      </div>
    </PortalContext.Provider>
  );
}
