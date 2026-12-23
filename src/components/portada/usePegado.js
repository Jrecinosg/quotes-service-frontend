import { useEffect, useState } from "react";

const INICIO = { pegada: false, tira: false, unida: false, tapada: false };
const angosta = () => window.innerWidth <= 860;

/**
 * Qué se ve pegado arriba según lo que se ha bajado:
 *  pegada: la barra de servicios · tira: su versión de celular · unida: barra y ficha se tocan (sale el cable) · tapada: la cabecera se esconde
 */
export default function usePegado({ barra, ficha }, alBajar) {
  const [estado, setEstado] = useState(INICIO);
  useEffect(() => {
    const medir = () => {
      const h = ficha.current.getBoundingClientRect(), css = getComputedStyle(ficha.current);
      const tope = parseFloat(css.scrollMarginTop), cabecera = parseFloat(css.getPropertyValue("--cabecera"));
      const sigue = h.bottom > 90, llego = h.top <= tope + 2 && sigue;
      const n = {
        pegada: !angosta() && llego, tira: angosta() && llego,
        unida: !angosta() && h.top >= tope - 4 && h.top < window.innerHeight - 60,
        tapada: sigue && barra.current.getBoundingClientRect().top < cabecera - 1,
      };
      setEstado((a) => (Object.keys(n).every((k) => n[k] === a[k]) ? a : n));
      if (window.scrollY > 60) alBajar();
    };
    medir();
    window.addEventListener("scroll", medir, { passive: true }); window.addEventListener("resize", medir);
    return () => { window.removeEventListener("scroll", medir); window.removeEventListener("resize", medir); };
  }, [barra, ficha, alBajar]);
  return estado;
}
