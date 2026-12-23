import { useEffect, useRef } from "react";

// Título y texto de una pantalla de cuenta. foco: al cambiar el resultado, el lector de pantalla y el teclado siguen aquí.
export default function Titulo({ titulo, foco = false, children }) {
  const h1 = useRef(null);
  useEffect(() => { if (foco) h1.current.focus({ preventScroll: true }); }, [foco, titulo]);
  return (
    <div>
      <h1 className="tit" ref={h1} tabIndex={-1}>{titulo}</h1>
      <p className="cue-texto">{children}</p>
    </div>
  );
}
