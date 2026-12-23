import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { ChevronLeft, Send } from "lucide-react";
import Pasos from "../components/portal/Pasos";
import { useAvisos } from "../components/plataforma/avisos";
import { requestService } from "../services/request.service";
import { formatRequestId, formatDate, formatDateTime } from "../utils/formatters";
import { NOMBRE, quien } from "../utils/solicitudes";
import "./solicitudes.css";
import "./portal/portalSolicitudes.css";

// Una solicitud vista por el CLIENTE: leerla, su historial y agregar una observación. El equipo ve RequestStaffDetails.jsx (App.jsx decide).
export default function RequestDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { fallo } = useAvisos();

  const [request, setRequest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const fetchRequest = () => {
    requestService.getById(id)
      .then(setRequest)
      .catch(() => navigate("/app/requests"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchRequest();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!note.trim() || sending) return;
    setSending(true);
    try {
      await requestService.addNote(id, note.trim());
      setNote("");
      fetchRequest();
    } catch (error) {
      console.error(error);
      fallo("Error", "No se pudo agregar la observación.");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="pt-card pt-espera" role="status">
        <p>Cargando solicitud...</p>
        <i className="hueso" style={{ width: "56%", height: 22 }} /><i className="hueso" style={{ width: "92%" }} /><i className="hueso" style={{ width: "70%" }} />
      </div>
    );
  }
  if (!request) return null;

  return (
    <div className="soli soli-pagina sol-una">
      <button type="button" className="volver" onClick={() => navigate("/app/requests")}><ChevronLeft aria-hidden="true" />Volver al listado</button>
      <article className={`soli-ficha entra soli-${request.status}`}>
        <header>
          <p><span>{formatRequestId(request.correlativo)}</span><b className="sol-estado">{NOMBRE[request.status]}</b></p>
          <h1 className={`tit ${request.title.length > 70 ? "es-extenso" : ""}`}>{request.title}</h1>
          <p>Creada por {quien(request.createdBy)} · {formatDate(request.createdAt)}</p>
          <Pasos estado={request.status} />
        </header>
        <div className="soli-cuerpo">
          <section>
            <h2 className="tit">Descripción</h2>
            <p className="soli-texto">{request.description}</p>
          </section>
          <section className="soli-historial">
            <h2 className="tit">Historial</h2>
            <ol>
              {request.notes.map((n) => (
                <li key={n.id} className={n.type === "STATUS_CHANGE" ? `soli-${n.statusTo}` : undefined}>
                  {n.type === "STATUS_CHANGE" && <b>{NOMBRE[n.statusTo]}</b>}
                  <p>{n.body}</p>
                  <small>{n.createdBy?.name || n.createdBy?.email} · {formatDateTime(n.createdAt)}</small>
                </li>
              ))}
            </ol>
          </section>
        </div>
        <form className="soli-nota" onSubmit={handleAddNote}>
          <input type="text" value={note} readOnly={sending} onChange={(e) => setNote(e.target.value)} placeholder="Agregar una observación o recordatorio..." aria-label="Agregar una observación o recordatorio" autoComplete="off" />
          <button type="submit" className="bot bot-azul sol-manda" disabled={sending || !note.trim()} aria-busy={sending} aria-label="Enviar observación"><Send aria-hidden="true" /></button>
        </form>
      </article>
    </div>
  );
}
