import { memo, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BookOpen, CalendarDays, Camera, ChevronDown, ChevronLeft, ChevronRight, Clock, FileText, Flag, MoonStar, Search } from "lucide-react";
import { BotonPdf, FotoReducida, LogoCliente } from "./BitacoraPiezas";
import Marca from "./plataforma/Marca";
import { useAvisos } from "./plataforma/avisos";
import { APARTADOS } from "../config/informes";
import { STALE_DAYS, formatRange, formatShortDate, isDaily, isStale, isSupport, quotationNumber, toIsoDay, todayGuatemala } from "../utils/bitacora";
import { bajarRegistro } from "../utils/bitacoraDescargas";
import { ICONO_BIT } from "../utils/bitacoraIconos";
import { MESES, conEstado, diaLargo, estadosPara, fotosDe, mayuscula, nombreMes, partes, pestanasDe, porMes, primeros, rotuloDe } from "../utils/bitacoraVista";
import { ordenarReducidas } from "../utils/bitacoraMemoria";
import { usePedirReducidas } from "../utils/usePedirReducidas";
import { plural } from "../utils/vigencia";

/* ---------- la foto del trabajo, recortada con la arista del cubo del logo ---------- */
function Corte({ empresa, logo, cinta }) {
  const caja = useRef(null);
  const id = empresa.items.find((p) => p.portadaId)?.portadaId;
  usePedirReducidas(caja, "portada", id ? [id] : [], cinta);
  return (
    <>
      {cinta && <><span className="bit-corte es-naranja" /><span className="bit-corte es-azul" /></>}
      <span ref={caja} className={`bit-corte ${id ? "" : logo ? "es-logo" : "es-iniciales"}`} aria-hidden="true">
        {id ? <FotoReducida tam="portada" id={id} /> : <LogoCliente nombre={empresa.name} logo={logo} />}
      </span>
    </>
  );
}

const Pendientes = ({ abiertos, vencidos }) => abiertos > 0 && (
  <span className={`bit-pend ${vencidos ? "es-vencido" : ""}`}><Flag aria-hidden="true" />{plural(abiertos, "pendiente", "pendientes")}{vencidos > 0 && `, ${plural(vencidos, "vencido", "vencidos")}`}</span>
);

/* ---------- un registro ---------- */
// Cuántas fotos caben por renglón según el ancho de la lista (los mismos cortes que @container lista en bitacora.css).
function useCuantasFotos(ref) {
  const [cuantas, setCuantas] = useState(1);
  useLayoutEffect(() => {
    const medir = () => { const w = ref.current.clientWidth; setCuantas(w >= 1100 || w <= 600 ? 3 : 1); };
    medir();
    const ojo = new ResizeObserver(medir);
    ojo.observe(ref.current);
    return () => ojo.disconnect();
  }, [ref]);
  return cuantas;
}

