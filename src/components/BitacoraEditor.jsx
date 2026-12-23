import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronLeft, FileText, Flag, Images, Plus, Trash2 } from "lucide-react";
import AreaCrece from "./plataforma/AreaCrece";
import { preguntar } from "./plataforma/preguntar";
import { useAvisos } from "./plataforma/avisos";
import { Elegir } from "./BitacoraPiezas";
import BitacoraPhotoFlags from "./BitacoraPhotoFlags";
import { APARTADOS, ORDEN_APARTADOS } from "../config/informes";
import { bitacoraService } from "../services/bitacora.service";
import { quotationService } from "../services/quotation.service";
import { ORIGINS, formatShortDate, isDaily, isSupport, openPendings, toIsoDay, todayIso } from "../utils/bitacora";
import { confirmInternalData, scanFields } from "../utils/bitacoraDetect";
import { ICONO_BIT } from "../utils/bitacoraIconos";
import { guardarPdfDiario } from "../utils/bitacoraPdfExport";
import { uploadPhotosSequentially } from "../utils/bitacoraUpload";
import { mayuscula } from "../utils/bitacoraVista";
import { formatQuotationId } from "../utils/formatters";
import { useNoSalir } from "../utils/useNoSalir";
import { plural } from "../utils/vigencia";
import "../pages/bitacora-detalle.css";

const MAX_PHOTOS_PER_ENTRY = 200; // igual que el servidor
const REGLA = "Marchamos: rojo es videovigilancia, verde es alarmas, amarillo (fibra) es cualquiera de los dos; azul y blanco no se reportan.";
const BORRADOR = { text: "", origin: "CLIENTE", assignee: "", dueDate: "" };

function FotoNueva({ item, error, onChange, onRemove, disabled, systems }) {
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
    <li>
      <span className="bit-fx">{broken ? <small>Sin vista previa</small> : <img ref={imgRef} alt="" onError={() => setBroken(true)} />}</span>
      <div>
        <div className="bit-foto-pie">
          <input className="bit-campo" placeholder="Pie de foto" maxLength={500} autoComplete="off" aria-label={`Pie de foto de ${item.file.name}`} value={item.caption} disabled={disabled} onChange={(e) => onChange({ caption: e.target.value })} />
          <button type="button" className="bot-ic es-rojo" disabled={disabled} aria-label={`Quitar ${item.file.name}`} title="Quitar" onClick={onRemove}><Trash2 aria-hidden="true" /></button>
        </div>
        <BitacoraPhotoFlags stage={item.stage} includeInReport={item.includeInReport} system={item.system} systems={systems} disabled={disabled} onChange={onChange} />
        {error && <p className="campo-error" role="alert"><AlertTriangle aria-hidden="true" /> {item.file.name}: {error}</p>}
      </div>
    </li>
  );
}

/**
 * Página para agregar (o editar) el reporte del día o la visita: fecha, texto, personal, fotos con pie, etapa y
 * "no incluir en el informe", pendientes nuevos ("¿Faltó algo?") y pendientes que este reporte resolvió.
 * Orden: guarda la entrada primero; luego crea/resuelve pendientes y sube las fotos UNA A UNA.
 * Si algo falla, la entrada ya quedó guardada y se puede reintentar sin duplicar lo ya hecho.
 * Sin `project` = REPORTE DIARIO nuevo: pide el cliente y guarda reporte + pendientes en un solo paso (queda cerrado).
 * Salir con cambios sin guardar pregunta antes (Cancelar, menú, atrás del navegador y cierre de la pestaña).
 */
