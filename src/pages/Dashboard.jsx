import { createElement, useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClipboardList, Plus, ShieldCheck, Users } from "lucide-react";
import { quotationService } from "../services/quotation.service";
import { requestService } from "../services/request.service";
import { dashboardService } from "../services/dashboard.service";
import { formatCurrency, formatQuotationId } from "../utils/formatters";
import { fechaCorta, plural, vigenciaDe } from "../utils/vigencia";
import { useAuth } from "../context/AuthContext";
import Torres from "../components/dashboard/Torres";
import "./dashboard.css";

const ULTIMAS = 7;
const pedirCifras = () => dashboardService.getStats();
const pedirCotizaciones = () => quotationService.getAll(1, ULTIMAS, "", "recent").then((r) => r.data || []);
const pedirTiempos = () => requestService.getStats().then((r) => r.performance || []);

// Cada bloque carga por su cuenta: si uno falla, los demás se muestran igual y solo ese se reintenta.
// datos: null mientras carga o si falló.
function useBloque(pedir) {
  const [r, setR] = useState({ datos: null, error: false });
  const [vuelta, setVuelta] = useState(0);
  useEffect(() => {
    let vivo = true;
    pedir()
      .then((datos) => { if (vivo) setR({ datos, error: false }); })
      .catch((err) => { console.error("Error cargando un bloque del Dashboard:", err); if (vivo) setR({ datos: null, error: true }); });
    return () => { vivo = false; };
  }, [pedir, vuelta]);
  const reintentar = useCallback(() => { setR({ datos: null, error: false }); setVuelta((v) => v + 1); }, []);
  return { ...r, reintentar };
}

const CIFRAS = [
  { clave: "quotations", nombre: "Cotizaciones", a: "/app/quotations" },
  { clave: "clients", nombre: "Clientes", a: "/app/clients" },
  { clave: "requests", nombre: "Solicitudes", a: "/app/requests" },
  { clave: "warranties", nombre: "Garantías", a: "/app/warranties" },
];
const ACCESOS_RAPIDOS = [
  { nombre: "Clientes", a: "/app/clients", icono: Users },
  { nombre: "Solicitudes", a: "/app/requests", icono: ClipboardList },
  { nombre: "Garantías", a: "/app/warranties", icono: ShieldCheck },
];

const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const fechaLarga = () => mayuscula(new Date().toLocaleDateString("es-GT", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).replace(",", ""));
// "2026-09" -> "Sep"; con año solo si no es el actual
const nombreMes = (clave) => {
  const [anio, mes] = clave.split("-").map(Number);
  const nombre = mayuscula(new Date(anio, mes - 1, 1).toLocaleDateString("es-GT", { month: "short" }).slice(0, 3));
  return anio === new Date().getFullYear() ? nombre : `${nombre} ${anio}`;
};

function Semana({ cotizaciones, clientes }) {
  if (!cotizaciones && !clientes) return <>En los últimos 7 días no hubo cotizaciones ni clientes nuevos.</>;
  return (
    <>
      En los últimos 7 días {cotizaciones === 1 ? "salió" : "salieron"} <b>{plural(cotizaciones, "cotización", "cotizaciones")}</b> y{" "}
      {clientes === 1 ? "entró" : "entraron"} <b>{plural(clientes, "cliente nuevo", "clientes nuevos")}</b>.
    </>
  );
}

const Falla = ({ children, onReintentar }) => (
  <div className="das-falla" role="alert"><p>{children}</p><button type="button" className="bot bot-suave" onClick={onReintentar}>Reintentar</button></div>
);

function Cotizacion({ q }) {
  const v = vigenciaDe(q);
  return (
    <li>
      <Link to={`/app/quotations/${q.id}`} className={`das-fila vig-${v.estado}`}>
        <span className="das-cliente"><b>{q.client?.name || "Sin nombre"}</b><small>{q.projectReference || fechaCorta(q.createdAt)}</small></span>
        <span className="das-folio">{formatQuotationId(q.correlativo)}</span>
        <span className="das-total">{formatCurrency(q.total)}</span>
        <span className="vig-texto das-vigencia">{v.estado === "sinfecha" ? "Sin fecha" : v.texto}</span>
      </Link>
    </li>
  );
}

