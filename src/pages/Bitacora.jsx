import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, BookOpen, ListChecks, Plus, Search, X } from "lucide-react";
import BitacoraEditor from "../components/BitacoraEditor";
import BitacoraProjectModal from "../components/BitacoraProjectModal";
import { EmpresaAbierta, EmpresaCerrada, ListaPlana } from "../components/BitacoraEmpresas";
import { AvisoFallo, AvisoFotos, Elegir } from "../components/BitacoraPiezas";
import { useAvisos } from "../components/plataforma/avisos";
import { useAuth } from "../context/AuthContext";
import { isDaily, todayGuatemala } from "../utils/bitacora";
import { SIN_FIRMA, SIN_MEDIR } from "../utils/bitacoraDescargas";
import { buscarEnTexto, busquedaGuardada, memoriaDe, pedirLogos, pedirProyectos, podarReducidas, proyectosGuardados } from "../utils/bitacoraMemoria";
import { downloadInformeMensualPdf } from "../utils/bitacoraPdfExport";
import { ESTADOS, MESES, TIPOS, coincideRegistro, conEstado, porEmpresa } from "../utils/bitacoraVista";
import { useAngosta } from "../utils/useAngosta";
import { plural, sinTildes } from "../utils/vigencia";
import "./bitacora.css";

const RUTA = "/app/bitacora";
const CLASES = [["", "Todo"], ["DIARIO", "Diarios"], ["PROYECTO", "Proyectos"], ["SOPORTE", "Soportes"]];
const ESPERA_MS = 250; // desde la última letra hasta preguntar al servidor
const NINGUNA = "ninguna"; // ?cliente=ninguna: todas cerradas (sin ?cliente se abre la primera)

// Lo que el servidor encuentra dentro de los registros (días, pruebas, pies de foto, pendientes). La lista solo trae el comienzo de cada uno.
// buscando: aún no se sabe; mal: no se pudo preguntar. En ambos casos lo que se ve puede estar incompleto y hay que decirlo.
function useBusqueda(frase, alHallarNuevos) {
  const q = frase.length >= 2 ? frase : "";
  const [resp, setResp] = useState(busquedaGuardada); // { q, ids, mal }
  const [intento, setIntento] = useState(0);
  useEffect(() => {
    if (!q) return undefined;
    const corte = new AbortController();
    const reloj = setTimeout(() => {
      buscarEnTexto(q, corte.signal).then((r) => {
        if (corte.signal.aborted) return;
        setResp(r);
        alHallarNuevos(r.ids);
      }, (e) => {
        if (corte.signal.aborted) return;
        console.error(e);
        setResp((r) => ({ q, ids: r?.q === q ? r.ids : null, mal: true }));
      });
    }, ESPERA_MS);
    return () => { clearTimeout(reloj); corte.abort(); };
  }, [q, intento, alHallarNuevos]);
  const mia = q && resp?.q === q ? resp : null;
  return { ids: mia?.ids, mal: Boolean(mia?.mal), buscando: Boolean(q) && !mia, corta: Boolean(frase) && !q, reintentar: () => { setResp(null); setIntento((n) => n + 1); } };
}

