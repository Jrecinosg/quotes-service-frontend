import { useRef, useState } from "react";
import { Check, Lock, Plus, Trash2, UserRound } from "lucide-react";
import { useAvisos } from "./plataforma/avisos";
import { preguntar } from "./plataforma/preguntar";
import { BotonPdf, Elegir } from "./BitacoraPiezas";
import { bitacoraService } from "../services/bitacora.service";
import { ORIGINS, formatShortDate, isDone, isOverdue, openPendings, todayGuatemala } from "../utils/bitacora";
import { downloadPendientesPdf } from "../utils/bitacoraPdfExport";
import { masUrgentes } from "../utils/bitacoraVista";
import { plural } from "../utils/vigencia";

const A_LA_VISTA = 3;

// tocada: ya se tocó y se está guardando; se ve como va a quedar.
export function Casilla({ p, ocupado, tocada = false, onTocar }) {
  const hecho = isDone(p);
  return <button type="button" className="bit-casilla" role="checkbox" aria-checked={hecho !== tocada} aria-busy={tocada || undefined} disabled={ocupado} aria-label={`Marcar «${p.text}» como ${hecho ? "abierto" : "hecho"}`} title={hecho ? "Reabrir" : "Marcar hecho"} onClick={() => onTocar(p)}><Check aria-hidden="true" /></button>;
}

const Fecha = ({ p }) => {
  const vencido = isOverdue(p);
  return <span className={vencido ? "es-vencido" : undefined}>{vencido ? "Venció" : "Para"} el {formatShortDate(p.dueDate, false)}</span>;
};
export const DatosPendiente = ({ p, sinFecha = false }) => (
  <div className="bit-meta">
    <span>{ORIGINS[p.origin] || p.origin}</span>
    {p.assignee && <span><UserRound aria-hidden="true" />{p.assignee}</span>}
    {!sinFecha && p.dueDate && !isDone(p) && <Fecha p={p} />}
    {p.createdAt && <span>Registrado {formatShortDate(`${todayGuatemala(new Date(p.createdAt))}T12:00:00Z`)}</span>}
  </div>
);

