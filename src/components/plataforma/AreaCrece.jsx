import { useLayoutEffect, useRef } from "react";

// Texto que crece con lo escrito: nada queda cortado ni con barra propia.
// llena: además ocupa el alto libre de su columna. sinSaltos: un solo párrafo (pegar varias líneas las une con un espacio).
export default function AreaCrece({ value, onChange, llena = false, sinSaltos = false, ref: refDeFuera, ...resto }) {
  const propio = useRef(null);

  useLayoutEffect(() => {
    const t = propio.current;
    const ajusta = () => {
      const s = t.style;
      if (llena) { s.flex = "none"; s.minHeight = "0"; }
      s.height = "auto";
      const alto = `${t.scrollHeight + (t.offsetHeight - t.clientHeight)}px`;
      if (llena) { s.flex = ""; s.height = ""; s.minHeight = alto; } else s.height = alto;
    };
    ajusta();
    let vivo = true;
    document.fonts?.ready.then(() => { if (vivo) ajusta(); });
    let ancho = t.clientWidth;
    const ojo = new ResizeObserver(() => { if (t.clientWidth !== ancho) { ancho = t.clientWidth; ajusta(); } });
    ojo.observe(t);
    return () => { vivo = false; ojo.disconnect(); };
  }, [value, llena]);

  return (
    <textarea
      {...resto}
      ref={(el) => { propio.current = el; if (typeof refDeFuera === "function") refDeFuera(el); else if (refDeFuera) refDeFuera.current = el; }}
      value={value}
      onChange={(e) => onChange(sinSaltos ? e.target.value.replace(/\s*[\r\n]+\s*/g, " ") : e.target.value)}
    />
  );
}
