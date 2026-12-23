import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { Activity, ChevronDown, ChevronLeft, ChevronRight, Download, LogIn, MessageSquarePlus, RotateCcw } from "lucide-react";
import { activityService } from "../services/activity.service";
import { clientService } from "../services/client.service";
import "./actividad.css";

// REGISTRO INTERNO DE ACTIVIDAD del portal del cliente. Solo ADMIN (ruta con AdminRoute + el servidor responde 403 a cualquier otro rol).
// Solo lectura: no hay botones para editar ni borrar (el servidor tampoco tiene esas rutas).
const TIPOS = {
  INGRESO: { uno: "Ingreso", varios: "Ingresos", icono: LogIn },
  DESCARGA: { uno: "Descarga", varios: "Descargas", icono: Download },
  SOLICITUD: { uno: "Solicitud", varios: "Solicitudes", icono: MessageSquarePlus },
};
const FILTROS_VACIOS = { desde: "", hasta: "", clientId: "", tipo: "" };

// Fecha y hora en Guatemala, sin depender de la zona del equipo de quien mira.
const formato = (opciones) => { const f = new Intl.DateTimeFormat("es-GT", { timeZone: "America/Guatemala", ...opciones }); return (x) => f.format(new Date(x)); };
const hora = formato({ hour: "2-digit", minute: "2-digit", hour12: true });
const semana = formato({ weekday: "long" });
const numero = formato({ day: "numeric" });
const mes = formato({ month: "long", year: "numeric" });
const calendario = formato({ day: "2-digit", month: "2-digit", year: "numeric" });
const DIA = 864e5; // Guatemala no cambia de horario: un día siempre son 24 horas

// Seguidos y del mismo día: mismo panel; seguidos y de la misma persona: misma visita. El orden del servidor no cambia.
const porDias = (eventos) => {
  const dias = [];
  for (const e of eventos) {
    const clave = calendario(e.createdAt);
    let dia = dias[dias.length - 1];
    if (dia?.clave !== clave) dias.push(dia = { clave, fecha: e.createdAt, visitas: [] });
    let visita = dia.visitas[dia.visitas.length - 1];
    if (!visita || visita.email !== e.email || visita.empresa !== e.clientName) dia.visitas.push(visita = { email: e.email, empresa: e.clientName, eventos: [] });
    visita.eventos.push(e);
  }
  return dias;
};

