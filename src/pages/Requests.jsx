import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ChevronDown, Columns3, Download, List, Plus } from "lucide-react";
import { pdf } from "@react-pdf/renderer";
import { requestService } from "../services/request.service";
import RequestModal from "../components/RequestModal";
import RequestsBoard from "../components/RequestsBoard";
import { RequestsDocument } from "../components/RequestsPDF";
import CambioEstado from "../components/solicitudes/CambioEstado";
import FichaSolicitud from "../components/solicitudes/FichaSolicitud";
import { ICONO } from "../components/solicitudes/iconos";
import { useAvisos } from "../components/plataforma/avisos";
import { useAuth } from "../context/AuthContext";
import { formatRequestId } from "../utils/formatters";
import { ETAPAS, NOMBRE, dia, diasDe, guardarVista, porAtencion, vistaGuardada } from "../utils/solicitudes";
import { useDetalleSolicitud } from "../utils/useDetalleSolicitud";
import { useMedia } from "../utils/useMedia";
import { plural } from "../utils/vigencia";
import "./solicitudes.css";

const MAX_SOLICITUDES = 300; // tope de una página en el servidor
const corto = (r) => { const n = diasDe(r); return r.status === "DONE" ? dia(r.updatedAt) : n < 1 ? "Hoy" : plural(n, "día", "días"); };
const enPalabras = (r) => { const n = diasDe(r); return r.status === "DONE" ? `Finalizado el ${dia(r.updatedAt)}` : `${NOMBRE[r.status]} ${n < 1 ? "desde hoy" : n === 1 ? "desde ayer" : `hace ${n} días`}`; };

// Barra de la lista: va en el espacio entre las dos zonas para no correr el borde de los renglones. Se puede arrastrar.
function Barra({ lista, n }) {
  const barra = useRef(null);
  useLayoutEffect(() => {
    const u = lista.current;
    const b = barra.current;
    const alto = () => Math.max(36, (u.clientHeight * u.clientHeight) / u.scrollHeight);
    const pinta = () => {
      b.hidden = u.scrollHeight <= u.clientHeight + 1;
      b.style.height = `${alto()}px`;
      b.style.transform = `translateY(${Math.round((u.scrollTop / (u.scrollHeight - u.clientHeight || 1)) * (u.clientHeight - alto()))}px)`;
    };
    pinta();
    u.addEventListener("scroll", pinta, { passive: true });
    const ojo = new ResizeObserver(pinta);
    ojo.observe(u);
    return () => { u.removeEventListener("scroll", pinta); ojo.disconnect(); };
  }, [lista, n]);
  const arrastrar = (e) => {
    const u = lista.current;
    const b = e.currentTarget;
    const y = e.clientY;
    const desde = u.scrollTop;
    b.setPointerCapture(e.pointerId);
    u.classList.add("se-arrastra");
    b.onpointermove = (m) => u.scrollTo(0, desde + ((m.clientY - y) * u.scrollHeight) / u.clientHeight);
    b.onpointerup = b.onpointercancel = () => { b.onpointermove = null; u.classList.remove("se-arrastra"); };
  };
  return <i ref={barra} className="soli-barra" aria-hidden="true" onPointerDown={arrastrar} />;
}

function Renglon({ r, una, elegido, busqueda, onElegir }) {
  const Icono = ICONO[r.status];
  const clase = `soli-renglon soli-${r.status} ${elegido ? "es-elegido" : ""}`;
  const contenido = (
    <>
      <b title={r.title}>{r.title}</b>
      <span>{formatRequestId(r.correlativo)}</span>
      <span title={r.client?.name}>{r.client?.name}</span>
      <em><span className="solo-lector">{enPalabras(r)}</span><i aria-hidden="true"><Icono />{corto(r)}</i></em>
    </>
  );
  return (
    <li>
      {una ? <Link className={clase} data-abre={r.id} to={`/app/requests/${r.id}`} state={{ busqueda }}>{contenido}</Link>
        : <button type="button" className={clase} data-abre={r.id} aria-current={elegido ? "true" : undefined} onClick={onElegir}>{contenido}</button>}
    </li>
  );
}

