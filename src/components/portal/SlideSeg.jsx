import { useCallback, useLayoutEffect, useRef, useState } from "react";

// Selector con indicador deslizante (resorte), como la maqueta del portal: temas, filtros por apartado y pestañas.
// options: [{ id, label }]. La pastilla se mide sobre el botón activo (funciona con anchos distintos).
export default function SlideSeg({ options, value, onChange, label, className = "", style }) {
  const ref = useRef(null);
  const [pill, setPill] = useState({ x: 0, w: 0 });

  const medir = useCallback(() => {
    const el = ref.current?.querySelector('button[aria-pressed="true"]');
    if (el && el.offsetWidth) setPill({ x: el.offsetLeft, w: el.offsetWidth });
  }, []);

  useLayoutEffect(() => {
    const id = requestAnimationFrame(medir);
    window.addEventListener("resize", medir);
    document.fonts?.ready?.then(medir);
    return () => { cancelAnimationFrame(id); window.removeEventListener("resize", medir); };
  }, [medir, value, options.length]);

  return (
    <div ref={ref} className={`pt-seg ${className}`} role="group" aria-label={label} style={style}>
      <span className="pt-pill" aria-hidden="true" style={{ width: pill.w, transform: `translateX(${pill.x}px)` }} />
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
