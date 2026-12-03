import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { pdf } from "@react-pdf/renderer";
import { usePortal } from "../../components/portal/portalContext";
import { requestService } from "../../services/request.service";
import { todasLasSolicitudes } from "../../utils/portalSolicitudes";
import { formatRequestId, formatDate } from "../../utils/formatters";
import { RequestsDocument } from "../../components/RequestsPDF";
import "./portalSolicitudes.css";

// Solicitudes del portal del cliente (maqueta aprobada el 2026-12-03). No agrega campos: la solicitud sigue siendo
// asunto (title) + descripción. Las opciones de la ventana solo prellenan el asunto.
const ESTADOS = {
  PENDING: { nombre: "Pendiente", color: "#B45309", pasos: 1 },
  IN_PROGRESS: { nombre: "En proceso", color: "#6D28D9", pasos: 2 },
  DONE: { nombre: "Finalizado", color: "#047857", pasos: 3 },
};
const CONTADORES = [
  { id: "", nombre: "Total", icono: "▦", color: "#0A55E6" },
  { id: "PENDING", nombre: "Pendientes", icono: "⏳", color: "#B45309" },
  { id: "IN_PROGRESS", nombre: "En proceso", icono: "⚙", color: "#6D28D9" },
  { id: "DONE", nombre: "Finalizadas", icono: "✓", color: "#047857" },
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
  const opciones = [["📹", "Cámaras"], ["🚨", "Alarmas"], ["🚪", "Accesos"], ["🌐", "Red"],
    ...(conHigrometros ? [["🌡", "Higrómetros"]] : []), ["✨", "Otro"]];
  const vacia = !asunto && !detalle;
  const lista = asunto.trim() && detalle.trim() && estado === "editando";

  useEffect(() => {
    const tecla = (e) => { if (e.key === "Escape" && (vacia || estado === "enviada")) onClose(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [vacia, estado, onClose]);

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

  return createPortal(
    <div className="sol-ov" onMouseDown={(e) => { if (e.target === e.currentTarget && vacia) onClose(); }}>
      <div className="sol-box" role="dialog" aria-modal="true" aria-label="Nueva solicitud">
        {estado === "enviada" ? (
          <div className="sol-done">
            <i aria-hidden="true">✓</i>
            <h2>¡Solicitud enviada!</h2>
            <p>Puede seguir su avance en esta misma pantalla.</p>
            <button type="button" className="pt-btn pt-pri" onClick={onClose}>Entendido</button>
          </div>
        ) : (
          <>
            <header>
              <button type="button" className="sol-x" aria-label="Cerrar" onClick={onClose}>✕</button>
              <h2>¿En qué le ayudamos?</h2>
              <p>Describa lo que sucede; nuestro equipo le dará seguimiento.</p>
            </header>
            <form onSubmit={enviar}>
              <span className="sol-label">Toque una opción para empezar</span>
              <div className="sol-chips">
                {opciones.map(([icono, nombre]) => (
                  <button key={nombre} type="button" aria-pressed={opcion === nombre} onClick={() => elegir(nombre)}>
                    <span aria-hidden="true">{icono}</span> {nombre}
                  </button>
                ))}
              </div>
              <label className="sol-label" htmlFor="sol-asunto">Asunto</label>
              <input id="sol-asunto" maxLength={MAX_ASUNTO} value={asunto} onChange={(e) => setAsunto(e.target.value)}
                placeholder="Ej.: La cámara del parqueo no muestra imagen" />
              <div className="sol-cnt">{asunto.length} / {MAX_ASUNTO}</div>
              <label className="sol-label" htmlFor="sol-detalle">Cuéntenos más</label>
              <textarea id="sol-detalle" rows={4} maxLength={MAX_DETALLE} value={detalle} onChange={(e) => setDetalle(e.target.value)}
                placeholder="¿Dónde ocurre? ¿Desde cuándo? ¿Qué observa?" />
              <div className="sol-cnt">{detalle.length} / {MAX_DETALLE}</div>
              {error && <p className="sol-error" role="alert">{error}</p>}
              <button type="submit" className="pt-btn pt-pri sol-send" disabled={!lista}>
                {estado === "enviando" ? "Enviando..." : "Enviar solicitud →"}
              </button>
            </form>
          </>
        )}
      </div>
    </div>,
    document.querySelector(".pt-root") || document.body
  );
}

export default function PortalSolicitudes() {
  const { data, avisar } = usePortal();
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
    <div className="sol">
      <link rel="stylesheet" precedence="default" href="https://fonts.googleapis.com/css2?family=Sora:wght@500;600;700;800&display=swap" />
      <div className="sol-hero">
        <div>
          <h1>Sus solicitudes</h1>
          <p>{empresa ? `${empresa} · ` : ""}Cuéntenos qué necesita y siga el avance</p>
        </div>
        <div className="sol-actions">
          <button type="button" className="sol-pdf" onClick={descargar} disabled={descargando || visibles.length === 0}>
            {descargando ? "Generando..." : "Descargar PDF"}
          </button>
          <button type="button" className="sol-new" onClick={() => setAbierta(true)}><i aria-hidden="true">+</i> Nueva solicitud</button>
        </div>
      </div>

      <div className="sol-kpis">
        {CONTADORES.map((c) => (
          <button key={c.nombre} type="button" className="sol-k" style={{ "--c": c.color }} aria-pressed={filtro === c.id} onClick={() => setFiltro(c.id)}>
            <div className="sol-ic" aria-hidden="true">{c.icono}</div>
            <b>{cargando ? "–" : cuantas(c.id)}</b>
            <span>{c.nombre}</span>
            <div className="sol-bar"><u style={{ width: `${lista.length ? Math.round((cuantas(c.id) / lista.length) * 100) : 0}%` }} /></div>
          </button>
        ))}
      </div>

      {error ? (
        <div className="pt-card sol-empty">
          No se pudieron cargar las solicitudes. <button type="button" className="pt-btn pt-ghost" onClick={recargar}>Reintentar</button>
        </div>
      ) : cargando ? (
        <div className="pt-card sol-empty">Cargando...</div>
      ) : visibles.length === 0 ? (
        <div className="pt-card sol-empty">
          {lista.length ? "No hay solicitudes con este estado." : "Todavía no tiene solicitudes. Cree la primera con «Nueva solicitud»."}
        </div>
      ) : (
        <div className="sol-list">
          {visibles.map((r) => {
            const e = ESTADOS[r.status] || ESTADOS.PENDING;
            return (
              <Link key={r.id} to={`/app/requests/${r.id}`} className="sol-rq" style={{ "--c": e.color }}>
                <div className="sol-top"><small>{formatRequestId(r.correlativo)}</small><span className="sol-pill">{e.nombre}</span></div>
                <h3>{r.title}</h3>
                <div className="sol-steps" aria-hidden="true">{[1, 2, 3].map((i) => <u key={i} className={i <= e.pasos ? "is-on" : ""} />)}</div>
                <p>Actualizado {formatDate(r.updatedAt)}</p>
              </Link>
            );
          })}
        </div>
      )}

      {abierta && <NuevaSolicitud conHigrometros={Boolean(data?.conApartados)} onClose={cerrar} onCreada={recargar} />}
    </div>
  );
}
