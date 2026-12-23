import { useState } from "react";
import { requestService } from "../../services/request.service";
import { ETAPAS, MAX_TEXTO, NOMBRE } from "../../utils/solicitudes";
import Ventana from "../plataforma/Ventana";
import { ICONO } from "./iconos";

const EJEMPLO = { PENDING: "Ej. Falta confirmar la visita", IN_PROGRESS: "Ej. Técnico agendado para mañana", DONE: "Ej. Quedó grabando y probado" };
const DESTINO = { PENDING: "pendiente", IN_PROGRESS: "en proceso", DONE: "finalizado" };

// Confirmar el paso a otra etapa, con nota opcional. El servidor avisa al cliente por correo: por eso se confirma siempre.
// Si falla, la ventana sigue abierta con lo escrito.
export default function CambioEstado({ r, estado, onHecho, onCerrar }) {
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const Icono = ICONO[estado];
  const regresa = ETAPAS.indexOf(estado) < ETAPAS.indexOf(r.status);
  const cerrar = () => { if (!guardando) onCerrar(); };

  const confirmar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    setGuardando(true);
    setError("");
    try {
      onHecho(await requestService.updateStatus(r.id, estado, nota.trim() || undefined));
    } catch (err) {
      console.error(err);
      setGuardando(false);
      setError(`No se pudo cambiar el estado. ${err.response?.data?.error || "Revise su conexión e intente de nuevo."}`);
    }
  };

  return (
    <Ventana titulo={r.title} className="soli-ventana soli-cambio" onCerrar={cerrar}>
      <ol className="soli-cinta">
        <li className="es-pasada"><span>Estaba</span><b className="tit">{NOMBRE[r.status]}</b></li>
        <li className="es-actual"><span>Pasa a</span><b className="tit">{NOMBRE[estado]}</b></li>
      </ol>
      <p>{r.client?.name}<br />Se avisará al cliente por correo.</p>
      <form onSubmit={confirmar}>
        <label>Nota para el cliente <span>(opcional)</span>
          <input data-foco value={nota} placeholder={EJEMPLO[estado]} maxLength={MAX_TEXTO} autoComplete="off" onChange={(e) => setNota(e.target.value)} />
        </label>
        <div className="campo-error" role="alert">{error}</div>
        <div className="ventana-pie">
          <button type="button" className="bot bot-linea" disabled={guardando} onClick={cerrar}>Cancelar</button>
          <button type="submit" className="bot bot-azul" disabled={guardando}>
            <Icono aria-hidden="true" />{guardando ? "Guardando..." : `${regresa ? "Devolver a" : "Marcar"} ${DESTINO[estado]}`}
          </button>
        </div>
      </form>
    </Ventana>
  );
}
