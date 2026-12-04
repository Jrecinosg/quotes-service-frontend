import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FileText, Plus, Pencil, Trash2, ChevronRight, AlertCircle, CheckCircle2, RotateCcw, Users, Flag, CornerDownRight } from "lucide-react";
import Swal from "sweetalert2";
import { bitacoraService } from "../services/bitacora.service";
import { StatusChip, TypeChip, KindChip, QuotationChip, StaleChip, ApartadoChip } from "../components/BitacoraChips";
import { APARTADOS, ORDEN_APARTADOS } from "../config/informes";
import BitacoraInformeMenu from "../components/BitacoraInformeMenu";
import BitacoraPhoto from "../components/BitacoraPhoto";
import BitacoraPendings from "../components/BitacoraPendings";
import BitacoraEntryModal from "../components/BitacoraEntryModal";
import BitacoraProjectModal from "../components/BitacoraProjectModal";
import BitacoraSummaryModal from "../components/BitacoraSummaryModal";
import BitacoraLightbox from "../components/BitacoraLightbox";
import { STAGES, displayStatus, formatLongDate, formatRange, formatShortDate, isDaily, isDone, isStale, isSupport, quotationNumber, sortEntries } from "../utils/bitacora";

const toast = (title) => Swal.fire({ toast: true, position: "bottom-end", icon: "success", title, showConfirmButton: false, timer: 2500 });

