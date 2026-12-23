import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, Check, DoorOpen, Download, LayoutGrid, Network, Plus, Sparkles, Thermometer, Video, X } from "lucide-react";
import { pdf } from "@react-pdf/renderer";
import { usePortal } from "../../components/portal/portalContext";
import Franja, { LogoEmpresa } from "../../components/portal/Franja";
import Ventana from "../../components/plataforma/Ventana";
import { ICONO } from "../../components/solicitudes/iconos";
import { requestService } from "../../services/request.service";
import { todasLasSolicitudes } from "../../utils/portalSolicitudes";
import { formatRequestId, formatDate } from "../../utils/formatters";
import { NOMBRE } from "../../utils/solicitudes";
import { RequestsDocument } from "../../components/RequestsPDF";
import Pasos from "../../components/portal/Pasos";
import "../solicitudes.css";
import "./portalSolicitudes.css";

// Solicitudes del portal del cliente. No agrega campos: la solicitud sigue siendo asunto (title) + descripción.
// Las opciones de la ventana solo prellenan el asunto.
const CONTADORES = [
  { id: "", nombre: "Total", icono: LayoutGrid },
  { id: "PENDING", nombre: "Pendientes", icono: ICONO.PENDING },
  { id: "IN_PROGRESS", nombre: "En proceso", icono: ICONO.IN_PROGRESS },
  { id: "DONE", nombre: "Finalizadas", icono: ICONO.DONE },
];
// Mismos topes que valida el servidor.
const MAX_ASUNTO = 200;
const MAX_DETALLE = 5000;

function NuevaSolicitud({ conHigrometros, onClose, onCreada }) {
  const [asunto, setAsunto] = useState("");
  const [detalle, setDetalle] = useState("");
  const [opcion, setOpcion] = useState("");
  const [estado, setEstado] = useState("editando"); // editando | enviando | enviada
  const [error, setError] = useState("");
  const opciones = [[Video, "Cámaras"], [Bell, "Alarmas"], [DoorOpen, "Accesos"], [Network, "Red"],
    ...(conHigrometros ? [[Thermometer, "Higrómetros"]] : []), [Sparkles, "Otro"]];
  const vacia = !asunto && !detalle;
  const lista = asunto.trim() && detalle.trim() && estado === "editando";

  // Escape y tocar fuera solo cierran si no hay nada escrito: no se pierde lo que la persona escribió.
  const escape = () => { if (vacia || estado === "enviada") onClose(); };
  const fuera = (e) => { if (e.target.classList.contains("velo") && vacia) onClose(); };

  const elegir = (nombre) => {
    // Solo reemplaza el asunto si está vacío o si lo puso otra opción: no borra lo que la persona escribió.
    if (!asunto.trim() || asunto === `${opcion}: `) setAsunto(nombre === "Otro" ? "" : `${nombre}: `);
    setOpcion(nombre);
    document.getElementById("sol-asunto")?.focus();
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!lista) return;
    setEstado("enviando");
    setError("");
    try {
      await requestService.create({ title: asunto.trim(), description: detalle.trim() });
      setEstado("enviada");
      onCreada();
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || "No se pudo enviar la solicitud. Inténtelo de nuevo.");
      setEstado("editando");
    }
  };

  if (estado === "enviada") {
    return (
      <Ventana titulo="¡Solicitud enviada!" className="sol-ventana es-enviada" onCerrar={escape}>
        <i className="sol-hecho" aria-hidden="true"><Check /></i>
        <p>Puede seguir su avance en esta misma pantalla.</p>
        <button type="button" className="bot bot-azul" onClick={onClose}>Entendido</button>
      </Ventana>
    );
  }
  return (
    <div onMouseDown={fuera}>
      <Ventana titulo="¿En qué le ayudamos?" className="sol-ventana" onCerrar={escape}>
        <button type="button" className="bot-ic sol-x" aria-label="Cerrar" onClick={onClose}><X aria-hidden="true" /></button>
        <p>Describa lo que sucede; nuestro equipo le dará seguimiento.</p>
        <form onSubmit={enviar}>
          <span className="sol-rotulo">Toque una opción para empezar</span>
          <div className="sol-chips">
            {opciones.map(([icono, nombre]) => {
              const Icono = icono;
              return <button key={nombre} type="button" aria-pressed={opcion === nombre} onClick={() => elegir(nombre)}><Icono aria-hidden="true" />{nombre}</button>;
            })}
          </div>
          <label className="sol-rotulo" htmlFor="sol-asunto">Asunto</label>
          <input id="sol-asunto" maxLength={MAX_ASUNTO} value={asunto} onChange={(e) => setAsunto(e.target.value)} autoComplete="off"
            placeholder="Ej.: La cámara del parqueo no muestra imagen" />
          <div className="sol-cuenta">{asunto.length} / {MAX_ASUNTO}</div>
          <label className="sol-rotulo" htmlFor="sol-detalle">Cuéntenos más</label>
          <textarea id="sol-detalle" rows={4} maxLength={MAX_DETALLE} value={detalle} onChange={(e) => setDetalle(e.target.value)}
            placeholder="¿Dónde ocurre? ¿Desde cuándo? ¿Qué observa?" />
          <div className="sol-cuenta">{detalle.length} / {MAX_DETALLE}</div>
          {error && <p className="campo-error" role="alert">{error}</p>}
          <button type="submit" className="bot bot-naranja sol-enviar" disabled={!lista}>
            {estado === "enviando" ? "Enviando..." : "Enviar solicitud →"}
          </button>
        </form>
      </Ventana>
    </div>
  );
}

