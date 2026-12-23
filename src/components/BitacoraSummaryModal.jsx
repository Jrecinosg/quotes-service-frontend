import { useState } from "react";
import AreaCrece from "./plataforma/AreaCrece";
import Ventana from "./plataforma/Ventana";
import { bitacoraService } from "../services/bitacora.service";
import { ORIGINS, toIsoDay, openPendings, isSupport } from "../utils/bitacora";
import { scanFields, confirmInternalData } from "../utils/bitacoraDetect";
import "../pages/bitacora-detalle.css";

// Cerrar el proyecto con su resumen final (mode="close") o solo editar el resumen (mode="edit").
// El resumen es lo primero que lee el cliente en el informe.
// Al cerrar, si quedan pendientes abiertos hay un paso previo: dejarlos como pendientes del cliente
// (sueltos, sin proyecto) o resolverlos ahora.
export default function BitacoraSummaryModal({ project, mode, onClose, onSaved }) {
  const closing = mode === "close";
  const support = isSupport(project);
  const open = closing ? openPendings(project) : [];
  const [summary, setSummary] = useState(project.finalSummary || "");
  const [endDate, setEndDate] = useState(toIsoDay(project.endDate));
  const [choices, setChoices] = useState(() => Object.fromEntries(open.map((p) => [p.id, "SUELTO"])));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const setAll = (value) => setChoices((prev) => Object.fromEntries(Object.keys(prev).map((id) => [id, value]))); // sin volver a meter los ya procesados
  const remaining = open.filter((p) => choices[p.id]); // los ya procesados se quitan de `choices`

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!(await confirmInternalData(scanFields([{ label: "Resumen final", text: summary }]), "Guardar así"))) return;
    setSaving(true);
    setError("");
    try {
      const finalSummary = summary.trim();
      let updated;
      if (closing) {
        // 1) Pendientes abiertos: resolver o dejar como del cliente. Si uno falla, el proyecto NO se cierra y se puede reintentar.
        for (const p of remaining) {
          try {
            if (choices[p.id] === "RESOLVER") await bitacoraService.resolvePending(p.id);
            else await bitacoraService.updatePending(p.id, { projectId: null });
            setChoices((prev) => { const next = { ...prev }; delete next[p.id]; return next; });
          } catch (err) {
            setError(err.response?.data?.error || `No se pudo procesar el pendiente «${p.text}». El proyecto sigue abierto; inténtelo de nuevo.`);
            return;
          }
        }
        // 2) Cierre
        updated = await bitacoraService.closeProject(project.id, { ...(finalSummary ? { finalSummary } : {}), ...(endDate ? { endDate } : {}) });
      } else {
        updated = await bitacoraService.updateProject(project.id, { finalSummary });
      }
      onSaved(updated);
    } catch (err) {
      setError(err.response?.data?.error || "No se pudo guardar. Revise su conexión e intente de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const title = closing ? (support ? "Cerrar soporte" : "Cerrar proyecto") : "Resumen del informe";

  const cerrar = () => { if (!saving) onClose(); };

  return (
    <Ventana titulo={title} className="bit-ventana" onCerrar={cerrar}>
      <form onSubmit={submit}>
        <div>
          <label className="bit-rotulo" htmlFor="bit-summary">Resumen final <i>(lo lee el cliente)</i></label>
          <AreaCrece id="bit-summary" data-foco="" rows={5} maxLength={5000} className="bit-campo" placeholder="Qué se pidió, qué se hizo y en qué estado quedó. Sin fechas ni horas." value={summary} onChange={setSummary} />
        </div>
        {closing && (
          <div>
            <label className="bit-rotulo" htmlFor="bit-endd">Fecha de fin <i>(opcional, uso interno)</i></label>
            <input id="bit-endd" type="date" min={toIsoDay(project.startDate)} className="bit-campo" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            <p className="bit-ayuda">Si la deja vacía se usa hoy (o la fecha de inicio en proyectos de 1 día). No sale en el informe al cliente.</p>
          </div>
        )}
        {closing && open.length > 0 && (
          <section className="bit-quedan">
            <h3>{open.length === 1 ? "Queda 1 pendiente abierto" : `Quedan ${open.length} pendientes abiertos`}</h3>
            <p>Elija qué pasa con cada uno. «Dejar al cliente» lo deja suelto, sin proyecto, para atenderlo después.</p>
            <div>
              <button type="button" className="bit-enlace" onClick={() => setAll("SUELTO")}>Todos al cliente</button>
              <button type="button" className="bit-enlace" onClick={() => setAll("RESOLVER")}>Todos resueltos</button>
            </div>
            <ul>
              {remaining.map((p) => (
                <li key={p.id}>
                  <p>{p.text} <span className="bit-meta" style={{ display: "inline" }}>({ORIGINS[p.origin] || p.origin})</span></p>
                  <div className="bit-seg" role="group" aria-label={`Qué hacer con «${p.text}»`}>
                    {[["SUELTO", "Dejar al cliente"], ["RESOLVER", "Resolver ahora"]].map(([k, nombre]) => <button key={k} type="button" aria-pressed={choices[p.id] === k} onClick={() => setChoices((c) => ({ ...c, [p.id]: k }))}>{nombre}</button>)}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <div className="ventana-pie">
          {error && <p className="campo-error es-de-pie" role="alert">{error}</p>}
          <button type="button" className="bot bot-linea" disabled={saving} onClick={cerrar}>Cancelar</button>
          <button type="submit" className="bot bot-azul" aria-busy={saving} disabled={saving}>{saving ? "Guardando..." : closing ? title : "Guardar"}</button>
        </div>
      </form>
    </Ventana>
  );
}