// Pendientes del proyecto: solo los ve el equipo, nunca salen en el informe del cliente. Al lado del trabajo se ven los más urgentes;
// "Ver los N" muestra todos con dónde nacieron y se cerraron. onCrecer avisa antes de cambiar de alto.
// conAlDia(accion) la corre solo con el proyecto al día; onChanged() lo vuelve a traer y devuelve null si no pudo.
export default function BitacoraPendings({ project, entradas, angosta, resaltados, onCrecer, conAlDia, onChanged, onIr }) {
  const { avisar, fallo } = useAvisos();
  const [todos, setTodos] = useState(false);
  const [alta, setAlta] = useState(false); // se ven los datos opcionales del pendiente nuevo
  const [nuevo, setNuevo] = useState({ text: "", origin: "CLIENTE", assignee: "", dueDate: "" });
  const [ocupado, setOcupado] = useState(false);
  const [tocado, setTocado] = useState(null);
  const campo = useRef(null);
  const lista = project.pendings || [];
  const abiertos = openPendings(project);
  const vencidos = abiertos.filter((p) => isOverdue(p)).length;
  const completa = angosta || todos;

  const hacer = async (accion, titulo, bien) => {
    setOcupado(true);
    try {
      await accion();
      avisar((await onChanged()) ? bien : "Se guardó, pero no se pudo actualizar esta pantalla");
      return true;
    } catch (e) {
      console.error(e);
      fallo(titulo, e.response?.data?.error || "Revise su conexión e intente de nuevo.");
      return false;
    } finally {
      setOcupado(false);
    }
  };
  const marcar = async (p) => {
    setTocado(p.id);
    await conAlDia((d) => {
      const ahora = d.pendings.find((x) => x.id === p.id);
      if (!ahora || isDone(ahora) !== isDone(p)) { avisar("Ese pendiente ya había cambiado: la lista quedó al día"); return false; }
      return isDone(p)
        ? hacer(() => bitacoraService.updatePending(p.id, { done: false }), "No se pudo reabrir el pendiente", "Pendiente abierto de nuevo")
        : hacer(() => bitacoraService.resolvePending(p.id), "No se pudo marcar el pendiente", "Pendiente marcado como hecho");
    });
    setTocado(null);
  };
  const quitar = (p) => conAlDia(async () => {
    if (await preguntar({ titulo: "¿Quitar este pendiente?", contenido: p.text, si: "Sí, quitar", rojo: true })) hacer(() => bitacoraService.deletePending(p.id), "No se pudo quitar el pendiente", "Pendiente quitado");
  });
  const agregar = async (e) => {
    e.preventDefault();
    if (!nuevo.text.trim() || ocupado) return;
    const bien = await conAlDia(() => hacer(() => bitacoraService.createPendingV2({
      clientId: project.client?.id ?? project.clientId,
      projectId: project.id,
      origin: nuevo.origin,
      text: nuevo.text.trim(),
      ...(nuevo.assignee.trim() ? { assignee: nuevo.assignee.trim() } : {}),
      ...(nuevo.dueDate ? { dueDate: nuevo.dueDate } : {}),
    }), "No se pudo agregar el pendiente", "Pendiente agregado"));
    if (bien) { setNuevo((n) => ({ ...n, text: "", assignee: "", dueDate: "" })); campo.current?.focus({ preventScroll: true }); }
  };
  const bajar = () => conAlDia(async (d) => {
    try {
      const conProyecto = (d.pendings || []).map((p) => ({ ...p, project: { id: project.id, name: project.name, kind: project.kind, quotation: project.quotation } }));
      await downloadPendientesPdf({ clientName: project.client?.name, filterLabel: project.name, pendings: conProyecto });
      avisar("Pendientes descargados");
      return true;
    } catch (e) {
      console.error(e);
      fallo("No se pudo generar el PDF", "Intente de nuevo.");
      return false;
    }
  });
  const ver = (t) => { onCrecer(); setTodos(t); setAlta(false); };
  const abrirAlta = () => { onCrecer(); setTodos(true); setAlta(true); requestAnimationFrame(() => { campo.current?.focus({ preventScroll: true }); campo.current?.form.scrollIntoView({ block: "nearest" }); }); };
  const enlace = (id, texto) => { const e = entradas.get(id); return e && <button type="button" className="bit-enlace" onClick={() => onIr(id)}>{texto} {formatShortDate(e.date, false)}</button>; };

  const pdf = (texto, className) => <BotonPdf className={className} bajar={bajar} disabled={!abiertos.length} aria-label="Pendientes del personal (PDF)" title={abiertos.length ? "Pendientes del personal (PDF)" : "No hay pendientes abiertos"}>{texto}</BotonPdf>;
  return (
    <section className={`bit-pends ${completa ? "" : "es-corta"} ${resaltados ? "es-resaltada" : ""}`} aria-labelledby="bit-pends-t">
      <header><h2 className="tit" id="bit-pends-t">Pendientes</h2>{vencidos > 0 && <span className="bit-chip es-vencidos">{plural(vencidos, "vencido", "vencidos")}</span>}</header>
      <p className="bit-solo"><Lock aria-hidden="true" />{plural(abiertos.length, "abierto", "abiertos")}, solo los ve el equipo</p>
      {completa ? (
        <>
          <div className="bit-pends-pdf">{pdf(angosta ? "Pendientes del personal (PDF)" : "PDF del personal", "bot-suave")}{!angosta && <button type="button" className="bit-enlace" onClick={() => ver(false)}>Ver menos</button>}</div>
          {lista.length === 0 ? <p className="bit-sin">No hay pendientes. Agregue el primero abajo.</p> : (
            <ul>
              {[...lista].sort((a, b) => isDone(a) - isDone(b)).map((p) => (
                <li key={p.id} className={isDone(p) ? "es-hecho" : ""}>
                  <Casilla p={p} ocupado={ocupado || tocado !== null} tocada={tocado === p.id} onTocar={marcar} />
                  <div>
                    <p>{p.text}</p>
                    <DatosPendiente p={p} />
                    {(p.createdFromEntryId || isDone(p)) && <div className="bit-meta">{enlace(p.createdFromEntryId, "Nació el")}{p.resolvedInEntryId ? enlace(p.resolvedInEntryId, "Se cerró el") : isDone(p) && <span>Cerrado sin reporte asociado</span>}</div>}
                  </div>
                  <button type="button" className="bot-ic es-rojo" disabled={ocupado} aria-label={`Quitar pendiente «${p.text}»`} title="Quitar" onClick={() => quitar(p)}><Trash2 aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
          )}
          <form className="bit-alta" onSubmit={agregar}>
            <input ref={campo} className="bit-campo" placeholder="Agregar un pendiente" aria-label="Nuevo pendiente" maxLength={1000} autoComplete="off" value={nuevo.text} onFocus={() => setAlta(true)} onChange={(e) => setNuevo({ ...nuevo, text: e.target.value })} />
            {alta && (
              <div className="bit-alta-mas">
                <Elegir rotulo="Origen del pendiente" valor={nuevo.origin} onCambiar={(origin) => setNuevo({ ...nuevo, origin })} opciones={Object.entries(ORIGINS).map(([k, v]) => [k, `Origen: ${v}`])} />
                <input className="bit-campo" placeholder="Responsable" aria-label="Responsable" maxLength={120} autoComplete="off" value={nuevo.assignee} onChange={(e) => setNuevo({ ...nuevo, assignee: e.target.value })} />
                <input className="bit-campo" type="date" aria-label="Fecha límite" title="Fecha límite" value={nuevo.dueDate} onChange={(e) => setNuevo({ ...nuevo, dueDate: e.target.value })} />
                <button type="submit" className="bot bot-azul" disabled={ocupado || !nuevo.text.trim()}><Plus aria-hidden="true" />Agregar pendiente</button>
              </div>
            )}
          </form>
        </>
      ) : (
        <>
          {abiertos.length === 0 ? <p className="bit-sin">{lista.length ? "No queda ninguno abierto." : "No hay pendientes."}</p> : (
            <ul>
              {masUrgentes(lista).slice(0, A_LA_VISTA).map((p) => (
                <li key={p.id}><Casilla p={p} ocupado={ocupado || tocado !== null} tocada={tocado === p.id} onTocar={marcar} /><div><p title={p.text}>{p.text}</p><div className="bit-meta">{p.dueDate ? <Fecha p={p} /> : <span>Sin fecha</span>}{p.assignee && <span>{p.assignee}</span>}</div></div></li>
              ))}
            </ul>
          )}
          <div className="bit-pends-pie">
            {lista.length > 0 && <button type="button" className="bit-enlace" onClick={() => ver(true)}>{lista.length > A_LA_VISTA ? `Ver los ${lista.length}` : "Ver detalle"}</button>}
            <button type="button" className="bit-enlace" onClick={abrirAlta}>Agregar</button>
            {pdf("PDF", "bot-texto")}
          </div>
        </>
      )}
    </section>
  );
}
