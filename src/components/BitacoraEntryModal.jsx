import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X, ImagePlus, Trash2, AlertTriangle, Plus, ListPlus } from "lucide-react";
import { bitacoraService } from "../services/bitacora.service";
import { uploadPhotosSequentially } from "../utils/bitacoraUpload";
import { todayIso, toIsoDay, openPendings, isSupport, isDaily, ORIGINS, formatShortDate } from "../utils/bitacora";
import { quotationService } from "../services/quotation.service";
import { formatQuotationId } from "../utils/formatters";
import BitacoraPhotoFlags from "./BitacoraPhotoFlags";
import { OriginChip } from "./BitacoraChips";
import { scanFields, confirmInternalData } from "../utils/bitacoraDetect";
import { guardarPdfDiario } from "../utils/bitacoraPdfExport";
import { APARTADOS, ORDEN_APARTADOS, REGLA_MARCHAMOS } from "../config/informes";

const MAX_PHOTOS_PER_ENTRY = 60;

function PickedPhoto({ item, error, onChange, onRemove, disabled, systems }) {
  // La URL se crea y se libera en el MISMO efecto y se asigna directo al <img>: así StrictMode
  // (monta, desmonta y vuelve a montar) nunca deja una URL ya revocada.
  const imgRef = useRef(null);
  const [broken, setBroken] = useState(false);
  useEffect(() => {
    const objectUrl = URL.createObjectURL(item.file);
    if (imgRef.current) imgRef.current.src = objectUrl;
    return () => URL.revokeObjectURL(objectUrl);
  }, [item.file]);
  return (
    <li className="flex gap-3 items-start">
      <div className="w-20 h-[60px] rounded-lg overflow-hidden bg-tint/5 shrink-0 flex items-center justify-center text-[10px] text-ink-muted text-center">
        {broken ? "Sin vista previa" : <img ref={imgRef} alt="" className="w-full h-full object-cover" onError={() => setBroken(true)} />}
      </div>
      <div className="flex-1 min-w-0">
        <input
          className="field w-full py-1.5 text-sm"
          placeholder="¿Qué se ve? (pie de foto)"
          maxLength={500}
          aria-label={`Pie de foto de ${item.file.name}`}
          value={item.caption}
          disabled={disabled}
          onChange={(e) => onChange({ caption: e.target.value })}
        />
        <BitacoraPhotoFlags idPrefix={`pick-${item.id}`} stage={item.stage} includeInReport={item.includeInReport} system={item.system} systems={systems} disabled={disabled} onChange={onChange} />
        {error && (
          <p className="text-xs text-bad mt-1 flex gap-1.5" role="alert"><AlertTriangle size={14} className="shrink-0 mt-0.5" />{item.file.name}: {error}</p>
        )}
      </div>
      <button type="button" onClick={onRemove} disabled={disabled} className="btn btn-ghost btn-icon shrink-0" aria-label={`Quitar ${item.file.name}`}><Trash2 size={16} /></button>
    </li>
  );
}

/**
 * Agregar (o editar) el reporte del día / la visita: fecha, texto, personal, fotos con pie, etapa y
 * "no incluir en el informe", pendientes nuevos ("¿Faltó algo?") y pendientes que este reporte resolvió.
 * Orden: guarda la entrada primero; luego crea/resuelve pendientes y sube las fotos UNA A UNA.
 * Si algo falla, la entrada ya quedó guardada y se puede reintentar sin duplicar lo ya hecho.
 * Sin `project` = REPORTE DIARIO nuevo: pide el cliente y guarda reporte + pendientes en un solo paso (queda cerrado).
 */
