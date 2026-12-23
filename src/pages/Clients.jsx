import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ChevronUp, Copy, Merge, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { clientService } from "../services/client.service";
import ClientModal from "../components/ClientModal";
import ConfirmarBorrado from "../components/plataforma/ConfirmarBorrado";
import FusionarCliente from "../components/plataforma/FusionarCliente";
import Ventana from "../components/plataforma/Ventana";
import { useAvisos } from "../components/plataforma/avisos";
import { useAuth } from "../context/AuthContext";
import { useMedia } from "../utils/useMedia";
import { coincideNumero, plural, sinSeparadores, sinTildes } from "../utils/vigencia";
import "./clientes.css";

const FILA = 62;            // alto fijo del renglón (igual en clientes.css): la lista muestra siempre renglones enteros
const ALTO_FUERA = 342;     // lo que ocupan la barra, el título, el buscador y los márgenes
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const NECESARIOS = ["phone", "email", "taxId"];
const BUSCABLES = [["name"], ["contactName"], ["taxId", "NIT "], ["phone"], ["email"], ["address"]];

const NUMEROS = ["taxId", "phone"]; // se buscan con o sin guion

const coincide = (c, k, busca) => sinTildes(c[k]).includes(busca) || (NUMEROS.includes(k) && coincideNumero(c[k], busca));
const porNombre = (a, b) => a.name.localeCompare(b.name, "es");
const incompleto = (c) => NECESARIOS.some((k) => !c[k]?.trim());
const filasQueCaben = () => Math.max(6, Math.floor((window.innerHeight - ALTO_FUERA) / FILA));

// Resalta lo buscado dentro del texto, sin importar tildes ni mayúsculas. numero: tampoco importan los guiones.
function Marca({ texto, busca, numero = false }) {
    const plano = sinTildes(texto);
    let i = busca && plano.length === texto.length ? plano.indexOf(busca) : -1;
    let fin = i + busca.length;
    if (i < 0 && numero && coincideNumero(texto, busca)) {
        const lugares = [...texto].flatMap((letra, n) => (sinSeparadores(letra) ? [n] : [])); // dónde está cada cifra en el texto original
        const desde = sinSeparadores(texto).indexOf(sinSeparadores(busca));
        i = lugares[desde];
        fin = lugares[desde + sinSeparadores(busca).length - 1] + 1;
    }
    if (i < 0) return texto;
    return <>{texto.slice(0, i)}<mark>{texto.slice(i, fin)}</mark>{texto.slice(fin)}</>;
}

function Copiar({ valor, que }) {
    const { avisar } = useAvisos();
    const copiar = async () => {
        try {
            await navigator.clipboard.writeText(valor);
            avisar(`Copiado: ${valor}`);
        } catch {
            avisar(`No se pudo copiar ${que}`);
        }
    };
    return <button type="button" className="bot-ic" aria-label={`Copiar ${que}`} title={`Copiar ${que}`} onClick={copiar}><Copy aria-hidden="true" /></button>;
}

function Dato({ rotulo, que, valor, ancho, onAgregar, children }) {
    return (
        <div className={ancho ? "es-todo" : undefined}>
            <dt>{rotulo}</dt>
            <dd>{valor ? <><span>{children || valor}</span><Copiar valor={valor} que={que} /></> : <button type="button" className="cli-agregar" onClick={onAgregar}>Agregar {que}</button>}</dd>
        </div>
    );
}

