import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronLeft, Clock, FileText, Flag, MoonStar, Pencil, Plus, RotateCcw, Trash2, UserRound } from "lucide-react";
import BitacoraDia from "../components/BitacoraDia";
import BitacoraEditor from "../components/BitacoraEditor";
import BitacoraInformeMenu from "../components/BitacoraInformeMenu";
import BitacoraLightbox from "../components/BitacoraLightbox";
import BitacoraPendings from "../components/BitacoraPendings";
import { AvisoFallo, AvisoFotos, FotoReducida, LogoCliente } from "../components/BitacoraPiezas";
import BitacoraProjectModal from "../components/BitacoraProjectModal";
import BitacoraSummaryModal from "../components/BitacoraSummaryModal";
import { useAvisos } from "../components/plataforma/avisos";
import { preguntar } from "../components/plataforma/preguntar";
import { APARTADOS } from "../config/informes";
import { useAuth } from "../context/AuthContext";
import { bitacoraService } from "../services/bitacora.service";
import { STALE_DAYS, displayStatus, formatLongDate, formatRange, formatShortDate, isDaily, isOverdue, isStale, isSupport, openPendings, quotationNumber, sortEntries, toIsoDay } from "../utils/bitacora";
import { ICONO_BIT } from "../utils/bitacoraIconos";
import { detalleGuardado, guardarDetalle, memoriaDe, olvidarDetalle, pedirLogos, proyectosGuardados } from "../utils/bitacoraMemoria";
import { MESES, fotoDePortada, partes } from "../utils/bitacoraVista";
import { useAngosta } from "../utils/useAngosta";
import { usePedirReducidas } from "../utils/usePedirReducidas";
import { plural } from "../utils/vigencia";
import "./bitacora.css";
import "./bitacora-detalle.css";

const LISTA = "/app/bitacora";
const ESTADO = { EN_CURSO: ["En curso", Clock], CON_PENDIENTES: ["Con pendientes", Flag], TERMINADO: ["Terminado", CheckCircle2] };
const RESALTE_MS = 1600;
const A_MEDIAS = "Se guardó, pero no se pudo actualizar esta pantalla";

function Volver({ project }) {
  return <Link className="bit-atras" to={project?.client ? `${LISTA}?cliente=${project.client.id}` : LISTA} state={project?.client && { sitio: true }} aria-label="Volver a la Bitácora" title="Volver a la Bitácora"><ChevronLeft aria-hidden="true" /></Link>;
}

// p: el proyecto completo o, mientras llega, su renglón de la lista (mismos datos y la misma foto).
function Portada({ project: p, logo, vencidos, onVencidos }) {
  const estado = displayStatus(p);
  const [nombreEstado, IconoEstado] = ESTADO[estado];
  const f = p.entries ? fotoDePortada(p.entries)?.id : p.portadaId;
  const corte = useRef(null);
  usePedirReducidas(corte, "portada", f ? [f] : [], true);
  const soporte = isSupport(p);
  const diario = isDaily(p);
  const tipo = soporte ? "Soporte mensual" : diario ? "Reporte diario" : p.type === "VARIOS_DIAS" ? "Proyecto de varios días" : "Proyecto de 1 día";
  const IconoTipo = ICONO_BIT[p.kind] || ICONO_BIT.PROYECTO;
  const largo = p.name.length;
  return (
    <section className="bit-tapa es-proyecto sobre-marino">
      <span className="bit-corte es-naranja" /><span className="bit-corte es-azul" />
      <span ref={corte} className={`bit-corte ${f ? "" : logo ? "es-logo" : "es-iniciales"}`} aria-hidden="true">
        {f ? <FotoReducida tam="portada" id={f} /> : <LogoCliente nombre={p.client?.name} logo={logo} />}
      </span>
      <div className="bit-tapa-t">
        <div className="bit-de-quien"><Volver project={p} /><LogoCliente nombre={p.client?.name} logo={logo} /><span>{p.client?.name}</span></div>
        <h1 className={`tit ${largo > 75 ? "es-largo2" : largo > 38 ? "es-largo1" : ""}`}>{p.name}</h1>
        <div className="bit-ficha-datos">
          <span className={`bit-chip es-${estado}`}><IconoEstado aria-hidden="true" />{nombreEstado}</span>
          {vencidos > 0 && <button type="button" className="bit-chip es-vencidos" onClick={onVencidos}><Flag aria-hidden="true" />{plural(vencidos, "pendiente vencido", "pendientes vencidos")}</button>}
          {isStale(p) && <span className="bit-chip es-quieto" title={`Sin actividad desde hace ${STALE_DAYS} días o más`}><MoonStar aria-hidden="true" />Sin movimiento</span>}
          <span><IconoTipo aria-hidden="true" />{tipo}</span>
          <span><CalendarDays aria-hidden="true" />{soporte || (p.status === "EN_CURSO" && p.type === "VARIOS_DIAS" && !p.endDate) ? `Desde el ${formatShortDate(p.startDate)}` : formatRange(p.startDate, p.endDate)}</span>
          {quotationNumber(p) && <span><FileText aria-hidden="true" />{quotationNumber(p)}</span>}
          {(p.systems || []).map((k) => { const I = ICONO_BIT[k]; return <span key={k}><I aria-hidden="true" />{APARTADOS[k]?.corto || k}</span>; })}
          {p.technicianName && <span><UserRound aria-hidden="true" />Responsable técnico: {p.technicianName}</span>}
        </div>
      </div>
    </section>
  );
}

