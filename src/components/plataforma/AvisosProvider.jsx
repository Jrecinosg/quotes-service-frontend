import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AvisosContext } from "./avisos";
import Ventana from "./Ventana";

const DURACION_MS = 3600;

// Vive en Layout: el aviso sigue a la vista aunque la acción termine cambiando de pantalla.
export default function AvisosProvider({ children }) {
  const [texto, setTexto] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState(null);
  const reloj = useRef(null);

  const avisar = useCallback((t) => {
    setTexto(t);
    setVisible(true);
    clearTimeout(reloj.current);
    reloj.current = setTimeout(() => setVisible(false), DURACION_MS);
  }, []);
  const fallo = useCallback((titulo, detalle) => setError({ titulo, detalle }), []);
  useEffect(() => () => clearTimeout(reloj.current), []);

  const valor = useMemo(() => ({ avisar, fallo }), [avisar, fallo]);
  return (
    <AvisosContext.Provider value={valor}>
      {children}
      {createPortal(<div className={`aviso-breve ${visible ? "is-visible" : ""}`} role="status">{texto}</div>, document.body)}
      {error && (
        <Ventana titulo={error.titulo} alerta onCerrar={() => setError(null)}>
          <p>{error.detalle}</p>
          <div className="ventana-pie">
            <button type="button" className="bot bot-azul" data-foco onClick={() => setError(null)}>Entendido</button>
          </div>
        </Ventana>
      )}
    </AvisosContext.Provider>
  );
}
