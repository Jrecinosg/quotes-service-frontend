import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Download, Plus, Search, BookOpen, AlertCircle, AlertTriangle, X, ListChecks } from "lucide-react";
import Swal from "sweetalert2";
import { downloadInformeMensualPdf } from "../utils/bitacoraPdfExport";
import { bitacoraService } from "../services/bitacora.service";
import { StatusChip, TypeChip, KindChip, QuotationChip, StaleChip, ApartadoChip } from "../components/BitacoraChips";
import { APARTADOS, ORDEN_APARTADOS } from "../config/informes";
import BitacoraProjectModal from "../components/BitacoraProjectModal";
import BitacoraEntryModal from "../components/BitacoraEntryModal";
import { displayStatus, formatRange, formatShortDate, isDaily, isStale, isSupport, projectCounts, quotationNumber, todayGuatemala } from "../utils/bitacora";

const FILTERS = [
  { key: "ALL", label: "Todos" },
  { key: "EN_CURSO", label: "En curso" },
  { key: "CON_PENDIENTES", label: "Con pendientes" },
  { key: "TERMINADO", label: "Cerrados" },
];

const KINDS = [
  { key: "ALL", label: "Todo" },
  { key: "DIARIO", label: "Diarios" },
  { key: "PROYECTO", label: "Proyectos" },
  { key: "SOPORTE", label: "Soportes" },
];

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

function ProjectCard({ project }) {
  // El servidor guarda EN_CURSO/TERMINADO; "Con pendientes" se deriva de counts.openPendings.
  const counts = projectCounts(project);
  return (
    <Link
      to={`/app/bitacora/${project.id}`}
      className="card card-hover block p-5 min-h-[112px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00c2ff]"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-ink font-semibold text-base line-clamp-2">{project.name}</h3>
        <StatusChip status={displayStatus(project)} />
      </div>
      <div className="flex flex-wrap items-center gap-2 mt-3">
        <KindChip kind={project.kind} />
        {!isSupport(project) && !isDaily(project) && <TypeChip type={project.type} />}
        <QuotationChip number={quotationNumber(project)} />
        {isStale(project) && <StaleChip />}
        {(project.systems || []).map((k) => <ApartadoChip key={k} system={k} />)}
      </div>
      <div className="mt-2">
        <span className="text-[13px] text-ink-muted tabular-nums">{isSupport(project) ? `Desde ${formatShortDate(project.startDate)}` : formatRange(project.startDate, project.endDate)}</span>
      </div>
      {counts.known && (
        <p className="mt-3 pt-3 border-t border-line text-xs text-ink-muted tabular-nums">
          {plural(counts.photos, "foto", "fotos")} · {plural(counts.openPendings, "pendiente abierto", "pendientes abiertos")}
          {counts.overduePendings > 0 && <span className="text-bad font-semibold"> · {plural(counts.overduePendings, "vencido", "vencidos")}</span>}
        </p>
      )}
    </Link>
  );
}