// porTexto: salió en la búsqueda por algo escrito dentro del registro que aquí no se ve.
export const Renglon = memo(function Renglon({ p, system = "", empresa = "", busca = "", cuantas = 1, porTexto = false }) {
  const avisos = useAvisos();
  const caja = useRef(null);
  const { titulo, texto } = rotuloDe(p, system);
  const { total: n, miniaturas } = fotosDe(p, system);
  const fotos = miniaturas.slice(0, cuantas);
  usePedirReducidas(caja, "mini", fotos);
  const cuando = partes(p.dia);
  const diario = isDaily(p);
  const cerrado = p.status === "TERMINADO";
  const baja = diario ? "PDF" : cerrado ? "informe final" : "informe de avance";
  const vacio = p.resumen === ""; // el servidor lo manda vacío solo si ninguna jornada tiene texto
  return (
    <li className="bit-renglon" ref={caja}>
      <div className="bit-fecha"><span className="solo-lector">{mayuscula(diaLargo(p.dia))}</span><b className="tit" aria-hidden="true">{cuando.dia}</b><i aria-hidden="true">{busca !== "" || empresa ? MESES[cuando.mes].slice(0, 3) : cuando.semana.slice(0, 3)}</i></div>
      <div className="bit-tira" aria-hidden="true">
        {n > 0 ? fotos.map((id, i) => <span key={id} className="bit-mini"><FotoReducida tam="mini" id={id} />{i === 0 && <b>{plural(n, "foto", "fotos")}</b>}</span>) : <span className="bit-mini es-vacia"><Camera />Sin fotos</span>}
      </div>
      <div className="bit-texto">
        <h3><Link to={`/app/bitacora/${p.id}`}><Marca texto={titulo} busca={busca} /></Link></h3>
        {texto ? <p>{texto}</p> : !diario && p.diasTrabajados > 0 && <p>{plural(p.diasTrabajados, "fecha trabajada", "fechas trabajadas")}, última: {diaLargo(toIsoDay(p.ultimaJornada))}</p>}
        <div className="bit-datos">
          {porTexto && <span><Search aria-hidden="true" />Aparece dentro del registro</span>}
          {empresa && <span><Marca texto={empresa} busca={busca} /></span>}
          {(p.systems || []).map((k) => { const I = ICONO_BIT[k]; return <span key={k}><I aria-hidden="true" />{APARTADOS[k]?.corto || k}</span>; })}
          {!diario && <span><Clock aria-hidden="true" />{cerrado ? "Terminado" : "En curso"}, {isSupport(p) ? `soporte desde el ${formatShortDate(p.startDate)}` : `${p.type === "VARIOS_DIAS" ? "" : "1 día, "}${formatRange(p.startDate, p.endDate)}`}</span>}
          {quotationNumber(p) && <span><FileText aria-hidden="true" /><Marca texto={quotationNumber(p)} busca={busca} /></span>}
          {isStale(p) && <span title={`Sin actividad desde hace ${STALE_DAYS} días o más`}><MoonStar aria-hidden="true" />Sin movimiento</span>}
          <Pendientes abiertos={p.abiertos} vencidos={p.vencidos} />
        </div>
      </div>
      <BotonPdf bajar={(f) => bajarRegistro(p, avisos, f)} disabled={vacio} aria-label={`Descargar ${baja}: ${titulo}`} title={vacio ? "Aún no tiene texto para el informe" : `Descargar ${baja}`}>Descargar</BotonPdf>
    </li>
  );
});

/* ---------- calendario: los días con trabajo son hexágonos ---------- */
function Calendario({ mes, dia, dias, onMes, onDia }) {
  const [meses, setMeses] = useState(false);
  const [anio, m] = mes.split("-").map(Number);
  const hoy = todayGuatemala();
  const conTrabajo = new Set(dias);
  const clave = (a, i) => `${a}-${String(i).padStart(2, "0")}`;
  const mover = (n) => {
    if (meses) { onMes(clave(anio + n, m)); return; }
    const f = new Date(Date.UTC(anio, m - 1 + n, 1));
    onMes(clave(f.getUTCFullYear(), f.getUTCMonth() + 1));
  };
  const antes = (new Date(Date.UTC(anio, m - 1, 1)).getUTCDay() + 6) % 7;
  const total = new Date(Date.UTC(anio, m, 0)).getUTCDate();
  return (
    <>
      <div className="bit-cal-cab">
        <button type="button" aria-label={meses ? "Año anterior" : "Mes anterior"} onClick={() => mover(-1)}><ChevronLeft aria-hidden="true" /></button>
        <button type="button" className="bit-cal-mes tit" aria-label={`${meses ? anio : nombreMes(mes)}: elegir mes y año`} aria-expanded={meses} onClick={() => setMeses((v) => !v)}>{meses ? anio : nombreMes(mes)}<ChevronDown aria-hidden="true" /></button>
        <button type="button" aria-label={meses ? "Año siguiente" : "Mes siguiente"} onClick={() => mover(1)}><ChevronRight aria-hidden="true" /></button>
      </div>
      {meses ? (
        <div className="bit-cal es-meses">
          {MESES.map((nombre, i) => {
            const k = clave(anio, i + 1);
            const hay = dias.some((d) => d.startsWith(k));
            return <button key={k} type="button" className={hay ? "hay" : ""} aria-pressed={k === mes} aria-label={`${nombre} de ${anio}${hay ? ": con trabajos" : ""}`} onClick={() => { onMes(k); setMeses(false); }}>{mayuscula(nombre.slice(0, 3))}</button>;
          })}
        </div>
      ) : (
        <div className="bit-cal">
          {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((d) => <i key={d} aria-hidden="true">{d}</i>)}
          {Array.from({ length: antes }, (_, i) => <span key={`a${i}`} />)}
          {Array.from({ length: total }, (_, i) => {
            const k = `${mes}-${String(i + 1).padStart(2, "0")}`;
            return conTrabajo.has(k)
              ? <button key={k} type="button" aria-pressed={dia === k} aria-label={`${diaLargo(k)}: con trabajos`} onClick={() => onDia(dia === k ? "" : k)}>{i + 1}</button>
              : <span key={k} className={k === hoy ? "es-hoy" : ""}>{i + 1}</span>;
          })}
        </div>
      )}
    </>
  );
}

