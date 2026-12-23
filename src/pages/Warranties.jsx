import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, Plus, Search, ShieldCheck, Truck } from "lucide-react";
import { warrantyService } from "../services/warranty.service";
import { supplierService } from "../services/supplier.service";
import SupplierModal from "../components/SupplierModal";
import { FichaGarantia, FichaProveedor } from "../components/garantias/Fichas";
import BarraLista from "../components/plataforma/BarraLista";
import ConfirmarBorrado from "../components/plataforma/ConfirmarBorrado";
import Marca from "../components/plataforma/Marca";
import Ventana from "../components/plataforma/Ventana";
import { useAvisos } from "../components/plataforma/avisos";
import { formatWarrantyId } from "../utils/formatters";
import { equiposDe, faltaAlgo, hallarGarantia, hallarProveedor } from "../utils/garantias";
import { useMedia } from "../utils/useMedia";
import { fechaCorta, plural, sinTildes } from "../utils/vigencia";
import "./solicitudes.css";
import "./garantias.css";

const RUTA = "/app/warranties";
const PROVEEDORES = "proveedores";
const traer = () => Promise.allSettled([warrantyService.getAll(), supplierService.getAll()]);
const porNombre = (a, b) => a.name.localeCompare(b.name, "es");
const porFolio = (a, b) => b.correlativo - a.correlativo;

// Una columna: el renglón es un enlace que abre el proyecto o el proveedor en su página. Dos: lo elige y se lee al lado.
function Renglon({ id, titulo, busca, elegido, enlace, onElegir, children }) {
  const clase = `soli-renglon ${elegido ? "es-elegido" : ""}`;
  const contenido = <><b title={titulo}><Marca texto={titulo} busca={busca} /></b>{children}</>;
  return (
    <li>
      {enlace ? <Link className={clase} data-abre={id} onClick={onElegir} {...enlace}>{contenido}</Link>
        : <button type="button" className={clase} data-abre={id} aria-current={elegido ? "true" : undefined} onClick={onElegir}>{contenido}</button>}
    </li>
  );
}

const Hallado = ({ h, busca }) => <span className="es-hallado">{h.antes}<Marca texto={h.texto} busca={busca} numero={h.numero} /></span>;

function DatosGarantia({ g, h, busca }) {
  const n = g.items?.length || 0;
  return (
    <>
      <div className="gar-linea"><span><Marca texto={g.client?.name || "Sin cliente"} busca={busca} /></span><span className="es-folio"><Marca texto={formatWarrantyId(g.correlativo)} busca={busca} /></span></div>
      <div className="gar-linea">
        {h.texto ? <Hallado h={h} busca={busca} /> : <span>{plural(n, "equipo", "equipos")}</span>}
        {g.clientInvoiceNumber
          ? <span><strong><Marca texto={g.clientInvoiceNumber} busca={busca} numero /></strong> {g.clientInvoiceDate && <span className="junto">{fechaCorta(g.clientInvoiceDate)}</span>}</span>
          : <span className="es-falta">Sin facturar</span>}
      </div>
    </>
  );
}

// n: cuántos equipos se le han comprado; null si las garantías no cargaron
function DatosProveedor({ p, h, busca, n }) {
  return (
    <>
      <div className="gar-linea"><span>{p.contactName ? <Marca texto={p.contactName} busca={busca} /> : "Sin contacto"}</span><span className="es-folio">{p.phone ? <Marca texto={p.phone} busca={busca} numero /> : "Sin teléfono"}</span></div>
      <div className="gar-linea">
        {h.texto ? <Hallado h={h} busca={busca} /> : <span>{n === null ? "" : n ? plural(n, "equipo", "equipos") : "Sin equipos"}</span>}
        <span>{p.taxId ? `NIT ${p.taxId}` : "Sin NIT"}</span>
      </div>
    </>
  );
}

