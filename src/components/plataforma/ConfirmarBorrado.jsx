import { useState } from "react";
import { Trash2 } from "lucide-react";
import Ventana from "./Ventana";

// Confirmación única para borrar: el foco inicia en Cancelar y el botón rojo no se puede tocar dos veces.
export default function ConfirmarBorrado({ titulo, texto, accion = "Eliminar", enCurso = "Eliminando...", onConfirmar, onCerrar }) {
  const [borrando, setBorrando] = useState(false);
  const confirmar = async () => {
    setBorrando(true);
    try { await onConfirmar(); } finally { setBorrando(false); }
  };
  return (
    <Ventana titulo={titulo} alerta onCerrar={() => { if (!borrando) onCerrar(); }}>
      <p>{texto}</p>
      <div className="ventana-pie">
        <button type="button" className="bot bot-linea" data-foco disabled={borrando} onClick={onCerrar}>Cancelar</button>
        <button type="button" className="bot bot-rojo" disabled={borrando} onClick={confirmar}>
          <Trash2 aria-hidden="true" />{borrando ? enCurso : accion}
        </button>
      </div>
    </Ventana>
  );
}