/* ---------- empresa ---------- */
export function EmpresaCerrada({ empresa, logo, hoy, onAbrir }) {
  const mes = hoy.slice(0, 7);
  const n = empresa.items.filter((p) => p.dia.startsWith(mes)).length;
  return (
    <h2 className="bit-empresa">
      <button type="button" className="bit-cerrada" data-empresa={empresa.id} aria-expanded="false" onClick={onAbrir}>
        <Corte empresa={empresa} logo={logo} />
        <span className="bit-cerrada-t"><b className="tit">{empresa.name}</b><small>Último: {diaLargo(empresa.items[0].dia, hoy)}</small> <Pendientes abiertos={empresa.abiertos} vencidos={empresa.vencidos} /></span>
        <span className="bit-cerrada-n"><b className="tit">{n}</b> en {MESES[Number(mes.slice(5)) - 1]}</span>
        <span className="bit-redondo"><ChevronDown aria-hidden="true" /></span>
      </button>
    </h2>
  );
}

const DE_ENTRADA = 14; // renglones que se pintan en el mismo cuadro del toque; el resto llega enseguida por detrás, sin trabar la pantalla

// Renglones de todas las empresas en una sola lista (búsqueda y filtros generales).
export function ListaPlana({ items, busca, porTexto }) {
  const caja = useRef(null);
  const cuantas = useCuantasFotos(caja);
  const vistos = items.slice(0, useDeferredValue(Infinity, DE_ENTRADA));
  useEffect(() => ordenarReducidas(items.flatMap((p) => fotosDe(p).miniaturas.slice(0, cuantas))), [items, cuantas]);
  return <ul className="bit-hoja" ref={caja}>{vistos.map((p) => <Renglon key={p.id} p={p} empresa={p.client?.name || "Sin cliente"} busca={busca} cuantas={cuantas} porTexto={porTexto(p)} />)}</ul>;
}

function Meses({ meses, system, cuantas, dia, filtro, plegados, onPlegar }) {
  const vistos = primeros(meses, useDeferredValue(Infinity, DE_ENTRADA), (mes) => !dia && plegados[mes]);
  useEffect(() => ordenarReducidas(meses.flatMap((m) => (!dia && plegados[m.mes] ? [] : m.semanas.flatMap((s) => s.items.flatMap((p) => fotosDe(p, system).miniaturas.slice(0, cuantas)))))));
  return vistos.map((m, i) => (
    <section key={m.mes} aria-label={nombreMes(m.mes)}>
      {!dia && (
        <div className="bit-lista-cab">
          <h3><button type="button" className="bit-grupo" aria-expanded={!plegados[m.mes]} onClick={() => onPlegar(m.mes)}><ChevronDown aria-hidden="true" /><b className="tit">{nombreMes(m.mes)}</b><small>{plural(m.total, "registro", "registros")}</small></button></h3>
          {i === 0 && filtro}
        </div>
      )}
      {m.semanas.map((s) => (
        <div key={s.lunes}>
          {!dia && <p className="bit-semana">{s.rotulo}</p>}
          <ul className="bit-hoja">{s.items.map((p) => <Renglon key={p.id} p={p} system={system} cuantas={cuantas} />)}</ul>
        </div>
      ))}
    </section>
  ));
}