export default function Bitacora() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [filter, setFilter] = useState("ALL");
  const [kindFilter, setKindFilter] = useState("ALL");
  const [clientId, setClientId] = useState("");
  const [search, setSearch] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [system, setSystem] = useState(""); // apartado (solo clientes con apartados): filtra la lista y el reporte mensual
  const [modalOpen, setModalOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const [month, setMonth] = useState(() => todayGuatemala().slice(0, 7));
  const [monthly, setMonthly] = useState(null); // texto del avance mientras se genera

  const downloadMonthly = async () => {
    setMonthly("Preparando…");
    try {
      const mine = projects.filter((p) => String(p.client?.id) === clientId);
      const res = await downloadInformeMensualPdf(
        { client: mine[0]?.client, projectIds: mine.map((p) => p.id), month, system: system || null },
        ({ step, done, total }) => setMonthly(`${step} ${done}/${total}`),
      );
      if (res.empty) await Swal.fire({ icon: "info", title: "Sin trabajos en ese mes", text: system ? "Ese cliente no tiene trabajos de ese apartado en el mes elegido." : "Ese cliente no tiene reportes en el mes elegido." });
      else if (res.firmaMissing) await Swal.fire({ icon: "warning", title: "PDF sin la imagen de la firma", text: "La firma aún no está cargada en el servidor: el reporte salió con la línea de firma vacía." });
    } catch (err) {
      console.error(err);
      await Swal.fire({ icon: "error", title: "No se pudo generar el informe", text: "Revisa tu conexión e inténtalo de nuevo." });
    } finally {
      setMonthly(null);
    }
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setProjects(await bitacoraService.getProjects());
    } catch (err) {
      console.error(err);
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const clients = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => p.client && map.set(p.client.id, p.client));
    return [...map.values()].map((c) => ({ id: c.id, name: c.name, systems: c.systems || [] })).sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [projects]);

  const clientSystems = ORDEN_APARTADOS.filter((k) => clients.find((c) => String(c.id) === clientId)?.systems.includes(k));
  const overdueProjects = useMemo(() => projects.filter((p) => projectCounts(p).overduePendings > 0).length, [projects]);

  const groups = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = projects.filter((p) => {
      if (overdueOnly && projectCounts(p).overduePendings === 0) return false;
      if (filter === "CON_PENDIENTES") { if (projectCounts(p).openPendings === 0) return false; }
      else if (filter === "TERMINADO") { if (p.status !== "TERMINADO") return false; }
      else if (filter !== "ALL" && p.status !== filter) return false;
      if (kindFilter !== "ALL" && (p.kind || "PROYECTO") !== kindFilter) return false;
      if (clientId && String(p.client?.id) !== clientId) return false;
      if (system && !(p.systems || []).includes(system)) return false;
      if (term && !`${p.name} ${p.client?.name || ""} ${quotationNumber(p)}`.toLowerCase().includes(term)) return false;
      return true;
    });
    const byClient = new Map();
    filtered.forEach((p) => {
      const key = p.client?.id ?? 0;
      if (!byClient.has(key)) byClient.set(key, { name: p.client?.name || "Sin cliente", items: [] });
      byClient.get(key).items.push(p);
    });
    // Dentro de cada cliente: abiertos primero y, entre iguales, la actividad más reciente arriba (el soporte activo sube).
    const activity = (p) => new Date(p.lastActivityAt || p.startDate || 0).getTime() || 0;
    byClient.forEach((g) => g.items.sort((a, b) => (a.status === "EN_CURSO" ? 0 : 1) - (b.status === "EN_CURSO" ? 0 : 1) || activity(b) - activity(a)));
    return [...byClient.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [projects, filter, kindFilter, clientId, search, overdueOnly, system]);

  return (
    <div className="max-w-6xl mx-auto pb-10">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="title-xl">Bitácora de <span className="serif-accent">proyectos</span></h1>
          <p className="text-ink-muted text-sm">Reportes diarios, proyectos y soportes por cliente: qué se hizo y qué falta</p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2">
          <Link to="/app/bitacora/pendientes" className="btn btn-secondary px-4 py-2 flex items-center justify-center gap-2"><ListChecks size={18} /> Pendientes por cliente</Link>
          <button type="button" className="btn btn-secondary px-4 py-2 flex items-center justify-center gap-2" onClick={() => setModalOpen(true)}>
            <Plus size={18} /> Nuevo proyecto o soporte
          </button>
          <button type="button" className="btn btn-primary px-4 py-2 flex items-center justify-center gap-2" onClick={() => setReportOpen(true)}>
            <Plus size={20} /> Nuevo reporte diario
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-3 mb-8">
        <div className="relative flex-1 min-w-[260px]">
          <Search className="absolute left-3 top-3 text-ink-muted w-5 h-5" aria-hidden="true" />
          <input type="search" className="field w-full pl-10 pr-4 h-11" placeholder="Buscar proyecto, cotización o cliente…" aria-label="Buscar proyecto, cotización o cliente" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="field h-11 w-full sm:w-60" aria-label="Filtrar por cliente" value={clientId} onChange={(e) => { setClientId(e.target.value); setSystem(""); }}>
          <option value="">Todos los clientes</option>
          {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <div className="seg self-start" role="group" aria-label="Filtrar por tipo">
          {KINDS.map((f) => (
            <button key={f.key} type="button" className="seg-item" aria-pressed={kindFilter === f.key} onClick={() => setKindFilter(f.key)}>{f.label}</button>
          ))}
        </div>
        {clientSystems.length > 0 && (
          <div className="seg self-start" role="group" aria-label="Filtrar por apartado">
            <button type="button" className="seg-item" aria-pressed={system === ""} onClick={() => setSystem("")}>Todos los apartados</button>
            {clientSystems.map((k) => (
              <button key={k} type="button" className="seg-item" aria-pressed={system === k} onClick={() => setSystem(k)}>{APARTADOS[k].corto}</button>
            ))}
          </div>
        )}
        <div className="seg self-start" role="group" aria-label="Filtrar por estado">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className="seg-item" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>
      </div>

      {clientId && (
        <div className="card flex flex-wrap items-center gap-3 mb-6 px-4 py-3">
          <label htmlFor="bit-month" className="text-sm font-semibold text-ink">Reporte mensual del cliente</label>
          <input id="bit-month" type="month" className="field h-11" value={month} onChange={(e) => setMonth(e.target.value)} />
          {clientSystems.length > 0 && (
            <select className="field h-11 w-full sm:w-auto" aria-label="Apartado del reporte mensual" value={system} onChange={(e) => setSystem(e.target.value)}>
              <option value="">Todos los apartados</option>
              {clientSystems.map((k) => <option key={k} value={k}>{APARTADOS[k].titulo}</option>)}
            </select>
          )}
          <button type="button" className="btn btn-secondary px-4 py-2 flex items-center gap-2" onClick={downloadMonthly} disabled={!month || !!monthly} aria-busy={!!monthly}>
            <Download size={16} /> {monthly || "Descargar PDF del mes"}
          </button>
        </div>
      )}

      {!loading && !error && overdueProjects > 0 && (
        <div className="flex flex-wrap items-center gap-3 mb-6 rounded-2xl px-4 py-3" style={{ background: "linear-gradient(rgb(var(--c-warn) / .12), rgb(var(--c-warn) / .12)), rgb(var(--c-surface))" }} role="status">
          <AlertTriangle size={16} aria-hidden="true" style={{ color: "rgb(var(--c-warn))" }} />
          <span className="text-sm font-semibold" style={{ color: "rgb(var(--c-warn))" }}>
            {overdueProjects === 1 ? "1 registro con pendientes vencidos" : `${overdueProjects} registros con pendientes vencidos`}
          </span>
          <button type="button" className="text-sm text-ink underline underline-offset-2 hover:no-underline min-h-[32px] flex items-center gap-1" aria-pressed={overdueOnly} onClick={() => setOverdueOnly((v) => !v)}>
            {overdueOnly ? <><X size={14} aria-hidden="true" /> Quitar filtro</> : "Ver solo esos"}
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" aria-busy="true" aria-label="Cargando bitácora">
          {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-[112px] rounded-2xl" />)}
        </div>
      ) : error ? (
        <div className="card p-10 text-center">
          <AlertCircle className="mx-auto mb-2 text-bad" size={32} />
          <p className="text-ink font-semibold">No se pudo cargar la bitácora</p>
          <button type="button" className="btn btn-primary px-4 py-2 mt-4" onClick={load}>Reintentar</button>
        </div>
      ) : projects.length === 0 ? (
        <div className="card p-12 text-center">
          <BookOpen className="mx-auto mb-3 text-ink-muted" size={36} />
          <p className="text-ink font-medium">Aún no hay registros</p>
          <p className="text-sm text-ink-muted mt-1">Crea el primero cuando regreses de una visita.</p>
          <button type="button" className="btn btn-primary px-4 py-2 mt-4" onClick={() => setReportOpen(true)}>Nuevo reporte diario</button>
        </div>
      ) : groups.length === 0 ? (
        <p className="text-center text-ink-muted py-14">Ningún registro coincide con ese filtro.</p>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.name} aria-label={g.name}>
              <div className="flex items-baseline gap-3 mb-3">
                <h2 className="text-ink font-semibold text-base">{g.name}</h2>
                <span className="text-xs text-ink-muted">{g.items.length} {g.items.length === 1 ? "registro" : "registros"}</span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {g.items.map((p) => <ProjectCard key={p.id} project={p} />)}
              </div>
            </section>
          ))}
        </div>
      )}

      {reportOpen && <BitacoraEntryModal
        defaultClientId={clientId}
        onClose={() => setReportOpen(false)}
        onSaved={(id) => { setReportOpen(false); navigate(`/app/bitacora/${id}`); }}
      />}

      {modalOpen && <BitacoraProjectModal
        isOpen
        defaultClientId={clientId}
        onClose={() => setModalOpen(false)}
        onCreated={(created) => { setModalOpen(false); navigate(`/app/bitacora/${created.id}`); }}
      />}
    </div>
  );
}