// Bitácora del equipo por empresa: una abierta a la vez, con sus reportes por mes. Empresa, pestaña y búsqueda viven en la dirección
// para que Atrás las conserve; en pantalla mandan los estados locales, así lo que se toca responde en el mismo cuadro.
export default function Bitacora() {
  const { user } = useAuth();
  const { avisar, fallo } = useAvisos();
  const navigate = useNavigate();
  const { key: visita, state } = useLocation();
  const [params, setParams] = useSearchParams();
  const [projects, setProjects] = useState(() => { memoriaDe(user?.uid); return proyectosGuardados(); }); // null = primera carga
  const [error, setError] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [logos, setLogos] = useState({});
  const [cliente, setCliente] = useState(params.get("cliente") || "");
  const [ver, setVer] = useState(params.get("ver") || "");
  const [texto, setTexto] = useState(params.get("q") || "");
  const [clase, setClase] = useState(params.get("tipo") || "");
  const [estado, setEstado] = useState(params.get("estado") || "");
  const [vencidos, setVencidos] = useState(params.has("vencidos"));
  const [creando, setCreando] = useState(false); // ventana de proyecto o soporte nuevo
  const angosta = useAngosta(960);
  const hoy = todayGuatemala();

  // se llegó por un enlace (menú): manda la dirección, no lo que quedó abierto
  const [visitaVista, setVisitaVista] = useState(visita);
  if (visita !== visitaVista) {
    setVisitaVista(visita);
    if (!state?.interna) { setCliente(params.get("cliente") || ""); setVer(params.get("ver") || ""); setTexto(params.get("q") || ""); setClase(params.get("tipo") || ""); setEstado(params.get("estado") || ""); setVencidos(params.has("vencidos")); }
  }
  const anotar = (c) => setParams(Object.fromEntries(Object.entries({ cliente, ver, q: texto.trim(), tipo: clase, estado, vencidos: vencidos && "1", ...c }).filter(([, v]) => v)), { replace: true, state: { interna: true } });

  const recibir = useCallback((p) => {
    p.then((l) => { setProjects(l); setError(false); }, (e) => { console.error(e); setError(true); }).finally(() => setCargando(false));
  }, []);
  useEffect(() => {
    recibir(pedirProyectos());
    let vivo = true;
    pedirLogos().then((l) => { if (vivo) setLogos(l); });
    return () => { vivo = false; podarReducidas(); };
  }, [recibir]);
  const reintentar = () => { setCargando(true); recibir(pedirProyectos()); };

  const empresas = useMemo(() => porEmpresa(projects || []), [projects]);
  const todos = useMemo(() => empresas.flatMap((e) => e.items).sort((a, b) => b.dia.localeCompare(a.dia) || b.id - a.id), [empresas]);
  const abierta = cliente === NINGUNA ? null : empresas.find((e) => String(e.id) === cliente) || (cliente ? null : empresas[0]);
  const elegida = cliente && abierta ? String(abierta.id) : ""; // la que se abrió sola no cuenta: un registro nuevo no debe nacer con un cliente que nadie eligió
  const conVencidos = todos.filter((p) => p.vencidos > 0);

  // Búsqueda y filtros generales: resultados de todas las empresas en una sola lista. Lo que ya se sabe sale al escribir; lo del servidor se suma.
  const frase = texto.trim();
  const alHallarNuevos = useCallback((ids) => { // registros creados después de cargar la lista
    const hay = new Set((proyectosGuardados() || []).map((p) => p.id));
    if ([...ids].some((id) => !hay.has(id))) recibir(pedirProyectos());
  }, [recibir]);
  const { ids, mal, buscando, corta, reintentar: buscarOtraVez } = useBusqueda(frase, alHallarNuevos);
  const busca = useDeferredValue(sinTildes(frase)); // la caja responde primero; la lista, enseguida
  const plano = frase || vencidos || clase || estado;
  const base = useMemo(() => {
    const deClase = clase ? todos.filter(TIPOS.find((t) => t.key === clase)?.es || (() => true)) : todos;
    return conEstado(vencidos ? deClase.filter((p) => p.vencidos > 0) : deClase, estado);
  }, [todos, clase, estado, vencidos]);
  const { hallados, soloTexto } = useMemo(() => {
    if (!busca) return { hallados: base, soloTexto: new Set() };
    const aLaVista = new Set(base.filter((p) => coincideRegistro(p, busca)));
    const l = base.filter((p) => aLaVista.has(p) || ids?.has(p.id));
    return { hallados: l, soloTexto: new Set(l.filter((p) => !aLaVista.has(p))) };
  }, [base, busca, ids]);
  const filtrar = (c) => {
    if ("tipo" in c) setClase(c.tipo);
    if ("estado" in c) setEstado(c.estado);
    if ("vencidos" in c) setVencidos(Boolean(c.vencidos));
    if ("q" in c) setTexto(c.q);
    anotar(c);
  };

  const delMes = todos.filter((p) => isDaily(p) && p.dia.startsWith(hoy.slice(0, 7)));
  const abiertos = todos.reduce((n, p) => n + p.abiertos, 0);

  // Al abrir una empresa se cierra la anterior y la página se corre: lo que se tocó se queda bajo el dedo, o más arriba si hace falta para
  // que se vea completo su primer reporte con su botón Descargar.
  const ancla = useRef(null);
  const llegada = useRef(Boolean(state?.sitio)); // al volver de un proyecto: su empresa, a la vista
  const alternar = (e, boton) => {
    const abre = e.id !== abierta?.id;
    const nuevo = abre ? String(e.id) : NINGUNA;
    ancla.current = { id: e.id, y: boton.getBoundingClientRect().top, abre };
    setCliente(nuevo);
    setVer("");
    anotar({ cliente: nuevo, ver: "" });
  };
  useLayoutEffect(() => {
    if (!projects) return;
    const llega = llegada.current && document.querySelector(".bit-empresa.es-abierta [data-empresa]");
    if (llegada.current) window.scrollTo({ top: 0, behavior: "instant" });
    llegada.current = false;
    if (!ancla.current && !llega) return;
    const { id, y, abre } = ancla.current || { id: llega.dataset.empresa, y: Infinity, abre: true };
    ancla.current = null;
    const boton = document.querySelector(`.bit [data-empresa="${id}"]`);
    const bloque = boton.closest(".bit-empresa");
    const ahora = bloque.getBoundingClientRect().top;
    const primero = abre && bloque.querySelector(".bit-renglon .bot");
    const alto = primero ? primero.getBoundingClientRect().bottom - ahora + 24 : 420;
    const quiere = Math.max(12, abre ? Math.min(y, window.innerHeight - alto) : y);
    if (!llega || ahora > quiere) window.scrollBy({ top: ahora - quiere, behavior: "instant" });
    if (!llega) boton.focus({ preventScroll: true });
  }, [cliente, projects]);

  const bajarMes = async (mes, system, onProgreso) => {
    try {
      const res = await downloadInformeMensualPdf({ client: abierta, projectIds: abierta.items.map((p) => p.id), month: mes, system: system || null }, onProgreso);
      if (res.cancelled) return false;
      if (res.empty) { fallo("Sin trabajos en ese mes", system ? "Ese cliente no tiene trabajos de ese apartado en el mes elegido." : "Ese cliente no tiene reportes en el mes elegido."); return false; }
      if (res.firmaMissing) fallo(...SIN_FIRMA);
      else if (res.sinMedir) fallo(...SIN_MEDIR);
      else avisar("Reporte del mes descargado");
      return true;
    } catch (e) {
      console.error(e);
      fallo("No se pudo generar el informe", "Revise su conexión e intente de nuevo.");
      return false;
    }
  };

  // ?nuevo=reporte: el formulario ocupa la página; el atrás del navegador vuelve a esta lista
  const nuevoReporte = () => navigate({ search: `?${new URLSearchParams({ ...Object.fromEntries(params), nuevo: "reporte" })}` }, { state: { interna: true, deLista: true } });
  if (params.get("nuevo") === "reporte") {
    return <BitacoraEditor defaultClientId={elegida} onClose={() => (state?.deLista ? navigate(-1) : navigate(RUTA, { replace: true }))} onSaved={(id) => { avisar("Reporte guardado"); navigate(`${RUTA}/${id}`, { replace: true }); }} />;
  }

  let contenido;
  if (!projects && error) {
    contenido = (
      <section className="bit-hoja bit-nada" role="alert">
        <AlertTriangle aria-hidden="true" /><h2 className="tit">No se pudo cargar la bitácora</h2><p>Revise su conexión. Todo sigue guardado.</p>
        <button type="button" className="bot bot-azul" disabled={cargando} onClick={reintentar}>{cargando ? "Cargando..." : "Reintentar"}</button>
      </section>
    );
  } else if (!projects) {
    contenido = (
      <div aria-busy="true" aria-label="Cargando bitácora">
        <div className="bit-empresa es-abierta"><div className="bit-tapa es-empresa"><span className="bit-corte es-naranja" /><span className="bit-corte es-azul" /><span className="bit-corte" /><div className="bit-tapa-t"><i className="hueso" style={{ width: "80%", height: 36 }} /><i className="hueso" style={{ width: "54%", height: 14, marginTop: 18 }} /></div></div><div className="bit-barra" /></div>
        {[1, 2, 3].map((i) => <div key={i} className="bit-empresa bit-cerrada"><span className="bit-corte" /><span className="bit-cerrada-t"><i className="hueso" style={{ width: "46%", height: 18 }} /><i className="hueso" style={{ width: "28%", height: 13, marginTop: 10 }} /></span></div>)}
      </div>
    );
  } else if (!projects.length) {
    contenido = (
      <section className="bit-hoja bit-nada">
        <BookOpen aria-hidden="true" /><h2 className="tit">Aún no hay registros</h2><p>Cree el primero al regresar de una visita.</p>
        <button type="button" className="bot bot-naranja" onClick={() => nuevoReporte()}><Plus aria-hidden="true" />Nuevo reporte diario</button>
      </section>
    );
  } else if (plano) {
    const n = hallados.length;
    const filtrado = vencidos || clase || estado;
    const cuenta = frase ? plural(n, "resultado", "resultados") : plural(n, "registro", "registros");
    contenido = (
      <div className="bit-lista">
        <div className="bit-lista-cab">
          <p className="bit-semana" role="status">
            {buscando ? (n ? `${cuenta} hasta ahora. Buscando también dentro de los registros...` : "Buscando dentro de los registros...") : mal ? (n ? `${cuenta} a primera vista: faltó buscar dentro de los registros` : "Búsqueda sin terminar") : `${cuenta} en todas las empresas${corta ? ". Con dos letras o más se busca también dentro de los registros" : ""}`}
          </p>
          {(filtrado || frase) && <button type="button" className="bot bot-linea" onClick={() => filtrar({ q: "", tipo: "", estado: "", vencidos: "" })}><X aria-hidden="true" />{filtrado && frase ? "Quitar búsqueda y filtros" : filtrado ? "Quitar filtros" : "Quitar búsqueda"}</button>}
        </div>
        {n ? <ListaPlana key={`${clase}|${estado}|${vencidos}`} items={hallados} busca={busca} porTexto={(p) => soloTexto.has(p)} />
          : buscando ? <div className="bit-hoja bit-nada" aria-busy="true"><Search aria-hidden="true" /><b className="tit">Buscando «{frase}»</b><p>Se está leyendo el texto de todos los registros.</p></div>
            : mal ? <div className="bit-hoja bit-nada" role="alert"><AlertTriangle aria-hidden="true" /><b className="tit">No se pudo terminar la búsqueda</b><p>Ningún título ni empresa coincide, pero no se pudo mirar dentro de los registros.</p><button type="button" className="bot bot-azul" onClick={buscarOtraVez}>Buscar otra vez</button></div>
              : <div className="bit-hoja bit-nada"><Search aria-hidden="true" /><b className="tit">{frase ? "Nada coincide con esa búsqueda" : "No hay registros con esos filtros"}</b><p>{corta ? "Escriba al menos dos letras para buscar dentro de los registros." : frase && filtrado ? "Pruebe sin los filtros o con menos letras." : frase ? "Pruebe con menos letras, el nombre de la empresa o el número de cotización." : "Pruebe con otro tipo de trabajo u otro estado."}</p></div>}
      </div>
    );
  } else {
    contenido = empresas.map((e) => (e === abierta
      ? <EmpresaAbierta key={e.id} empresa={e} logo={logos[e.id]} hoy={hoy} ver={ver} onVer={(k) => { setVer(k); anotar({ ver: k }); }} onCerrar={(ev) => alternar(e, ev.currentTarget)} onBajarMes={bajarMes} />
      : <EmpresaCerrada key={e.id} empresa={e} logo={logos[e.id]} hoy={hoy} onAbrir={(ev) => alternar(e, ev.currentTarget)} />));
  }

  const botonVencidos = conVencidos.length > 0 && (
    <button type="button" className={`bit-vencidos ${vencidos ? "es-activo" : ""}`} aria-pressed={vencidos} onClick={() => filtrar({ vencidos: vencidos ? "" : "1" })}>
      <AlertTriangle aria-hidden="true" /><span>{plural(conVencidos.length, "registro", "registros")} con <i>pendientes </i>vencidos</span>{vencidos ? <><X aria-hidden="true" /><u>Quitar filtro</u></> : <u>Ver solo esos</u>}
    </button>
  );
  return (
    <div className="pantalla bit">
      <header className="bit-cab">
        <div>
          <h1 className="tit">Bitácora por empresa</h1>
          {projects?.length > 0 && <p>En {MESES[Number(hoy.slice(5, 7)) - 1]}: <b>{delMes.length}</b> {delMes.length === 1 ? "reporte diario" : "reportes diarios"}, <b>{delMes.reduce((n, p) => n + p.fotos, 0)}</b> fotos y <b>{abiertos}</b> {abiertos === 1 ? "pendiente abierto" : "pendientes abiertos"}</p>}
        </div>
        {!angosta && botonVencidos}
      </header>
      <div className="bit-herramientas">
        <label className="busca"><Search aria-hidden="true" />
          <input type="search" value={texto} autoComplete="off" maxLength={100} placeholder="Buscar en todas las empresas" aria-label="Buscar en todas las empresas por proyecto, cotización, sistema, cliente o cualquier texto del registro" onChange={(e) => { setTexto(e.target.value); anotar({ q: e.target.value.trim() }); }} />
        </label>
        <div className="bit-acciones">
          <Link to="/app/bitacora/pendientes" className="bot bot-linea"><ListChecks aria-hidden="true" />Pendientes</Link>
          <button type="button" className="bot bot-linea" aria-label="Nuevo proyecto o soporte" onClick={() => setCreando(true)}><Plus aria-hidden="true" />Proyecto o soporte</button>
          <button type="button" className="bot bot-naranja" onClick={() => nuevoReporte()}><Plus aria-hidden="true" />Nuevo reporte diario</button>
        </div>
        {projects?.length > 0 && (
          <div className="bit-generales" role="group" aria-label="Filtrar todas las empresas">
            {angosta ? (
              <>
                <Elegir rotulo="Tipo de trabajo, en todas las empresas" valor={clase} onCambiar={(v) => filtrar({ tipo: v })} opciones={CLASES.map(([k, t]) => [k, k ? t : "Todo tipo"])} />
                <Elegir rotulo="Estado, en todas las empresas" valor={estado} onCambiar={(v) => filtrar({ estado: v })} opciones={ESTADOS.map(([k, t]) => [k, k ? t : "Todo estado"])} />
                {botonVencidos}
              </>
            ) : (
              <>
                <b>En todas las empresas</b>
                <div className="bit-seg" role="group" aria-label="Tipo de trabajo">{CLASES.map(([k, t]) => <button key={t} type="button" aria-pressed={clase === k} onClick={() => filtrar({ tipo: k })}>{t}</button>)}</div>
                <div className="bit-seg" role="group" aria-label="Estado">{ESTADOS.map(([k, t]) => <button key={t} type="button" aria-pressed={estado === k} onClick={() => filtrar({ estado: k })}>{t}</button>)}</div>
              </>
            )}
          </div>
        )}
      </div>
      {contenido}
      <div className="bit-fallos">
        {projects && error && <AvisoFallo ocupado={cargando} onReintentar={reintentar}>No se pudo actualizar la lista: se ve la última que cargó.</AvisoFallo>}
        {plano && mal && hallados.length > 0 && <AvisoFallo onReintentar={buscarOtraVez}>No se pudo buscar dentro de los registros: puede haber más resultados.</AvisoFallo>}
        <AvisoFotos />
      </div>

      {creando && <BitacoraProjectModal defaultClientId={elegida} onClose={() => setCreando(false)} onCreated={(p) => navigate(`${RUTA}/${p.id}`)} />}
    </div>
  );
}
