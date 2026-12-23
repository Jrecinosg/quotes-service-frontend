import { useEffect, useState } from "react";

const panel = () => document.querySelector(".plat-main");

// true si el panel de contenido mide `tope` px o menos: el mismo corte que @container main (max-width: tope) en el CSS.
export const useAngosta = (tope) => {
  const [angosta, setAngosta] = useState(() => (panel()?.clientWidth ?? Infinity) <= tope);
  useEffect(() => {
    const ojo = new ResizeObserver(([e]) => setAngosta(e.contentRect.width <= tope));
    ojo.observe(panel());
    return () => ojo.disconnect();
  }, [tope]);
  return angosta;
};
