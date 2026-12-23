import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Plus, Pencil, Trash2, Eye, Search, ChevronDown, CalendarClock, Clock } from "lucide-react";
import { quotationService } from "../services/quotation.service";
import { formatQuotationId, formatCurrency } from "../utils/formatters";
import { claseMonto } from "../utils/cotizacion";
import { fechaCorta, plural, vigenciaDe } from "../utils/vigencia";
import { useMedia } from "../utils/useMedia";
import { useAuth } from "../context/AuthContext";
import { useAvisos } from "../components/plataforma/avisos";
import ConfirmarBorrado from "../components/plataforma/ConfirmarBorrado";
import "./cotizaciones.css";

const POR_EMPRESA = 8;      // hojas a la vista al abrir una empresa; el resto con "Ver las demás"
const POR_PETICION = 500;   // el servidor recorta cada página a su propio tope (hoy 300)
const MAX_PAGINAS = 40;
const ESPERA_MS = 400;

const cuantas = (n) => plural(n, "cotización", "cotizaciones");
const sumar = (lista) => lista.reduce((acc, q) => acc + (Number(q.total) || 0), 0);

// Agrupar por empresa y sumar lo vigente solo tiene sentido con el conjunto completo: se piden todas las páginas que haya.
const traerTodas = async (busqueda) => {
    const todas = new Map(); // por id: si alguien crea o borra una mientras se piden las páginas, una misma puede venir en dos
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina += 1) {
        const r = await quotationService.getAll(pagina, POR_PETICION, busqueda);
        for (const q of r.data || []) todas.set(q.id, q);
        if (pagina >= (r.totalPages || 1)) break;
    }
    return [...todas.values()];
};

function Hoja({ q, i, onEliminar }) {
    const { vig } = q;
    const folio = formatQuotationId(q.correlativo);
    const doblez = vig.estado === "sinfecha" ? 0 : Math.round(24 + vig.usada * 46);
    return (
        <li className={`cot-hoja vig-${vig.estado} entra`} style={{ "--i": Math.min(i, 8), "--f": `${doblez}px` }}>
            <div className="cot-papel">
                <i className="papel-franja" aria-hidden="true" />
                <div className="cot-folio">
                    <Link to={`/app/quotations/${q.id}`}>{folio}</Link>
                    <small>{fechaCorta(q.createdAt)}</small>
                </div>
                <p className={`cot-ref ${q.projectReference ? "" : "es-vacia"}`}>{q.projectReference || "Sin referencia"}</p>
                <span className="vig-texto cot-vence"><Clock aria-hidden="true" />{vig.texto}</span>
                <b className={`cot-monto tit junto${claseMonto(q.total)}`}>{formatCurrency(q.total)}</b>
                <div className="cot-pie">
                    <Link to={`/app/quotations/${q.id}`} className="bot bot-suave" aria-label={`Ver ${folio}`}><Eye aria-hidden="true" />Ver</Link>
                    <Link to={`/app/quotations/edit/${q.id}`} className="bot-ic" aria-label={`Editar ${folio}`} title="Editar"><Pencil aria-hidden="true" /></Link>
                    <button type="button" className="bot-ic es-rojo" aria-label={`Eliminar ${folio}`} title="Eliminar" onClick={() => onEliminar(q)}><Trash2 aria-hidden="true" /></button>
                </div>
            </div>
            <i className="papel-doblez" aria-hidden="true" />
        </li>
    );
}

