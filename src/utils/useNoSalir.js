import { useCallback, useEffect, useRef } from "react";

// En window los avisos de popstate se atienden por orden de llegada (la captura no cuenta): para ir antes que el enrutador hay que
// apuntarse al cargar este archivo, no al abrir la página.
let guardia = null;
window.addEventListener("popstate", (e) => guardia?.(e));

// Páginas con algo sin guardar. hay: true si se perdería algo al salir. confirmar(): promesa de true si la persona decide salir.
// Cubre los enlaces y botones del marco (menú, buscador, cerrar sesión), el atrás del navegador y, con el aviso propio del
// navegador, cerrar o recargar la pestaña. preguntar() es la misma pregunta para los botones de la página (nunca dos a la vez) y
// soltar() deja salir sin más preguntas.
export const useNoSalir = (hay, confirmar) => {
  const actual = useRef({ hay, confirmar });
  useEffect(() => { actual.current = { hay, confirmar }; });
  const enCurso = useRef(null);
  const libre = useRef(false);
  const soltar = useCallback(() => { libre.current = true; }, []);
  const preguntar = useCallback(async () => {
    if (libre.current || !actual.current.hay) return true;
    enCurso.current ||= actual.current.confirmar().finally(() => { enCurso.current = null; });
    return enCurso.current;
  }, []);

  useEffect(() => {
    let mio = false; // el siguiente popstate lo provocó esta función
    const detener = () => !libre.current && actual.current.hay;
    const alTocar = async (e) => {
      const el = e.target.closest?.(".plat-lat a, .plat-salir, .plat-top a, .plat-top .plat-lista button");
      if (!el || !detener() || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (await preguntar()) { soltar(); el.click(); }
    };
    // Mientras no se pueda salir, el enrutador ni se entera.
    const alVolver = async (e) => {
      if (mio) { mio = false; e.stopImmediatePropagation(); return; }
      if (!detener()) return;
      e.stopImmediatePropagation();
      mio = true;
      window.history.go(1);
      if (await preguntar()) { soltar(); window.history.back(); }
    };
    const alCerrar = (e) => { if (detener()) { e.preventDefault(); e.returnValue = ""; } };
    document.addEventListener("click", alTocar, true);
    guardia = alVolver;
    window.addEventListener("beforeunload", alCerrar);
    return () => {
      document.removeEventListener("click", alTocar, true);
      if (guardia === alVolver) guardia = null;
      window.removeEventListener("beforeunload", alCerrar);
    };
  }, [preguntar, soltar]);
  return { preguntar, soltar };
};
