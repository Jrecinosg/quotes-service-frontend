import { useCallback, useMemo, useState } from "react";
import { Download, ArrowLeft, BookOpen, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import BitacoraPhoto from "../../components/BitacoraPhoto";
import Franja, { LogoEmpresa } from "../../components/portal/Franja";
import { usePortal } from "../../components/portal/portalContext";
import SlideSeg from "../../components/portal/SlideSeg";
import ReporteCard from "../../components/portal/ReporteCard";
import { bloquesVisibles } from "../../utils/portalBitacora";
import PortalLightbox from "../../components/portal/PortalLightbox";
import { MESES, CORTO, FILTRO, cap, pad, normalizar, tieneApartado, textoDeBusqueda, fechaSinAnio, fechaLarga } from "../../utils/portalBitacora";
import { descargarReporte, descargarMes, descargarProyecto } from "../../utils/portalPdf";
import { fotoPortal } from "../../utils/portalFotos";
import { todayGuatemala } from "../../utils/bitacora";

// La foto del encabezado es la primera del reporte más reciente que tenga fotos.
const fotoDePortada = (portal) => [...portal.reports, ...portal.proyectos.flatMap((p) => p.avance)].flatMap((r) => r.blocks).find((b) => b.photos.length)?.photos[0].id;

// BITÁCORA del cliente: solo ver y descargar. La empresa la decide el servidor con la sesión.
export default function PortalBitacora() {
  const { data, loading, error, reload, logo, empresa } = usePortal();
  const portada = useMemo(() => data && fotoDePortada(data), [data]);
  return (
    <section>
      <Franja titulo="Bitácora de trabajos" texto="Todo lo realizado en su empresa. Solo consulta y descarga." antes={<LogoEmpresa logo={logo} nombre={empresa} />}
        lado={portada ? <BitacoraPhoto photoId={portada} alt="" eager fetcher={fotoPortal} className="w-full h-full" /> : <span className={`pt-cubo es-azul ${loading ? "es-espera" : ""}`} aria-hidden="true"><BookOpen /></span>} />
      {loading && !data ? <Cargando />
        : error ? (
          <div className="pt-card pt-aviso" role="alert">
            <p>{error}</p>
            <button type="button" className="bot bot-azul" onClick={reload}>Reintentar</button>
          </div>
        ) : data ? <Vista portal={data} /> : null}
    </section>
  );
}

function Cargando() {
  return (
    <div className="pt-card pt-espera" role="status">
      <p>Cargando la bitácora…</p>
      <i className="hueso" style={{ width: "46%", height: 18 }} /><i className="hueso" style={{ width: "92%" }} /><i className="hueso" style={{ width: "70%" }} />
    </div>
  );
}

function Vista({ portal }) {
  const { avisar, logo } = usePortal();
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
    for (const r of lista) await descargarReporte(r, { soloApartado: sys || null, logo }, conProgreso);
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

  const ampliar = (photos, idx) => setLb({ photos, idx });
  const cerrarVisor = useCallback(() => setLb(null), []);

  const calendario = () => {
    if (months) {
      return (
        <div className="pt-grid is-months">
          {MESES.map((n, i) => {
            const has = pool.some((r) => r.day.startsWith(`${y}-${pad(i + 1)}-`));
            return has
              ? <button key={n} type="button" className="pt-c" aria-pressed={i === m} onClick={() => { setM(i); setSel(null); setMonths(false); setQ(""); }}>{cap(n).slice(0, 3)}</button>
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
        ? <button key={k} type="button" className="pt-c" onClick={() => elegirDia(k)} aria-label={`${fechaLarga(k)}: con reporte`} aria-pressed={sel === k}>{d}</button>
        : <div key={k} className="pt-c">{d}</div>);
    }
    return <div className="pt-grid">{celdas}</div>;
  };

  const etiquetaLista = term ? `Resultados en todos los meses (${rows.length})` : sel ? (rows.length > 1 ? `Reportes del día (${rows.length})` : "Reporte del día") : `Reportes de ${MESES[m]} (${rows.length})`;

  const diarios = (
    <div>
      <div className="pt-bar">
        {conApartados && (
          <SlideSeg className="es-filtro" label="Filtrar por apartado" value={sys} onChange={cambiarFiltro}
            options={[{ id: "", label: "Todo" }, ...sistemas.map((k) => ({ id: k, label: FILTRO[k] }))]} />
        )}
        <input className="pt-search" type="search" value={q} onChange={(e) => { setQ(e.target.value); setSel(null); }}
          placeholder={conApartados ? "Buscar por palabra: marchamo, sirena…" : "Buscar por palabra: cámara, rack…"} aria-label="Buscar por palabra" />
      </div>
      <div className="pt-cols">
        <div className={`pt-card pt-cal ${picking ? "is-picking" : ""}`}>
          <div className="pt-ch">
            <button type="button" onClick={() => mover(-1)} aria-label={months ? "Año anterior" : "Mes anterior"}><ChevronLeft aria-hidden="true" /></button>
            <button type="button" className="tit" onClick={() => setMonths((v) => !v)} aria-label="Elegir mes y año" aria-expanded={months}>{months ? String(y) : `${cap(MESES[m])} ${y}`}<ChevronDown aria-hidden="true" /></button>
            <button type="button" onClick={() => mover(1)} aria-label={months ? "Año siguiente" : "Mes siguiente"}><ChevronRight aria-hidden="true" /></button>
          </div>
          {calendario()}
          <p className="pt-legend">Con reporte (se puede tocar)</p>
          <button type="button" className="bot bot-azul" disabled={!delMes || !!busy} aria-busy={busy === "mes"}
            onClick={() => { setPicking(false); ejecutar("mes", () => descargarMes({ client, projects, month: prefijo, soloApartado: sys || null, logo })); }}>
            <Download aria-hidden="true" /> Descargar {MESES[m]} {y}{solo}
          </button>
          <button type="button" className="bot bot-suave" disabled={!!busy || (!sel && !delMes)} aria-busy={!!sel && busy === `dia-${sel}`}
            onClick={() => {
              if (sel) { bajarDia(sel); return; }
              setPicking((v) => !v);
              setMonths(false);
            }}>
            <Download aria-hidden="true" /> {sel ? `Descargar el ${Number(sel.slice(8))} de ${MESES[Number(sel.slice(5, 7)) - 1]}${solo}` : "Descargar por día"}
          </button>
          {picking && <p className="pt-hint">Toque en el calendario el día en verde que desea descargar</p>}
          {busy && <p className="pt-progress" role="status" aria-live="polite">{progress || "Preparando el informe"} · no cierre la página</p>}
        </div>
        <div className="pt-lista">
          <div className="pt-lh">
            <b>{etiquetaLista}</b>
            {(sel || term) && <button type="button" className="bot bot-suave" onClick={() => { setSel(null); setQ(""); }}>Ver todo el mes</button>}
          </div>
          {rows.length ? rows.map((r, i) => (
            <ReporteCard key={r.key} turno={rows.slice(0, i).reduce((n, x) => n + bloquesVisibles(x, sys).length, 0)} report={r} sys={sys} style={{ "--i": Math.min(i, 6) }}
              onPhoto={ampliar}
              busy={busy === `r-${r.key}`}
              onDownload={() => ejecutar(`r-${r.key}`, () => descargarReporte(r, { soloApartado: sys || null, logo }, conProgreso))} />
          )) : <div className="pt-card pt-day pt-empty">{reports.length ? "No hay reportes con ese filtro." : "Todavía no hay reportes registrados para su empresa."}</div>}
        </div>
      </div>
    </div>
  );

  const proyecto = abierto ? proyectos.find((p) => p.id === abierto) : null;
  const listaProyectos = (
    <div className="pt-proyectos">
      {proyecto ? (
        <>
          <div className="pt-card pt-day">
            <div className="pt-dh">
              <div className="pt-dt">
                <button type="button" className="bot bot-suave" onClick={() => setAbierto(null)}><ArrowLeft aria-hidden="true" /> Proyectos</button>
                <h2 className="tit">{proyecto.name}</h2>
                <span className={`pt-chip ${proyecto.status === "TERMINADO" ? "es-listo" : ""}`}>{proyecto.status === "TERMINADO" ? "✓ Terminado" : "● En curso"}</span>
                {proyecto.quotation?.number ? <span className="pt-chip">Cotización {proyecto.quotation.number}</span> : null}
              </div>
              <button type="button" className="bot bot-azul" disabled={!!busy || !proyecto.dias.length} aria-busy={busy === `p-${proyecto.id}`}
                onClick={() => ejecutar(`p-${proyecto.id}`, () => descargarProyecto(proyecto, conProgreso, { logo }))}>
                <Download aria-hidden="true" /> {proyecto.status === "TERMINADO" ? "Informe final" : "Informe de avance"}
              </button>
            </div>
          </div>
          {proyecto.avance.length ? proyecto.avance.map((r, i) => (
            <ReporteCard key={r.key} turno={i} report={r} plain onPhoto={ampliar} />
          )) : <div className="pt-card pt-day pt-empty">Este proyecto aún no tiene avances registrados.</div>}
        </>
      ) : proyectos.length ? proyectos.map((p) => (
        <button key={p.id} type="button" className="pt-card pt-pr" onClick={() => setAbierto(p.id)}>
          <span className={`pt-chip ${p.status === "TERMINADO" ? "es-listo" : ""}`}>{p.status === "TERMINADO" ? "✓ Terminado" : "● En curso"}</span>
          <h2 className="tit">{p.name}</h2>
          <p className="pt-meta">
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
        <SlideSeg label="Tipo de reporte" value={tab} onChange={(k) => { setTab(k); setAbierto(null); }} className="es-pestanas"
          options={[{ id: "d", label: "Reportes diarios" }, { id: "p", label: "Proyectos" }]} />
      )}
      {tab === "p" && !conApartados ? listaProyectos : diarios}
      {lb && <PortalLightbox photos={lb.photos} startIndex={lb.idx} onClose={cerrarVisor} />}
    </>
  );
}