function EntryCard({ entry, number, total, support, daily, born, closed, onEdit, onDelete, onOpenPhoto, onGoToEntry, entriesById }) {
  const people = Array.isArray(entry.personnel) ? entry.personnel : [];
  const photos = entry.photos || [];
  const apartados = ORDEN_APARTADOS.map((key) => ({
    key,
    texto: (entry.sections || []).find((x) => x.system === key)?.body,
    fotos: photos.filter((ph) => ph.system === key),
  })).filter((a) => a.texto || a.fotos.length);
  const sueltas = photos.filter((ph) => !ORDEN_APARTADOS.includes(ph.system));
  // El visor sigue recorriendo todas las fotos: se usa el indice dentro de `photos`.
  const grilla = (lista) => lista.length > 0 && (
    <ul className="mt-3 grid grid-cols-2 md:grid-cols-3 gap-2">
      {lista.map((ph) => {
        const i = photos.indexOf(ph);
        return (
          <li key={ph.id} className="min-w-0">
            <BitacoraPhoto photoId={ph.id} alt={ph.caption || `Foto ${i + 1}`} onClick={() => onOpenPhoto(i)} className="w-full aspect-[4/3] rounded-lg" />
            <p className="text-xs text-ink-muted mt-1 truncate" title={ph.caption || ""}>{ph.stage && STAGES[ph.stage] ? `${STAGES[ph.stage]} · ` : ""}{ph.caption || "Sin pie de foto"}</p>
            {ph.includeInReport === false && <p className="text-[11px] mt-0.5" style={{ color: "rgb(var(--c-accent))" }}>No va en el informe</p>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <article className="card p-5" id={`bitacora-entry-${entry.id}`} style={{ scrollMarginTop: "88px" }}>
      <header className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-ink font-semibold text-base">{formatLongDate(entry.date)}</h3>
          <p className="text-xs text-ink-muted mt-0.5">{daily ? "Jornada" : support ? `Visita ${number} de ${total}` : `Día ${number} de ${total}`}</p>
        </div>
        <div className="flex shrink-0 -mr-2 -mt-2">
          <button type="button" onClick={onEdit} className="btn btn-ghost btn-icon w-11 h-11" aria-label={`Editar ${formatLongDate(entry.date)}`}><Pencil size={16} /></button>
          {!daily && <button type="button" onClick={onDelete} className="btn btn-ghost btn-icon w-11 h-11" aria-label={`Eliminar ${formatLongDate(entry.date)}`}><Trash2 size={16} /></button>}
        </div>
      </header>
      {entry.body && <p className="mt-3 text-[15px] leading-relaxed text-ink whitespace-pre-line" style={{ maxWidth: "68ch" }}>{entry.body}</p>}
      {apartados.map(({ key, texto, fotos }) => (
        <section key={key} className="mt-5 pt-4 border-t border-line" aria-label={APARTADOS[key]?.titulo || key}>
          <h4 className="text-sm font-bold uppercase tracking-wider" style={{ color: `rgb(var(--c-${APARTADOS[key]?.token || "ink-muted"}))` }}>{APARTADOS[key]?.titulo || key}</h4>
          {texto && <p className="mt-1 text-[15px] leading-relaxed text-ink whitespace-pre-line" style={{ maxWidth: "68ch" }}>{texto}</p>}
          {grilla(fotos)}
        </section>
      ))}
      {[["Pruebas realizadas", entry.tests], ["Resultados", entry.results]].map(([label, value]) => value && (
        <div key={label} className="mt-3">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">{label}</h4>
          <p className="mt-1 text-[15px] leading-relaxed text-ink whitespace-pre-line" style={{ maxWidth: "68ch" }}>{value}</p>
        </div>
      ))}
      {people.length > 0 && (
        <p className="mt-3 text-xs text-ink-muted flex items-center gap-1.5"><Users size={13} aria-hidden="true" /> {people.join(", ")}</p>
      )}
      {(born.length > 0 || closed.length > 0) && (
        <div className="mt-3 pt-3 border-t border-line space-y-1.5 text-xs">
          {born.map((p) => (
            <p key={`b${p.id}`} className="flex items-start gap-1.5" style={{ color: "rgb(var(--c-warn))" }}><Flag size={12} className="mt-0.5 shrink-0" aria-hidden="true" /> <span className="break-words">Pendiente que nació aquí: <span className="text-ink">{p.text}</span>{isDone(p) ? <span className="text-ok"> · ya cerrado</span> : null}</span></p>
          ))}
          {closed.map((p) => (
            <p key={`c${p.id}`} className="flex items-start gap-1.5 text-ok"><CheckCircle2 size={12} className="mt-0.5 shrink-0" aria-hidden="true" /> <span className="break-words">Pendiente que se cerró aquí: <span className="text-ink">{p.text}</span>
              {p.createdFromEntryId && entriesById.get(p.createdFromEntryId) && (
                <button type="button" className="ml-2 inline-flex items-center gap-1 text-info hover:text-ink underline-offset-2 hover:underline" onClick={() => onGoToEntry(p.createdFromEntryId)}><CornerDownRight size={11} aria-hidden="true" /> nació el {formatShortDate(entriesById.get(p.createdFromEntryId).date, false)}</button>
              )}</span></p>
          ))}
        </div>
      )}
      {sueltas.length > 0 && apartados.length > 0 && <h4 className="mt-5 pt-4 border-t border-line text-xs font-semibold uppercase tracking-wider text-ink-muted">Fotos generales</h4>}
      {grilla(sueltas)}
    </article>
  );
}

export default function BitacoraDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [entryModal, setEntryModal] = useState(null); // null | { entry? }
  const [summaryModal, setSummaryModal] = useState(null); // null | "close" | "edit"
  const [projectModal, setProjectModal] = useState(false);
  const [lightbox, setLightbox] = useState(null); // { photos, index }

  const load = useCallback(async () => {
    try {
      const data = await bitacoraService.getProject(id);
      setProject(data);
      setError("");
    } catch (err) {
      setError(err.response?.status === 404 ? "Este proyecto no existe o fue archivado." : "No se pudo cargar el proyecto.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const entriesAsc = useMemo(() => sortEntries(project?.entries), [project]);
  const entriesDesc = useMemo(() => [...entriesAsc].reverse(), [entriesAsc]);
  const entriesById = useMemo(() => new Map(entriesAsc.map((e) => [e.id, e])), [entriesAsc]);

  // Vinculo "nacio en / se cerro en": lleva a la entrada y la resalta un momento (HashRouter: no se usan anclas #).
  const goToEntry = useCallback((entryId) => {
    const el = document.getElementById(`bitacora-entry-${entryId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    el.style.transition = "box-shadow 240ms ease-out";
    el.style.boxShadow = "0 0 0 2px #2bb8ff";
    setTimeout(() => { el.style.boxShadow = ""; }, 1600);
  }, []);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto" aria-busy="true">
        <div className="skeleton h-8 w-64 mb-3" /><div className="skeleton h-5 w-80 mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6"><div className="lg:col-span-8 skeleton h-64" /><div className="lg:col-span-4 skeleton h-64" /></div>
      </div>
    );
  }
  if (error || !project) {
    return (
      <div className="max-w-xl mx-auto card p-8 text-center">
        <AlertCircle className="mx-auto mb-2 text-bad" size={32} />
        <p className="text-ink font-semibold">{error || "No se pudo cargar el proyecto."}</p>
        <div className="mt-4 flex justify-center gap-3">
          <button className="btn btn-primary px-4 py-2" onClick={() => { setLoading(true); load(); }}>Reintentar</button>
          <Link to="/app/bitacora" className="btn btn-secondary px-4 py-2">Volver a la bitácora</Link>
        </div>
      </div>
    );
  }

  const lightboxPhotos = lightbox ? (entriesAsc.find((e) => e.id === lightbox.entryId)?.photos || []) : [];
  const status = displayStatus(project);
  const support = isSupport(project);
  const daily = isDaily(project);

  // Reporte diario equivocado: se archiva completo (no se borra de la base).
  const archiveReport = async () => {
    const r = await Swal.fire({ title: "¿Eliminar este reporte?", text: "El reporte, sus fotos y sus pendientes dejarán de verse.", icon: "warning", showCancelButton: true, confirmButtonColor: "#ef4444", cancelButtonColor: "#6b7280", confirmButtonText: "Sí, eliminar", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed) return;
    try { await bitacoraService.archiveProject(project.id); navigate("/app/bitacora"); } catch (err) { Swal.fire("Error", err.response?.data?.error || "No se pudo eliminar el reporte.", "error"); }
  };

  const deleteEntry = async (entry) => {
    const r = await Swal.fire({ title: `¿Eliminar ${formatLongDate(entry.date)}?`, text: "El día y sus fotos dejarán de verse en la bitácora y en el informe.", icon: "warning", showCancelButton: true, confirmButtonColor: "#ef4444", cancelButtonColor: "#6b7280", confirmButtonText: "Sí, eliminar", cancelButtonText: "Cancelar" });
    if (!r.isConfirmed) return;
    try { await bitacoraService.deleteEntry(entry.id); await load(); } catch (err) { Swal.fire("Error", err.response?.data?.error || "No se pudo eliminar el día.", "error"); }
  };

  const reopen = async () => {
    try { await bitacoraService.reopenProject(project.id); await load(); toast("Proyecto reabierto"); } catch (err) { Swal.fire("Error", err.response?.data?.error || "No se pudo reabrir.", "error"); }
  };

  return (
    <div className="max-w-6xl mx-auto pb-10">
      {/* Cabecera */}
      <nav aria-label="Migas" className="flex items-center gap-1 text-sm text-ink-muted mb-3">
        <Link to="/app/bitacora" className="hover:text-ink">Bitácora</Link>
        <ChevronRight size={14} aria-hidden="true" />
        <span className="text-ink-2">{project.client?.name}</span>
      </nav>
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 mb-6">
        <div className="min-w-0">
          <h1 className="title-xl break-words">{project.name}</h1>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <StatusChip status={status} />
            <KindChip kind={project.kind} />
            {!support && !daily && <TypeChip type={project.type} />}
            <QuotationChip number={quotationNumber(project)} />
            {isStale(project) && <StaleChip />}
            {(project.systems || []).map((k) => <ApartadoChip key={k} system={k} />)}
            {/* Bitacora interna: aqui si se ven las fechas. En el informe al cliente no salen. */}
            <span className="text-[13px] text-ink-muted">{support ? `Desde ${formatShortDate(project.startDate)}` : formatRange(project.startDate, project.endDate)}</span>
          </div>
          {project.technicianName && <p className="text-[13px] text-ink-muted mt-2">Responsable técnico: <span className="text-ink">{project.technicianName}</span></p>}
          <div className="flex flex-wrap gap-2 mt-3">
            <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm flex items-center gap-2" onClick={() => setProjectModal(true)}><Pencil size={16} /> {daily ? "Título y cotización" : "Editar proyecto"}</button>
            {daily ? (
              <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm flex items-center gap-2" onClick={archiveReport}><Trash2 size={16} /> Eliminar reporte</button>
            ) : project.status === "EN_CURSO" ? (
              <button type="button" className="btn btn-secondary px-3 py-1.5 text-sm flex items-center gap-2" onClick={() => setSummaryModal("close")}><CheckCircle2 size={16} /> {support ? "Cerrar soporte" : "Cerrar proyecto"}</button>
            ) : (
              <>
                <button type="button" className="btn btn-secondary px-3 py-1.5 text-sm flex items-center gap-2" onClick={reopen}><RotateCcw size={16} /> Reabrir</button>
                <button type="button" className="btn btn-ghost px-3 py-1.5 text-sm flex items-center gap-2" onClick={() => setSummaryModal("edit")}><Pencil size={16} /> Editar resumen</button>
              </>
            )}
          </div>
        </div>
        <div className="shrink-0"><BitacoraInformeMenu project={project} /></div>
      </div>

      {project.finalSummary && (
        <section className="card p-5 mb-6" aria-label="Resumen del informe">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-2">Resumen del informe</h2>
          <p className="text-[15px] leading-relaxed text-ink whitespace-pre-line" style={{ maxWidth: "68ch" }}>{project.finalSummary}</p>
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Línea de tiempo */}
        <section className="lg:col-span-8" aria-label="Línea de tiempo diaria">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-ink font-semibold text-base">{daily ? "Trabajo realizado" : support ? "Visitas" : "Trabajo por día"}</h2>
            {!daily && <button type="button" className="btn btn-secondary px-4 py-2 flex items-center gap-2" onClick={() => setEntryModal({})}><Plus size={16} /> {support ? "Agregar visita" : "Agregar día"}</button>}
          </div>
          {entriesDesc.length === 0 ? (
            <div className="card p-10 text-center">
              <FileText className="mx-auto mb-2 text-ink-muted" size={32} />
              <p className="text-ink font-medium">{support ? "Aún no hay visitas registradas" : "Aún no hay días registrados"}</p>
              <p className="text-sm text-ink-muted mt-1">Registra lo que se hizo y sube las fotos de la visita.</p>
              <button type="button" className="btn btn-primary px-4 py-2 mt-4" onClick={() => setEntryModal({})}>{support ? "Agregar la primera visita" : "Agregar el primer día"}</button>
            </div>
          ) : (
            <ol className="relative space-y-4 pl-8">
              <span className="absolute left-3 top-2 bottom-2 w-0.5 -translate-x-1/2" style={{ background: "rgb(var(--c-line-strong))" }} aria-hidden="true" />
              {entriesDesc.map((entry) => {
                const number = entriesAsc.findIndex((e) => e.id === entry.id) + 1;
                return (
                  <li key={entry.id} className="relative">
                    <span className="absolute top-6 w-3 h-3 rounded-full" style={{ left: "-20px", background: "#0A62FF", boxShadow: "0 0 0 4px rgba(10,98,255,.2)", transform: "translateX(-50%)" }} aria-hidden="true" />
                    <EntryCard
                      entry={entry}
                      number={number}
                      total={entriesAsc.length}
                      support={support}
                      daily={daily}
                      born={(project.pendings || []).filter((p) => p.createdFromEntryId === entry.id)}
                      closed={(project.pendings || []).filter((p) => p.resolvedInEntryId === entry.id)}
                      entriesById={entriesById}
                      onGoToEntry={goToEntry}
                      onEdit={() => setEntryModal({ entry })}
                      onDelete={() => deleteEntry(entry)}
                      onOpenPhoto={(i) => setLightbox({ entryId: entry.id, index: i })}
                    />
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Pendientes */}
        <aside className="lg:col-span-4"><BitacoraPendings project={project} entries={entriesAsc} onChanged={load} onGoToEntry={goToEntry} /></aside>
      </div>

      {entryModal && (
        <BitacoraEntryModal
          project={project}
          entry={entryModal.entry}
          onClose={() => setEntryModal(null)}
          onSaved={async () => { setEntryModal(null); await load(); toast(daily ? "Reporte guardado" : support ? "Visita guardada" : "Día guardado"); }}
        />
      )}
      {projectModal && (
        <BitacoraProjectModal isOpen project={project} onClose={() => setProjectModal(false)} onCreated={async () => { setProjectModal(false); await load(); toast(daily ? "Reporte actualizado" : "Proyecto actualizado"); }} />
      )}
      {summaryModal && (
        <BitacoraSummaryModal
          project={project}
          mode={summaryModal}
          onClose={() => setSummaryModal(null)}
          onSaved={async () => { setSummaryModal(null); await load(); toast(summaryModal === "close" ? (support ? "Soporte cerrado" : "Proyecto cerrado") : "Resumen guardado"); }}
        />
      )}
      {lightbox && (lightboxPhotos.length > 0) && (
        <BitacoraLightbox photos={lightboxPhotos} systems={project.client?.systems || []} startIndex={Math.min(lightbox.index, lightboxPhotos.length - 1)} onClose={() => setLightbox(null)} onChanged={load} />
      )}
    </div>
  );
}