function Empresa({ g, i, abierta, completa, onAbrir, onVerTodas, onEliminar }) {
    const nombre = g.cliente?.name || "Cliente no disponible";
    if (!abierta) {
        return (
            <button type="button" className="cot-cerrada entra" style={{ "--i": Math.min(i + 2, 10) }} aria-expanded="false" onClick={onAbrir}>
                {g.lista.slice(0, 3).map((q, k) => <i key={q.id} className="cot-asoma" style={{ "--k": k }} aria-hidden="true" />)}
                <span className="cot-frente">
                    <span className="cot-nombre">
                        <b className="tit" title={nombre}>{nombre}</b>
                        <span>
                            {cuantas(g.lista.length)}
                            {g.proxima?.vig.estado === "pronto" && <>, <span className="vig-texto">una {g.proxima.vig.texto.toLowerCase()}</span></>}
                        </span>
                    </span>
                    <span className="cot-dinero">
                        {g.vigentes.length ? <><b className="tit junto">{formatCurrency(g.dinero)}</b><span>vigente</span></> : <span>Sin vigentes</span>}
                    </span>
                    <span className="flecha"><ChevronDown aria-hidden="true" /></span>
                </span>
            </button>
        );
    }
    const visibles = completa ? g.lista : g.lista.slice(0, POR_EMPRESA);
    const faltan = g.lista.length - visibles.length;
    return (
        <section className="cot-abierta sobre-marino entra" style={{ "--i": Math.min(i + 2, 10) }} aria-label={nombre}>
            <button type="button" className="cot-lomo" aria-expanded="true" onClick={onAbrir}>
                <span className="cot-pliegue-n" /><span className="cot-pliegue-a" />
                <span className="cot-dinero">
                    <b className={`tit junto${claseMonto(g.dinero)}`}>{formatCurrency(g.dinero)}</b>
                    <span>{g.vigentes.length ? `en ${plural(g.vigentes.length, "cotización vigente", "cotizaciones vigentes")}` : "sin cotizaciones vigentes"}</span>
                </span>
                <span className={`cot-nombre ${nombre.length > 34 ? "es-extenso" : ""}`}><b className="tit" title={nombre}>{nombre}</b><span>{cuantas(g.lista.length)}</span></span>
                <span className="flecha"><ChevronDown aria-hidden="true" /></span>
            </button>
            <ul className="cot-hojas">{visibles.map((q, k) => <Hoja key={q.id} q={q} i={k} onEliminar={onEliminar} />)}</ul>
            {faltan > 0 && <button type="button" className="cot-mas" onClick={onVerTodas}>{faltan === 1 ? "Ver la otra cotización" : `Ver las demás (${faltan})`}</button>}
        </section>
    );
}

const Espera = () => (
    <div className="cot-espera" role="status" aria-label="Cargando cotizaciones">
        {[62, 44, 52, 38].map((ancho) => (
            <div key={ancho} className="cot-cerrada es-espera">
                {[0, 1].map((k) => <i key={k} className="cot-asoma" style={{ "--k": k }} />)}
                <div className="cot-frente"><i className="hueso" style={{ width: `${ancho}%`, height: 22 }} /></div>
            </div>
        ))}
    </div>
);