export function EmpresaAbierta({ empresa, logo, hoy, ver, onVer, onCerrar, onBajarMes }) {
  const pestanas = useMemo(() => pestanasDe(empresa), [empresa]);
  const pestana = pestanas.find((t) => t.key === ver) || pestanas[0];
  const { system = "" } = pestana;
  const [mes, setMes] = useState(hoy.slice(0, 7));
  const [dia, setDia] = useState("");
  const [estado, setEstado] = useState("");
  const [plegados, setPlegados] = useState({});
  const [calendario, setCalendario] = useState(false); // solo cuenta en pantallas angostas: en las anchas siempre está
  const [fija, setFija] = useState(false);
  const tapa = useRef(null);
  const lista = useRef(null);
  const cuantas = useCuantasFotos(lista);

  // la barra dice de qué empresa es cuando la portada ya no se ve
  useEffect(() => {
    const ojo = new IntersectionObserver(([v]) => setFija(!v.isIntersecting && v.boundingClientRect.top < 0), { rootMargin: "-16px 0px 0px" });
    ojo.observe(tapa.current);
    return () => ojo.disconnect();
  }, []);
  // al cambiar de mes o de día estando abajo, la lista vuelve a su comienzo
  const subir = useRef(false);
  useLayoutEffect(() => {
    if (!subir.current) return;
    subir.current = false;
    if (lista.current.getBoundingClientRect().top < 0) lista.current.scrollIntoView();
  }, [mes, dia, ver]);

  const estados = estadosPara(pestana.items);
  const cual = estados.some(([k]) => k === estado) ? estado : "";
  const dias = pestana.items.map((p) => p.dia);
  const meses = porMes(conEstado(pestana.items, cual).filter((p) => (dia ? p.dia === dia : p.dia.slice(0, 7) <= mes)), hoy);
  const elegir = (f) => { subir.current = true; f(); };
  const filtro = (
    <div className="bit-seg" role="group" aria-label="Filtrar por estado">
      {estados.map(([k, nombre]) => <button key={nombre} type="button" aria-pressed={cual === k} onClick={() => setEstado(k)}>{nombre}</button>)}
    </div>
  );
  const ultimo = empresa.items[0];
  const nombreDelMes = MESES[Number(mes.slice(5)) - 1];

  return (
    <section className="bit-empresa es-abierta" aria-label={empresa.name}>
      <div className="bit-tapa es-empresa sobre-marino" ref={tapa}>
        <Corte empresa={empresa} logo={logo} cinta />
        <div className="bit-tapa-t">
          {logo && <LogoCliente nombre={empresa.name} logo={logo} />}
          <h2 className={`tit ${empresa.name.length > 44 ? "es-extenso" : ""}`}>{empresa.name}</h2>
          <p>Último trabajo, {diaLargo(ultimo.dia, hoy)}</p>
          <p className="bit-tapa-u">{rotuloDe(ultimo).titulo}</p>
        </div>
      </div>
      <div className={`bit-barra sobre-marino ${fija ? "es-fija" : ""}`}>
        <span className="bit-barra-n tit" aria-hidden="true">{empresa.name}</span>
        <div className="bit-pestanas" role="group" aria-label="Tipo de trabajo">
          {pestanas.map((t) => {
            const I = ICONO_BIT[t.key];
            return <button key={t.key} type="button" aria-pressed={t === pestana} onClick={() => elegir(() => { onVer(t.key); setDia(""); })}><I aria-hidden="true" />{t.label}<i>{t.items.length}</i></button>;
          })}
        </div>
        <button type="button" className="bit-redondo" data-empresa={empresa.id} aria-expanded="true" aria-label={`Cerrar ${empresa.name}`} onClick={onCerrar}><ChevronDown aria-hidden="true" /></button>
      </div>
      <div className="bit-cuerpo">
        <aside className={`bit-mes ${calendario ? "es-visto" : ""}`} aria-label="Mes">
          <BotonPdf className="bot-azul" bajar={(f) => onBajarMes(mes, system, f)} title={`Todo lo de ${nombreDelMes} de ${mes.slice(0, 4)} en un solo PDF${system ? `, solo ${APARTADOS[system].corto}` : ""}`}>{`Descargar ${nombreDelMes}`}</BotonPdf>
          <button type="button" className="bot bot-linea bit-ver-cal" aria-expanded={calendario} onClick={() => setCalendario((v) => !v)}><CalendarDays aria-hidden="true" />{calendario ? "Ocultar calendario" : "Ver calendario"}</button>
          <p>Todo el mes en un solo PDF, sin fotos{system && <>. Solo {APARTADOS[system].corto.toLowerCase()}</>}</p>
          <div className="bit-mes-cal"><Calendario mes={mes} dia={dia} dias={dias} onMes={(m) => elegir(() => { setMes(m); setDia(""); })} onDia={(d) => elegir(() => setDia(d))} /></div>
        </aside>
        <div className="bit-lista" ref={lista}>
          {dia && <div className="bit-lista-cab"><h3 className="tit">{mayuscula(diaLargo(dia, hoy))}</h3><button type="button" className="bot bot-linea" onClick={() => setDia("")}>Ver todo el mes</button></div>}
          {!meses.length && !dia && <div className="bit-lista-cab es-sola">{filtro}</div>}
          <Meses key={`${pestana.key}|${cual}|${dia}|${mes}`} meses={meses} system={system} cuantas={cuantas} dia={dia} filtro={filtro} plegados={plegados} onPlegar={(k) => setPlegados((v) => ({ ...v, [k]: !v[k] }))} />
          {!meses.length && <div className="bit-hoja bit-nada"><BookOpen aria-hidden="true" /><b className="tit">No hay registros con ese filtro</b><p>Pruebe con otro mes o vuelva a Todos.</p></div>}
        </div>
      </div>
    </section>
  );
}
