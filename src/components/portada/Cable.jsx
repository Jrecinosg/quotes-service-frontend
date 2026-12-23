import { useCallback, useEffect, useLayoutEffect, useRef } from "react";

const R = 12; // radio de las curvas

// El cable naranja sale de la tecla elegida y llega al título, como sale del gabinete a cada equipo en la maqueta.
export default function Cable({ sel }) {
  const svg = useRef(null);
  const tender = useCallback(() => {
    const tecla = svg.current.closest(".sv").querySelector(`.se-barra [data-id="${sel}"]`).getBoundingClientRect();
    const info = svg.current.parentElement.querySelector(".fi-info"), x1 = Math.round(tecla.left + tecla.width / 2), x0 = Math.round(info.getBoundingClientRect().left) + 2;
    svg.current.firstChild.setAttribute("d", window.innerWidth <= 1180 ? `M${x1} 0V40` : `M${x1} 0V${18 - R}Q${x1} 18 ${x1 - R} 18H${x0 + R}Q${x0} 18 ${x0} ${18 + R}V42`);
  }, [sel]);
  useLayoutEffect(tender, [tender]);
  useEffect(() => {
    let vivo = true;
    document.fonts?.ready.then(() => { if (vivo) tender(); }); // con la letra real las teclas cambian de ancho
    window.addEventListener("resize", tender);
    return () => { vivo = false; window.removeEventListener("resize", tender); };
  }, [tender]);
  return <svg className="fi-cable" ref={svg} aria-hidden="true"><path /></svg>;
}