// Los días del proyecto en hexágonos, con el mes escrito cada vez que cambia. Queda marcado el que se está leyendo.
function Dias({ entradas, clase, actual, onIr }) {
  if (!entradas.length) return <div className="bit-dias"><span>Sin {clase === "visita" ? "visitas" : "días"} registrados</span></div>;
  return (
    <div className="bit-dias" role="group" aria-label="Ir a una fecha">
      {entradas.map((e, i) => {
        const dia = toIsoDay(e.date);
        const p = partes(dia);
        const cambia = i === 0 || toIsoDay(entradas[i - 1].date).slice(0, 7) !== dia.slice(0, 7);
        return (
          <span key={e.id} className="bit-dias-uno">
            {cambia && <span>{i === 0 && clase !== "jornada" ? `${plural(entradas.length, clase, clase === "visita" ? "visitas" : "días")}, ` : ""}{MESES[p.mes]}</span>}
            <button type="button" aria-current={actual === e.id ? "true" : undefined} title={formatLongDate(e.date)} aria-label={`Ir al ${formatLongDate(e.date).toLowerCase()}, ${plural((e.photos || []).length, "foto", "fotos")}`} onClick={() => onIr(e.id)}>{p.dia}</button>
          </span>
        );
      })}
    </div>
  );
}

