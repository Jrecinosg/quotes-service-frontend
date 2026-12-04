import { useMemo, useState } from "react";
import { Download, ArrowLeft } from "lucide-react";
import { usePortal } from "../../components/portal/portalContext";
import SlideSeg from "../../components/portal/SlideSeg";
import ReporteCard from "../../components/portal/ReporteCard";
import { bloquesVisibles } from "../../utils/portalBitacora";
import PortalLightbox from "../../components/portal/PortalLightbox";
import { MESES, CORTO, FILTRO, cap, pad, normalizar, tieneApartado, textoDeBusqueda, fechaSinAnio, fechaLarga } from "../../utils/portalBitacora";
import { descargarReporte, descargarMes, descargarProyecto } from "../../utils/portalPdf";
import { todayGuatemala } from "../../utils/bitacora";

// BITÁCORA del cliente: solo ver y descargar. La empresa la decide el servidor con la sesión.
export default function PortalBitacora() {
  const { data, loading, error, reload } = usePortal();
  return (
    <section>
      <h1 className="pt-h1">Bitácora de <em>trabajos</em></h1>
      <p className="pt-sub">Todo lo realizado en su empresa. Solo consulta y descarga.</p>
      {loading && !data ? <div className="pt-card" style={{ marginTop: 22 }} role="status">Cargando la bitácora…</div>
        : error ? (
          <div className="pt-card pt-alert" style={{ marginTop: 22 }} role="alert">
            <p>{error}</p>
            <button type="button" className="pt-btn pt-ghost" style={{ marginTop: 12 }} onClick={reload}>Reintentar</button>
          </div>
        ) : data ? <Vista portal={data} /> : null}
    </section>
  );
}

