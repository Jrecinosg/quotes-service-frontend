import { useCallback, useEffect, useRef, useState } from "react";
import { requestService } from "../services/request.service";

// Detalle con historial de la solicitud elegida (la lista no trae las notas). Al cambiar de solicitud se pide de nuevo.
// espera: pausa antes de pedir, para que recorrer la lista con las flechas no dispare una petición por renglón.
export function useDetalleSolicitud(id, { espera = 0, alLlegar } = {}) {
  const [estado, setEstado] = useState({ id: null, dato: null, error: null });
  const [vuelta, setVuelta] = useState(0);
  const avisa = useRef(alLlegar);
  useEffect(() => { avisa.current = alLlegar; });

  useEffect(() => {
    if (!id) return undefined;
    let vivo = true;
    const reloj = setTimeout(() => {
      requestService.getById(id)
        .then((dato) => { if (vivo) { setEstado({ id, dato, error: null }); avisa.current?.(dato); } })
        .catch((error) => { if (vivo) setEstado((p) => ({ id, dato: p.id === id ? p.dato : null, error })); });
    }, espera);
    return () => { vivo = false; clearTimeout(reloj); };
  }, [id, espera, vuelta]);

  const suyo = estado.id === id;
  const recargar = useCallback(() => { setEstado((p) => ({ ...p, error: null })); setVuelta((v) => v + 1); }, []);
  const cambiar = useCallback((f) => setEstado((p) => (p.dato ? { ...p, dato: f(p.dato) } : p)), []);
  return { dato: suyo ? estado.dato : null, error: suyo ? estado.error : null, recargar, cambiar };
}