function Ficha({ c, conNombre, isAdmin, onEditar, onFusionar, onEliminar }) {
    const alta = c.createdAt ? new Date(c.createdAt) : null;
    const [usuario, dominio] = (c.email || "").split("@");
    return (
        <article className="cli-ficha" aria-label={`Ficha de ${c.name}`}>
            <header className="cli-tapa">
                {conNombre && <h2 className={`tit ${c.name.length > 42 ? "es-extenso" : ""}`}>{c.name}</h2>}
                <p>{alta && <>Cliente desde <span className="junto">{MESES[alta.getMonth()]} de {alta.getFullYear()}</span></>}</p>
                <span className="cli-acciones">
                    <button type="button" className="bot bot-linea" onClick={() => onEditar(c)}><Pencil aria-hidden="true" />Editar</button>
                    {isAdmin && <button type="button" className="bot-ic" aria-label="Fusionar con otro cliente" title="Fusionar con otro cliente" onClick={() => onFusionar(c)}><Merge aria-hidden="true" /></button>}
                    <button type="button" className="bot-ic es-rojo" aria-label="Eliminar cliente" title="Eliminar cliente" onClick={() => onEliminar(c)}><Trash2 aria-hidden="true" /></button>
                </span>
            </header>
            <div className="cli-llamar">
                <p>{c.contactName || "Sin persona de contacto"}</p>
                <div>
                    {c.phone
                        ? <><a className={`tit ${c.phone.length > 14 ? "es-extenso" : ""}`} href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a><Copiar valor={c.phone} que="teléfono" /></>
                        : <button type="button" className="cli-agregar es-grande" onClick={() => onEditar(c, "phone")}>Agregar teléfono</button>}
                </div>
            </div>
            <dl>
                <Dato rotulo="Correo" que="correo" valor={c.email} ancho onAgregar={() => onEditar(c, "email")}>
                    <a href={`mailto:${c.email}`}>{usuario}{dominio !== undefined && <><wbr />@{dominio}</>}</a>
                </Dato>
                <Dato rotulo="NIT" que="NIT" valor={c.taxId} onAgregar={() => onEditar(c, "taxId")} />
                <Dato rotulo="Dirección" que="dirección" valor={c.address} onAgregar={() => onEditar(c, "address")} />
            </dl>
            <footer>
                <span className="cli-carpetita" aria-hidden="true"><i /></span>
                <b className="tit">Cotizaciones</b>
                <Link className="bot bot-suave" to="/app/quotations" state={{ buscar: c.name }}>Abrir carpeta</Link>
            </footer>
        </article>
    );
}

function Renglon({ c, campo, busca, elegido, una, onElegir, children }) {
    const [clave, antes = ""] = campo;
    const otro = busca && clave !== "name" && clave !== "phone";
    return (
        <li>
            <button type="button" className={`cli-renglon ${elegido ? "es-elegido" : ""}`} onClick={onElegir}
                aria-expanded={una ? elegido : undefined} aria-current={!una && elegido ? "true" : undefined}>
                <span className="cli-nombre" title={c.name}><Marca texto={c.name} busca={busca} /></span>
                {una && elegido ? <ChevronUp aria-hidden="true" />
                    : otro ? <span className="cli-lado es-corto">{antes}<Marca texto={c[clave]} busca={busca} numero={clave === "taxId"} /></span>
                        : c.phone ? <span className="cli-lado"><Marca texto={c.phone} busca={busca} numero /></span>
                            : <span className="cli-lado es-corto">Sin teléfono</span>}
                {!una && elegido && <i className="cli-pliegue" aria-hidden="true" />}
            </button>
            {children}
        </li>
    );
}

const Hueso = ({ ancho, alto = 16 }) => <i className="hueso" style={{ width: ancho, height: alto }} />;