function Vista({ portal }) {
  const { avisar } = usePortal();
  const { client, sistemas, conApartados, reports, proyectos, projects } = portal;
  const inicio = reports[0]?.day || todayGuatemala();
  const [tab, setTab] = useState("d");
  const [sys, setSys] = useState("");
  const [q, setQ] = useState("");
  const [y, setY] = useState(Number(inicio.slice(0, 4)));
  const [m, setM] = useState(Number(inicio.slice(5, 7)) - 1);
  const [months, setMonths] = useState(false);
  const [sel, setSel] = useState(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(null);
  const [progress, setProgress] = useState("");
  const [lb, setLb] = useState(null);
  const [abierto, setAbierto] = useState(null);

  const pool = useMemo(() => reports.filter((r) => tieneApartado(r, sys)), [reports, sys]);
  const dias = useMemo(() => new Set(pool.map((r) => r.day)), [pool]);
  const term = normalizar(q.trim());
  const prefijo = `${y}-${pad(m + 1)}`;
  const rows = useMemo(() => {
    if (term) return pool.filter((r) => textoDeBusqueda(r, sys).includes(term));
    if (sel) return pool.filter((r) => r.day === sel);
    return pool.filter((r) => r.day.startsWith(`${prefijo}-`));
  }, [pool, term, sel, prefijo, sys]);
  const delMes = pool.some((r) => r.day.startsWith(`${prefijo}-`));
  const solo = sys ? ` (solo ${CORTO[sys]})` : "";

  const conProgreso = ({ step, done, total }) => setProgress(total ? `${step} ${done}/${total}` : step);
  const ejecutar = async (clave, fn, ok = "Informe descargado") => {
    if (busy) return;
    setBusy(clave);
    try {
      const r = await fn();
      if (r && r.empty) avisar("No hay trabajos en ese período");
      else avisar(ok);
    } catch {
      avisar("No se pudo preparar el PDF. Inténtelo de nuevo.");
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  // Un día puede tener más de un reporte (p. ej. un diario y un soporte): se descarga uno por cada uno.
  const bajarDia = (day) => ejecutar(`dia-${day}`, async () => {
    const lista = pool.filter((r) => r.day === day);
    for (const r of lista) await descargarReporte(r, { soloApartado: sys || null }, conProgreso);
    return null;
  }, pool.filter((r) => r.day === day).length > 1 ? "Informes del día descargados" : "Informe descargado");

  const elegirDia = (day) => {
    setSel(day);
    setQ("");
    if (picking) {
      setPicking(false);
      bajarDia(day);
    }
  };
  const mover = (delta) => {
    if (months) { setY((v) => v + delta); return; }
    let nm = m + delta;
    let ny = y;
    if (nm < 0) { nm = 11; ny -= 1; }
    if (nm > 11) { nm = 0; ny += 1; }
    setM(nm); setY(ny); setSel(null);
  };
  const cambiarFiltro = (k) => { setSys(k); setSel(null); };

  const calendario = () => {
    if (months) {
      return (
        <div className="pt-grid is-months">
          {MESES.map((n, i) => {
            const has = pool.some((r) => r.day.startsWith(`${y}-${pad(i + 1)}-`));
            return has
              ? <button key={n} type="button" className={`pt-c ${i === m ? "is-sel" : ""}`} onClick={() => { setM(i); setSel(null); setMonths(false); setQ(""); }}>{cap(n).slice(0, 3)}</button>
              : <div key={n} className="pt-c">{cap(n).slice(0, 3)}</div>;
          })}
        </div>
      );
    }
    const first = (new Date(Date.UTC(y, m, 1)).getUTCDay() + 6) % 7;
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    const celdas = [];
    ["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].forEach((d) => celdas.push(<i key={`h${d}`}>{d}</i>));
    for (let i = 0; i < first; i += 1) celdas.push(<span key={`b${i}`} />);
    for (let d = 1; d <= last; d += 1) {
      const k = `${prefijo}-${pad(d)}`;
      celdas.push(dias.has(k)
        ? <button key={k} type="button" className={`pt-c ${sel === k ? "is-sel" : ""}`} onClick={() => elegirDia(k)} aria-label={`${fechaLarga(k)}: con reporte`} aria-pressed={sel === k}>{d}</button>
        : <div key={k} className="pt-c">{d}</div>);
    }
    return <div className="pt-grid">{celdas}</div>;
  };

  const etiquetaLista = term ? `Resultados en todos los meses (${rows.length})` : sel ? (rows.length > 1 ? `Reportes del día (${rows.length})` : "Reporte del día") : `Reportes de ${MESES[m]} (${rows.length})`;

  const diarios = (
    <div>
      <div className="pt-bar">
        {conApartados && (
          <SlideSeg className="is-scroll" label="Filtrar por apartado" value={sys} onChange={cambiarFiltro}
            options={[{ id: "", label: "Todo" }, ...sistemas.map((k) => ({ id: k, label: FILTRO[k] }))]} />
        )}
        <input className="pt-search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }}
          placeholder={conApartados ? "Buscar por palabra: marchamo, sirena…" : "Buscar por palabra: cámara, rack…"} aria-label="Buscar por palabra" />
      </div>
      <div className="pt-cols">
        <div className={`pt-card pt-cal ${picking ? "is-picking" : ""}`}>
          <div className="pt-ch">
            <button type="button" onClick={() => mover(-1)} aria-label={months ? "Año anterior" : "Mes anterior"}>‹</button>
            <button type="button" onClick={() => setMonths((v) => !v)} aria-label="Elegir mes y año">{months ? String(y) : `${cap(MESES[m])} ${y} ▾`}</button>
            <button type="button" onClick={() => mover(1)} aria-label={months ? "Año siguiente" : "Mes siguiente"}>›</button>
          </div>
          {calendario()}
          <p className="pt-legend"><span className="pt-dot" />Con reporte (se puede tocar)</p>
          <button type="button" className="pt-btn pt-pri" disabled={!delMes || !!busy} aria-busy={busy === "mes"}
            onClick={() => { setPicking(false); ejecutar("mes", () => descargarMes({ client, projects, month: prefijo, soloApartado: sys || null })); }}>
            <Download size={16} aria-hidden="true" /> Descargar {MESES[m]} {y}{solo}
          </button>
          <button type="button" className="pt-btn pt-ghost" disabled={!!busy || (!sel && !delMes)} aria-busy={!!sel && busy === `dia-${sel}`}
            onClick={() => {
              if (sel) { bajarDia(sel); return; }
              setPicking((v) => !v);
              setMonths(false);
            }}>
            <Download size={16} aria-hidden="true" /> {sel ? `Descargar el ${Number(sel.slice(8))} de ${MESES[Number(sel.slice(5, 7)) - 1]}${solo}` : "Descargar por día"}
          </button>
          {picking && <p className="pt-hint">Toque en el calendario el día en verde que desea descargar</p>}
          {busy && <p className="pt-progress" role="status" aria-live="polite">{progress || "Preparando el informe"} · no cierre la página</p>}
        </div>
        <div>
          <div className="pt-lh">
            <b>{etiquetaLista}</b>
            {(sel || term) && <button type="button" className="pt-btn pt-ghost" onClick={() => { setSel(null); setQ(""); }}>Ver todo el mes</button>}
          </div>
          {rows.length ? rows.map((r, i) => (
            <ReporteCard key={r.key} turno={rows.slice(0, i).reduce((n, x) => n + bloquesVisibles(x, sys).length, 0)} report={r} sys={sys} style={{ animationDelay: `${Math.min(i, 6) * 0.05}s` }}
              onPhoto={(photos, idx) => setLb({ photos, idx })}
              busy={busy === `r-${r.key}`}
              onDownload={() => ejecutar(`r-${r.key}`, () => descargarReporte(r, { soloApartado: sys || null }, conProgreso))} />
          )) : <div className="pt-card pt-day pt-empty">{reports.length ? "No hay reportes con ese filtro." : "Todavía no hay reportes registrados para su empresa."}</div>}
        </div>
      </div>
    </div>
  );

  const proyecto = abierto ? proyectos.find((p) => p.id === abierto) : null;
  const listaProyectos = (
    <div style={{ marginTop: 18 }}>
      {proyecto ? (
        <>
          <div className="pt-card pt-day">
            <div className="pt-dh">
              <div>
                <button type="button" className="pt-btn pt-ghost" onClick={() => setAbierto(null)}><ArrowLeft size={15} aria-hidden="true" /> Proyectos</button>
                <h2 style={{ marginTop: 12 }}>{proyecto.name}</h2>
                <span className="pt-chip">{proyecto.status === "TERMINADO" ? "✓ Terminado" : "● En curso"}</span>
                {proyecto.quotation?.number ? <span className="pt-chip">Cotización {proyecto.quotation.number}</span> : null}
              </div>
              <button type="button" className="pt-btn pt-pri" disabled={!!busy || !proyecto.dias.length} aria-busy={busy === `p-${proyecto.id}`}
                onClick={() => ejecutar(`p-${proyecto.id}`, () => descargarProyecto(proyecto, conProgreso))}>
                <Download size={16} aria-hidden="true" /> {proyecto.status === "TERMINADO" ? "Informe final" : "Informe de avance"}
              </button>
            </div>
          </div>
          {proyecto.avance.length ? proyecto.avance.map((r, i) => (
            <ReporteCard key={r.key} turno={i} report={r} plain onPhoto={(photos, idx) => setLb({ photos, idx })} />
          )) : <div className="pt-card pt-day pt-empty">Este proyecto aún no tiene avances registrados.</div>}
        </>
      ) : proyectos.length ? proyectos.map((p) => (
        <button key={p.id} type="button" className="pt-card pt-pr" onClick={() => setAbierto(p.id)}>
          <span className="pt-chip">{p.status === "TERMINADO" ? "✓ Terminado" : "● En curso"}</span>
          <h2>{p.name}</h2>
          <p className="pt-sub">
            {[p.quotation?.number ? `Cotización ${p.quotation.number}` : "", `${p.dias.length} ${p.dias.length === 1 ? "fecha trabajada" : "fechas trabajadas"}`, p.ultimo ? `última: ${fechaSinAnio(p.ultimo)}` : ""].filter(Boolean).join(" · ")}
          </p>
          <p className="pt-go">Ver avance →</p>
        </button>
      )) : <div className="pt-card pt-day pt-empty">No hay proyectos registrados para su empresa.</div>}
    </div>
  );

  return (
    <>
      {!conApartados && (
        <SlideSeg label="Tipo de reporte" value={tab} onChange={(k) => { setTab(k); setAbierto(null); }} style={{ maxWidth: 380, marginTop: 18 }}
          options={[{ id: "d", label: "Reportes diarios" }, { id: "p", label: "Proyectos" }]} />
      )}
      {tab === "p" && !conApartados ? listaProyectos : diarios}
      {lb && <PortalLightbox photos={lb.photos} startIndex={lb.idx} onClose={() => setLb(null)} />}
    </>
  );
}
