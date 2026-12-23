import { useEffect } from "react";
import { adelantarReducidas, pedirReducidas } from "./bitacoraMemoria";

// Un solo observador: lo que se acerca a la pantalla en el mismo instante se pide junto, en una petición.
let ojo = null;
const alAcercarse = new Map();
const cerca = (el, f) => {
  ojo ||= new IntersectionObserver((vistos) => vistos.forEach((v) => { if (v.isIntersecting) { ojo.unobserve(v.target); alAcercarse.get(v.target)?.(); } }), { rootMargin: "1200px 0px" });
  alAcercarse.set(el, f);
  ojo.observe(el);
  return () => { ojo.unobserve(el); alAcercarse.delete(el); };
};
/** Pide las fotos `ids` cuando `ref` está cerca de verse. sola: ya mismo y antes que las demás. */
export function usePedirReducidas(ref, tam, ids, sola = false) {
  const lista = ids.join(",");
  useEffect(() => {
    if (!lista) return undefined;
    const suyas = lista.split(",").map(Number);
    const pedir = () => {
      pedirReducidas(tam, suyas, sola);
      if (tam === "mini") queueMicrotask(() => adelantarReducidas(suyas.at(-1))); // después de lo que ya está a la vista
    };
    if (sola) { pedir(); return undefined; }
    return cerca(ref.current, pedir);
  }, [ref, tam, lista, sola]);
}
