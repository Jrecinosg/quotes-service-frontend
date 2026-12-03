import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BookOpen, ClipboardList, Download } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { usePortal } from "../../components/portal/portalContext";
import { PortalThemeSeg } from "../../components/portal/PortalLayout";
import { requestService } from "../../services/request.service";
import { resumenBitacora, fechaSinAnio, fechaLarga } from "../../utils/portalBitacora";
import { descargarReporte } from "../../utils/portalPdf";
import { todayGuatemala } from "../../utils/bitacora";
import appLogo from "../../assets/logo.png";

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Todas las solicitudes de la empresa (el servidor ya filtra por la sesión), página por página: nunca se cuentan a medias.
async function contarSolicitudes() {
  const todas = [];
  for (let page = 1; page <= 50; page += 1) {
    const r = await requestService.getAll(page, 300, "");
    todas.push(...(r.data || []));
    if (page >= (r.totalPages || 1) || !(r.data || []).length) break;
  }
  return {
    pendientes: todas.filter((x) => x.status === "PENDING").length,
    enProceso: todas.filter((x) => x.status === "IN_PROGRESS").length,
  };
}

// Bienvenida del portal del cliente (sin barra lateral): Bitácora, Solicitudes y descargar el último reporte.
export default function PortalHome() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error, avisar } = usePortal();
  const [sol, setSol] = useState(null);
  const [bajando, setBajando] = useState(false);
  const hoy = todayGuatemala();
  const r = resumenBitacora(data, hoy);
  const empresa = data?.client?.name || user?.client?.name || "su empresa";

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
      await descargarReporte(r.ultimo);
      avisar("Informe descargado");
    } catch {
      avisar("No se pudo descargar el informe. Inténtelo de nuevo.");
    } finally {
      setBajando(false);
    }
  };

  const salir = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <section className="pt-ini">
      <div className="pt-logo"><img src={appLogo} alt="Grupo AC" /></div>
      <h1 className="pt-h1">Bienvenido, <em>{empresa}</em></h1>
      <p className="pt-sub">¿Qué desea hacer hoy?</p>
      <div className="pt-pick">
        <Link to="/app/bitacora" className="pt-card">
          <div className="pt-ico"><BookOpen size={25} aria-hidden="true" /></div>
          <h2>Bitácora de trabajos</h2>
          <p>{textoBitacora}</p>
          <span className="pt-go">Ver y descargar →</span>
        </Link>
        <Link to="/app/requests" className="pt-card">
          <div className="pt-ico"><ClipboardList size={25} aria-hidden="true" /></div>
          <h2>Solicitudes</h2>
          <p>{textoSolicitudes}</p>
          <span className="pt-go">Entrar →</span>
        </Link>
      </div>
      <button type="button" className="pt-btn pt-ghost" onClick={bajarUltimo} disabled={!r.ultimo || loading} aria-busy={bajando}>
        <Download size={16} aria-hidden="true" /> {bajando ? "Preparando el informe…" : "Descargar el último reporte"}
      </button>
      <PortalThemeSeg style={{ maxWidth: 260, margin: "26px auto 0" }} />
      <p style={{ marginTop: 14 }}><button type="button" className="pt-link" onClick={salir}>Cerrar sesión</button></p>
    </section>
  );
}