// Solicitudes, pantalla del equipo (el CLIENT ve PortalSolicitudes.jsx): lista con la ficha al lado, o tablero por etapas.
export default function Requests() {
  const { user } = useAuth();
  const { avisar, fallo } = useAvisos();
  const [requests, setRequests] = useState(null); // null = primera carga
  const [totalReal, setTotalReal] = useState(0);
  const [error, setError] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState(vistaGuardada);
  const [elegida, setElegida] = useState(null);
  const [movida, setMovida] = useState(null); // la que acaba de cambiar de etapa
  const [ventana, setVentana] = useState(null); // { tipo: nueva } | { tipo: cambio, r, estado, responder }
  const [descargando, setDescargando] = useState(false);
  const una = useMedia("(max-width: 787px)"); // sin espacio para la ficha al lado: la solicitud se abre en su página
  const chico = useMedia("(max-width: 640px)");
  const lista = useRef(null);
  const enfocar = useRef(null); // renglón que debe recibir el foco al terminar de pintar

  // los filtros viven en la dirección: al abrir una solicitud y volver, siguen puestos
  const { search, state } = useLocation();
  const [params, setParams] = useSearchParams();
  const estado = ETAPAS.includes(params.get("estado")) ? params.get("estado") : "";
  const empresa = requests?.some((r) => String(r.clientId) === params.get("empresa")) ? params.get("empresa") : "";
  const filtrar = (cambios) => {
    const nuevos = Object.entries({ estado, empresa, ...cambios }).filter(([, v]) => v);
    setParams(Object.fromEntries(nuevos), { replace: true });
    setElegida(null);
    if (lista.current) lista.current.scrollTop = 0;
  };
  const cambiarVista = (v) => { setVista(v); guardarVista(v); };

  // Se trae todo una sola vez; los filtros se aplican aquí para que los conteos no se desincronicen.
  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const data = await requestService.getAll(1, MAX_SOLICITUDES, "");
      const filas = data.data || [];
      setRequests(filas);
      setTotalReal(data.totalItems ?? filas.length);
      setError(false);
    } catch (e) {
      console.error(e);
      setError(true);
    } finally {
      setCargando(false);
    }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const deEmpresa = useMemo(() => (requests || []).filter((r) => !empresa || String(r.clientId) === empresa), [requests, empresa]);
  const visibles = useMemo(() => deEmpresa.filter((r) => !estado || r.status === estado).sort(porAtencion), [deEmpresa, estado]);
  const actual = una || vista === "board" ? null : visibles.find((r) => r.id === elegida) || visibles[0];

  const poner = useCallback((r) => setRequests((prev) => prev?.map((x) => (x.id === r.id ? { ...x, status: r.status, updatedAt: r.updatedAt } : x))), []);
  const detalle = useDetalleSolicitud(actual?.id, { espera: 120, alLlegar: poner });

  // Al volver de una solicitud, su renglón queda a la vista y con el foco.
  const volverA = useRef(state?.volverA);
  useEffect(() => {
    if (!requests || !volverA.current) return;
    const id = volverA.current;
    volverA.current = null;
    if (!una && vista === "list") { setElegida(id); enfocar.current = id; return; }
    const el = document.querySelector(`.soli [data-abre="${id}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center" });
  }, [requests, una, vista]);

  // El renglón elegido siempre queda entero a la vista dentro de la lista.
  useEffect(() => {
    const boton = !una && lista.current?.querySelector(".es-elegido");
    if (!boton) return;
    const ul = lista.current;
    const arriba = boton.parentElement.offsetTop;
    const alto = boton.parentElement.offsetHeight;
    if (arriba < ul.scrollTop) ul.scrollTop = arriba;
    else if (arriba + alto > ul.scrollTop + ul.clientHeight) ul.scrollTop = arriba + alto - ul.clientHeight;
    if (enfocar.current === actual?.id) { boton.focus({ preventScroll: true }); enfocar.current = null; }
  }, [actual?.id, una]);

  const alTeclear = (e) => {
    if ((e.key !== "ArrowDown" && e.key !== "ArrowUp") || !e.target.closest(".soli-renglon")) return;
    e.preventDefault();
    const todos = [...lista.current.querySelectorAll(".soli-renglon")];
    const i = todos.indexOf(e.target.closest(".soli-renglon")) + (e.key === "ArrowDown" ? 1 : -1);
    if (!todos[i]) return;
    if (una) todos[i].focus();
    else { enfocar.current = visibles[i].id; setElegida(visibles[i].id); }
  };

  // Mismo paso desde la ficha y desde el tablero. Responde true si el cambio quedó hecho.
  const pasar = (r, a) => new Promise((responder) => { setVentana({ tipo: "cambio", r, estado: a, responder }); });
  const cambioHecho = (nuevo) => {
    poner(nuevo);
    detalle.cambiar((previo) => (previo.id === nuevo.id ? { ...previo, ...nuevo } : previo));
    setMovida(nuevo.id);
    if (vista === "list") setElegida(nuevo.id);
    ventana.responder(true);
    setVentana(null);
    avisar(`${formatRequestId(nuevo.correlativo)} pasó a ${NOMBRE[nuevo.status]}. Se avisó al cliente.`);
  };
  const cerrarCambio = () => { ventana.responder(false); setVentana(null); };

  // Lo recién creado siempre queda a la vista: si un filtro lo esconde, se quita.
  const creada = (r) => {
    const otraEmpresa = empresa && String(r.clientId) !== empresa;
    setRequests((prev) => [{ ...r, createdBy: r.createdBy || { name: user?.name, email: user?.email } }, ...(prev || [])]);
    setTotalReal((n) => n + 1);
    filtrar({ empresa: otraEmpresa ? "" : empresa, estado: estado === "PENDING" ? estado : "" });
    setElegida(r.id);
    setVentana(null);
    avisar(`${formatRequestId(r.correlativo)} registrada para ${r.client?.name}${otraEmpresa ? ". Se muestran todas las empresas" : ""}`);
  };

  // El PDF lleva lo que se ve: en la lista, empresa y estado; en el tablero, la empresa con sus tres etapas.
  const paraPdf = vista === "list" ? deEmpresa.filter((r) => !estado || r.status === estado) : deEmpresa;
  const descargarPdf = async () => {
    setDescargando(true);
    try {
      const blob = await pdf(<RequestsDocument requests={paraPdf} clientName="Grupo AC" />).toBlob();
      window.open(URL.createObjectURL(blob), "_blank");
    } catch (e) {
      console.error(e);
      fallo("No se pudo generar el PDF", "Intente de nuevo.");
    } finally {
      setDescargando(false);
    }
  };

  const primeraCarga = requests === null && !error;
  const sinSolicitudes = requests?.length === 0 && !error;
  const nueva = () => setVentana({ tipo: "nueva" });
  const botonNueva = <button type="button" className="bot bot-naranja" aria-label="Nueva solicitud" onClick={nueva}><Plus aria-hidden="true" /><span>Nueva<span className="soli-largo"> solicitud</span></span></button>;

  // el número de cada empresa es lo que se verá al elegirla
  const contables = (requests || []).filter((r) => vista === "board" || !estado || r.status === estado);
  const empresas = [...new Map((requests || []).map((r) => [r.clientId, r.client?.name || ""]))].sort((a, b) => a[1].localeCompare(b[1], "es"));
  const campoEmpresa = (
    <label className="soli-empresa">
      <select aria-label="Empresa" value={empresa} disabled={primeraCarga} onChange={(e) => filtrar({ empresa: e.target.value })}>
        <option value="">Todas las empresas{primeraCarga ? "" : ` (${contables.length})`}</option>
        {empresas.map(([id, nombre]) => <option key={id} value={id}>{nombre} ({contables.filter((r) => r.clientId === id).length})</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
  const filtroEstado = (
    <div className="soli-filtro" role="group" aria-label="Filtrar por estado">
      {["", ...ETAPAS].map((e) => (
        <button key={e || "todas"} type="button" aria-pressed={estado === e} disabled={primeraCarga} onClick={() => filtrar({ estado: e })}>
          {e ? NOMBRE[e] : "Todas"}{e === "PENDING" && !primeraCarga && <span>{deEmpresa.filter((r) => r.status === e).length}</span>}
        </button>
      ))}
    </div>
  );

  let contenido;
  if (error) {
    contenido = (
      <section className="soli-aviso" role="alert">
        <h2 className="tit">No se pudieron cargar las solicitudes</h2>
        <p>Revise su conexión. Todo sigue guardado.</p>
        <button type="button" className="bot bot-azul" disabled={cargando} onClick={cargar}>{cargando ? "Cargando..." : "Reintentar"}</button>
      </section>
    );
  } else if (sinSolicitudes) {
    contenido = (
      <section className="soli-aviso">
        <h2 className="tit">Todavía no hay solicitudes</h2>
        <p>Aquí llegan las que sus clientes envían desde el portal. También puede registrar una que le pidieron por teléfono.</p>
        <button type="button" className="bot bot-naranja" onClick={nueva}><Plus aria-hidden="true" />Nueva solicitud</button>
      </section>
    );
  } else if (primeraCarga) {
    contenido = (
      <div className="soli-zonas" aria-busy="true" aria-label="Cargando solicitudes">
        <section className="soli-elegir">
          {campoEmpresa}{filtroEstado}
          <div className="soli-marco">
            <ul className="soli-lista">
              {[76, 58, 82, 64, 70, 54].map((w) => <li key={w}><div className="soli-renglon es-espera"><i className="hueso" style={{ width: `${w}%`, height: 15 }} /><i className="hueso" style={{ width: "60%", height: 12 }} /></div></li>)}
            </ul>
          </div>
        </section>
        {!una && (
          <article className="soli-ficha" aria-hidden="true">
            <header><i className="hueso" style={{ width: "38%", height: 13 }} /><i className="hueso" style={{ width: "70%", height: 26 }} /></header>
            <ol className="soli-cinta" style={{ "--columnas": "1.75fr 1fr 1fr" }}><li /><li /><li /></ol>
            <div />
            <div className="soli-cuerpo"><i className="hueso" style={{ width: "94%", height: 15 }} /><i className="hueso" style={{ width: "66%", height: 15 }} /></div>
          </article>
        )}
      </div>
    );
  } else if (vista === "board") {
    contenido = (
      <>
        <div className="soli-tira entra" style={{ "--i": 1 }}>{campoEmpresa}<p>Arrastre una solicitud a otra etapa para cambiar su estado.</p></div>
        <RequestsBoard requests={deEmpresa} chico={chico} onMove={pasar} />
      </>
    );
  } else {
    contenido = (
      <div className="soli-zonas">
        <section className="soli-elegir entra" style={{ "--i": 1 }} aria-label="Elegir solicitud" onKeyDown={alTeclear}>
          {campoEmpresa}{filtroEstado}
          <div className="soli-marco">
            {visibles.length ? (
              <>
                <ul className="soli-lista" ref={lista}>
                  {visibles.map((r) => <Renglon key={r.id} r={r} una={una} elegido={r === actual} busqueda={search} onElegir={() => setElegida(r.id)} />)}
                </ul>
                {!una && <Barra lista={lista} n={visibles.length} />}
              </>
            ) : <div className="soli-nada"><b className="tit">Nada en este estado</b>Pruebe con Todas o con otra empresa.</div>}
          </div>
        </section>
        {!una && (actual
          ? <FichaSolicitud key={actual.id} r={actual} notas={detalle.dato?.notes || null} errorNotas={detalle.error} onReintentar={detalle.recargar}
              seMueve={movida === actual.id} onPasar={pasar} onNota={(nota) => detalle.cambiar((previo) => ({ ...previo, notes: [...(previo.notes || []), nota] }))} />
          : <div className="soli-hueco">Aquí se abre la solicitud que elija.</div>)}
      </div>
    );
  }

  return (
    <div className={`pantalla soli ${una ? "es-una" : ""}`}>
      <header className="soli-cab entra">
        <h1 className="tit">Solicitudes</h1>
        {!error && !sinSolicitudes && (
          <span className="soli-botones">
            <span className="soli-vista" role="group" aria-label="Vista de solicitudes">
              <button type="button" aria-pressed={vista === "list"} onClick={() => cambiarVista("list")}><List aria-hidden="true" />Lista</button>
              <button type="button" aria-pressed={vista === "board"} onClick={() => cambiarVista("board")}><Columns3 aria-hidden="true" />Tablero</button>
            </span>
            <button type="button" className="bot bot-texto soli-pdf" aria-label="Descargar PDF" title="Descargar PDF" disabled={descargando || !paraPdf.length} onClick={descargarPdf}>
              <Download aria-hidden="true" /><span className="soli-largo">{descargando ? "Generando..." : "PDF"}</span>
            </button>
            {botonNueva}
          </span>
        )}
      </header>
      {!error && requests && totalReal > requests.length && (
        <p className="soli-tope">Se muestran las {requests.length} más recientes de {totalReal}. Puede haber pendientes más antiguas que no aparecen aquí.</p>
      )}
      {contenido}
      {ventana?.tipo === "nueva" && <RequestModal empresa={empresa} onClose={() => setVentana(null)} onSuccess={creada} />}
      {ventana?.tipo === "cambio" && <CambioEstado r={ventana.r} estado={ventana.estado} onHecho={cambioHecho} onCerrar={cerrarCambio} />}
    </div>
  );
}
