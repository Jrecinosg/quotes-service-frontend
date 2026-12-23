import { useLayoutEffect, useRef } from "react";

// Barra de la lista: va en el espacio entre las dos zonas para no correr el borde de los renglones. Se puede arrastrar.
// La lista lleva la clase hay-mas mientras queden renglones por debajo.
export default function BarraLista({ lista, n }) {
  const barra = useRef(null);
  useLayoutEffect(() => {
    const u = lista.current;
    const b = barra.current;
    const alto = () => Math.max(36, (u.clientHeight * u.clientHeight) / u.scrollHeight);
    const pinta = () => {
      b.hidden = u.scrollHeight <= u.clientHeight + 1;
      u.classList.toggle("hay-mas", u.scrollHeight - u.clientHeight - u.scrollTop > 2);
      b.style.height = `${alto()}px`;
      b.style.transform = `translateY(${Math.round((u.scrollTop / (u.scrollHeight - u.clientHeight || 1)) * (u.clientHeight - alto()))}px)`;
    };
    pinta();
    u.addEventListener("scroll", pinta, { passive: true });
    const ojo = new ResizeObserver(pinta);
    ojo.observe(u);
    return () => { u.removeEventListener("scroll", pinta); ojo.disconnect(); };
  }, [lista, n]);
  const arrastrar = (e) => {
    const u = lista.current;
    const b = e.currentTarget;
    const y = e.clientY;
    const desde = u.scrollTop;
    b.setPointerCapture(e.pointerId);
    u.classList.add("se-arrastra");
    b.onpointermove = (m) => u.scrollTo(0, desde + ((m.clientY - y) * u.scrollHeight) / u.clientHeight);
    b.onpointerup = b.onpointercancel = () => { b.onpointermove = null; u.classList.remove("se-arrastra"); };
  };
  return <i ref={barra} className="soli-barra" aria-hidden="true" onPointerDown={arrastrar} />;
}
