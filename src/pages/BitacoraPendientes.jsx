import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AlertTriangle, CalendarCheck, Check, ChevronLeft, FileText, LifeBuoy, Lock, Plus, Users } from "lucide-react";
import { Casilla, DatosPendiente } from "../components/BitacoraPendings";
import { AvisoFallo, BotonPdf, Elegir, LogoCliente } from "../components/BitacoraPiezas";
import { useAvisos } from "../components/plataforma/avisos";
import { preguntar } from "../components/plataforma/preguntar";
import { useAuth } from "../context/AuthContext";
import { bitacoraService } from "../services/bitacora.service";
import { ORIGINS, formatShortDate, groupPendings, isDone, isOverdue, toIsoDay } from "../utils/bitacora";
import { memoriaDe, pedirLogos } from "../utils/bitacoraMemoria";
import { downloadPendientesPdf, downloadPendientesTodosPdf } from "../utils/bitacoraPdfExport";
import { MESES, mayuscula, partes } from "../utils/bitacoraVista";
import { plural } from "../utils/vigencia";
import "./bitacora.css";
import "./bitacora-detalle.css";
import "./bitacora-pendientes.css";

const ESTADOS = [["abiertos", "Abiertos"], ["hechos", "Hechos"], ["todos", "Todos"]];
const PAGE_SIZE = 200; // pendientes por página en pantalla; "Ver más" trae la siguiente
const SOLO = "Solo los ve el equipo. Nunca salen en el informe al cliente.";
const VACIO = { text: "", origin: "CLIENTE", clientId: "", projectId: "", assignee: "", dueDate: "" };
const FALLO_PDF = ["No se pudo generar el PDF", "No se descargó nada. Revise su conexión e intente de nuevo."];

const nombreTrabajo = (p) => `${p.kind === "SOPORTE" ? "Soporte: " : p.kind === "DIARIO" ? `Diario ${formatShortDate(p.startDate)}: ` : ""}${p.name}`;

function Limite({ p }) {
  if (isDone(p)) return <div className="bit-limite es-nada">Hecho</div>;
  if (!p.dueDate) return <div className="bit-limite es-nada">Sin fecha límite</div>;
  const { dia, mes, semana } = partes(toIsoDay(p.dueDate));
  const vencido = isOverdue(p);
  return <div className={`bit-limite ${vencido ? "es-vencido" : ""}`}><b><span className="tit">{dia}</span> {MESES[mes].slice(0, 3)}</b>{vencido ? `Venció el ${semana.slice(0, 3)}` : mayuscula(semana)}</div>;
}

