import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, ClipboardList, Download } from "lucide-react";
import { usePortal } from "../../components/portal/portalContext";
import { LogoEmpresa } from "../../components/portal/Franja";
import PortalThemeSeg from "../../components/portal/PortalThemeSeg";
import { todasLasSolicitudes } from "../../utils/portalSolicitudes";
import { resumenBitacora, fechaSinAnio, fechaLarga } from "../../utils/portalBitacora";
import { descargarReporte } from "../../utils/portalPdf";
import { todayGuatemala } from "../../utils/bitacora";
import logoGrupoAc from "../../assets/logo-transparente.webp";

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

async function contarSolicitudes() {
  const todas = await todasLasSolicitudes();
  return {
    pendientes: todas.filter((x) => x.status === "PENDING").length,
    enProceso: todas.filter((x) => x.status === "IN_PROGRESS").length,
  };
}

// Bienvenida del portal del cliente (sin barra lateral): Bitácora, Solicitudes y descargar el último reporte.
export default function PortalHome() {
  const { data, loading, error, avisar, logo, salir, empresa } = usePortal();
  const [sol, setSol] = useState(null);
  const [bajando, setBajando] = useState(false);
  const hoy = todayGuatemala();
  const r = resumenBitacora(data, hoy);

  useEffect(() => {
    let vivo = true;
    contarSolicitudes().then((c) => vivo && setSol(c)).catch(() => vivo && setSol({ error: true }));
    return () => { vivo = false; };
  }, []);

  const fechaUltimo = r.ultimo ? (r.ultimo.day.slice(0, 4) === hoy.slice(0, 4) ? fechaSinAnio(r.ultimo.day) : fechaLarga(r.ultimo.day)) : "";
  const textoBitacora = loading ? "Cargando…" : error ? "No se pudo cargar en este momento" : r.ultimo
    ? <>Último reporte: {fechaUltimo}<br />{plural(r.esteMes, "reporte", "reportes")} este mes{data?.conApartados || !r.enCurso ? "" : ` · ${plural(r.enCurso, "proyecto en curso", "proyectos en curso")}`}</>
    : "Aún no hay reportes registrados";
  const textoSolicitudes = !sol ? "Cargando…" : sol.error ? "Cree una nueva o revise el avance"
    : <>{plural(sol.pendientes, "pendiente", "pendientes")} · {sol.enProceso} en proceso<br />Cree una nueva o revise el avance</>;

  const bajarUltimo = async () => {
    if (!r.ultimo || bajando) return;
    setBajando(true);
    try {
      await descargarReporte(r.ultimo, { logo });
      avisar("Informe descargado");
    } catch {
      avisar("No se pudo descargar el informe. Inténtelo de nuevo.");
    } finally {
      setBajando(false);
    }
  };

  return (
    <section className="pt-ini">
      <header className="pt-saludo sobre-marino">
        <i /><i /><i />
        <div className="pt-logos">
          <img className="pt-marca" src={logoGrupoAc} alt="Grupo AC, Tecnoseguridad e Informática" width="708" height="502" />
          <LogoEmpresa logo={logo} nombre={empresa} />
        </div>
        <h1 className={`tit ${empresa.length > 40 ? "es-extenso" : ""}`}>Bienvenido, <span>{empresa || "su empresa"}</span></h1>
        <p>¿Qué desea hacer hoy?</p>
      </header>
      <div className="pt-pick">
        <Link to="/app/bitacora" className="pt-card entra">
          <span className="pt-cubo es-azul"><BookOpen aria-hidden="true" /></span>
          <h2 className="tit">Bitácora de trabajos</h2>
          <p>{textoBitacora}</p>
          <span className="pt-go">Ver y descargar →</span>
        </Link>
        <Link to="/app/requests" className="pt-card entra" style={{ "--i": 1 }}>
          <span className="pt-cubo es-marino"><ClipboardList aria-hidden="true" /></span>
          <h2 className="tit">Solicitudes</h2>
          <p>{textoSolicitudes}</p>
          <span className="pt-go">Entrar →</span>
        </Link>
      </div>
      <button type="button" className="bot bot-linea" onClick={bajarUltimo} disabled={!r.ultimo || loading} aria-busy={bajando}>
        <Download aria-hidden="true" /> {bajando ? "Preparando el informe…" : "Descargar el último reporte"}
      </button>
      <PortalThemeSeg />
      <button type="button" className="pt-salir" onClick={salir}>Cerrar sesión</button>
    </section>
  );
}
