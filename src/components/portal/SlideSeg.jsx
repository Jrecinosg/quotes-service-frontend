import { useCallback, useLayoutEffect, useRef, useState } from "react";

// Selector con indicador deslizante: temas, filtros por apartado y pestañas.
// options: [{ id, label }]. La pastilla se mide sobre el botón activo (funciona con anchos distintos y en dos renglones).
export default function SlideSeg({ options, value, onChange, label, className = "" }) {
  const ref = useRef(null);
  const [pill, setPill] = useState(null);

  const medir = useCallback(() => {
    const el = ref.current?.querySelector('button[aria-pressed="true"]');
    if (el?.offsetWidth) setPill({ width: el.offsetWidth, height: el.offsetHeight, transform: `translate(${el.offsetLeft}px, ${el.offsetTop}px)` });
  }, []);

  useLayoutEffect(() => {
    const id = requestAnimationFrame(medir);
    const ojo = new ResizeObserver(medir);
    ojo.observe(ref.current);
    document.fonts?.ready?.then(medir);
    return () => { cancelAnimationFrame(id); ojo.disconnect(); };
  }, [medir, value, options.length]);

  return (
    <div ref={ref} className={`pt-seg ${className}`} role="group" aria-label={label}>
      {pill && <span className="pt-pill" aria-hidden="true" style={pill} />}
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}
