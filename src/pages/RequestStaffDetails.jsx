import { useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import CambioEstado from "../components/solicitudes/CambioEstado";
import FichaSolicitud from "../components/solicitudes/FichaSolicitud";
import { useAvisos } from "../components/plataforma/avisos";
import { formatRequestId } from "../utils/formatters";
import { NOMBRE, vistaGuardada } from "../utils/solicitudes";
import { useDetalleSolicitud } from "../utils/useDetalleSolicitud";
import "./solicitudes.css";

// Una solicitud en su propia dirección, para el equipo. El CLIENT ve RequestDetails.jsx (App.jsx decide).
export default function RequestStaffDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { avisar } = useAvisos();
  const { dato: r, error, recargar, cambiar } = useDetalleSolicitud(id);
  const [paso, setPaso] = useState(null);
  const [movida, setMovida] = useState(false);

  // vuelve con los mismos filtros y al mismo renglón
  const volver = () => navigate(`/app/requests${state?.busqueda || ""}`, { state: { volverA: Number(id) } });
  const hecho = (nuevo) => {
    cambiar((previo) => ({ ...previo, ...nuevo }));
    setMovida(true);
    setPaso(null);
    avisar(`${formatRequestId(nuevo.correlativo)} pasó a ${NOMBRE[nuevo.status]}. Se avisó al cliente.`);
  };

  const noExiste = error?.response?.status === 404;
  return (
    <div className="pantalla soli soli-pagina">
      <button type="button" className="volver" onClick={volver}><ChevronLeft aria-hidden="true" />Volver {vistaGuardada() === "board" ? "al tablero" : "al listado"}</button>
      {r ? (
        <div className="entra">
          <FichaSolicitud r={r} notas={r.notes || []} pagina seMueve={movida} onPasar={(_, estado) => setPaso(estado)}
            onNota={(nota) => cambiar((previo) => ({ ...previo, notes: [...(previo.notes || []), nota] }))} />
        </div>
      ) : error ? (
        <section className="soli-aviso" role="alert">
          <h1 className="tit">{noExiste ? "Esta solicitud no existe" : "No se pudo cargar la solicitud"}</h1>
          <p>{noExiste ? "Puede que la dirección esté incompleta." : "Revise su conexión. Todo sigue guardado."}</p>
          <button type="button" className="bot bot-azul" onClick={noExiste ? volver : recargar}>{noExiste ? "Ver todas" : "Reintentar"}</button>
        </section>
      ) : (
        <article className="soli-ficha" aria-busy="true" aria-label="Cargando solicitud">
          <header><i className="hueso" style={{ width: "30%", height: 14 }} /><i className="hueso" style={{ width: "62%", height: 30 }} /></header>
          <ol className="soli-cinta" style={{ "--columnas": "1.75fr 1fr 1fr" }}><li /><li /><li /></ol>
          <div className="soli-cuerpo"><i className="hueso" style={{ width: "94%", height: 15 }} /><i className="hueso" style={{ width: "66%", height: 15 }} /></div>
        </article>
      )}
      {paso && <CambioEstado r={r} estado={paso} onHecho={hecho} onCerrar={() => setPaso(null)} />}
    </div>
  );
}