export default function BitacoraDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { avisar, fallo } = useAvisos();
  const [project, setProject] = useState(() => { memoriaDe(user?.uid); return detalleGuardado(id); });
  const [estado, setEstado] = useState("cargando"); // de lo que se ve: cargando | aldia | red (se ve lo último que cargó) | 404
  const [logos, setLogos] = useState({});
  // ?dia=nuevo | ?dia=<id>: agregar o editar una jornada en su propia página; el atrás del navegador vuelve al proyecto
  const [params] = useSearchParams();
  const { state: venia } = useLocation();
  const dia = params.get("dia");
  const [ventana, setVentana] = useState(null); // null | "proyecto" | "close" | "edit"
  const [visor, setVisor] = useState(null); // { entrada, i }
  const [vista, setVista] = useState("trabajo"); // en pantallas angostas: trabajo | pendientes | informes
  const [resaltada, setResaltada] = useState(null); // id de una jornada o "pendientes"
  const [actual, setActual] = useState(null);
  const angosta = useAngosta(840);

  // Devuelve el proyecto recién traído, o null si no se pudo: quien guardó algo sabe así si la pantalla quedó al día.
  const pedido = useRef(null); // la última carga; una anterior que llegue tarde no la pisa
  const load = useCallback(() => {
    setEstado("cargando");
    const este = bitacoraService.getProject(id).then((d) => {
      if (pedido.current !== este) return pedido.current;
      setProject(guardarDetalle(d));
      setEstado("aldia");
      return d;
    }, (e) => {
      if (pedido.current !== este) return pedido.current;
      console.error(e);
      if (e.response?.status === 404) { olvidarDetalle(id); setProject(null); setEstado("404"); } else setEstado("red");
      return null;
    });
    pedido.current = este;
    return este;
  }, [id]);
  // Nada se edita sobre datos viejos: si lo que se ve no está al día, primero se actualiza y luego sigue la acción, con el proyecto nuevo.
  const conAlDia = async (accion) => {
    const d = estado === "aldia" ? project : await (estado === "cargando" ? pedido.current : load());
    if (d) return accion(d);
    fallo("No se puede cambiar por ahora", "No se pudo traer lo último del servidor y lo que se ve puede haber cambiado. Revise su conexión e intente de nuevo.");
    return false;
  };
  useEffect(() => {
    let vivo = true;
    Promise.resolve().then(load);
    pedirLogos().then((l) => { if (vivo) setLogos(l); });
    return () => { vivo = false; };
  }, [load]);

  const entradas = useMemo(() => sortEntries(project?.entries), [project]);
  const porId = useMemo(() => new Map(entradas.map((e) => [e.id, e])), [entradas]);

  /* ---------- barra fija, columna de al lado y día que se está leyendo ---------- */
  const pagina = useRef(null);
  const barra = useRef(null);
  const marco = useRef(null);
  const columna = useRef(null);
  const corrida = useRef(0); // al crecer, la columna se queda donde se abrió en vez de saltar

  const llegada = useRef(null); // {id, y}: recién llegado a una jornada, esa es la marcada aunque sea corta
  const marcar = useCallback(() => {
    if (llegada.current && Math.abs(window.scrollY - llegada.current.y) < 3) { setActual(llegada.current.id); return; }
    llegada.current = null;
    const fichas = [...(pagina.current?.querySelectorAll(".bit-dia[id]") || [])];
    if (!fichas.length) return;
    const y = barra.current.offsetHeight + window.innerHeight * 0.3;
    const alFinal = window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    const cual = alFinal ? fichas.at(-1) : fichas.filter((f) => f.getBoundingClientRect().top < y).at(-1) || fichas[0];
    setActual(Number(cual.id.replace("bit-dia-", "")));
  }, []);
  const medir = useCallback(() => {
    const c = columna.current;
    if (!c) return;
    const alto = getComputedStyle(barra.current).position === "sticky" ? barra.current.offsetHeight : 0;
    pagina.current.style.setProperty("--barra", `${alto}px`);
    const larga = !angosta && c.offsetHeight > window.innerHeight - alto - 28;
    c.classList.toggle("es-larga", larga);
    c.style.marginTop = larga && corrida.current ? `${corrida.current}px` : "";
    if (!larga) corrida.current = 0;
  }, [angosta]);
  useLayoutEffect(medir); // el alto cambia con casi cualquier cosa que se toque
  useEffect(() => {
    let cuadro = 0;
    const alMover = () => {
      cuadro ||= requestAnimationFrame(() => {
        cuadro = 0;
        marcar();
        const c = columna.current;
        if (!corrida.current || !c?.classList.contains("es-larga")) return;
        const sobra = c.getBoundingClientRect().top - barra.current.offsetHeight - 14; // al subir, la columna larga sube con la página
        if (sobra > 0) { corrida.current = Math.max(0, corrida.current - sobra); c.style.marginTop = `${corrida.current}px`; }
      });
    };
    window.addEventListener("scroll", alMover, { passive: true });
    window.addEventListener("resize", medir);
    alMover();
    return () => { window.removeEventListener("scroll", alMover); window.removeEventListener("resize", medir); cancelAnimationFrame(cuadro); };
  }, [marcar, medir, project, vista]);
  const alCrecer = () => {
    const c = columna.current;
    if (!angosta && !c.classList.contains("es-larga")) corrida.current = Math.max(0, c.getBoundingClientRect().top - marco.current.getBoundingClientRect().top);
  };

  const reloj = useRef(null);
  const resaltar = useCallback((que) => { setResaltada(que); clearTimeout(reloj.current); reloj.current = setTimeout(() => setResaltada(null), RESALTE_MS); }, []);
  useEffect(() => () => clearTimeout(reloj.current), []);
  const [destino, setDestino] = useState(null); // jornada a la que hay que llegar en cuanto esté pintada
  const irA = (entradaId) => { setVista("trabajo"); setDestino(entradaId); };
  useLayoutEffect(() => {
    if (!destino) return;
    const el = document.getElementById(`bit-dia-${destino}`);
    if (!el) return;
    el.scrollIntoView({ block: "start" });
    llegada.current = { id: destino, y: window.scrollY };
    marcar();
    resaltar(destino);
    setDestino(null);
  }, [destino, project, vista, dia, resaltar, marcar]);
  const verVencidos = () => {
    if (!angosta) { resaltar("pendientes"); return; }
    cambiarVista("pendientes");
  };
  const cambiarVista = (v) => {
    setVista(v);
    const tope = barra.current.offsetTop; // si ya se bajó, la vista nueva se empieza a leer desde su comienzo
    if (window.scrollY > tope + 90) requestAnimationFrame(() => barra.current?.scrollIntoView());
  };

  const abrirDia = (cual) => conAlDia(() => navigate({ search: `?dia=${cual}` }, { state: { interna: true } }));
  const abrirVentana = (cual) => conAlDia(() => setVentana(cual));
  const cerrarDia = () => { if (venia?.interna) navigate(-1); else navigate({ search: "" }, { replace: true }); };
  // al volver del formulario: a la jornada que se editó, o al comienzo si no se guardó una nueva
  const [diaPrevio, setDiaPrevio] = useState(dia);
  if (dia !== diaPrevio) {
    setDiaPrevio(dia);
    if (!dia && diaPrevio !== "nuevo") setDestino(Number(diaPrevio));
  }

  if (!project) {
    const cargando = estado === "cargando";
    const deLista = proyectosGuardados()?.find((p) => p.id === Number(id));
    return (
      <div className="pantalla bit">
        {cargando ? (
          <div aria-busy="true" aria-label="Cargando el proyecto">
            {deLista ? <Portada project={deLista} logo={logos[deLista.client?.id]} vencidos={0} /> : <div className="bit-tapa es-proyecto"><span className="bit-corte es-naranja" /><span className="bit-corte es-azul" /><span className="bit-corte" /><div className="bit-tapa-t"><i className="hueso" style={{ width: "44%", height: 18 }} /><i className="hueso" style={{ width: "88%", height: 34, marginTop: 20 }} /><i className="hueso" style={{ width: "62%", height: 16, marginTop: 20 }} /></div></div>}
            <div className="bit-barra es-proyecto" />
            <div className="bit-dos"><div className="bit-dia"><header /><div className="bit-dia-cuerpo" style={{ minHeight: 300 }}><i className="hueso" style={{ width: "92%", height: 16 }} /><i className="hueso" style={{ width: "74%", height: 16 }} /></div></div><div className="bit-lado"><div className="bit-pends" style={{ minHeight: 240 }}><i className="hueso" style={{ width: "60%", height: 20 }} /></div></div></div>
          </div>
        ) : (
          <section className="bit-hoja bit-nada" role="alert">
            <AlertTriangle aria-hidden="true" />
            <h2 className="tit">{estado === "404" ? "Este proyecto no existe o fue archivado" : "No se pudo cargar el proyecto"}</h2>
            <p>{estado === "404" ? "Búsquelo desde la Bitácora." : "Revise su conexión. Todo sigue guardado."}</p>
            <div className="bit-nada-pie"><button type="button" className="bot bot-azul" onClick={load}>Reintentar</button><Link to={LISTA} className="bot bot-linea">Volver a la Bitácora</Link></div>
          </section>
        )}
      </div>
    );
  }

  const soporte = isSupport(project);
  const diario = isDaily(project);
  const clase = diario ? "jornada" : soporte ? "visita" : "día";
  const vencidos = openPendings(project).filter((p) => isOverdue(p)).length;
  const abiertos = openPendings(project).length;
  const cerrado = project.status === "TERMINADO";

  const terminar = async (bien) => { avisar((await load()) ? bien : A_MEDIAS); };
  // Reporte diario equivocado: se archiva completo (no se borra de la base).
  const eliminarReporte = async () => {
    if (!(await preguntar({ titulo: "¿Eliminar este reporte?", contenido: "El reporte, sus fotos y sus pendientes dejarán de verse.", si: "Sí, eliminar", rojo: true }))) return;
    try {
      await bitacoraService.archiveProject(project.id);
      olvidarDetalle(project.id);
      avisar("Reporte eliminado");
      navigate(`${LISTA}?cliente=${project.client?.id}`, { state: { sitio: true } });
    } catch (e) { fallo("No se pudo eliminar el reporte", e.response?.data?.error || "Revise su conexión e intente de nuevo."); }
  };
  const eliminarDia = async (entrada) => {
    const cuando = formatLongDate(entrada.date);
    if (!(await preguntar({ titulo: `¿Eliminar ${cuando.charAt(0).toLowerCase()}${cuando.slice(1)}?`, contenido: `${soporte ? "La visita" : "El día"} y sus fotos dejarán de verse en la bitácora y en el informe.`, si: "Sí, eliminar", rojo: true }))) return;
    try { await bitacoraService.deleteEntry(entrada.id); await terminar(soporte ? "Visita eliminada" : "Día eliminado"); } catch (e) { fallo("No se pudo eliminar", e.response?.data?.error || "Revise su conexión e intente de nuevo."); }
  };
  const reabrir = async () => {
    try { await bitacoraService.reopenProject(project.id); await terminar(soporte ? "Soporte reabierto" : "Proyecto reabierto"); } catch (e) { fallo("No se pudo reabrir", e.response?.data?.error || "Revise su conexión e intente de nuevo."); }
  };
  const editarTitulo = diario ? "Título y cotización" : "Editar proyecto";
  const agregarTitulo = soporte ? "Agregar visita" : "Agregar día";
  const fotosVisor = visor ? porId.get(visor.entrada)?.photos || [] : [];

  const enEdicion = dia && !["cargando", "red"].includes(estado) && (dia === "nuevo" ? {} : porId.get(Number(dia)));
  if (enEdicion) {
    return (
      <BitacoraEditor key={dia} project={project} entry={dia === "nuevo" ? undefined : enEdicion} onClose={cerrarDia}
        onSaved={async (_, entradaId) => { cerrarDia(); await terminar(diario ? "Reporte guardado" : soporte ? "Visita guardada" : "Día guardado"); setDestino(entradaId); }} />
    );
  }

  return (
    <div className="pantalla bit bit-uno" ref={pagina}>
      <Portada project={project} logo={logos[project.client?.id]} vencidos={vencidos} onVencidos={verVencidos} />
      <div className="bit-barra es-proyecto sobre-marino" ref={barra} data-vista={vista}>
        <div className="bit-vistas" role="group" aria-label="Qué ver">
          {[["trabajo", diario ? "Trabajo" : soporte ? "Visitas" : "Días", entradas.length], ["pendientes", "Pendientes", abiertos], ["informes", diario ? "Informe" : "Informes"]].map(([k, nombre, n]) => (
            <button key={k} type="button" aria-pressed={vista === k} onClick={() => cambiarVista(k)}>{nombre}{n !== undefined && <i>{n}</i>}{k === "pendientes" && vencidos > 0 && <em>{plural(vencidos, "vencido", "vencidos")}</em>}</button>
          ))}
        </div>
        <Dias entradas={entradas} clase={clase} actual={actual} onIr={irA} />
        <div className="bit-hacer">
          <button type="button" className="bot-ic" aria-label={editarTitulo} title={editarTitulo} onClick={() => abrirVentana("proyecto")}><Pencil aria-hidden="true" /></button>
          {diario ? <button type="button" className="bot bot-marino" onClick={() => conAlDia(eliminarReporte)}><Trash2 aria-hidden="true" />Eliminar reporte</button>
            : cerrado ? <button type="button" className="bot bot-marino" onClick={() => conAlDia(reabrir)}><RotateCcw aria-hidden="true" />Reabrir</button>
              : <button type="button" className="bot bot-marino" onClick={() => abrirVentana("close")}><CheckCircle2 aria-hidden="true" />{soporte ? "Cerrar soporte" : "Cerrar proyecto"}</button>}
          {!diario && <button type="button" className="bot bot-naranja" onClick={() => abrirDia("nuevo")}><Plus aria-hidden="true" />{agregarTitulo}</button>}
        </div>
      </div>

      <div className="bit-dos" ref={marco} data-vista={vista}>
        <div className="bit-trabajo">
          {(project.finalSummary || (cerrado && !diario)) && (
            <section className="bit-resumen" aria-label="Resumen del informe">
              <header><h2 className="tit">Resumen del informe</h2>{cerrado && !diario && <button type="button" className="bot bot-suave" onClick={() => abrirVentana("edit")}><Pencil aria-hidden="true" />Editar resumen</button>}</header>
              <p className="bit-parrafo">{project.finalSummary || "Aún no tiene resumen final."}</p>
            </section>
          )}
          {entradas.length ? [...entradas].reverse().map((e) => (
            <BitacoraDia key={e.id} entrada={e} numero={entradas.indexOf(e) + 1} total={entradas.length} clase={clase} entradas={porId} resaltada={resaltada === e.id}
              nacidos={(project.pendings || []).filter((p) => p.createdFromEntryId === e.id)} cerrados={(project.pendings || []).filter((p) => p.resolvedInEntryId === e.id)}
              onEditar={() => abrirDia(e.id)} onEliminar={diario ? null : () => conAlDia(() => eliminarDia(e))} onFoto={(i) => setVisor({ entrada: e.id, i })} onIr={irA} />
          )) : (
            <section className="bit-hoja bit-nada"><FileText aria-hidden="true" /><h2 className="tit">{soporte ? "Aún no hay visitas registradas" : "Aún no hay días registrados"}</h2><p>Registre lo que se hizo y suba las fotos de la visita.</p>
              <button type="button" className="bot bot-azul" onClick={() => abrirDia("nuevo")}><Plus aria-hidden="true" />{soporte ? "Agregar la primera visita" : "Agregar el primer día"}</button></section>
          )}
        </div>
        <aside className="bit-lado" ref={columna}>
          <BitacoraPendings project={project} entradas={porId} angosta={angosta} resaltados={resaltada === "pendientes"} onCrecer={alCrecer} conAlDia={conAlDia} onChanged={load} onIr={irA} />
          <BitacoraInformeMenu project={project} />
        </aside>
      </div>

      {ventana === "proyecto" && <BitacoraProjectModal project={project} onClose={() => setVentana(null)} onCreated={async () => { setVentana(null); await terminar(diario ? "Reporte actualizado" : "Proyecto actualizado"); }} />}
      {(ventana === "close" || ventana === "edit") && <BitacoraSummaryModal project={project} mode={ventana} onClose={() => setVentana(null)} onSaved={async () => { const cierra = ventana === "close"; setVentana(null); await terminar(cierra ? (soporte ? "Soporte cerrado" : "Proyecto cerrado") : "Resumen guardado"); }} />}
      {visor && fotosVisor.length > 0 && <BitacoraLightbox photos={fotosVisor} systems={project.client?.systems || []} startIndex={Math.min(visor.i, fotosVisor.length - 1)} soloVer={estado !== "aldia"} sinActualizar={estado === "red"} onClose={() => setVisor(null)} onChanged={load} />}
      <div className="bit-fallos">
        {estado === "red" && <AvisoFallo onReintentar={load}>No se pudo actualizar: puede haber cambios que no se ven.</AvisoFallo>}
        {estado === "cargando" && <p className="bit-fallo es-espera" role="status">Actualizando...</p>}
        <AvisoFotos />
      </div>
    </div>
  );
}
