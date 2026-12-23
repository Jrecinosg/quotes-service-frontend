import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Search, Bell, User, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { quotationService } from "../services/quotation.service";
import { clientService } from "../services/client.service";
import { formatQuotationId, formatCurrency } from "../utils/formatters";

const MIN_CHARS = 2;
const DEBOUNCE_MS = 300;

// Cierra un menú flotante al hacer clic fuera de él
function useClickOutside(ref, onOutside) {
    useEffect(() => {
        const handler = (e) => {
            if (ref.current && !ref.current.contains(e.target)) onOutside();
        };
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, [ref, onOutside]);
}

function formatNow(date) {
    const day = date.toLocaleDateString("es-GT", { weekday: "long", day: "numeric", month: "long" }).replace(",", "");
    const time = date.toLocaleTimeString("es-GT", { hour: "2-digit", minute: "2-digit" });
    return { day: day.charAt(0).toUpperCase() + day.slice(1), time };
}

// Buscador global: cotizaciones (correlativo, cliente, referencia) y clientes
// (nombre, NIT, contacto). Solo para el equipo interno: esta barra no existe
// en el portal del cliente.
function GlobalSearch() {
    const navigate = useNavigate();
    const [term, setTerm] = useState("");
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState({ quotations: [], clients: [] });
    const [error, setError] = useState(false);
    const containerRef = useRef(null);
    const requestIdRef = useRef(0);

    useClickOutside(containerRef, () => setOpen(false));

    useEffect(() => {
        const query = term.trim();
        if (query.length < MIN_CHARS) {
            setResults({ quotations: [], clients: [] });
            setLoading(false);
            setOpen(false);
            return;
        }

        setLoading(true);
        setOpen(true);
        const requestId = ++requestIdRef.current;
        const timer = setTimeout(async () => {
            try {
                const [quotationPage, clients] = await Promise.all([
                    quotationService.getAll(1, 5, query, "recent"),
                    clientService.search(query, 5)
                ]);
                // Si el usuario siguió escribiendo, se ignora esta respuesta vieja
                if (requestId !== requestIdRef.current) return;
                setResults({ quotations: quotationPage?.data || [], clients: clients || [] });
                setError(false);
            } catch (err) {
                if (requestId !== requestIdRef.current) return;
                console.error("Error en la búsqueda global:", err);
                setError(true);
                setResults({ quotations: [], clients: [] });
            } finally {
                if (requestId === requestIdRef.current) setLoading(false);
            }
        }, DEBOUNCE_MS);

        return () => clearTimeout(timer);
    }, [term]);

    const goTo = (path) => {
        setOpen(false);
        setTerm("");
        navigate(path);
    };

    const firstResultPath = results.quotations[0]
        ? `/app/quotations/${results.quotations[0].id}`
        : results.clients[0]
            ? `/app/clients?highlight=${results.clients[0].id}`
            : null;

    const handleKeyDown = (e) => {
        if (e.key === "Escape") {
            setOpen(false);
            e.currentTarget.blur();
        }
        // Enter solo navega si el menú está abierto y ya hay un resultado
        if (e.key === "Enter" && open && !loading && firstResultPath) {
            e.preventDefault();
            goTo(firstResultPath);
        }
    };

    const hasResults = results.quotations.length > 0 || results.clients.length > 0;

    return (
        <div ref={containerRef} className="plat-busca" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
            <Search aria-hidden="true" />
            <input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                onFocus={() => term.trim().length >= MIN_CHARS && setOpen(true)}
                onKeyDown={handleKeyDown}
                placeholder="Buscar cotizaciones o clientes"
                aria-label="Buscar cotizaciones o clientes"
            />

            {open && (
                <div className="plat-lista">
                    {loading && !hasResults ? (
                        <p role="status">Buscando...</p>
                    ) : error ? (
                        <p role="alert" className="es-rojo">No se pudo completar la búsqueda. Intente de nuevo.</p>
                    ) : !hasResults ? (
                        <p role="status">Sin resultados para «{term.trim()}».</p>
                    ) : (
                        <>
                            {results.quotations.length > 0 && <h3>Cotizaciones</h3>}
                            {results.quotations.map((q) => (
                                <button key={`q-${q.id}`} type="button" onClick={() => goTo(`/app/quotations/${q.id}`)}>
                                    <span>
                                        {formatQuotationId(q.correlativo)}
                                        <small>{q.client?.name || "Sin cliente"}{q.projectReference ? `, ${q.projectReference}` : ""}</small>
                                    </span>
                                    <b>{formatCurrency(q.total)}</b>
                                </button>
                            ))}
                            {results.clients.length > 0 && <h3>Clientes</h3>}
                            {results.clients.map((c) => (
                                <button key={`c-${c.id}`} type="button" onClick={() => goTo(`/app/clients?highlight=${c.id}`)}>
                                    <span>
                                        {c.name}
                                        <small>{c.taxId ? `NIT ${c.taxId}` : "Sin NIT"}{c.contactName ? `, ${c.contactName}` : ""}</small>
                                    </span>
                                </button>
                            ))}
                        </>
                    )}
                </div>
            )}
        </div>
    );
}

function ProfileMenu() {
    const { user, logout } = useAuth();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useClickOutside(ref, () => setOpen(false));

    return (
        <div ref={ref} className="plat-cuenta" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
            <button type="button" className="plat-usuario" onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}>
                <i aria-hidden="true">{user?.name ? user.name.charAt(0).toUpperCase() : "?"}</i>
                <span>{user?.name || "Mi cuenta"}</span>
            </button>
            {open && (
                <div role="menu" className="plat-lista">
                    <Link to="/app/profile" role="menuitem" onClick={() => setOpen(false)}><User aria-hidden="true" /> Mi perfil</Link>
                    <button type="button" role="menuitem" className="es-rojo" onClick={() => { setOpen(false); logout(); }}><LogOut aria-hidden="true" /> Cerrar sesión</button>
                </div>
            )}
        </div>
    );
}

// Barra superior, solo desde tableta. En celular manda la barra de Sidebar.jsx (logo + menú).
export default function Header() {
    const [now, setNow] = useState(() => new Date());

    useEffect(() => {
        const id = setInterval(() => setNow(new Date()), 60 * 1000);
        return () => clearInterval(id);
    }, []);

    const { day, time } = formatNow(now);

    return (
        <header className="plat-top" style={{ viewTransitionName: "header" }}>
            <GlobalSearch />
            <p className="plat-fecha"><b>{time}</b>{day}</p>
            {/* Decorativo por ahora: no hay sistema de notificaciones todavía,
                por eso va sin punto/contador -no debe insinuar algo pendiente. */}
            <button type="button" className="plat-redondo" title="Notificaciones (próximamente)" aria-label="Notificaciones (próximamente)">
                <Bell aria-hidden="true" />
            </button>
            <ProfileMenu />
        </header>
    );
}
