import { useCallback, useEffect, useRef, useState } from "react";

const ORDEN = ["video", "alarmas", "acceso", "enlaces", "redes", "firewall", "sistemas", "ia"];
const PAUSA = 2000;

/**
 * Siempre hay UN equipo encendido en la maqueta: su contorno, su título y su tecla.
 * Al entrar, la luz pasa una vez por los ocho; luego descansa en `reposo`, lo mismo que muestra la ficha. Pasar por encima la mueve.
 */
export default function useRecorrido(reposo) {
  const [senal, setSenal] = useState(null);
  const paseo = useRef({ activo: true, reloj: 0 }), casa = useRef(reposo);
  useEffect(() => { casa.current = reposo; }, [reposo]);
  useEffect(() => { const p = paseo.current; p.activo = true; return () => clearTimeout(p.reloj); }, []);

  const callar = useCallback(() => {
    if (!paseo.current.activo) return;
    paseo.current.activo = false; clearTimeout(paseo.current.reloj);
    setSenal(casa.current);
  }, []);
  /** id: equipo que se señala; sin id, la luz vuelve a su descanso (si el recorrido inicial ya terminó). */
  const senalar = useCallback((id) => {
    if (id) { callar(); setSenal(id); } else if (!paseo.current.activo) setSenal(casa.current);
  }, [callar]);
  const empezar = useCallback((quieto) => {
    if (quieto || !paseo.current.activo) { paseo.current.activo = false; setSenal(casa.current); return; }
    const paso = (i) => { if (i === ORDEN.length) { callar(); return; } setSenal(ORDEN[i]); paseo.current.reloj = setTimeout(paso, PAUSA, i + 1); };
    paso(0);
  }, [callar]);
  return { senal, senalar, callar, empezar };
}
