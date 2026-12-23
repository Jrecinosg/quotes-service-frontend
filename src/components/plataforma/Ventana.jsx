import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const ENFOCABLES = 'a[href], button:not(:disabled), input:not(:disabled):not([type="radio"]), input[type="radio"]:checked, select:not(:disabled), textarea:not(:disabled)';

// Ventana de la plataforma: el foco entra a lo marcado con data-foco, no se sale con Tab, Escape cierra y al cerrar vuelve a donde
// estaba. alerta: confirmación o error (también se cierra tocando fuera); un formulario no, para no perder lo escrito.
export default function Ventana({ titulo, onCerrar, alerta = false, ancha = false, className = "", children }) {
  const caja = useRef(null);
  const cerrar = useRef(onCerrar);
  const id = useId();
  useEffect(() => { cerrar.current = onCerrar; }, [onCerrar]);

  useEffect(() => {
    const previo = document.activeElement;
    const el = caja.current;
    (el.querySelector("[data-foco]") || el.querySelector(ENFOCABLES))?.focus();
    const alTeclear = (e) => {
      if ([...document.querySelectorAll(".velo")].at(-1) !== el.parentElement) return; // hay otra ventana encima: le toca a ella
      if (e.key === "Escape") { e.preventDefault(); cerrar.current(); return; }
      if (e.key !== "Tab") return;
      const lista = [...el.querySelectorAll(ENFOCABLES)];
      if (!lista.length) return;
      const primero = lista[0];
      const ultimo = lista[lista.length - 1];
      if (!el.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
      else if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
      else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      if (previo?.isConnected) previo.focus({ preventScroll: true });
    };
  }, []);

  return createPortal(
    <div className="velo" onMouseDown={(e) => { if (alerta && e.target === e.currentTarget) onCerrar(); }}>
      <div ref={caja} className={`ventana ${ancha ? "es-ancha" : ""} ${className}`} role={alerta ? "alertdialog" : "dialog"} aria-modal="true" aria-labelledby={id}>
        <h2 className="tit" id={id}>{titulo}</h2>
        {children}
      </div>
    </div>,
    document.body
  );
}
