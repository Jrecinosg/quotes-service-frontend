import { useEffect, useRef, useState } from "react";
import { Elegir } from "./BitacoraPiezas";
import Ventana from "./plataforma/Ventana";
import { bitacoraService } from "../services/bitacora.service";
import { quotationService } from "../services/quotation.service";
import { formatQuotationId } from "../utils/formatters";
import { toIsoDay, todayIso } from "../utils/bitacora";
import { scanFields, confirmInternalData } from "../utils/bitacoraDetect";
import "../pages/bitacora-detalle.css";

// Ventana "Nuevo proyecto / soporte" y "Editar" de la Bitácora (edición: se pasa `project`; el cliente no se cambia).
// Reglas: tipo (Proyecto o Soporte mensual), cliente, cotización del cliente (opcional) y nombre;
// no deja guardar si no hay nombre ni cotización. Un cliente puede tener varios proyectos abiertos.
export default function BitacoraProjectModal({ onClose, onCreated, project = null, defaultClientId = "" }) {
  const editing = !!project;
  const [clients, setClients] = useState([]);
  const [form, setForm] = useState(() => (project
    ? {
        clientId: String(project.client?.id ?? project.clientId ?? ""),
        kind: project.kind || "PROYECTO",
        quotationId: project.quotation?.id ? String(project.quotation.id) : "",
        name: project.name || "",
        type: project.type || "UN_DIA",
        startDate: toIsoDay(project.startDate),
        endDate: project.type === "VARIOS_DIAS" ? toIsoDay(project.endDate) : "",
        technicianName: project.technicianName || "",
      }
    : { clientId: defaultClientId, kind: "PROYECTO", quotationId: "", name: "", type: "UN_DIA", startDate: todayIso(), endDate: "", technicianName: "" }));
  const forma = useRef(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  // Cotizaciones del cliente elegido (GET /quotations?clientId=, paginado).
  const [quotations, setQuotations] = useState([]);
  const [quotesState, setQuotesState] = useState("idle"); // idle | loading | error

  useEffect(() => {
    if (editing) return undefined;
    let alive = true;
    bitacoraService.getClients().then((c) => { if (alive) setClients(c); }).catch(() => { if (alive) setServerError("No se pudo cargar la lista de clientes."); });
    return () => { alive = false; };
  }, [editing]);

  useEffect(() => {
    if (!form.clientId) { setQuotations([]); return undefined; }
    let alive = true;
    setQuotesState("loading");
    quotationService.getByClient(form.clientId)
      .then((list) => {
        if (!alive) return;
        setQuotations(list);
        setQuotesState("idle");
      })
      .catch(() => { if (alive) { setQuotations([]); setQuotesState("error"); } });
    return () => { alive = false; };
  }, [form.clientId]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const support = form.kind === "SOPORTE";
  // Reporte diario: aquí solo se cambian título, cotización y responsable (la fecha se edita en el reporte).
  const daily = form.kind === "DIARIO";

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const next = {};
    if (!form.clientId) next.clientId = "Elija el cliente.";
    if (!form.name.trim() && !form.quotationId) next.name = "Escriba el nombre o elija una cotización.";
    if (!form.startDate) next.startDate = "Indique la fecha.";
    if (!support && form.type === "VARIOS_DIAS" && form.endDate && form.endDate < form.startDate) next.endDate = "La fecha de fin no puede ser anterior al inicio.";
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => forma.current?.querySelector('[aria-invalid="true"]')?.focus());
      return;
    }
    // Aviso (no bloqueo): el nombre y el responsable salen en la portada del informe al cliente.
    if (!(await confirmInternalData(scanFields([{ label: "Nombre", text: form.name }, { label: "Responsable técnico", text: form.technicianName }]), "Guardar así"))) return;
    setSaving(true);
    setServerError("");
    try {
      const technicianName = form.technicianName.trim();
      let common = {
        kind: form.kind,
        // Con solo cotización, el servidor arma el nombre (número + descripción corta).
        ...(form.name.trim() ? { name: form.name.trim() } : {}),
        quotationId: form.quotationId ? Number(form.quotationId) : null,
        // El soporte mensual no tiene "1 día / varios días": se guarda como continuo.
        type: support ? "VARIOS_DIAS" : form.type,
        startDate: form.startDate,
        ...(!support && form.type === "VARIOS_DIAS" && form.endDate ? { endDate: form.endDate } : {}),
      };
      if (daily) common = { quotationId: common.quotationId, ...(form.name.trim() ? { name: form.name.trim() } : {}) };
      const saved = editing
        ? await bitacoraService.updateProject(project.id, { ...common, technicianName })
        : await bitacoraService.createProject({ clientId: Number(form.clientId), ...common, ...(technicianName ? { technicianName } : {}) });
      onCreated(saved);
    } catch (error) {
      setServerError(error.response?.data?.error || "No se pudo guardar. Revise su conexión e intente de nuevo.");
    } finally {
      setSaving(false);
    }
  };

  const mal = (k) => (errors[k] ? { "aria-invalid": "true", "aria-describedby": `bit-mal-${k}` } : {});
  const error = (k) => <div className="campo-error" id={`bit-mal-${k}`} role="alert">{errors[k]}</div>;
  const noun = daily ? "reporte diario" : support ? "soporte mensual" : "proyecto";
  const quoteLabel = (q) => {
    const extra = q.projectDescription || q.projectReference;
    return `${formatQuotationId(q.correlativo)}${extra ? `, ${String(extra).slice(0, 60)}` : ""}`;
  };
  const cotizaciones = [
    ["", !form.clientId ? "Elija primero el cliente" : quotesState === "loading" ? "Cargando cotizaciones..." : "Sin cotización"],
    ...quotations.map((q) => [q.id, quoteLabel(q)]),
    ...(form.quotationId && !quotations.some((q) => String(q.id) === form.quotationId) ? [[form.quotationId, project?.quotation?.number || "Cotización vinculada"]] : []),
  ];
  const dos = (rotulo, opciones, valor, onElegir) => (
    <div className="bit-seg" role="group" aria-label={rotulo}>{opciones.map(([k, nombre]) => <button key={k} type="button" aria-pressed={valor === k} onClick={() => onElegir(k)}>{nombre}</button>)}</div>
  );
  const cerrar = () => { if (!saving) onClose(); };

  return (
    <Ventana titulo={`${editing ? "Editar" : "Nuevo"} ${noun}`} className="bit-ventana" onCerrar={cerrar}>
      <form ref={forma} onSubmit={submit} noValidate>
        {!daily && (
          <div>
            {dos("Tipo de bitácora", [["PROYECTO", "Proyecto"], ["SOPORTE", "Soporte mensual"]], form.kind, (kind) => set(kind === "SOPORTE" ? { kind, endDate: "" } : { kind }))}
            {support && <p className="bit-ayuda">Visitas y pendientes del mes; no se cierra solo y no lleva tiempos.</p>}
          </div>
        )}
        <div>
          <label className="bit-rotulo" htmlFor="bit-client">Cliente</label>
          <Elegir id="bit-client" rotulo="Cliente" disabled={editing} valor={form.clientId} {...mal("clientId")} onCambiar={(clientId) => set({ clientId, quotationId: "" })}
            opciones={editing ? [[form.clientId, project.client?.name]] : [["", "Elija el cliente"], ...clients.map((c) => [c.id, c.name])]} />
          {error("clientId")}
        </div>
        <div>
          <label className="bit-rotulo" htmlFor="bit-quote">Cotización del cliente <i>(opcional)</i></label>
          <Elegir id="bit-quote" rotulo="Cotización del cliente" disabled={!form.clientId || quotesState === "loading"} valor={form.quotationId} onCambiar={(quotationId) => set({ quotationId })} opciones={cotizaciones} />
          {quotesState === "error" && <p className="bit-ayuda">No se pudieron cargar las cotizaciones; puede guardar sin vincularla.</p>}
        </div>
        <div>
          <label className="bit-rotulo" htmlFor="bit-name">Nombre {form.quotationId && <i>(opcional con cotización)</i>}</label>
          <input id="bit-name" className="bit-campo" data-foco={editing ? "" : undefined} maxLength={200} autoComplete="off" value={form.name} {...mal("name")} onChange={(e) => set({ name: e.target.value })}
            placeholder={form.quotationId ? "Vacío: se usa el número y la descripción de la cotización" : support ? "Ej. Soporte mensual noviembre" : "Ej. Instalación de base de cámara en bodega"} />
          {error("name")}
        </div>
        {!support && !daily && <div>{dos("Duración del proyecto", [["UN_DIA", "1 día"], ["VARIOS_DIAS", "Varios días"]], form.type, (type) => set(type === "UN_DIA" ? { type, endDate: "" } : { type }))}</div>}
        {!daily && (
          <div>
            <div className="bit-par">
              <div>
                <label className="bit-rotulo" htmlFor="bit-start">{support ? "Desde" : "Fecha de inicio"}</label>
                <input id="bit-start" type="date" className="bit-campo" value={form.startDate} {...mal("startDate")} onChange={(e) => set({ startDate: e.target.value })} />
                {error("startDate")}
              </div>
              {!support && form.type === "VARIOS_DIAS" && (
                <div>
                  <label className="bit-rotulo" htmlFor="bit-end">Fecha de fin <i>(opcional)</i></label>
                  <input id="bit-end" type="date" min={form.startDate} className="bit-campo" value={form.endDate} {...mal("endDate")} onChange={(e) => set({ endDate: e.target.value })} />
                  {error("endDate")}
                </div>
              )}
            </div>
            <p className="bit-ayuda">Las fechas son de uso interno: no salen en el informe al cliente.</p>
          </div>
        )}
        <div>
          <label className="bit-rotulo" htmlFor="bit-tech">Responsable técnico <i>(opcional)</i></label>
          <input id="bit-tech" className="bit-campo" maxLength={120} autoComplete="off" placeholder="Ej. Carlos Pérez" value={form.technicianName} onChange={(e) => set({ technicianName: e.target.value })} aria-describedby="bit-tech-help" />
          <p id="bit-tech-help" className="bit-ayuda">Aparece en la portada y como firma del informe al cliente.</p>
        </div>
        <div className="ventana-pie">
          {serverError && <p className="campo-error es-de-pie" role="alert">{serverError}</p>}
          <button type="button" className="bot bot-linea" disabled={saving} onClick={cerrar}>Cancelar</button>
          <button type="submit" className="bot bot-azul" aria-busy={saving} disabled={saving}>{saving ? "Guardando..." : editing ? "Guardar cambios" : support ? "Crear soporte" : "Crear proyecto"}</button>
        </div>
      </form>
    </Ventana>
  );
}