// Garantías: qué equipo se compró, a quién y con qué factura. Proyectos y proveedores comparten pantalla; vista, filtro y elegido
// viven en la dirección para que Atrás los conserve.
export default function Warranties() {
  const { avisar, fallo } = useAvisos();
  const navigate = useNavigate();
  const [garantias, setGarantias] = useState(null); // null = primera carga
  const [proveedores, setProveedores] = useState(null);
  const [errores, setErrores] = useState({ garantias: false, proveedores: false });
  const [cargando, setCargando] = useState(true);
  const [ventana, setVentana] = useState(null); // { tipo: proveedor, p, foco } | { tipo: borrarGarantia, g } | { tipo: borrarProveedor | conEquipos, p, texto }
  const una = useMedia("(max-width: 787px)");
  const zonas = useRef(null);
  const lista = useRef(null);
  const buscador = useRef(null);
  const enfocar = useRef(null); // renglón que debe recibir el foco al terminar de pintar

  const { key: visita, state } = useLocation();
  const [params, setParams] = useSearchParams();
  const enProveedores = params.get("vista") === PROVEEDORES;
  const soloFaltan = params.get("filtro") === "faltan";
  const ver = Number(params.get("ver")) || null;
  const [texto, setTexto] = useState(params.get("q") || "");
  // se llegó por un enlace (menú, ficha): manda lo que diga la dirección, no lo que quedó escrito
  const [visitaVista, setVisitaVista] = useState(visita);
  if (visita !== visitaVista) {
    setVisitaVista(visita);
    if (!state?.interna) setTexto(params.get("q") || "");
  }

  const direccion = (cambios) => {
    const todo = { vista: enProveedores ? PROVEEDORES : "", filtro: soloFaltan ? "faltan" : "", q: texto.trim(), ver: "", ...cambios };
    return Object.fromEntries(Object.entries(todo).filter(([, v]) => v));
  };
  const cambiar = (cambios) => {
    setParams(direccion(cambios), { replace: true, state: { interna: true } });
    if (lista.current && !cambios.ver) lista.current.scrollTop = 0;
  };

  const recibir = useCallback(([g, p]) => {
    [g, p].forEach((r) => { if (r.status === "rejected") console.error(r.reason); });
    if (g.status === "fulfilled") setGarantias([...g.value].sort(porFolio));
    if (p.status === "fulfilled") setProveedores([...p.value].sort(porNombre));
    setErrores({ garantias: g.status === "rejected", proveedores: p.status === "rejected" });
    setCargando(false);
  }, []);
  useEffect(() => { traer().then(recibir); }, [recibir]);

  const busca = sinTildes(texto.trim());
  const hallados = useMemo(() => {
    const [todos, hallar] = enProveedores ? [proveedores, hallarProveedor] : [garantias, hallarGarantia];
    return (todos || []).flatMap((x) => { const h = hallar(x, busca); return h ? [{ x, h }] : []; });
  }, [enProveedores, garantias, proveedores, busca]);
  const falta = enProveedores ? faltaAlgo : (g) => !g.clientInvoiceNumber;
  const pendientes = hallados.filter(({ x }) => falta(x));
  const visibles = soloFaltan ? pendientes : hallados;
  const actual = una ? null : (visibles.find(({ x }) => x.id === ver) || visibles[0])?.x;
  const solo = una && enProveedores && ver ? proveedores?.find((p) => p.id === ver) : null; // el proveedor en su página

  const elegir = (id) => {
    cambiar({ ver: id });
    if (zonas.current?.getBoundingClientRect().top < 0) zonas.current.scrollIntoView();
  };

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

  // Al volver de una página, su renglón queda a la vista y con el foco.
  const volverA = state?.volverA;
  const listo = Boolean(enProveedores ? proveedores : garantias);
  useEffect(() => {
    if (!una || !listo || !volverA) return;
    const el = document.querySelector(`.gar [data-abre="${volverA}"]`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center" });
  }, [una, listo, volverA]);
  useEffect(() => { if (solo?.id) window.scrollTo(0, 0); }, [solo?.id]);

  const alTeclear = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const boton = e.target.closest(".soli-renglon");
    if (!boton && e.target !== buscador.current) return;
    e.preventDefault();
    const todos = [...(lista.current?.querySelectorAll(".soli-renglon") || [])];
    const i = boton ? todos.indexOf(boton) + (e.key === "ArrowDown" ? 1 : -1) : 0;
    if (i < 0) { buscador.current.focus(); return; }
    if (!todos[i]) return;
    if (una) { todos[i].focus(); return; }
    const { id } = visibles[i].x;
    if (id === actual?.id) todos[i].focus({ preventScroll: true });
    else { enfocar.current = id; elegir(id); }
  };

  const verProveedor = (id) => `${RUTA}?vista=${PROVEEDORES}&ver=${id}`;
  const verGarantia = (id) => (una ? `${RUTA}/${id}` : `${RUTA}?ver=${id}`);

  const eliminarGarantia = async () => {
    const { g } = ventana;
    try {
      await warrantyService.delete(g.id);
      setGarantias((prev) => prev.filter((x) => x.id !== g.id));
      avisar("Proyecto eliminado");
    } catch (e) {
      console.error(e);
      fallo("No se pudo eliminar el proyecto", `${formatWarrantyId(g.correlativo)} sigue guardado. ${e.response?.data?.error || "Intente de nuevo."}`);
    }
    setVentana(null);
  };

  const pedirBorrarProveedor = (p) => {
    const n = garantias ? equiposDe(p, garantias).length : 0; // sin garantías a la vista decide el servidor
    setVentana(n ? { tipo: "conEquipos", p, texto: `${p.name} tiene ${plural(n, "equipo", "equipos")} en garantías.` } : { tipo: "borrarProveedor", p });
  };
  const eliminarProveedor = async () => {
    const { p } = ventana;
    try {
      await supplierService.delete(p.id);
      setProveedores((prev) => prev.filter((x) => x.id !== p.id));
      setVentana(null);
      avisar("Proveedor eliminado");
      if (solo) cambiar({});
    } catch (e) {
      console.error(e);
      const detalle = e.response?.data?.error;
      // 400: el servidor no borra un proveedor con equipos (pudieron registrarse desde otro equipo)
      if (e.response?.status === 400) { setVentana({ tipo: "conEquipos", p, texto: detalle }); return; }
      setVentana(null);
      fallo("No se pudo eliminar el proveedor", `${p.name} sigue guardado. ${detalle || "Intente de nuevo."}`);
    }
  };

  const proveedorGuardado = (guardado) => {
    const esNuevo = !ventana.p;
    setProveedores((prev) => [...(prev || []).filter((p) => p.id !== guardado.id), guardado].sort(porNombre));
    // cada equipo trae una copia de su proveedor: se pone al día sin volver a pedir todo
    setGarantias((prev) => prev?.map((g) => ({ ...g, items: g.items?.map((i) => (i.supplierId === guardado.id ? { ...i, supplier: guardado } : i)) })));
    if (una && esNuevo) { navigate(verProveedor(guardado.id)); return; }
    setTexto("");
    cambiar({ q: "", filtro: "", ver: guardado.id });
  };

  const editarProveedor = (p, foco) => setVentana({ tipo: "proveedor", p, foco });
  const reintentar = () => { setCargando(true); traer().then(recibir); };
  const fichaProveedor = (p) => <FichaProveedor key={p.id} p={p} garantias={garantias} busca={busca} aGarantia={verGarantia} onEditar={editarProveedor} onEliminar={pedirBorrarProveedor} cargando={cargando} onReintentar={reintentar} />;

  // cada vista depende solo de lo suyo: si fallan las garantías, los proveedores se pueden consultar igual
  const error = enProveedores ? errores.proveedores : errores.garantias;
  const primeraCarga = !error && (enProveedores ? proveedores : garantias) === null;
  const vacio = !error && !primeraCarga && (enProveedores ? proveedores : garantias).length === 0;
  const que = enProveedores ? "proveedor" : "proyecto";
  const botonNuevo = (largo) => {
    const contenido = <><Plus aria-hidden="true" /><span>Nuevo<span className={largo ? undefined : "soli-largo"}> {que}</span></span></>;
    return enProveedores ? <button type="button" className="bot bot-naranja" aria-label="Nuevo proveedor" onClick={() => editarProveedor(null)}>{contenido}</button>
      : <Link className="bot bot-naranja" aria-label="Nuevo proyecto" to={`${RUTA}/new`}>{contenido}</Link>;
  };

  const filtros = [["", "Todos", hallados.length], ["faltan", enProveedores ? "Por completar" : "Sin facturar", pendientes.length]];
  const elegirZona = (
    <section className="soli-elegir entra" style={{ "--i": 1 }} aria-label={`Elegir ${que}`} onKeyDown={alTeclear}>
      <label className="busca">
        <Search aria-hidden="true" />
        <input ref={buscador} type="search" value={texto} autoComplete="off" placeholder={enProveedores ? "Nombre, contacto o teléfono" : "Folio, factura, serie o cliente"}
          aria-label={enProveedores ? "Buscar proveedor por nombre, contacto, teléfono, NIT o correo" : "Buscar por folio, cliente, título, factura, proveedor, equipo o número de serie"}
          onChange={(e) => { setTexto(e.target.value); if (ver) cambiar({ q: "" }); else if (lista.current) lista.current.scrollTop = 0; }} />
      </label>
      <div className="soli-filtro" role="group" aria-label="Filtrar">
        {filtros.map(([valor, nombre, n]) => (
          <button key={nombre} type="button" aria-pressed={soloFaltan === Boolean(valor)} disabled={primeraCarga} onClick={() => cambiar({ filtro: valor })}>{nombre}{!primeraCarga && <span>{n}</span>}</button>
        ))}
      </div>
      <div className="soli-marco">
        {primeraCarga ? (
          <ul className="soli-lista">
            {[76, 58, 82, 64, 70].map((w) => <li key={w}><div className="soli-renglon es-espera"><i className="hueso" style={{ width: `${w}%`, height: 15 }} /><i className="hueso" style={{ width: "52%", height: 12 }} /><i className="hueso" style={{ width: "34%", height: 12 }} /></div></li>)}
          </ul>
        ) : visibles.length ? (
          <>
            <ul className="soli-lista" ref={lista}>
              {visibles.map(({ x, h }) => (
                <Renglon key={x.id} id={x.id} titulo={enProveedores ? x.name : x.title} busca={busca} elegido={x === actual}
                  enlace={una ? { to: enProveedores ? { search: `?${new URLSearchParams(direccion({ ver: x.id }))}` } : `${RUTA}/${x.id}`, state: { interna: true, busqueda: `?${new URLSearchParams(direccion({}))}` } } : null}
                  onElegir={una ? () => cambiar({}) /* Atrás vuelve a esta misma lista */ : () => elegir(x.id)}>
                  {enProveedores ? <DatosProveedor p={x} h={h} busca={busca} n={garantias && equiposDe(x, garantias).length} /> : <DatosGarantia g={x} h={h} busca={busca} />}
                </Renglon>
              ))}
            </ul>
            {!una && <BarraLista lista={lista} n={visibles.length} />}
          </>
        ) : (
          <div className="soli-nada">
            <b className="tit">{busca ? "Nada coincide" : "Todo está completo"}</b>
            {busca ? `Pruebe con menos letras${soloFaltan ? " o con Todos" : ""}.` : enProveedores ? "Todos tienen teléfono, correo y NIT." : "Todos los proyectos ya están facturados."}
          </div>
        )}
      </div>
    </section>
  );

  let contenido;
  if (error) {
    contenido = (
      <section className="soli-aviso" role="alert">
        <h2 className="tit">No se pudieron cargar {enProveedores ? "los proveedores" : "las garantías"}</h2>
        <p>Revise su conexión. Todo sigue guardado.</p>
        <button type="button" className="bot bot-azul" disabled={cargando} onClick={reintentar}>{cargando ? "Cargando..." : "Reintentar"}</button>
      </section>
    );
  } else if (vacio) {
    contenido = (
      <section className="soli-aviso">
        <h2 className="tit">Todavía no hay {enProveedores ? "proveedores" : "garantías"}</h2>
        <p>{enProveedores ? "Registre a quién le compra para poder elegirlo en cada equipo." : "Registre qué equipo compró, a quién y con qué factura. Cuando algo falle, lo encuentra aquí por su serie."}</p>
        {botonNuevo(true)}
      </section>
    );
  } else {
    contenido = (
      <div className="soli-zonas" ref={zonas} aria-busy={primeraCarga}>
        {elegirZona}
        {!una && (primeraCarga ? (
          <article className="soli-ficha entra" style={{ "--i": 2 }} aria-hidden="true">
            <header><i className="hueso" style={{ width: "38%", height: 13 }} /><i className="hueso" style={{ width: "70%", height: 26 }} /></header>
            <div className="gar-compras" style={{ paddingTop: 28 }}>
              {[1, 2].map((k) => <div key={k} className="gar-compra"><div className="gar-hoja" style={{ height: 104 }} /><div><i className="hueso" style={{ width: "56%", height: 15 }} /><br /><i className="hueso" style={{ width: "90%", height: 13 }} /></div></div>)}
            </div>
          </article>
        ) : actual ? (
          <div className="entra" style={{ "--i": 2 }}>
            {enProveedores ? fichaProveedor(actual)
              : <FichaGarantia key={actual.id} g={actual} busca={busca} aProveedor={verProveedor} onEliminar={(g) => setVentana({ tipo: "borrarGarantia", g })} />}
          </div>
        ) : <div className="soli-hueco">Aquí se abre el {que} que elija.</div>)}
      </div>
    );
  }

  return (
    <div className={`pantalla soli gar ${una ? "es-una" : ""} ${solo ? "soli-pagina" : ""}`}>
      {solo ? (
        <>
          <Link className="volver" to={{ search: `?${new URLSearchParams(direccion({}))}` }} state={{ interna: true, volverA: solo.id }}><ChevronLeft aria-hidden="true" />Volver al listado</Link>
          {fichaProveedor(solo)}
        </>
      ) : (
        <>
          <header className="soli-cab entra">
            <h1 className="tit">Garantías</h1>
            <div className="soli-botones">
              <div className="soli-vista" role="group" aria-label="Qué ver">
                {[["", "Proyectos", <ShieldCheck key="i" aria-hidden="true" />], [PROVEEDORES, "Proveedores", <Truck key="i" aria-hidden="true" />]].map(([valor, nombre, icono]) => (
                  <button key={nombre} type="button" aria-pressed={enProveedores === Boolean(valor)} onClick={() => { setTexto(""); cambiar({ vista: valor, q: "", filtro: "" }); }}>{icono}{nombre}</button>
                ))}
              </div>
              {!vacio && botonNuevo(false)}
            </div>
          </header>
          {contenido}
        </>
      )}

      {ventana?.tipo === "proveedor" && <SupplierModal isOpen supplierToEdit={ventana.p} foco={ventana.foco} onClose={() => setVentana(null)} onSuccess={proveedorGuardado} />}
      {ventana?.tipo === "borrarGarantia" && (
        <ConfirmarBorrado titulo={`¿Eliminar ${formatWarrantyId(ventana.g.correlativo)}?`} onConfirmar={eliminarGarantia} onCerrar={() => setVentana(null)}
          texto={`Se borra "${ventana.g.title}" con ${plural(ventana.g.items?.length || 0, "equipo registrado", "equipos registrados")}. No se puede deshacer.`} />
      )}
      {ventana?.tipo === "borrarProveedor" && (
        <ConfirmarBorrado titulo={`¿Eliminar a ${ventana.p.name}?`} texto={garantias ? "No tiene equipos registrados. No se puede deshacer." : "Si tiene equipos en garantías, no se borrará. No se puede deshacer."} onConfirmar={eliminarProveedor} onCerrar={() => setVentana(null)} />
      )}
      {ventana?.tipo === "conEquipos" && (
        <Ventana titulo="Este proveedor no se puede eliminar" alerta onCerrar={() => setVentana(null)}>
          <p>{ventana.texto}</p>
          <div className="ventana-pie"><button type="button" className="bot bot-azul" data-foco onClick={() => setVentana(null)}>Entendido</button></div>
        </Ventana>
      )}
    </div>
  );
}