export default function Clients() {
    const { user } = useAuth();
    const isAdmin = user?.role === "ADMIN";
    const { avisar, fallo } = useAvisos();
    const [clients, setClients] = useState(null); // null = primera carga
    const [error, setError] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [porCompletar, setPorCompletar] = useState(false);
    const [ventana, setVentana] = useState(null); // { tipo: ficha | fusion | eliminar | conDatos, cliente, foco, nombre, detalle }
    const [caben, setCaben] = useState(filasQueCaben);
    // Una columna: la ficha se abre bajo su renglón. Dos: lista a la izquierda y ficha a la derecha.
    const una = useMedia("(max-width: 840px)");

    // ?highlight=<id>: viene del buscador global de la barra; abre la ficha de ese cliente
    const [searchParams] = useSearchParams();
    const { key: visita } = useLocation();
    const highlightId = Number(searchParams.get("highlight")) || null;
    const [elegido, setElegido] = useState(highlightId);
    const [visitaVista, setVisitaVista] = useState(visita);
    if (visita !== visitaVista) {
        setVisitaVista(visita);
        if (highlightId) { setElegido(highlightId); setSearchTerm(""); setPorCompletar(false); }
    }

    const lista = useRef(null);
    const buscador = useRef(null);
    const centrar = useRef(null); // "ver" | "foco": al terminar de pintar, dejar a la vista el renglón elegido

    const fetchClients = useCallback(async () => {
        setCargando(true);
        try {
            setClients([...await clientService.getAll()].sort(porNombre));
            setError(false);
        } catch (e) {
            console.error(e);
            setError(true);
        } finally {
            setCargando(false);
        }
    }, []);
    useEffect(() => { fetchClients(); }, [fetchClients]);

    useEffect(() => {
        const medir = () => setCaben(filasQueCaben());
        window.addEventListener("resize", medir);
        return () => window.removeEventListener("resize", medir);
    }, []);

    const busca = sinTildes(searchTerm.trim());
    const hallados = useMemo(() => (clients || []).flatMap((c) => {
        const campo = busca ? BUSCABLES.find(([k]) => coincide(c, k, busca)) : BUSCABLES[0];
        return campo && (!porCompletar || incompleto(c)) ? [{ c, campo }] : [];
    }), [clients, busca, porCompletar]);
    const faltantes = useMemo(() => (clients || []).filter(incompleto).length, [clients]);
    const actual = (hallados.find((h) => h.c.id === elegido) || (una ? null : hallados[0]))?.c;

    useEffect(() => { if (highlightId) centrar.current = "ver"; }, [visita, highlightId]);
    useEffect(() => {
        const boton = centrar.current && lista.current?.querySelector(".es-elegido");
        if (!boton) return;
        if (una) {
            const { top } = boton.getBoundingClientRect();
            if (top < 0 || top > window.innerHeight / 2) boton.scrollIntoView({ block: "start" });
        } else {
            const ul = lista.current;
            const i = [...ul.children].indexOf(boton.parentElement);
            const visibles = Math.round(ul.clientHeight / FILA);
            const primera = Math.round(ul.scrollTop / FILA);
            ul.scrollTop = (i < primera ? i : i >= primera + visibles ? i - visibles + 1 : primera) * FILA;
        }
        if (centrar.current === "foco") boton.focus({ preventScroll: true });
        centrar.current = null;
    });

    const elegir = (id, foco) => { setElegido(id); centrar.current = foco ? "foco" : "ver"; };
    const abrirFicha = (id) => { setSearchTerm(""); setPorCompletar(false); elegir(id, true); };

    // flechas arriba y abajo desde el buscador o un renglón
    const alTeclear = (e) => {
        if (una || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
        const enBuscador = e.target === buscador.current;
        if (!enBuscador && !e.target.closest(".cli-renglon")) return;
        e.preventDefault();
        const i = hallados.findIndex((h) => h.c === actual);
        const destino = hallados[enBuscador ? 0 : i + (e.key === "ArrowDown" ? 1 : -1)];
        if (destino) elegir(destino.c.id, true);
        else if (i === 0) buscador.current.focus();
    };

    const alGuardar = (guardado) => {
        setClients((prev) => [...(prev || []).filter((c) => c.id !== guardado.id), guardado].sort(porNombre));
        abrirFicha(guardado.id);
    };

    const handleDelete = async () => {
        const { cliente } = ventana;
        try {
            await clientService.delete(cliente.id);
            setClients((prev) => prev.filter((c) => c.id !== cliente.id));
            setElegido(null);
            setVentana(null);
            avisar("Cliente eliminado");
        } catch (e) {
            console.error(e);
            const detalle = e.response?.data?.error;
            // 400: el servidor no borra un cliente que ya tiene trabajo registrado
            if (e.response?.status === 400) { setVentana({ tipo: "conDatos", cliente, detalle }); return; }
            setVentana(null);
            fallo("No se pudo eliminar el cliente", `${cliente.name} sigue guardado. ${detalle || "Intente de nuevo."}`);
        }
    };

    const abrirFusion = (cliente) => {
        if (clients.length < 2) { fallo("No hay otro cliente", "Hace falta al menos otro cliente registrado para fusionar."); return; }
        setVentana({ tipo: "fusion", cliente });
    };

    const handleMerge = async (destino) => {
        const { cliente } = ventana;
        try {
            const r = await clientService.merge(cliente.id, destino.id);
            const movido = [[r.movedQuotations, "cotización", "cotizaciones"], [r.movedRequests, "solicitud", "solicitudes"], [r.movedWarranties, "garantía", "garantías"]]
                .filter(([n]) => n > 0).map((x) => plural(...x));
            setClients((prev) => prev.filter((c) => c.id !== cliente.id));
            setVentana(null);
            abrirFicha(destino.id);
            avisar(`Todo quedó en ${destino.name}${movido.length ? `: ${movido.join(", ")}` : ""}`);
        } catch (e) {
            console.error(e);
            setVentana(null);
            fallo("No se pudo fusionar", `Las dos fichas siguen como estaban. ${e.response?.data?.error || "Intente de nuevo."}`);
        }
    };

    const primeraCarga = clients === null && !error;
    const sinClientes = clients?.length === 0 && !error;
    const ficha = (c) => (
        <Ficha key={c.id} c={c} conNombre={!una} isAdmin={isAdmin} onEditar={(cliente, foco) => setVentana({ tipo: "ficha", cliente, foco })}
            onFusionar={abrirFusion} onEliminar={(cliente) => setVentana({ tipo: "eliminar", cliente })} />
    );
    const alto = (n) => (una ? undefined : { height: Math.min(n, caben) * FILA });
    const nuevo = (nombre) => setVentana({ tipo: "ficha", nombre, foco: nombre ? "taxId" : "name" });

    return (
        <div className="pantalla cli">
            <header className="cli-cab entra">
                <h1 className="tit">Clientes</h1>
                {!sinClientes && <button type="button" className="bot bot-naranja" onClick={() => nuevo()}><Plus aria-hidden="true" />Nuevo cliente</button>}
            </header>

            {error ? (
                <section className="cli-aviso" role="alert">
                    <h2 className="tit">No se pudieron cargar los clientes</h2>
                    <p>Revise su conexión. La información sigue guardada.</p>
                    <button type="button" className="bot bot-azul" disabled={cargando} onClick={fetchClients}>{cargando ? "Cargando..." : "Reintentar"}</button>
                </section>
            ) : sinClientes ? (
                <section className="cli-aviso">
                    <h2 className="tit">Todavía no hay clientes</h2>
                    <p>El primero que guarde aparecerá aquí, listo para cotizarle.</p>
                    <button type="button" className="bot bot-naranja" onClick={() => nuevo()}><Plus aria-hidden="true" />Nuevo cliente</button>
                </section>
            ) : (
                <div className={`cli-zonas ${una ? "es-una" : ""}`}>
                    <section className="cli-elegir entra" style={{ "--i": 1 }} aria-label="Elegir cliente" aria-busy={primeraCarga} onKeyDown={alTeclear}>
                        <label className="busca">
                            <Search aria-hidden="true" />
                            <input ref={buscador} type="search" value={searchTerm} placeholder="Nombre, NIT o teléfono" aria-label="Buscar por nombre, NIT, contacto o teléfono" autoComplete="off"
                                onChange={(e) => { setSearchTerm(e.target.value); if (!una) setElegido(null); if (lista.current && !una) lista.current.scrollTop = 0; }} />
                        </label>
                        <div className="cli-filtro" role="group" aria-label="Filtrar">
                            {[[false, "Todos", clients?.length], [true, "Por completar", faltantes]].map(([valor, texto, n]) => (
                                <button key={texto} type="button" aria-pressed={porCompletar === valor} onClick={() => { setPorCompletar(valor); setSearchTerm(""); setElegido(null); }}>
                                    {texto}{!primeraCarga && <span>{n}</span>}
                                </button>
                            ))}
                        </div>
                        {primeraCarga ? (
                            <ul className="cli-lista" style={alto(7)}>
                                {[62, 48, 55, 44, 70, 52, 58].map((ancho) => <li key={ancho}><div className="cli-renglon"><Hueso ancho={`${ancho}%`} /><Hueso ancho="76px" alto={14} /></div></li>)}
                            </ul>
                        ) : hallados.length ? (
                            <ul className="cli-lista" ref={lista} style={alto(hallados.length)}>
                                {hallados.map(({ c, campo }) => (
                                    <Renglon key={c.id} c={c} campo={campo} busca={busca} una={una} elegido={c === actual} onElegir={() => (una && c === actual ? setElegido(null) : elegir(c.id))}>
                                        {una && c === actual && ficha(c)}
                                    </Renglon>
                                ))}
                            </ul>
                        ) : (
                            <div className="cli-nada">
                                <b className="tit">{busca ? "Nadie coincide" : "Todo está completo"}</b>
                                {busca
                                    ? <>Pruebe con menos letras, o agréguelo.<br /><button type="button" className="bot bot-linea" onClick={() => nuevo(searchTerm.trim())}><Plus aria-hidden="true" /><span>Crear «{searchTerm.trim()}»</span></button></>
                                    : "Todas las fichas tienen teléfono, correo y NIT."}
                            </div>
                        )}
                    </section>
                    {!una && (primeraCarga ? (
                        <article className="cli-ficha es-espera entra" style={{ "--i": 2 }} aria-hidden="true">
                            <header className="cli-tapa"><h2><Hueso ancho="58%" alto={30} /></h2><p><Hueso ancho="60%" alto={14} /></p></header>
                            <div className="cli-llamar"><Hueso ancho="30%" /><Hueso ancho="46%" alto={40} /></div>
                            <dl><div className="es-todo"><Hueso ancho="52%" /></div><div className="es-todo"><Hueso ancho="74%" /></div></dl>
                        </article>
                    ) : actual ? <div className="entra" style={{ "--i": 2 }}>{ficha(actual)}</div>
                        : <div className="cli-hueco">Aquí se abre la ficha del cliente que elija.</div>)}
                </div>
            )}

            <ClientModal isOpen={ventana?.tipo === "ficha"} onClose={() => setVentana(null)} clientToEdit={ventana?.cliente} foco={ventana?.foco} nombreInicial={ventana?.nombre}
                clientes={clients} onAbrir={abrirFicha} onSuccess={alGuardar} />
            {ventana?.tipo === "fusion" && <FusionarCliente cliente={ventana.cliente} clientes={clients} onFusionar={handleMerge} onCerrar={() => setVentana(null)} />}
            {ventana?.tipo === "eliminar" && (
                <ConfirmarBorrado titulo={`¿Eliminar a ${ventana.cliente.name}?`} texto="Se borra su ficha. Esta acción no se puede deshacer." accion="Eliminar cliente"
                    onConfirmar={handleDelete} onCerrar={() => setVentana(null)} />
            )}
            {ventana?.tipo === "conDatos" && (
                <Ventana titulo="Este cliente no se puede eliminar" alerta onCerrar={() => setVentana(null)}>
                    <p>{ventana.detalle}{isAdmin && " Si la ficha está repetida, únala con la buena: todo lo suyo pasa a ella."}</p>
                    <div className="ventana-pie">
                        <button type="button" className={`bot ${isAdmin ? "bot-linea" : "bot-azul"}`} data-foco onClick={() => setVentana(null)}>{isAdmin ? "Cancelar" : "Entendido"}</button>
                        {isAdmin && <button type="button" className="bot bot-azul" onClick={() => abrirFusion(ventana.cliente)}><Merge aria-hidden="true" />Fusionar</button>}
                    </div>
                </Ventana>
            )}
        </div>
    );
}
