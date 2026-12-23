import { useEffect, useLayoutEffect, useRef } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import Sidebar from "./Sidebar";
import Header from "./Header";
import AvisosProvider from "./plataforma/AvisosProvider";

// Marco de la plataforma del equipo: menú marino fijo a la izquierda, barra superior y contenido. La página completa se
// desplaza (antes solo el contenido), así las barras fijas de cada pantalla tienen contra qué anclarse.
export default function Layout() {
  const { pathname, state } = useLocation();
  const tipo = useNavigationType();

  // Los estilos nuevos (styles/plataforma.css) solo existen mientras el equipo está dentro.
  useLayoutEffect(() => {
    document.documentElement.classList.add("plataforma");
    return () => document.documentElement.classList.remove("plataforma");
  }, []);

  // Cada pantalla abre desde arriba; con Atrás o Adelante el navegador conserva su lugar, y con state.sitio se acomoda la propia pantalla.
  // Solo al cambiar de pantalla: anotar un filtro en la dirección no debe mover la página.
  const previa = useRef(null);
  useEffect(() => {
    if (previa.current === pathname) return;
    previa.current = pathname;
    if (tipo !== "POP" && !state?.sitio) window.scrollTo(0, 0);
  }, [pathname, tipo, state]);

  // La cascada es solo para llegar a una pantalla. Desde que el usuario la toca, lo que se abre aparece al instante.
  const quieto = (e) => { e.currentTarget.dataset.quieto = ""; };

  return (
    <AvisosProvider>
      <div className="plat">
        <div className="plat-luz" aria-hidden="true"><i /><i /><i /></div>
        <Sidebar />
        <div className="plat-der">
          <Header />
          <main className="plat-main" style={{ viewTransitionName: "page" }}>
            {/* page-stagger: entrada en cascada de las pantallas que aún no se rediseñan */}
            <div key={pathname} className="plat-wrap page-stagger" onPointerDownCapture={quieto} onKeyDownCapture={quieto}>
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </AvisosProvider>
  );
}