export default function BitacoraEditor({ project = null, entry, defaultClientId = "", onClose, onSaved }) {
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
  const [draft, setDraft] = useState(BORRADOR);
  const [resolveIds, setResolveIds] = useState([]);
  const [errors, setErrors] = useState({});
  const [failures, setFailures] = useState({});
  const [savedEntryId, setSavedEntryId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [serverError, setServerError] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInput = useRef(null);
  const forma = useRef(null);
  const campoFalto = useRef(null);
  const counter = useRef(0);
  const existingPhotos = entry?.photos?.length || 0;
  const openList = openPendings(project || {}).filter((p) => !(entry && p.resolvedInEntryId === entry.id));
  // Apartados que admite el cliente (lo decide el servidor). [] = una sola sección de trabajo.
  const systems = ORDEN_APARTADOS.filter((k) => (newReport ? clients.find((c) => String(c.id) === clientId)?.systems : project?.client?.systems)?.includes(k));
  const sectionList = () => systems.map((k) => ({ system: k, body: String(sections[k] || "").trim() })).filter((s) => s.body);
  const { avisar } = useAvisos();
  const femenino = word === "visita";
  const articulo = femenino ? "la" : "el";
  // Lo escrito, para saber si hay algo que perder al salir.
  const escrito = JSON.stringify([clientId, quotationId, title, tests, results, date, body, sections, personnel, newPendings, draft.text, draft.assignee, draft.dueDate, resolveIds, items.map((i) => [i.id, i.caption, i.stage, i.system, i.includeInReport])]);
  const [inicial] = useState(escrito);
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

  // Guardado a medias (faltó una foto o un pendiente): lo escrito ya está a salvo; solo se pregunta por lo que no subió.
  const sinGuardar = savedEntryId ? items.length > 0 || newPendings.length > 0 || resolveIds.length > 0 : escrito !== inicial;
  const { preguntar: puedeSalir, soltar } = useNoSalir(busy || sinGuardar, async () => {
    if (busy) { avisar("Se está guardando. Espere a que termine."); return false; }
    return preguntar(savedEntryId
      ? { titulo: "¿Salir sin terminar?", contenido: `${mayuscula(articulo)} ${word} ya está ${femenino ? "guardada" : "guardado"}, pero se pierde lo que no se pudo subir${items.length ? `: ${plural(items.length, "foto", "fotos")}` : ""}.`, si: "Salir así", no: "Seguir aquí" }
      : { titulo: "¿Salir sin guardar?", contenido: `Se pierde lo que escribió${items.length ? " y las fotos que eligió" : ""}.`, si: "Salir sin guardar", no: "Seguir editando" });
  });
  const cancelar = async () => {
    if (!(await puedeSalir())) return;
    soltar();
    if (savedEntryId) onSaved(savedProjectId, savedEntryId); else onClose();
  };
  // abre desde arriba y con el primer dato listo para llenar
  useEffect(() => {
    window.scrollTo(0, 0);
    forma.current.querySelector(newReport ? "#bit-e-client" : "#bit-e-date").focus({ preventScroll: true });
  }, [newReport]);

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
    campoFalto.current?.focus({ preventScroll: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const next = {};
    if (newReport && !clientId) next.client = "Elija el cliente.";
    if (!date) next.date = "Indique la fecha.";
    if (!body.trim() && sectionList().length === 0) {
      next.body = systems.length ? "Escriba qué se hizo en al menos un apartado (o en el texto general)." : support ? "Escriba qué se hizo en la visita." : "Escriba qué se hizo ese día.";
    }
    if (title.trim() && title.trim().length < 3) next.title = "Use al menos 3 caracteres o déjelo vacío.";
    setErrors(next);
    if (Object.keys(next).length) {
      const primero = ["client", "title", "date", "body"].find((k) => next[k]);
      requestAnimationFrame(() => forma.current?.querySelector(`[data-campo="${primero}"]`)?.focus());
      return;
    }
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
          avisar("El reporte quedó guardado; su PDF se generará al descargarlo.");
        }
      }
      if (pendingFailures || photoFailures) {
        const parts = [];
        if (pendingFailures) parts.push(`${pendingFailures} ${pendingFailures === 1 ? "pendiente no se pudo" : "pendientes no se pudieron"} guardar`);
        if (photoFailures) parts.push(`${photoFailures} ${photoFailures === 1 ? "foto no se pudo" : "fotos no se pudieron"} subir`);
        setServerError(`${mayuscula(articulo)} ${word} quedó ${femenino ? "guardada" : "guardado"}, pero ${parts.join(" y ")}. Corrija o quite lo marcado y reintente.`);
        return;
      }
      soltar(); // ya está todo guardado: salir no pregunta
      onSaved(projectId, entryId);
    } catch (err) {
      setServerError(err.response?.data?.error || `No se pudo guardar ${articulo} ${word}. Revise su conexión e intente de nuevo.`);
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const parte = progress?.total ? progress.done / progress.total : 0;
  const quitarError = (k) => setErrors((p) => (p[k] ? { ...p, [k]: undefined } : p));
  const mal = (k) => (errors[k] ? { "aria-invalid": "true", "aria-describedby": `bit-error-${k}` } : {});
  const error = (k) => <div className="campo-error" id={`bit-error-${k}`} role="alert">{errors[k]}</div>;
  const titulo = editing ? `Editar ${word}` : newReport ? "Nuevo reporte diario" : support ? "Agregar visita" : "Agregar día";
  const accion = savedEntryId ? "Reintentar" : editing ? "Guardar cambios" : `Guardar ${word}`;
  const area = (campo, rotulo, valor, onCambiar, rows, placeholder, resto) => (
    <div>
      <label className="bit-rotulo" htmlFor={`bit-e-${campo}`}>{rotulo}</label>
      <AreaCrece id={`bit-e-${campo}`} data-campo={campo} className="bit-campo" rows={rows} maxLength={20000} placeholder={placeholder} value={valor} disabled={locked} onChange={onCambiar} {...resto} />
    </div>
  );

  return (
    <div className="pantalla bit bit-uno">
      <header className="bit-encabezado">
        <button type="button" className="bit-atras" disabled={busy} aria-label="Volver sin guardar" title="Volver sin guardar" onClick={cancelar}><ChevronLeft aria-hidden="true" /></button>
        <h1 className="tit">{titulo}</h1>
        <p>{newReport ? "Al guardar queda cerrado; sus pendientes siguen abiertos hasta marcarlos." : project.name}</p>
      </header>
      <form className="bit-editor" ref={forma} onSubmit={submit} noValidate>
        <section aria-label="Trabajo">
          <h2 className="tit"><FileText aria-hidden="true" />Trabajo realizado</h2>
          {newReport && (
            <>
              <div>
                <label className="bit-rotulo" htmlFor="bit-e-client">Cliente</label>
                <Elegir id="bit-e-client" data-campo="client" rotulo="Cliente" valor={clientId} disabled={locked} {...mal("client")} onCambiar={(v) => { setClientId(v); setQuotationId(""); quitarError("client"); }} opciones={[["", "Elija el cliente"], ...clients.map((c) => [c.id, c.name])]} />
                {error("client")}
              </div>
              <div className="bit-par">
                <div>
                  <label className="bit-rotulo" htmlFor="bit-e-quote">Cotización <i>(opcional)</i></label>
                  <Elegir id="bit-e-quote" rotulo="Cotización" valor={quotationId} disabled={locked || !clientId} onCambiar={setQuotationId}
                    opciones={[["", clientId ? "Sin cotización" : "Elija primero el cliente"], ...quotations.map((q) => [q.id, `${formatQuotationId(q.correlativo)}${q.projectDescription ? `, ${String(q.projectDescription).slice(0, 60)}` : ""}`])]} />
                </div>
                <div>
                  <label className="bit-rotulo" htmlFor="bit-e-title">Título <i>(opcional)</i></label>
                  <input id="bit-e-title" data-campo="title" className="bit-campo" maxLength={150} autoComplete="off" placeholder="Ej. Revisión de cámaras en bodega" value={title} disabled={locked} {...mal("title")} onChange={(e) => { setTitle(e.target.value); quitarError("title"); }} />
                  {error("title")}
                </div>
              </div>
            </>
          )}
          <div className="bit-par es-fecha">
            <div>
              <label className="bit-rotulo" htmlFor="bit-e-date">Fecha</label>
              <input id="bit-e-date" data-campo="date" type="date" className="bit-campo" aria-required="true" value={date} disabled={locked} {...mal("date")} onChange={(e) => { setDate(e.target.value); quitarError("date"); }} />
              {error("date")}
            </div>
            <div>
              <label className="bit-rotulo" htmlFor="bit-e-people">Personal que participó</label>
              <input id="bit-e-people" className="bit-campo" autoComplete="off" placeholder="Separados por coma" value={personnel} disabled={locked} onChange={(e) => setPersonnel(e.target.value)} />
            </div>
          </div>
          {systems.length > 0 && (
            <>
              <p className="bit-ayuda es-suelta">Llene solo los apartados que se tocaron; los vacíos no salen en el informe. {REGLA}</p>
              {systems.map((k) => {
                const I = ICONO_BIT[k];
                return (
                  <div key={k}>
                    {area(`sec-${k}`, <><I aria-hidden="true" />{APARTADOS[k].titulo}</>, sections[k] || "", (v) => { setSections((p) => ({ ...p, [k]: v })); quitarError("body"); }, 3, "Qué se hizo en este sistema (opcional)", { "aria-describedby": `bit-ayuda-${k}` })}
                    <p className="bit-ayuda" id={`bit-ayuda-${k}`}>{APARTADOS[k].ayuda}</p>
                  </div>
                );
              })}
            </>
          )}
          <div>
            {area("body", systems.length ? <>Texto general <i>(opcional)</i></> : "Qué se hizo", body, (v) => { setBody(v); quitarError("body"); }, systems.length ? 3 : 7,
              systems.length ? "Solo lo que no pertenece a ningún apartado" : "Redáctelo como lo leerá el cliente, sin fechas ni horas. Las líneas que empiezan con «- » salen como viñetas.", mal("body"))}
            {error("body")}
          </div>
          {area("tests", <>Pruebas realizadas <i>(opcional)</i></>, tests, setTests, 3, "Qué se probó")}
          {area("results", <>Resultados <i>(opcional)</i></>, results, setResults, 3, "Cómo quedó funcionando")}
        </section>

        <section aria-label="Fotos y pendientes">
          <h2 className="tit"><Images aria-hidden="true" />Fotos</h2>
          <div>
            <div className={`bit-soltar ${dragging ? "es-encima" : ""}`} onDragOver={(e) => { e.preventDefault(); setDragging(true); }} onDragLeave={() => setDragging(false)} onDrop={(e) => { e.preventDefault(); setDragging(false); if (!busy) addFiles(e.dataTransfer.files); }}>
              <p>Arrastre las fotos aquí</p>
              <button type="button" className="bot bot-suave" disabled={busy} onClick={() => fileInput.current?.click()}><Plus aria-hidden="true" />Elegir fotos</button>
              <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
            </div>
            <p className="bit-ayuda">{existingPhotos > 0 && `Ya tiene ${plural(existingPhotos, "foto", "fotos")}; se editan al abrirlas. `}Hasta {MAX_PHOTOS_PER_ENTRY} por {word}. Se reducen antes de subir (máx. 1600 px).</p>
          </div>
          {items.length > 0 && (
            <ul className="bit-nuevas">
              {items.map((it) => (
                <FotoNueva key={it.id} item={it} error={failures[it.id]} disabled={busy} systems={systems}
                  onChange={(patch) => setItems((prev) => prev.map((p) => (p.id === it.id ? { ...p, ...patch } : p)))} onRemove={() => setItems((prev) => prev.filter((p) => p.id !== it.id))} />
              ))}
            </ul>
          )}

          <div className="bit-apartado">
            <h3 className="tit"><Flag aria-hidden="true" />¿Faltó algo?</h3>
            <p className="bit-ayuda es-suelta">Los pendientes quedan ligados a este reporte y solo los ve el equipo.</p>
            {newPendings.length > 0 && (
              <ul className="bit-faltantes">
                {newPendings.map((np) => (
                  <li key={np.id}>
                    <span>{np.text}<small>{[ORIGINS[np.origin], np.assignee, np.dueDate && `para el ${formatShortDate(`${np.dueDate}T12:00:00Z`, false)}`].filter(Boolean).join(", ")}</small></span>
                    <button type="button" className="bot-ic es-rojo" disabled={busy} aria-label={`Quitar «${np.text}»`} title="Quitar" onClick={() => setNewPendings((prev) => prev.filter((x) => x.id !== np.id))}><Trash2 aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            )}
            <div className="bit-falta">
              <input ref={campoFalto} className="bit-campo es-todo" placeholder="Qué faltó" maxLength={1000} autoComplete="off" aria-label="Pendiente nuevo" value={draft.text} disabled={busy}
                onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addDraft(); } }} />
              <Elegir rotulo="Origen del pendiente" valor={draft.origin} disabled={busy} onCambiar={(origin) => setDraft((d) => ({ ...d, origin }))} opciones={Object.entries(ORIGINS).map(([k, v]) => [k, `Origen: ${v}`])} />
              <input className="bit-campo" placeholder="Responsable" maxLength={120} autoComplete="off" aria-label="Responsable" value={draft.assignee} disabled={busy} onChange={(e) => setDraft((d) => ({ ...d, assignee: e.target.value }))} />
              <input type="date" className="bit-campo" aria-label="Fecha límite" title="Fecha límite" value={draft.dueDate} disabled={busy} onChange={(e) => setDraft((d) => ({ ...d, dueDate: e.target.value }))} />
              <button type="button" className="bot bot-suave" disabled={busy || !draft.text.trim()} onClick={addDraft}><Plus aria-hidden="true" />Agregar a la lista</button>
            </div>
          </div>

          {openList.length > 0 && (
            <fieldset className="bit-apartado">
              <legend className="solo-lector">¿Este reporte resolvió algún pendiente abierto?</legend>
              <h3 className="tit" aria-hidden="true"><CheckCircle2 aria-hidden="true" />¿Resolvió algún pendiente?</h3>
              <ul className="bit-resueltos">
                {openList.map((p) => (
                  <li key={p.id}><label className="bit-marca"><input type="checkbox" checked={resolveIds.includes(p.id)} disabled={busy} onChange={(e) => setResolveIds((prev) => (e.target.checked ? [...prev, p.id] : prev.filter((x) => x !== p.id)))} /><span>{p.text}</span></label></li>
                ))}
              </ul>
            </fieldset>
          )}
        </section>

        <div className="bit-pie sobre-marino">
          <p role="status">
            {busy ? <>{progress?.step ? `${progress.step} ${progress.current || ""}` : "Guardando"}<small>No cierre esta página.</small></>
              : serverError ? <span className="es-error" role="alert">{serverError}</span>
                : Object.values(errors).some(Boolean) ? <span className="es-error">Falta completar lo marcado en rojo.</span>
                  : editing ? "Los cambios se ven en la bitácora y en el informe." : "Al guardar se suben las fotos una por una."}
          </p>
          <button type="button" className="bot bot-marino" disabled={busy} onClick={cancelar}>{savedEntryId ? "Cerrar" : "Cancelar"}</button>
          <button type="submit" className="bot bot-naranja bit-pdf" aria-busy={busy || undefined} style={{ "--parte": `${Math.round(parte * 100)}%` }}><span>{!busy ? accion : progress?.total ? `${progress.done} de ${progress.total}` : "Guardando..."}</span></button>
        </div>
      </form>
    </div>
  );
}