function Tiempos({ meses }) {
  const mayor = Math.max(...meses.map((m) => m.avgHours), 0);
  return (
    <ul className="das-meses">
      {meses.map((m) => (
        <li key={m.month}>
          <span>{nombreMes(m.month)}</span>
          <span className="das-barra" aria-hidden="true"><i style={{ width: `${mayor ? Math.max(2, (m.avgHours / mayor) * 100) : 0}%` }} /></span>
          <span><b>{m.avgHours.toLocaleString("en-US")} h</b><small>{plural(m.count, "finalizada", "finalizadas")}</small></span>
        </li>
      ))}
    </ul>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const cifras = useBloque(pedirCifras);
  const ultimas = useBloque(pedirCotizaciones);
  const tiempos = useBloque(pedirTiempos);

  const nombre = user?.name?.trim().split(/\s+/)[0];
  const semana = cifras.datos?.last7Days?.quotations.map((q, i) => ({ fecha: q.date, cotizaciones: q.count, clientes: cifras.datos.last7Days.clients[i]?.count ?? 0 }));
  const suma = (campo) => semana.reduce((s, d) => s + d[campo], 0);

  return (
    <div className="pantalla das">
      <section className="das-semana sobre-marino entra">
        <div className="das-saludo">
          <p className="das-hoy">{fechaLarga()}</p>
          <h1 className="tit">{nombre ? `Hola, ${nombre}` : "Resumen general"}</h1>
          <p className="das-resumen" role="status">
            {semana ? <Semana cotizaciones={suma("cotizaciones")} clientes={suma("clientes")} /> : cifras.error ? "No se pudo cargar el movimiento de la semana." : <><span className="solo-lector">Cargando</span><i className="hueso" /><i className="hueso" /></>}
          </p>
          <div className="das-botones">
            <Link to="/app/quotations/new" className="bot bot-naranja"><Plus aria-hidden="true" />Nueva cotización</Link>
            {cifras.error && <button type="button" className="bot bot-marino" onClick={cifras.reintentar}>Reintentar</button>}
          </div>
        </div>
        <Torres dias={semana} />
      </section>

      <nav className="das-cifras entra" style={{ "--i": 1 }} aria-label="Totales">
        {CIFRAS.map(({ clave, nombre: titulo, a }) => {
          const c = cifras.datos?.[clave];
          return (
            <Link key={clave} to={a}>
              <span>{titulo}</span>
              <b className="tit">{c ? c.total.toLocaleString("en-US") : cifras.datos || cifras.error ? "---" : <i className="hueso" />}</b>
              <small>{c ? `${c.thisMonth} este mes, ${c.lastMonth} el anterior` : "\u00a0"}</small>
            </Link>
          );
        })}
      </nav>

      <div className="das-dos">
        <section className="das-panel entra" style={{ "--i": 2 }}>
          <header><div><h2 className="tit">Últimas cotizaciones</h2><p>Las más recientes del equipo</p></div><Link to="/app/quotations" className="das-todas">Ver todas</Link></header>
          {ultimas.error ? <Falla onReintentar={ultimas.reintentar}>No se pudieron cargar las cotizaciones.</Falla>
            : ultimas.datos?.length === 0 ? <p className="das-nada">Todavía no hay cotizaciones registradas.</p>
            : (
              <>
                <p className="das-titulos" aria-hidden="true"><span>Cliente</span><span>Número</span><span>Total</span><span>Vigencia</span></p>
                <ul className="das-lista" aria-busy={!ultimas.datos}>
                  {ultimas.datos ? ultimas.datos.map((q) => <Cotizacion key={q.id} q={q} />)
                    : Array.from({ length: ULTIMAS }, (_, i) => <li key={i} className="das-fila es-espera"><i className="hueso" style={{ width: `${62 - i * 5}%` }} /></li>)}
                </ul>
              </>
            )}
        </section>

        <aside className="das-panel entra" style={{ "--i": 3 }}>
          <header><div><h2 className="tit">Tiempo para finalizar una solicitud</h2><p>Horas promedio por mes</p></div></header>
          {tiempos.error ? <Falla onReintentar={tiempos.reintentar}>No se pudieron cargar los tiempos.</Falla>
            : tiempos.datos?.length === 0 ? <p className="das-nada">Todavía no hay solicitudes finalizadas para medir el tiempo.</p>
            : tiempos.datos ? <Tiempos meses={tiempos.datos} />
            : <ul className="das-meses" aria-busy="true">{[0, 1, 2, 3, 4, 5].map((i) => <li key={i}><i className="hueso" /><i className="hueso" /><i className="hueso" /></li>)}</ul>}
          <nav className="das-accesos" aria-label="Accesos rápidos">
            {ACCESOS_RAPIDOS.map((x) => <Link key={x.a} to={x.a} className="bot bot-suave">{createElement(x.icono, { "aria-hidden": true })}{x.nombre}</Link>)}
          </nav>
        </aside>
      </div>
    </div>
  );
}