function Visita({ email, empresa, eventos }) {
  const arroba = Math.max(0, String(email).indexOf("@"));
  return (
    <div className="act-visita">
      <div>
        <h3 className={empresa ? undefined : "es-falta"}>{empresa || "Sin empresa"}</h3>
        {email && <p>{email.slice(0, arroba)}<wbr />{email.slice(arroba)}</p>}
      </div>
      <ul className="act-eventos">
        {eventos.map((e) => {
          const tipo = TIPOS[e.type] ? e.type : "INGRESO";
          return (
            <li key={e.id} className={`act-${tipo}`}>
              <i className="act-punto">{createElement(TIPOS[tipo].icono, { "aria-hidden": true })}</i>
              <div className="act-hora"><time dateTime={e.createdAt}>{hora(e.createdAt)}</time><span>{TIPOS[tipo].uno}</span></div>
              <div className="act-que"><p>{e.detail}</p>{e.projectName && <small>{e.projectName}</small>}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Dia({ dia, i }) {
  const { clave, fecha, visitas } = dia;
  const [ahora] = useState(() => Date.now());
  const esHoy = clave === calendario(ahora);
  const antes = esHoy ? "Hoy, " : clave === calendario(ahora - DIA) ? "Ayer, " : "";
  const nombre = semana(fecha);
  return (
    <section className={`act-dia entra ${esHoy ? "es-hoy" : ""}`} style={{ "--i": Math.min(i, 4) + 1 }}>
      <header>
        <span className="act-hoja tit" aria-hidden="true">{numero(fecha)}</span>
        <div>
          <h2 className="tit">{antes ? antes + nombre : nombre[0].toUpperCase() + nombre.slice(1)}</h2>
          <p>{numero(fecha)} de {mes(fecha)}</p>
        </div>
      </header>
      {visitas.map((v) => <Visita key={v.eventos[0].id} {...v} />)}
    </section>
  );
}

const Hueso = ({ w, h }) => <i className="hueso" style={{ width: w, height: h }} />;
const Espera = () => [2, 3].map((n) => (
  <section key={n} className="act-dia" aria-hidden="true">
    <header><Hueso w={58} h={58} /><Hueso w="28%" h={20} /></header>
    {Array.from({ length: n }, (_, k) => <div key={k} className="act-visita"><div><Hueso w="82%" h={16} /><br /><Hueso w="64%" h={12} /></div><div><Hueso w="90%" h={16} /><br /><Hueso w="56%" h={12} /></div></div>)}
  </section>
));

const Aviso = ({ titulo, children, ...resto }) => <div className="act-aviso entra" {...resto}><h2 className="tit">{titulo}</h2>{children}</div>;

export default function AdminActividad() {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [page, setPage] = useState(1);
  const [intento, setIntento] = useState(0);
  const [clients, setClients] = useState([]);
  const [abierto, setAbierto] = useState(false); // en celular los filtros se despliegan
  // Respuesta de la última consulta, marcada con los filtros que la pidieron. Mientras llega la nueva se ve la anterior, atenuada.
  const [res, setRes] = useState({ clave: null, data: null, error: null }); // error: { sinMigrar, texto }
  const clave = JSON.stringify({ ...filtros, page, intento });
  const loading = res.clave !== clave;
  const { data } = res;
  const error = loading ? null : res.error;
  const zonas = useRef(null);

  useEffect(() => {
    clientService.getAll().then(setClients).catch(() => {});
  }, []);

  useEffect(() => {
    let vivo = true;
    activityService.list({ ...filtros, page })
      .then((d) => { if (vivo) setRes({ clave, data: d, error: null }); })
      .catch((err) => {
        if (!vivo) return;
        const r = err?.response;
        setRes({
          clave,
          data: null,
          error: {
            sinMigrar: r?.status === 503 && r?.data?.code === "REGISTRO_SIN_MIGRAR",
            texto: r?.data?.error || "Revise su conexión e intente de nuevo.",
          },
        });
      });
    return () => { vivo = false; };
  }, [filtros, page, clave]);

  // Al cambiar de filtro o de página se vuelve al inicio del registro.
  const pedir = (nuevos, pagina = 1) => {
    setFiltros(nuevos);
    setPage(pagina);
    if (zonas.current?.getBoundingClientRect().top < 0) zonas.current.scrollIntoView();
  };
  const cambiar = (campo, valor) => pedir({ ...filtros, [campo]: valor });
  const puestos = Object.values(filtros).filter(Boolean).length;
  const quitarFiltros = () => pedir(FILTROS_VACIOS);

  const dias = useMemo(() => porDias(data?.items || []), [data]);
  const total = data?.total || 0;
  const hastaN = total ? Math.min(data.page * data.pageSize, total) : 0;
  const rango = total > 0 && <><b>{(data.page - 1) * data.pageSize + 1} a {hastaN}</b> de {total} {total === 1 ? "evento" : "eventos"}</>;

  let registro;
  if (error) {
    registro = error.sinMigrar ? (
      <Aviso titulo="El registro todavía no está activado"><p>Falta preparar la base de datos para guardar la actividad (un paso que autoriza el dueño del sistema). Mientras tanto el portal funciona normal, pero no se anota nada.</p></Aviso>
    ) : (
      <Aviso titulo="No se pudo cargar el registro" role="alert"><p>{error.texto}</p><button type="button" className="bot bot-azul" onClick={() => setIntento((n) => n + 1)}>Reintentar</button></Aviso>
    );
  } else if (!data) registro = <Espera />;
  else if (!total) {
    registro = puestos ? (
      <Aviso titulo="No hay eventos con estos filtros"><p>Pruebe con otras fechas, otra empresa u otro tipo.</p><button type="button" className="bot bot-linea" onClick={quitarFiltros}>Quitar filtros</button></Aviso>
    ) : <Aviso titulo="Todavía no hay actividad"><p>Aquí aparecerá cada ingreso, descarga y solicitud de los clientes en el portal.</p></Aviso>;
  } else {
    registro = (
      <>
        {dias.map((d, i) => <Dia key={d.clave} dia={d} i={i} />)}
        {total > data.pageSize && (
          <nav className="act-paginas" aria-label="Páginas">
            <span className="act-rango">{rango}</span>
            <button type="button" className="bot bot-linea" disabled={loading || page <= 1} onClick={() => pedir(filtros, page - 1)}><ChevronLeft aria-hidden="true" />Anterior</button>
            <button type="button" className="bot bot-linea" disabled={loading || hastaN >= total} onClick={() => pedir(filtros, page + 1)}>Siguiente<ChevronRight aria-hidden="true" /></button>
          </nav>
        )}
      </>
    );
  }

  return (
    <div className="pantalla act">
      <header className="act-cab entra">
        <h1 className="tit">Actividad del portal</h1>
        <p className="act-rango" role="status">{!error && rango}</p>
      </header>
      <div className="act-zonas" ref={zonas}>
        <aside className={`act-filtros entra ${abierto ? "es-abierto" : ""}`} style={{ "--i": 1 }} aria-label="Filtros">
          <button type="button" className="bot bot-linea act-abre" aria-expanded={abierto} onClick={() => setAbierto((v) => !v)}>{puestos ? `Filtros (${puestos})` : "Filtrar"}<ChevronDown aria-hidden="true" /></button>
          <div className="act-tipos" role="group" aria-label="Tipo de evento">
            <button type="button" aria-pressed={!filtros.tipo} onClick={() => cambiar("tipo", "")}><Activity aria-hidden="true" />Todo</button>
            {Object.entries(TIPOS).map(([tipo, { varios, icono }]) => (
              <button key={tipo} type="button" className={`act-${tipo}`} aria-pressed={filtros.tipo === tipo} onClick={() => cambiar("tipo", tipo)}>{createElement(icono, { "aria-hidden": true })}{varios}</button>
            ))}
          </div>
          <div className="act-campo">
            <label htmlFor="act-cliente">Empresa</label>
            <span>
              <select id="act-cliente" value={filtros.clientId} onChange={(e) => cambiar("clientId", e.target.value)}>
                <option value="">Todas</option>
                {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <ChevronDown aria-hidden="true" />
            </span>
          </div>
          <div className="act-campo"><label htmlFor="act-desde">Desde</label><input id="act-desde" type="date" value={filtros.desde} max={filtros.hasta || undefined} onChange={(e) => cambiar("desde", e.target.value)} /></div>
          <div className="act-campo"><label htmlFor="act-hasta">Hasta</label><input id="act-hasta" type="date" value={filtros.hasta} min={filtros.desde || undefined} onChange={(e) => cambiar("hasta", e.target.value)} /></div>
          <button type="button" className="bot bot-linea" disabled={!puestos} onClick={quitarFiltros}><RotateCcw aria-hidden="true" />Quitar filtros</button>
        </aside>
        <div className={`act-registro ${loading && data ? "se-actualiza" : ""}`} aria-busy={loading}>{registro}</div>
      </div>
    </div>
  );
}