export default function PortalSolicitudes() {
  const { data, avisar, logo, empresa: nombre } = usePortal();
  const [{ cargando, error, lista }, setEstado] = useState({ cargando: true, error: false, lista: [] });
  const [filtro, setFiltro] = useState("");
  const [abierta, setAbierta] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const empresa = data?.client?.name || "";

  useEffect(() => {
    let vivo = true;
    todasLasSolicitudes()
      .then((l) => { if (vivo) setEstado({ cargando: false, error: false, lista: l }); })
      .catch((err) => { console.error(err); if (vivo) setEstado((s) => ({ ...s, cargando: false, error: true })); });
    return () => { vivo = false; };
  }, [vuelta]);
  const recargar = useCallback(() => setVuelta((v) => v + 1), []);
  const cerrar = useCallback(() => setAbierta(false), []);

  const cuantas = (id) => (id ? lista.filter((r) => r.status === id).length : lista.length);
  const visibles = filtro ? lista.filter((r) => r.status === filtro) : lista;

  const descargar = async () => {
    setDescargando(true);
    try {
      const blob = await pdf(<RequestsDocument requests={visibles} clientName={empresa} />).toBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "Solicitudes.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      console.error(err);
      avisar("No se pudo generar el PDF.");
    } finally {
      setDescargando(false);
    }
  };

  return (
    <section>
      <Franja titulo="Sus solicitudes" texto={`${empresa ? `${empresa} · ` : ""}Cuéntenos qué necesita y siga el avance`}
        lado={logo && <LogoEmpresa logo={logo} nombre={nombre} />}
        acciones={(
          <>
            <button type="button" className="bot bot-marino" onClick={descargar} disabled={descargando || visibles.length === 0} aria-busy={descargando}>
              <Download aria-hidden="true" />{descargando ? "Generando..." : "Descargar PDF"}
            </button>
            <button type="button" className="bot bot-naranja" onClick={() => setAbierta(true)}><Plus aria-hidden="true" />Nueva solicitud</button>
          </>
        )} />

      <div className="sol-kpis">
        {CONTADORES.map((c) => {
          const Icono = c.icono;
          return (
            <button key={c.nombre} type="button" className={`sol-k entra soli-${c.id}`} aria-pressed={filtro === c.id} onClick={() => setFiltro(c.id)}>
              <Icono aria-hidden="true" />
              <b className="tit">{cargando || (error && !lista.length) ? "–" : cuantas(c.id)}</b>
              <span>{c.nombre}</span>
              <u aria-hidden="true"><i style={{ width: `${lista.length ? Math.round((cuantas(c.id) / lista.length) * 100) : 0}%` }} /></u>
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="pt-card pt-aviso" role="alert">
          <p>No se pudieron cargar las solicitudes.</p>
          <button type="button" className="bot bot-azul" onClick={recargar}>Reintentar</button>
        </div>
      ) : cargando ? (
        <div className="pt-card pt-espera" role="status">
          <p>Cargando...</p>
          <i className="hueso" style={{ width: "46%", height: 18 }} /><i className="hueso" style={{ width: "82%" }} />
        </div>
      ) : visibles.length === 0 ? (
        <div className="pt-card pt-empty">
          {lista.length ? "No hay solicitudes con este estado." : "Todavía no tiene solicitudes. Cree la primera con «Nueva solicitud»."}
        </div>
      ) : (
        <div className="sol-lista">
          {visibles.map((r, i) => (
            <Link key={r.id} to={`/app/requests/${r.id}`} className={`sol-rq entra soli-${r.status}`} style={{ "--i": Math.min(i, 6) }}>
              <span className="sol-tope"><small>{formatRequestId(r.correlativo)}</small><b>{NOMBRE[r.status] || NOMBRE.PENDING}</b></span>
              <h2>{r.title}</h2>
              <Pasos estado={r.status} />
              <p>Actualizado {formatDate(r.updatedAt)}</p>
            </Link>
          ))}
        </div>
      )}

      {abierta && <NuevaSolicitud conHigrometros={Boolean(data?.conApartados)} onClose={cerrar} onCreada={recargar} />}
    </section>
  );
}