export default function Quotations() {
    const { user } = useAuth();
    const { avisar, fallo } = useAvisos();
    const [quotations, setQuotations] = useState(null); // null = primera carga
    const [error, setError] = useState(false);
    const [buscando, setBuscando] = useState(false);
    const [searchTerm, setSearchTerm] = useState(useLocation().state?.buscar || ""); // "Abrir carpeta" desde Clientes
    const [expanded, setExpanded] = useState(() => new Set());
    const [completas, setCompletas] = useState(() => new Set());
    const [backfilling, setBackfilling] = useState(false);
    const [porEliminar, setPorEliminar] = useState(null);
    const angosto = useMedia("(max-width: 480px)");
    const peticion = useRef(0);
    const primera = useRef(true);

    const loadQuotations = useCallback(async (busqueda) => {
        const esta = ++peticion.current;
        setBuscando(true);
        try {
            const todas = await traerTodas(busqueda);
            if (esta !== peticion.current) return; // ya se escribió otra cosa
            setQuotations(todas);
            setError(false);
            // Al entrar, la primera empresa ya viene abierta
            if (primera.current && todas.length) { primera.current = false; setExpanded(new Set([todas[0].clientId])); }
        } catch (e) {
            if (esta !== peticion.current) return;
            console.error(e);
            setError(true);
        } finally {
            if (esta === peticion.current) setBuscando(false);
        }
    }, []);

    useEffect(() => {
        const reloj = setTimeout(() => loadQuotations(searchTerm), primera.current ? 0 : ESPERA_MS);
        return () => clearTimeout(reloj);
    }, [searchTerm, loadQuotations]);

    // Acción de una sola vez: cotizaciones creadas antes de que existiera la vigencia real quedaron en "Sin fecha"; esto la
    // calcula para todas usando su propio texto de Validez + fecha de creación. Solo ADMIN.
    const handleBackfillValidUntil = async () => {
        setBackfilling(true);
        try {
            const r = await quotationService.backfillValidUntil();
            avisar(`${r.updated} de ${r.scanned} cotizaciones actualizadas con su vigencia real`);
            loadQuotations(searchTerm);
        } catch (e) {
            console.error(e);
            fallo("No se pudo rellenar la vigencia", "Ninguna cotización cambió. Intente de nuevo en un momento.");
        } finally {
            setBackfilling(false);
        }
    };

    const handleDelete = async () => {
        const q = porEliminar;
        try {
            await quotationService.delete(q.id);
            setQuotations((prev) => prev.filter((x) => x.id !== q.id));
            setPorEliminar(null);
            avisar(`${formatQuotationId(q.correlativo)} eliminada`);
        } catch (e) {
            console.error(e);
            setPorEliminar(null);
            fallo("No se pudo eliminar la cotización", `${formatQuotationId(q.correlativo)} sigue guardada. Intente de nuevo.`);
        }
    };

    const { grupos, vigente, pronto } = useMemo(() => {
        const ahora = new Date();
        const lista = (quotations || []).map((q) => ({ ...q, vig: vigenciaDe(q, ahora) }));
        const porCliente = new Map();
        for (const q of lista) {
            if (!porCliente.has(q.clientId)) porCliente.set(q.clientId, { id: q.clientId, cliente: q.client, lista: [] });
            porCliente.get(q.clientId).lista.push(q);
        }
        const armados = [...porCliente.values()].map((g) => {
            const vigentes = g.lista.filter((q) => q.vig.viva);
            const proxima = vigentes.reduce((a, q) => (!a || q.vig.faltan < a.vig.faltan ? q : a), null);
            return { ...g, vigentes, proxima, dinero: sumar(vigentes) };
        });
        return { grupos: armados, vigente: sumar(lista.filter((q) => q.vig.viva)), pronto: sumar(lista.filter((q) => q.vig.estado === "pronto")) };
    }, [quotations]);

    const alternar = (setter, id) => setter((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    // Al buscar, las empresas con resultado se muestran abiertas y completas: nadie busca para tener que hacer otro clic
    const isSearching = searchTerm.trim().length > 0;

    return (
        <div className="pantalla">
            <header className="cot-cab entra">
                <div>
                    <h1 className="tit">Cotizaciones</h1>
                    <p aria-live="polite">
                        {quotations === null
                            ? (error ? "Sin datos por ahora" : <i className="hueso" />)
                            : <><b>{formatCurrency(vigente)}</b> vigentes{pronto > 0 && <>, <b className="vig-texto">{formatCurrency(pronto)}</b> vencen en 7 días</>}</>}
                    </p>
                </div>
                <div className="cot-acciones">
                    {user?.role === "ADMIN" && (
                        <button type="button" className="bot bot-texto" onClick={handleBackfillValidUntil} disabled={backfilling} title="Calcula la vigencia de cotizaciones antiguas que digan Sin fecha">
                            <CalendarClock aria-hidden="true" />{backfilling ? "Calculando..." : "Rellenar vigencia antigua"}
                        </button>
                    )}
                    <Link to="/app/quotations/new" className="bot bot-naranja"><Plus aria-hidden="true" />Nueva cotización</Link>
                </div>
            </header>

            <div className="cot-busca entra" style={{ "--i": 1 }}>
                <label className="busca">
                    <Search aria-hidden="true" />
                    <input type="search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={angosto ? "Cliente, número o proyecto" : "Buscar por cliente, número o proyecto"} aria-label="Buscar por cliente, número o proyecto" />
                </label>
            </div>

            <div aria-busy={buscando}>
                {error ? (
                    <div className="vacio" role="alert">
                        <b className="tit">No se pudieron cargar las cotizaciones</b>Revise su conexión e intente de nuevo.<br />
                        <button type="button" className="bot bot-azul" disabled={buscando} onClick={() => loadQuotations(searchTerm)}>{buscando ? "Cargando..." : "Reintentar"}</button>
                    </div>
                ) : quotations === null ? <Espera /> : grupos.length === 0 ? (
                    isSearching
                        ? <div className="vacio"><b className="tit">Ninguna cotización coincide</b>Pruebe con otro cliente, número o proyecto.</div>
                        : <div className="vacio"><b className="tit">Todavía no hay cotizaciones</b>La primera se crea con el botón «Nueva cotización».</div>
                ) : grupos.map((g, i) => (
                    <Empresa key={g.id} g={g} i={i} abierta={isSearching || expanded.has(g.id)} completa={isSearching || completas.has(g.id)}
                        onAbrir={() => alternar(setExpanded, g.id)} onVerTodas={() => alternar(setCompletas, g.id)} onEliminar={setPorEliminar} />
                ))}
            </div>

            {porEliminar && (
                <ConfirmarBorrado titulo={`¿Eliminar ${formatQuotationId(porEliminar.correlativo)}?`} texto="Esta acción no se puede deshacer." accion="Eliminar cotización"
                    onConfirmar={handleDelete} onCerrar={() => setPorEliminar(null)} />
            )}
        </div>
    );
}
