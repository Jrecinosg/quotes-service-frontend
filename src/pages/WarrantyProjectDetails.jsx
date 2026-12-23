import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import { warrantyService } from "../services/warranty.service";
import { FichaGarantia } from "../components/garantias/Fichas";
import ConfirmarBorrado from "../components/plataforma/ConfirmarBorrado";
import { useAvisos } from "../components/plataforma/avisos";
import { formatWarrantyId } from "../utils/formatters";
import { plural, sinTildes } from "../utils/vigencia";
import "./solicitudes.css";
import "./garantias.css";

const RUTA = "/app/warranties";

// Un proyecto de garantía en su propia página: en el celular se llega desde la lista; también sirve como enlace directo.
export default function WarrantyProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { state } = useLocation();
  const { avisar, fallo } = useAvisos();
  const [project, setProject] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const busqueda = state?.busqueda || ""; // filtros de la lista de donde se vino

  useEffect(() => {
    let vivo = true;
    window.scrollTo(0, 0);
    warrantyService.getById(id)
      .then((g) => { if (vivo) setProject(g); })
      .catch((e) => {
        if (!vivo) return;
        console.error(e);
        fallo("No se pudo abrir la garantía", e.response?.data?.error || "Revise su conexión e intente de nuevo.");
        navigate(RUTA, { replace: true });
      });
    return () => { vivo = false; };
  }, [id, navigate, fallo]);

  const eliminar = async () => {
    try {
      await warrantyService.delete(project.id);
      avisar("Proyecto eliminado");
      navigate(`${RUTA}${busqueda}`, { replace: true });
    } catch (e) {
      console.error(e);
      setBorrando(false);
      fallo("No se pudo eliminar el proyecto", `${formatWarrantyId(project.correlativo)} sigue guardado. ${e.response?.data?.error || "Intente de nuevo."}`);
    }
  };

  const actual = project?.id === Number(id) ? project : null;
  return (
    <div className="pantalla soli gar soli-pagina">
      <Link className="volver" to={`${RUTA}${busqueda}`} state={{ volverA: id }}><ChevronLeft aria-hidden="true" />Volver al listado</Link>
      {actual ? (
        <FichaGarantia g={actual} pagina busca={sinTildes(new URLSearchParams(busqueda).get("q") || "")}
          aProveedor={(p) => `${RUTA}?vista=proveedores&ver=${p}`} onEliminar={() => setBorrando(true)} />
      ) : (
        <article className="soli-ficha" aria-busy="true" aria-label="Cargando garantía">
          <header><i className="hueso" style={{ width: "38%", height: 13 }} /><i className="hueso" style={{ width: "70%", height: 30 }} /></header>
          <div className="gar-compras" style={{ paddingTop: 28 }}><i className="hueso" style={{ width: "56%", height: 15 }} /><br /><i className="hueso" style={{ width: "80%", height: 13 }} /></div>
        </article>
      )}
      {borrando && (
        <ConfirmarBorrado titulo={`¿Eliminar ${formatWarrantyId(project.correlativo)}?`} onConfirmar={eliminar} onCerrar={() => setBorrando(false)}
          texto={`Se borra "${project.title}" con ${plural(project.items?.length || 0, "equipo registrado", "equipos registrados")}. No se puede deshacer.`} />
      )}
    </div>
  );
}
