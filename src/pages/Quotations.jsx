import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Pencil, Trash2, Eye, Search, ChevronDown, Building2, CalendarClock } from "lucide-react";
import { quotationService } from "../services/quotation.service";
import { formatQuotationId, formatCurrency, formatDate } from "../utils/formatters";
import ValidityPill from "../components/ValidityPill";
import { useAuth } from "../context/AuthContext";
import Swal from "sweetalert2";

export default function Quotations() {
    const { user } = useAuth();
    const [quotations, setQuotations] = useState([]);
    const [searchTerm, setSearchTerm] = useState("");
    const [loading, setLoading] = useState(true);
    // Empresas con su acordeón abierto -por defecto todo cerrado, para que
    // la lista sea ojeable aunque haya muchos clientes.
    const [expanded, setExpanded] = useState(() => new Set());
    const [backfilling, setBackfilling] = useState(false);

    // Acción de una sola vez: cotizaciones creadas antes de que existiera la
    // vigencia real quedaron en "Sin fecha" -esto la calcula para todas
    // usando su propio texto de Validez + fecha de creación. Solo ADMIN.
    const handleBackfillValidUntil = async () => {
        setBackfilling(true);
        try {
            const result = await quotationService.backfillValidUntil();
            Swal.fire({
                icon: 'success',
                title: 'Listo',
                text: `${result.updated} de ${result.scanned} cotizaciones actualizadas con su vigencia real.`,
                confirmButtonColor: '#3b82f6'
            });
        } catch (error) {
            Swal.fire('Error', 'No se pudo rellenar la vigencia', 'error');
        } finally {
            setBackfilling(false);
        }
    };

    useEffect(() => {
        const delayDebounceFn = setTimeout(() => {
            loadQuotations();
        }, 400);

        return () => clearTimeout(delayDebounceFn);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm]);

    // Se trae un lote grande de una vez (no paginado): agrupar por empresa
    // solo tiene sentido si se ve el conjunto completo, no una pagina a la vez.
    const loadQuotations = async () => {
        setLoading(true);
        try {
            const response = await quotationService.getAll(1, 500, searchTerm);
            setQuotations(response.data);
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const toggleExpanded = (clientId) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(clientId)) next.delete(clientId);
            else next.add(clientId);
            return next;
        });
    };

    // Agrupadas por empresa (el backend ya las manda ordenadas por cliente).
    // Mientras se busca algo, los grupos con resultado se muestran ya
    // desplegados -no tiene sentido buscar una cotización puntual y encima
    // tener que hacer clic para verla.
    const isSearching = searchTerm.trim().length > 0;
    const groups = useMemo(() => {
        const byClient = [];
        const index = new Map();
        for (const q of quotations) {
            const key = q.clientId;
            if (!index.has(key)) {
                index.set(key, byClient.length);
                byClient.push({ client: q.client, items: [] });
            }
            byClient[index.get(key)].items.push(q);
        }
        return byClient;
    }, [quotations]);

    const handleDelete = async (quotation) => {
        const result = await Swal.fire({
            title: '¿Estás seguro?',
            text: `Vas a eliminar la cotización ${formatQuotationId(quotation.correlativo)}. Esta acción no se puede deshacer.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#3b82f6',
            confirmButtonText: 'Sí, eliminar',
            cancelButtonText: 'Cancelar'
        });

        if (result.isConfirmed) {
            try {
                await quotationService.delete(quotation.id);
                setQuotations(prev => prev.filter(q => q.id !== quotation.id));
                Swal.fire('¡Eliminado!', 'La cotización ha sido borrada.', 'success');
            } catch (error) {
                console.error(error);
                Swal.fire('Error', 'No se pudo eliminar la cotización.', 'error');
            }
        }
    };

    return (
        <div>
            {/* 1. Cabecera (Título e Izquierda, Botón Derecha) */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                    <h1 className="title-xl"><span className="serif-accent">Cotizaciones</span></h1>
                    <p className="text-ink-muted text-sm">Gestiona y genera tus presupuestos</p>
                </div>
                <div className="flex items-center gap-2">
                    {user?.role === 'ADMIN' && (
                        <button
                            type="button"
                            onClick={handleBackfillValidUntil}
                            disabled={backfilling}
                            title='Calcula Vigente/Vencida para cotizaciones antiguas que digan "Sin fecha"'
                            className={`btn btn-ghost px-3 py-2 flex items-center gap-2 text-xs ${backfilling ? 'opacity-60 cursor-not-allowed' : ''}`}
                        >
                            <CalendarClock size={16} />
                            {backfilling ? 'Calculando...' : 'Rellenar vigencia antigua'}
                        </button>
                    )}
                    <Link
                        to="/app/quotations/new"
                        className="btn btn-primary px-4 py-2 flex items-center gap-2 text-center justify-center"
                    >
                        <Plus size={20} />
                        Nueva Cotización
                    </Link>
                </div>
            </div>

            {/* 2. Barra de Búsqueda (Ancho Completo como en Clientes) */}
            <div className="card p-4 mb-6">
                <div className="relative">
                    <Search className="absolute left-3 top-3 text-ink-muted w-5 h-5" />
                    <input
                        type="text"
                        placeholder="Buscar por cliente, correlativo o referencia de proyecto..."
                        className="field w-full pl-10 pr-4 py-2"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
            </div>

            {/* 3. Empresas agrupadas (acordeón) */}
            {loading ? (
                <div className="card text-center py-10 text-ink-muted">Cargando cotizaciones...</div>
            ) : groups.length === 0 ? (
                <div className="card text-center py-10 text-ink-muted">No hay cotizaciones que coincidan con la búsqueda.</div>
            ) : (
                <div className="space-y-3">
                    {groups.map(({ client, items }) => {
                        const isOpen = isSearching || expanded.has(client?.id);
                        return (
                            <div key={client?.id || 'sin-cliente'} className="card overflow-hidden">
                                <button
                                    type="button"
                                    onClick={() => toggleExpanded(client?.id)}
                                    className="w-full flex items-center justify-between gap-3 px-6 py-4 hover:bg-surface-hover transition-colors text-left"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <div className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white shrink-0">
                                            <Building2 size={16} />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-semibold text-ink truncate">{client?.name || "Cliente no disponible"}</p>
                                            <p className="text-xs text-ink-muted">{items.length} {items.length === 1 ? 'cotización' : 'cotizaciones'}</p>
                                        </div>
                                    </div>
                                    <ChevronDown
                                        size={20}
                                        className={`text-ink-muted shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                                    />
                                </button>

                                {isOpen && (
                                    <div className="overflow-x-auto border-t border-surface-border">
                                        <table className="w-full text-left min-w-[820px]">
                                            <thead className="bg-surface-base text-ink-muted text-xs uppercase font-semibold">
                                                <tr>
                                                    <th className="px-6 py-3">Correlativo</th>
                                                    <th className="px-6 py-3">Referencia</th>
                                                    <th className="px-6 py-3">Fecha</th>
                                                    <th className="px-6 py-3">Vigencia</th>
                                                    <th className="px-6 py-3">Total</th>
                                                    <th className="px-6 py-3 text-right">Acciones</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-surface-border">
                                                {items.map((q) => (
                                                    <tr key={q.id} className="hover:bg-surface-hover transition-colors group">
                                                        <td className="px-6 py-4 text-info font-mono font-bold">
                                                            {formatQuotationId(q.correlativo)}
                                                        </td>
                                                        <td className="px-6 py-4 text-ink-muted text-sm">
                                                            {q.projectReference || "—"}
                                                        </td>
                                                        <td className="px-6 py-4 text-ink-muted">
                                                            {formatDate(q.createdAt)}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <ValidityPill validUntil={q.validUntil} />
                                                        </td>
                                                        <td className="px-6 py-4 font-bold text-ink">
                                                            {formatCurrency(q.total)}
                                                        </td>
                                                        <td className="px-6 py-4 text-right">
                                                            <div className="flex justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100 transition-opacity duration-small">
                                                                <Link
                                                                    to={`/app/quotations/${q.id}`}
                                                                    className="p-2 text-ink-muted hover:bg-surface-hover hover:text-info rounded-lg shadow-sm border border-transparent hover:border-surface-border transition-all"
                                                                    title="Ver Detalles y PDF"
                                                                >
                                                                    <Eye size={18} />
                                                                </Link>
                                                                <Link
                                                                    to={`/app/quotations/edit/${q.id}`}
                                                                    className="p-2 text-ink-muted hover:bg-surface-hover hover:text-info rounded-lg shadow-sm border border-transparent hover:border-surface-border transition-all"
                                                                    title="Editar"
                                                                >
                                                                    <Pencil size={18} />
                                                                </Link>
                                                                <button
                                                                    onClick={() => handleDelete(q)}
                                                                    className="p-2 text-ink-muted hover:bg-surface-hover hover:text-bad rounded-lg shadow-sm border border-transparent hover:border-surface-border transition-all"
                                                                    title="Eliminar"
                                                                >
                                                                    <Trash2 size={18} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