// Pendientes de todas las empresas: a la izquierda los clientes con lo que tienen abierto, a la derecha sus pendientes por proyecto,
// soporte o sueltos. PDF de un cliente, de todos o de los elegidos a mano (se conservan al cambiar filtros y al usar "Ver más").
export default function BitacoraPendientes() {
  const { user } = useAuth();
  const { avisar, fallo } = useAvisos();
  const [params, setParams] = useSearchParams();
  const [clients, setClients] = useState([]);
  const [logos, setLogos] = useState({});
  const [projects, setProjects] = useState([]); // los del cliente elegido (en el filtro o en el formulario)
  const [clientId, setClientId] = useState(params.get("cliente") || "");
  const [projectId, setProjectId] = useState(""); // "" todos | "none" sueltos | id
  const [status, setStatus] = useState("abiertos");
  const [origin, setOrigin] = useState("");
  const [abiertas, setAbiertas] = useState(null); // todo lo abierto: para las cuentas por cliente y para responder al instante
  const [pagina, setPagina] = useState({ items: [], total: 0, hasMore: false, de: "" }); // de: con qué filtros se pidió
  const [mal, setMal] = useState({}); // qué no se pudo traer: { lista (con qué filtros), cuentas, clientes, trabajos }
  const [intento, setIntento] = useState(0); // sube al reintentar clientes y trabajos
  const [loadingMore, setLoadingMore] = useState(false);
  const [selected, setSelected] = useState(() => new Map());
  const [reuniendo, setReuniendo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tocado, setTocado] = useState(null); // pendiente que se está marcando
  const [alta, setAlta] = useState(false);
  const [form, setForm] = useState(VACIO);
  const campo = useRef(null);

  const filtros = `${clientId}|${projectId}|${status}|${origin}`;
  const cargando = pagina.de !== filtros;
  const vigente = useRef(filtros);
  useEffect(() => { vigente.current = filtros; }, [filtros]);

  const anotarMal = useCallback((que, valor) => setMal((m) => ((m[que] || false) === valor ? m : { ...m, [que]: valor })), []);
  useEffect(() => {
    memoriaDe(user?.uid);
    let vivo = true;
    bitacoraService.getClients().then((l) => { if (vivo) { setClients(l); anotarMal("clientes", false); } }).catch((e) => { console.error(e); if (vivo) anotarMal("clientes", true); });
    pedirLogos().then((l) => { if (vivo) setLogos(l); });
    return () => { vivo = false; };
  }, [user?.uid, intento, anotarMal]);

  const formClient = clientId || form.clientId;
  useEffect(() => {
    if (!formClient) return undefined;
    let vivo = true;
    bitacoraService.getProjects({ clientId: formClient }).then((l) => { if (vivo) { setProjects(l); anotarMal("trabajos", false); } }).catch((e) => { console.error(e); if (vivo) anotarMal("trabajos", true); });
    return () => { vivo = false; anotarMal("trabajos", false); };
  }, [formClient, intento, anotarMal]);
  const trabajos = projects.filter((p) => String(p.client?.id ?? p.clientId) === String(formClient));

  const contar = useCallback(() => bitacoraService.getAllPendings({ status: "abiertos" }).then((l) => { setAbiertas(l); anotarMal("cuentas", false); return true; }, (e) => { console.error(e); anotarMal("cuentas", true); return false; }), [anotarMal]);
  // `keep`: recarga conservando lo ya mostrado (tras marcar un pendiente no se pierde el "Ver más"). Devuelve lo que trajo, o null si no pudo.
  const load = useCallback(async (keep = 0) => {
    try {
      const page = await bitacoraService.getPendings({ clientId, projectId, status, origin, limit: Math.min(1000, Math.max(PAGE_SIZE, keep)) });
      if (vigente.current !== filtros) return page.items; // ya se eligió otra cosa
      setPagina({ ...page, de: filtros });
      anotarMal("lista", false);
      return page.items;
    } catch (e) {
      console.error(e);
      if (vigente.current === filtros) anotarMal("lista", filtros);
      return null;
    }
  }, [clientId, projectId, status, origin, filtros, anotarMal]);
  useEffect(() => { Promise.resolve().then(contar); }, [contar]);
  useEffect(() => { Promise.resolve().then(() => load()); }, [load]);

  // Mientras llega lo que se eligió, lo abierto ya está en memoria: se muestra eso en el mismo instante.
  const provisional = cargando && status === "abiertos" && abiertas
    ? abiertas.filter((p) => (!clientId || String(p.clientId) === clientId) && (!projectId || (projectId === "none" ? !p.project : String(p.project?.id) === projectId)) && (!origin || p.origin === origin)) : null;
  const esperando = cargando && !provisional;
  const listaMal = mal.lista === filtros;
  const alDia = !cargando && !listaMal;
  const reintentar = () => {
    if (listaMal || cargando) load(pagina.items.length);
    if (mal.cuentas) contar();
    if (mal.clientes || mal.trabajos) setIntento((n) => n + 1);
  };
  const pendings = useMemo(() => provisional || (cargando ? [] : pagina.items), [provisional, cargando, pagina]);
  const total = provisional ? provisional.length : pagina.total;
  const hasMore = !cargando && pagina.hasMore;

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const page = await bitacoraService.getPendings({ clientId, projectId, status, origin, limit: PAGE_SIZE, offset: pendings.length });
      if (vigente.current === filtros) setPagina((p) => ({ ...page, items: [...p.items, ...page.items], de: filtros }));
    } catch (e) {
      console.error(e);
      fallo("No se pudieron cargar más pendientes", "Revise su conexión e intente de nuevo.");
    } finally {
      setLoadingMore(false);
    }
  };

  const nombres = useMemo(() => new Map(clients.map((c) => [String(c.id), c.name])), [clients]);
  const companyOf = useCallback((p) => nombres.get(String(p.clientId)) || p.client?.name || "Empresa", [nombres]);
  const grupos = useMemo(() => {
    const mapa = new Map();
    pendings.forEach((p) => {
      const key = String(p.clientId ?? clientId ?? "");
      if (!mapa.has(key)) mapa.set(key, []);
      mapa.get(key).push(p);
    });
    return [...mapa].map(([key, items]) => ({ key, name: nombres.get(key) || items[0].client?.name || "Cliente", items, grupos: groupPendings(items) })).sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [pendings, nombres, clientId]);

  const cuentas = useMemo(() => clients.map((c) => {
    const l = (abiertas || []).filter((p) => p.clientId === c.id);
    return { ...c, abiertos: l.length, vencidos: l.filter((p) => isOverdue(p)).length };
  }).sort((a, b) => a.name.localeCompare(b.name, "es")), [clients, abiertas]);
  const conAbiertos = cuentas.filter((c) => c.abiertos || String(c.id) === clientId);
  const sinAbiertos = cuentas.filter((c) => !c.abiertos && String(c.id) !== clientId);
  const vencidosTodos = (abiertas || []).filter((p) => isOverdue(p)).length;

  const elegirCliente = (v) => {
    setClientId(v);
    setProjectId("");
    setForm((f) => ({ ...f, clientId: "", projectId: "" }));
    setParams(v ? { cliente: v } : {}, { replace: true });
    if (window.scrollY > 200) window.scrollTo(0, 0);
  };

  /* ---------- elegidos para el PDF ---------- */
  const alternar = (p) => setSelected((prev) => { const m = new Map(prev); if (m.has(p.id)) m.delete(p.id); else m.set(p.id, p); return m; });
  const agregarVarios = (l) => setSelected((prev) => { const m = new Map(prev); l.forEach((p) => m.set(p.id, p)); return m; });
  const quitarVarios = (l) => setSelected((prev) => { const m = new Map(prev); l.forEach((p) => m.delete(p.id)); return m; });
  // "Elegir esta empresa": si hay más páginas sin cargar, trae TODAS las de esa empresa con los filtros actuales.
  const alternarEmpresa = async (c, estaban) => {
    if (estaban) { quitarVarios(c.items); return; }
    if (!hasMore) { agregarVarios(c.items); return; }
    setReuniendo(true);
    try {
      agregarVarios(await bitacoraService.getAllPendings({ clientId: c.key, projectId, status, origin }));
    } catch (e) {
      console.error(e);
      fallo("No se pudieron elegir todos", "No se cargaron todos los pendientes de la empresa. Intente de nuevo.");
    } finally {
      setReuniendo(false);
    }
  };

  const conAviso = async (generar) => {
    try { return await generar(); } catch (e) { console.error(e); fallo(...FALLO_PDF); return false; }
  };
  const bajarTodos = () => conAviso(async () => {
    const todos = await bitacoraService.getAllPendings({ status: "abiertos" });
    await downloadPendientesTodosPdf({ pendings: todos, companyName: companyOf });
    avisar(`PDF descargado: ${plural(todos.length, "pendiente", "pendientes")}`);
    return true;
  });
  const bajarCliente = () => conAviso(async () => {
    const trabajo = projectId === "none" ? "Pendientes sin proyecto" : trabajos.find((p) => String(p.id) === projectId)?.name || "";
    // El PDF trae TODAS las páginas de la lista filtrada (nunca sale incompleto aunque en pantalla haya "Ver más").
    const todos = hasMore || !alDia ? await bitacoraService.getAllPendings({ clientId, projectId, status, origin }) : pendings;
    await downloadPendientesPdf({ clientName: nombres.get(clientId), filterLabel: trabajo, pendings: todos, includeDone: status !== "abiertos" });
    avisar("Pendientes descargados");
    return true;
  });
  const bajarElegidos = () => conAviso(async () => {
    const enPantalla = new Map(alDia ? pendings.map((p) => [p.id, p]) : []);
    const ids = [...selected.keys()];
    let vigentes = enPantalla;
    // Si alguno elegido ya no está cargado en pantalla, se vuelve a pedir TODO al servidor (nunca se descarta en silencio).
    if (ids.some((id) => !enPantalla.has(id))) vigentes = new Map((await bitacoraService.getAllPendings({ status: "todos" })).map((p) => [p.id, p]));
    const elegidos = ids.filter((id) => vigentes.has(id)).map((id) => vigentes.get(id));
    const faltan = ids.filter((id) => !vigentes.has(id)).map((id) => selected.get(id));
    if (faltan.length) {
      const seguir = await preguntar({
        titulo: `${faltan.length} ${faltan.length === 1 ? "pendiente ya no existe" : "pendientes ya no existen"}`,
        contenido: <><p style={{ marginBottom: 12 }}>No se encontraron en el servidor (quizá se eliminaron):</p><ul className="bit-hallazgos">{faltan.slice(0, 8).map((p) => <li key={p.id}>{p.text}</li>)}</ul></>,
        si: elegidos.length ? "Generar sin ellos" : "Quitarlos",
      });
      if (!seguir) return false;
      if (!elegidos.length) { setSelected(new Map()); return false; }
    }
    await downloadPendientesTodosPdf({ pendings: elegidos, companyName: companyOf, selectionCount: elegidos.length });
    avisar(`PDF descargado: ${plural(elegidos.length, "elegido", "elegidos")}`);
    return true;
  });

  /* ---------- marcar y agregar ---------- */
  const hacer = async (accion, titulo, bien) => {
    setBusy(true);
    try {
      await accion();
      const [lista] = await Promise.all([load(pendings.length), contar()]);
      avisar(lista ? bien : "Se guardó, pero no se pudo actualizar esta pantalla");
      return true;
    } catch (e) {
      console.error(e);
      fallo(titulo, e.response?.data?.error || "Revise su conexión e intente de nuevo.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  // Sobre una lista que no está al día no se marca nada: primero se vuelve a traer.
  const marcar = async (p) => {
    setTocado(p.id);
    try {
      if (!alDia) {
        const lista = await load(pendings.length);
        if (!lista) { fallo("No se puede cambiar por ahora", "No se pudo traer lo último del servidor y lo que se ve puede haber cambiado. Revise su conexión e intente de nuevo."); return; }
        const ahora = lista.find((x) => x.id === p.id);
        if (!ahora || isDone(ahora) !== isDone(p)) { avisar("Ese pendiente ya había cambiado: la lista quedó al día"); return; }
      }
      await (isDone(p)
        ? hacer(() => bitacoraService.updatePending(p.id, { done: false }), "No se pudo reabrir el pendiente", "Pendiente abierto de nuevo")
        : hacer(() => bitacoraService.resolvePending(p.id), "No se pudo marcar el pendiente", "Pendiente marcado como hecho"));
    } finally {
      setTocado(null);
    }
  };
  const agregar = async (e) => {
    e.preventDefault();
    if (!formClient || !form.text.trim() || busy) return;
    const bien = await hacer(() => bitacoraService.createPendingV2({
      clientId: Number(formClient),
      projectId: form.projectId ? Number(form.projectId) : null,
      origin: form.origin,
      text: form.text.trim(),
      ...(form.assignee.trim() ? { assignee: form.assignee.trim() } : {}),
      ...(form.dueDate ? { dueDate: form.dueDate } : {}),
    }), "No se pudo agregar el pendiente", "Pendiente agregado");
    if (bien) { setForm((f) => ({ ...f, text: "", assignee: "", dueDate: "" })); campo.current?.focus({ preventScroll: true }); }
  };
  const abrirAlta = () => {
    setAlta((v) => !v);
    if (!alta) requestAnimationFrame(() => { window.scrollTo(0, 0); campo.current?.focus({ preventScroll: true }); });
  };
  const poner = (c) => setForm((f) => ({ ...f, ...c }));

  const renglonCliente = (v, icono, nombre, abiertos, vencidos) => (
    <li key={v || "todos"}>
      <button type="button" className="bit-cliente" aria-pressed={clientId === v} onClick={() => elegirCliente(v)}>
        {icono}<span><b>{nombre}</b>{abiertas && <small>{abiertos ? plural(abiertos, "abierto", "abiertos") : "Sin abiertos"}{vencidos > 0 && <em>{plural(vencidos, "vencido", "vencidos")}</em>}</small>}</span>
      </button>
    </li>
  );

  return (
    <div className="pantalla bit bit-uno">
      <header className="bit-encabezado">
        <Link className="bit-atras" to="/app/bitacora" aria-label="Volver a la Bitácora" title="Volver a la Bitácora"><ChevronLeft aria-hidden="true" /></Link>
        <h1 className="tit">Pendientes</h1>
        <BotonPdf className="bot-linea" bajar={bajarTodos}>Descargar todos (PDF)</BotonPdf>
        <button type="button" className="bot bot-naranja" aria-expanded={alta} onClick={abrirAlta}><Plus aria-hidden="true" />Nuevo pendiente</button>
      </header>
      <div className="bit-pendientes">
        <nav className="bit-clientes" aria-label="Clientes">
          <ul>
            {renglonCliente("", <Users aria-hidden="true" />, "Todos los clientes", abiertas?.length, vencidosTodos)}
            {conAbiertos.map((c) => renglonCliente(String(c.id), <LogoCliente nombre={c.name} logo={logos[c.id]} />, c.name, c.abiertos, c.vencidos))}
          </ul>
          {abiertas && sinAbiertos.length > 0 && <Elegir rotulo="Otro cliente, sin pendientes abiertos" valor="" onCambiar={elegirCliente} opciones={[["", "Otro cliente"], ...sinAbiertos.map((c) => [c.id, c.name])]} />}
          <p className="bit-solo"><Lock aria-hidden="true" />{SOLO}</p>
        </nav>

        <div className="bit-pendientes-zona">
          <div className="bit-filtros">
            <Elegir className="es-clientes" rotulo="Cliente" valor={clientId} onCambiar={elegirCliente} opciones={[["", `Todos los clientes${abiertas ? ` (${plural(abiertas.length, "abierto", "abiertos")})` : ""}`], ...cuentas.map((c) => [c.id, `${c.name}${c.abiertos ? ` (${c.abiertos})` : ""}`])]} />
            <div className="bit-subrayados" role="group" aria-label="Estado">{ESTADOS.map(([k, nombre]) => <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{nombre}</button>)}</div>
            {clientId && <Elegir rotulo="Proyecto, soporte o sueltos" valor={projectId} onCambiar={setProjectId} opciones={[["", "Todos sus trabajos"], ["none", "Sueltos (sin proyecto)"], ...trabajos.map((p) => [p.id, nombreTrabajo(p)])]} />}
            <Elegir rotulo="Origen" valor={origin} onCambiar={setOrigin} opciones={[["", "Cualquier origen"], ...Object.entries(ORIGINS)]} />
            {pendings.length > 0 && <button type="button" className="bit-enlace" onClick={() => agregarVarios(pendings)}>Elegir todo lo visible para PDF</button>}
          </div>

          {alta && (
            <form className="bit-alta es-general" onSubmit={agregar}>
              <input ref={campo} className="bit-campo" placeholder="Qué falta hacer" aria-label="Nuevo pendiente" maxLength={1000} autoComplete="off" value={form.text} onChange={(e) => poner({ text: e.target.value })} />
              <div className="bit-alta-mas">
                {!clientId && <Elegir className="es-medio" rotulo="Cliente" valor={form.clientId} onCambiar={(v) => poner({ clientId: v, projectId: "" })} opciones={[["", "Elija el cliente"], ...clients.map((c) => [c.id, c.name])]} />}
                <Elegir className="es-medio" rotulo="Proyecto o soporte (opcional)" valor={form.projectId} disabled={!formClient} onCambiar={(v) => poner({ projectId: v })} opciones={[["", formClient ? "Sin proyecto (del cliente)" : "Elija primero el cliente"], ...trabajos.map((p) => [p.id, nombreTrabajo(p)])]} />
                <Elegir className={clientId ? "es-medio" : ""} rotulo="Origen del pendiente" valor={form.origin} onCambiar={(v) => poner({ origin: v })} opciones={Object.entries(ORIGINS).map(([k, v]) => [k, `Origen: ${v}`])} />
                <input className={`bit-campo ${clientId ? "es-medio" : ""}`} placeholder="Responsable" aria-label="Responsable" maxLength={120} autoComplete="off" value={form.assignee} onChange={(e) => poner({ assignee: e.target.value })} />
                <input className={`bit-campo ${clientId ? "es-medio" : ""}`} type="date" aria-label="Fecha límite" title="Fecha límite" value={form.dueDate} onChange={(e) => poner({ dueDate: e.target.value })} />
                <button type="submit" className="bot bot-azul" disabled={busy || !formClient || !form.text.trim()}><Plus aria-hidden="true" />Agregar pendiente</button>
              </div>
            </form>
          )}

          {listaMal && esperando ? (
            <section className="bit-hoja bit-nada" role="alert"><AlertTriangle aria-hidden="true" /><h2 className="tit">No se pudieron cargar los pendientes</h2><p>Revise su conexión. Todo sigue guardado.</p>
              <button type="button" className="bot bot-azul" onClick={() => { anotarMal("lista", false); reintentar(); }}>Reintentar</button></section>
          ) : esperando ? (
            <div className="bit-pendientes-zona" aria-busy="true" aria-label="Cargando pendientes">
              {[60, 48].map((w) => <section key={w} className="bit-grupo-c"><header><i className="hueso" style={{ width: 64, height: 48 }} /><div><i className="hueso" style={{ width: `${w}%`, height: 20 }} /></div></header><div className="bit-grupo-p" style={{ paddingBottom: 26 }}>{[80, 44, 70, 38].map((a) => <i key={a} className="hueso" style={{ width: `${a}%`, height: 14, marginTop: 12 }} />)}</div></section>)}
            </div>
          ) : !pendings.length ? (
            <section className="bit-hoja bit-nada"><Check aria-hidden="true" /><b className="tit">No hay pendientes con estos filtros</b><p>Agregue uno con «Nuevo pendiente» o cambie el filtro.</p></section>
          ) : (
            <>
              {grupos.map((c) => {
                const todos = c.items.every((p) => selected.has(p.id));
                const vencidos = c.items.filter((p) => isOverdue(p)).length;
                return (
                  <section key={c.key} className="bit-grupo-c" aria-label={c.name}>
                    <header>
                      <LogoCliente nombre={c.name} logo={logos[c.key]} />
                      <div><h2 className="tit">{c.name}</h2><p>{plural(c.items.length, "pendiente", "pendientes")}{vencidos > 0 && <em>{plural(vencidos, "vencido", "vencidos")}</em>}</p></div>
                      <button type="button" className={`bot ${todos ? "bot-azul" : "bot-linea"}`} aria-pressed={todos} disabled={reuniendo} aria-label={`Elegir esta empresa para el PDF: ${c.name}`} onClick={() => alternarEmpresa(c, todos)}>{todos ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}{reuniendo ? "Reuniendo..." : "Elegir esta empresa"}</button>
                      {clientId && <BotonPdf className="bot-linea" bajar={bajarCliente} title="PDF de este cliente con los filtros de arriba">PDF del cliente</BotonPdf>}
                    </header>
                    {c.grupos.map((g) => (
                      <div key={g.key} className="bit-grupo-p">
                        <header>
                          <div>
                            <h3>{g.kind === "SUELTOS" ? "Pendientes del cliente, sin proyecto" : g.pendings[0].project.name}</h3>
                            {(g.kind === "SOPORTE" || g.kind === "DIARIO" || g.quotationNumber) && (
                              <div className="bit-meta">
                                {g.kind === "SOPORTE" && <span><LifeBuoy aria-hidden="true" />Soporte mensual</span>}
                                {g.kind === "DIARIO" && <span><CalendarCheck aria-hidden="true" />Reporte diario{g.pendings[0].project.startDate && `, ${formatShortDate(g.pendings[0].project.startDate)}`}</span>}
                                {g.quotationNumber && <span><FileText aria-hidden="true" />{g.quotationNumber}</span>}
                              </div>
                            )}
                          </div>
                          {g.kind !== "SUELTOS" && <Link className="bit-enlace" to={`/app/bitacora/${g.key}`} aria-label={`Abrir ${g.title}`}>Abrir</Link>}
                        </header>
                        <ul>
                          {g.pendings.map((p) => {
                            const elegido = selected.has(p.id);
                            return (
                              <li key={p.id} className={isDone(p) ? "es-hecho" : ""}>
                                <Casilla p={p} ocupado={busy || tocado !== null} tocada={tocado === p.id} onTocar={marcar} />
                                <Limite p={p} />
                                <div className="bit-que"><p>{p.text}</p><DatosPendiente p={p} sinFecha /></div>
                                <button type="button" className="bit-al-pdf" aria-pressed={elegido} aria-label={`Incluir «${p.text}» en el PDF`} title="Incluir en el PDF" onClick={() => alternar(p)}>{elegido ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}PDF</button>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    ))}
                  </section>
                );
              })}
              <div className="bit-cuantos"><p role="status">Mostrando {pendings.length} de {total}</p>{hasMore && <button type="button" className="bot bot-linea" disabled={loadingMore} onClick={loadMore}>{loadingMore ? "Cargando..." : `Ver más (${total - pendings.length} restantes)`}</button>}</div>
            </>
          )}
          <p className="bit-solo es-abajo"><Lock aria-hidden="true" />{SOLO}</p>

          <div className="bit-fallos">
            {(mal.cuentas || mal.clientes || mal.trabajos || (listaMal && !esperando)) && <AvisoFallo onReintentar={reintentar}>{listaMal ? "No se pudo actualizar: puede haber cambios que no se ven." : mal.trabajos ? "No cargaron los proyectos y soportes de este cliente." : "No se pudo actualizar la cuenta de pendientes por cliente."}</AvisoFallo>}
            {selected.size > 0 && (
              <div className="bit-pie sobre-marino" role="region" aria-label="Selección para el PDF">
                <p role="status">{plural(selected.size, "elegido", "elegidos")} para el PDF<small>Se conservan al cambiar de filtro</small></p>
                <button type="button" className="bot bot-marino" onClick={() => setSelected(new Map())}>Limpiar</button>
                <BotonPdf className="bot-blanco" bajar={bajarElegidos}>Descargar elegidos (PDF)</BotonPdf>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