export default function BitacoraEntryModal({ project = null, entry, defaultClientId = "", onClose, onSaved }) {
  const editing = !!entry;
  const newReport = !project;
  const support = isSupport(project);
  const daily = newReport || isDaily(project);
  const word = daily ? "reporte" : support ? "visita" : "día";
  const [clients, setClients] = useState([]);
  const [clientId, setClientId] = useState(String(defaultClientId || ""));
  const [quotations, setQuotations] = useState([]);
  const [quotationId, setQuotationId] = useState("");
  const [title, setTitle] = useState("");
  const [tests, setTests] = useState(entry?.tests || "");
  const [results, setResults] = useState(entry?.results || "");
  const [savedProjectId, setSavedProjectId] = useState(project?.id ?? null);
  const [date, setDate] = useState(entry ? toIsoDay(entry.date) : todayIso());
  const [body, setBody] = useState(entry?.body || "");
  // Texto por apartado (solo clientes con apartados): { VIDEOVIGILANCIA: "...", ... }
  const [sections, setSections] = useState(() => Object.fromEntries((entry?.sections || []).map((s) => [s.system, s.body || ""])));
  const [personnel, setPersonnel] = useState(Array.isArray(entry?.personnel) ? entry.personnel.join(", ") : "");
  const [items, setItems] = useState([]);
  const [newPendings, setNewPendings] = useState([]);
  const [draft, setDraft] = useState({ text: "", origin: "CLIENTE", assignee: "", dueDate: "" });
  const [resolveIds, setResolveIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [failures, setFailures] = useState({});
  const [savedEntryId, setSavedEntryId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [serverError, setServerError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const counter = useRef(0);
  const existingPhotos = entry?.photos?.length || 0;
  const openList = openPendings(project || {}).filter((p) => !(entry && p.resolvedInEntryId === entry.id));
  // Apartados que admite el cliente (lo decide el servidor). [] = una sola sección de trabajo.
  const systems = ORDEN_APARTADOS.filter((k) => (newReport ? clients.find((c) => String(c.id) === clientId)?.systems : project?.client?.systems)?.includes(k));
  const sectionList = () => systems.map((k) => ({ system: k, body: String(sections[k] || "").trim() })).filter((s) => s.body);
  const [pdfNote, setPdfNote] = useState("");
  const locked = busy || !!savedEntryId;

  useEffect(() => {
    if (!newReport) return undefined;
    let alive = true;
    bitacoraService.getClients().then((c) => { if (alive) setClients(c); }).catch(() => { if (alive) setServerError("No se pudo cargar la lista de clientes."); });
    return () => { alive = false; };
  }, [newReport]);

  useEffect(() => {
    setQuotations([]);
    if (!newReport || !clientId) return undefined;
    let alive = true;
    quotationService.getByClient(clientId).then((list) => { if (alive) setQuotations(list); }).catch(() => {});
    return () => { alive = false; };
  }, [newReport, clientId]);

  const finish = () => onSaved(savedProjectId);

  const addFiles = (fileList) => {
    const room = MAX_PHOTOS_PER_ENTRY - existingPhotos - items.length;
    const files = Array.from(fileList || []).slice(0, Math.max(0, room));
    if (!files.length) return;
    setItems((prev) => [...prev, ...files.map((file) => ({ id: ++counter.current, file, caption: "", includeInReport: true, stage: null, system: null }))]);
  };

  const addDraft = () => {
    if (!draft.text.trim()) return;
    setNewPendings((prev) => [...prev, { id: ++counter.current, text: draft.text.trim(), origin: draft.origin, assignee: draft.assignee.trim(), dueDate: draft.dueDate }]);
    setDraft((d) => ({ ...d, text: "", assignee: "", dueDate: "" }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const next = {};
    if (newReport && !clientId) next.client = "Elige el cliente.";
    if (!date) next.date = "Indica la fecha.";
    if (!body.trim() && sectionList().length === 0) {
      next.body = systems.length ? "Escribe qué se hizo en al menos un apartado (o en el texto general)." : support ? "Escribe qué se hizo en la visita." : "Escribe qué se hizo ese día.";
    }
    if (title.trim() && title.trim().length < 3) next.title = "Usa al menos 3 caracteres o déjalo vacío.";
    setErrors(next);
    if (Object.keys(next).length) return;
    // Aviso (no bloqueo): el texto y los pies de foto salen tal cual en el informe al cliente.
    if (!savedEntryId) {
      const groups = scanFields([
        { label: "Trabajo realizado", text: body },
        ...sectionList().map((s) => ({ label: APARTADOS[s.system].titulo, text: s.body })),
        { label: "Pruebas realizadas", text: tests },
        { label: "Resultados", text: results },
        { label: "Título", text: title },
        ...items.map((it) => ({ label: `Pie de foto (${it.file.name})`, text: it.caption })),
      ]);
      if (!(await confirmInternalData(groups, "Guardar así"))) return;
    }
    // Un pendiente escrito pero no agregado a la lista tampoco se pierde.
    const typed = draft.text.trim() && !savedEntryId ? [{ id: ++counter.current, text: draft.text.trim(), origin: draft.origin, assignee: draft.assignee.trim(), dueDate: draft.dueDate }] : [];
    let toCreate = [...newPendings, ...typed];
    const pendingBody = (np) => ({ text: np.text, origin: np.origin, ...(np.assignee ? { assignee: np.assignee } : {}), ...(np.dueDate ? { dueDate: np.dueDate } : {}) });
    if (typed.length) { setNewPendings(toCreate); setDraft((d) => ({ ...d, text: "", assignee: "", dueDate: "" })); }
    setBusy(true);
    setServerError("");
    try {
      let entryId = savedEntryId || entry?.id;
      let projectId = savedProjectId;
      const extra = { ...(tests.trim() ? { tests: tests.trim() } : {}), ...(results.trim() ? { results: results.trim() } : {}), ...(sectionList().length ? { sections: sectionList() } : {}) };
      if (!entryId && newReport) {
        const names = personnel.split(",").map((n) => n.trim()).filter(Boolean);
        const created = await bitacoraService.createReport({
          clientId: Number(clientId), date, ...(body.trim() ? { body: body.trim() } : {}), ...extra,
          ...(names.length ? { personnel: names } : {}),
          ...(title.trim() ? { name: title.trim() } : {}),
          ...(quotationId ? { quotationId: Number(quotationId) } : {}),
          pendings: toCreate.map(pendingBody),
        });
        entryId = created.entryId;
        projectId = created.projectId;
        toCreate = [];
        setNewPendings([]);
        setSavedProjectId(projectId);
        setSavedEntryId(entryId);
      } else if (!entryId) {
        const names = personnel.split(",").map((n) => n.trim()).filter(Boolean);
        const created = await bitacoraService.createEntry(project.id, { date, ...(body.trim() ? { body: body.trim() } : {}), ...extra, ...(names.length ? { personnel: names } : {}) });
        entryId = created.id;
        setSavedEntryId(entryId);
      } else if (editing && !savedEntryId) {
        const names = personnel.split(",").map((n) => n.trim()).filter(Boolean);
        await bitacoraService.updateEntry(entryId, {
          date, body: body.trim(), tests: tests.trim(), results: results.trim(), personnel: names,
          // Con apartados se mandan todos: el servidor reemplaza el texto por apartado (lo vacío se quita).
          ...(systems.length ? { sections: sectionList() } : {}),
        });
        setSavedEntryId(entryId);
      }

      // Pendientes: los que nacieron en este reporte y los que este reporte cerró.
      let pendingFailures = 0;
      for (const np of toCreate) {
        try {
          await bitacoraService.createPendingV2({
            clientId: project?.client?.id ?? project?.clientId ?? Number(clientId),
            projectId,
            createdFromEntryId: entryId,
            ...pendingBody(np),
          });
          setNewPendings((prev) => prev.filter((x) => x.id !== np.id));
        } catch { pendingFailures += 1; }
      }
      for (const pid of resolveIds) {
        try {
          await bitacoraService.resolvePending(pid, { resolvedInEntryId: entryId });
          setResolveIds((prev) => prev.filter((x) => x !== pid));
        } catch { pendingFailures += 1; }
      }

      let photoFailures = 0;
      if (items.length) {
        setProgress({ done: 0, total: items.length, current: "", step: "" });
        const { uploaded, failed } = await uploadPhotosSequentially(entryId, items, setProgress, existingPhotos);
        setItems((prev) => prev.filter((i) => !uploaded.includes(i.id)));
        setFailures(Object.fromEntries(failed.map((f) => [f.id, f.message])));
        photoFailures = failed.length;
      }
      // Reporte diario: su PDF se genera y se guarda ya, para que "Descargar" lo baje directo. Si falla no pasa nada:
      // se genera en la primera descarga.
      if (daily && projectId) {
        try {
          setProgress({ done: 0, total: 0, current: "", step: "Preparando el PDF del reporte" });
          await guardarPdfDiario(projectId, ({ step, done, total }) => setProgress({ done, total, current: "", step }));
        } catch {
          setPdfNote("El reporte quedó guardado; su PDF se generará al descargarlo.");
        }
      }
      if (pendingFailures || photoFailures) {
        const parts = [];
        if (pendingFailures) parts.push(`${pendingFailures} pendiente(s) no se pudieron guardar`);
        if (photoFailures) parts.push(`${photoFailures} foto(s) no se pudieron subir`);
        setServerError(`El ${word} quedó guardado, pero ${parts.join(" y ")}. Corrige o quita lo marcado y reintenta.`);
        return;
      }
      onSaved(projectId);
    } catch (err) {
      setServerError(err.response?.data?.error || `No se pudo guardar el ${word}.`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const pct = progress && progress.total ? Math.round((progress.done / progress.total) * 100) : 0;

  return createPortal(
    <div className="modal-overlay animate-overlay-in fixed inset-0 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="card w-full max-w-2xl max-h-[92vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="bit-entry-title">
        <div className="px-6 py-4 flex justify-between items-center border-b border-line">
          <h2 id="bit-entry-title" className="text-ink font-semibold text-lg">{editing ? `Editar ${word}` : newReport ? "Nuevo reporte diario" : support ? "Agregar visita" : "Agregar día"}</h2>
          <button type="button" onClick={savedEntryId ? finish : onClose} disabled={busy} className="btn btn-ghost btn-icon" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-6 space-y-5" noValidate>
          {newReport && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <p className="text-xs text-ink-muted sm:col-span-2 -mb-2">Al guardar, el reporte queda cerrado. Los pendientes siguen abiertos hasta que los marques.</p>
              <div>
                <label htmlFor="bit-rclient" className="block text-sm font-medium text-ink-2">Cliente *</label>
                <select id="bit-rclient" className="field mt-1 w-full" value={clientId} disabled={locked} onChange={(e) => { setClientId(e.target.value); setQuotationId(""); }}>
                  <option value="">Selecciona un cliente…</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
                {errors.client && <p className="text-xs text-bad mt-1" role="alert">{errors.client}</p>}
              </div>
              <div>
                <label htmlFor="bit-rquote" className="block text-sm font-medium text-ink-2">Cotización (opcional)</label>
                <select id="bit-rquote" className="field mt-1 w-full" value={quotationId} disabled={locked || !clientId} onChange={(e) => setQuotationId(e.target.value)}>
                  <option value="">{clientId ? "Sin cotización" : "Elige primero el cliente"}</option>
                  {quotations.map((q) => <option key={q.id} value={q.id}>{`${formatQuotationId(q.correlativo)}${q.projectDescription ? ` · ${String(q.projectDescription).slice(0, 60)}` : ""}`}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="bit-rtitle" className="block text-sm font-medium text-ink-2">Título (opcional)</label>
                <input id="bit-rtitle" className="field mt-1 w-full" maxLength={150} placeholder="Ej. Revisión de cámaras en bodega" value={title} disabled={locked} onChange={(e) => setTitle(e.target.value)} />
                {errors.title && <p className="text-xs text-bad mt-1" role="alert">{errors.title}</p>}
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="bit-date" className="block text-sm font-medium text-ink-2">Fecha *</label>
              <input id="bit-date" type="date" className="field mt-1 w-full" value={date} disabled={locked} onChange={(e) => setDate(e.target.value)} />
              {errors.date && <p className="text-xs text-bad mt-1" role="alert">{errors.date}</p>}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bit-people" className="block text-sm font-medium text-ink-2">Personal que participó</label>
              <input id="bit-people" className="field mt-1 w-full" placeholder="Nombres separados por coma" value={personnel} disabled={locked} onChange={(e) => setPersonnel(e.target.value)} />
            </div>
          </div>
          {systems.length > 0 && (
            <fieldset className="space-y-4">
              <legend className="text-sm font-semibold text-ink">Trabajo por apartado</legend>
              <p className="text-xs text-ink-muted -mt-2">Llena solo los apartados que se tocaron; los vacíos no salen en el informe. {REGLA_MARCHAMOS}</p>
              {systems.map((k) => (
                <div key={k}>
                  <label htmlFor={`bit-sec-${k}`} className="flex items-center gap-2 text-sm font-medium text-ink-2">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ background: `rgb(var(--c-${APARTADOS[k].token}))` }} aria-hidden="true" />
                    {APARTADOS[k].titulo}
                  </label>
                  <p id={`bit-sec-${k}-ayuda`} className="text-xs text-ink-muted mt-0.5">{APARTADOS[k].ayuda}</p>
                  <textarea id={`bit-sec-${k}`} aria-describedby={`bit-sec-${k}-ayuda`} rows={3} maxLength={20000} className="field mt-1 w-full" placeholder="Qué se hizo en este sistema (opcional)" value={sections[k] || ""} disabled={locked} onChange={(e) => setSections((prev) => ({ ...prev, [k]: e.target.value }))} />
                </div>
              ))}
            </fieldset>
          )}
          <div>
            <label htmlFor="bit-body" className="block text-sm font-medium text-ink-2">{systems.length ? "Texto general (opcional)" : "Trabajo realizado *"}</label>
            <textarea id="bit-body" rows={systems.length ? 3 : 6} maxLength={20000} className="field mt-1 w-full" placeholder={systems.length ? "Solo lo que no pertenece a ningún apartado" : "Redáctalo como lo leerá el cliente, sin fechas ni horas. Las líneas que empiezan con «- » salen como viñetas."} value={body} disabled={locked} onChange={(e) => setBody(e.target.value)} />
            {errors.body && <p className="text-xs text-bad mt-1" role="alert">{errors.body}</p>}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="bit-tests" className="block text-sm font-medium text-ink-2">Pruebas realizadas</label>
              <textarea id="bit-tests" rows={3} maxLength={20000} className="field mt-1 w-full" placeholder="Qué se probó (opcional)" value={tests} disabled={locked} onChange={(e) => setTests(e.target.value)} />
            </div>
            <div>
              <label htmlFor="bit-results" className="block text-sm font-medium text-ink-2">Resultados</label>
              <textarea id="bit-results" rows={3} maxLength={20000} className="field mt-1 w-full" placeholder="Cómo quedó funcionando (opcional)" value={results} disabled={locked} onChange={(e) => setResults(e.target.value)} />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-ink-2 mb-2">Fotos</span>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => { e.preventDefault(); setDragging(false); if (!busy) addFiles(e.dataTransfer.files); }}
              className="flex items-center justify-center gap-2 h-[72px] rounded-lg text-sm text-ink-2 transition-colors"
              style={{ border: `1.5px dashed ${dragging ? "#0A62FF" : "rgb(var(--c-line-strong))"}` }}
            >
              <ImagePlus size={18} aria-hidden="true" />
              <span>Arrastra fotos aquí o</span>
              <button type="button" className="btn btn-secondary px-3 py-1.5 text-sm" disabled={busy} onClick={() => fileInput.current?.click()}>elegir archivos</button>
              <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </div>
            <p className="text-xs text-ink-muted mt-1">Se reducen en tu navegador antes de subir (máx. 1600 px). Marca «No incluir en el informe» en las que son solo de control interno.</p>
            {items.length > 0 && (
              <ul className="mt-3 space-y-4">
                {items.map((it) => (
                  <PickedPhoto
                    key={it.id}
                    item={it}
                    error={failures[it.id]}
                    disabled={busy}
                    systems={systems}
                    onChange={(patch) => setItems((prev) => prev.map((p) => (p.id === it.id ? { ...p, ...patch } : p)))}
                    onRemove={() => setItems((prev) => prev.filter((p) => p.id !== it.id))}
                  />
                ))}
              </ul>
            )}
          </div>

          {/* Pendientes: lo que faltó y lo que este reporte resolvió */}
          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold text-ink flex items-center gap-2"><ListPlus size={16} aria-hidden="true" /> ¿Faltó algo? Agregar pendientes</h3>
            <p className="text-xs text-ink-muted mt-1">Quedan ligados a este reporte y solo los ve el equipo.</p>
            {newPendings.length > 0 && (
              <ul className="mt-3 space-y-2">
                {newPendings.map((np) => (
                  <li key={np.id} className="flex items-start gap-2 text-sm text-ink">
                    <span className="flex-1 min-w-0 break-words">{np.text}
                      <span className="ml-2 inline-flex align-middle"><OriginChip origin={np.origin} /></span>
                      {(np.assignee || np.dueDate) && <span className="block text-xs text-ink-muted">{[np.assignee, np.dueDate && formatShortDate(`${np.dueDate}T12:00:00Z`, false)].filter(Boolean).join(" · ")}</span>}
                    </span>
                    <button type="button" className="btn btn-ghost btn-icon shrink-0" disabled={busy} onClick={() => setNewPendings((prev) => prev.filter((x) => x.id !== np.id))} aria-label={`Quitar «${np.text}»`}><Trash2 size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-6 gap-2">
              <input className="field text-sm sm:col-span-6" placeholder="Qué faltó…" maxLength={1000} aria-label="Pendiente nuevo" value={draft.text} disabled={busy}
                onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
                onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addDraft(); } }} />
              <select className="field text-sm sm:col-span-2" aria-label="Origen del pendiente" value={draft.origin} disabled={busy} onChange={(e) => setDraft((d) => ({ ...d, origin: e.target.value }))}>
                {Object.entries(ORIGINS).map(([k, v]) => <option key={k} value={k}>Origen: {v}</option>)}
              </select>
              <input className="field text-sm sm:col-span-2" placeholder="Responsable" maxLength={120} aria-label="Responsable" value={draft.assignee} disabled={busy} onChange={(e) => setDraft((d) => ({ ...d, assignee: e.target.value }))} />
              <input type="date" className="field text-sm sm:col-span-2" aria-label="Fecha límite" value={draft.dueDate} disabled={busy} onChange={(e) => setDraft((d) => ({ ...d, dueDate: e.target.value }))} />
              <button type="button" className="btn btn-secondary px-3 py-2 text-sm sm:col-span-6 flex items-center justify-center gap-2" disabled={busy || !draft.text.trim()} onClick={addDraft}><Plus size={15} /> Agregar a la lista</button>
            </div>

            {openList.length > 0 && (
              <fieldset className="mt-4">
                <legend className="text-sm font-semibold text-ink">¿Este reporte resolvió algún pendiente abierto?</legend>
                <ul className="mt-2 space-y-1">
                  {openList.map((p) => (
                    <li key={p.id}>
                      <label className="flex items-start gap-2 text-sm text-ink min-h-[32px] cursor-pointer">
                        <input type="checkbox" className="w-4 h-4 mt-1 accent-[#0A62FF]" checked={resolveIds.includes(p.id)} disabled={busy}
                          onChange={(e) => setResolveIds((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))} />
                        <span className="break-words">{p.text}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            )}
          </div>

          {progress && (
            <div role="status" aria-live="polite">
              <div className="flex justify-between text-xs text-ink-2 mb-1">
                <span>{progress.step ? `${progress.step} ${progress.current}` : "Terminando…"}</span>
                <span className="tabular-nums">{progress.done} de {progress.total}</span>
              </div>
              <div className="h-2 rounded-full bg-tint/10 overflow-hidden"><div className="h-full bg-[#0A62FF] transition-all duration-300" style={{ width: `${pct}%` }} /></div>
              <p className="text-xs text-ink-muted mt-1">No cierres esta ventana hasta que termine.</p>
            </div>
          )}
          {serverError && <p className="text-sm text-bad" role="alert">{serverError}</p>}
          {pdfNote && <p className="text-xs text-ink-muted" role="status">{pdfNote}</p>}

          <div className="flex justify-end gap-3 pt-2">
            {savedEntryId ? (
              <button type="button" onClick={finish} disabled={busy} className="btn btn-secondary px-4 py-2">Cerrar</button>
            ) : (
              <button type="button" onClick={onClose} disabled={busy} className="btn btn-secondary px-4 py-2">Cancelar</button>
            )}
            <button type="submit" className="btn btn-primary px-5 py-2" aria-busy={busy} disabled={busy}>
              {savedEntryId ? "Reintentar" : editing ? "Guardar cambios" : daily ? "Guardar reporte" : support ? "Guardar visita" : "Guardar día"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
