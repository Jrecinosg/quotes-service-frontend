import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Activity, LogIn, Download, MessageSquarePlus, ChevronLeft, ChevronRight, RotateCcw, AlertTriangle } from 'lucide-react';
import { activityService } from '../services/activity.service';
import { clientService } from '../services/client.service';

// REGISTRO INTERNO DE ACTIVIDAD del portal del cliente. Solo ADMIN (ruta con AdminRoute + el servidor responde 403 a
// cualquier otro rol). Solo lectura: no hay botones para editar ni borrar (el servidor tampoco tiene esas rutas).
const TIPOS = {
  INGRESO: { label: 'Ingreso', Icon: LogIn, chip: 'bg-info/15 text-info' },
  DESCARGA: { label: 'Descarga', Icon: Download, chip: 'bg-ok/15 text-ok' },
  SOLICITUD: { label: 'Solicitud', Icon: MessageSquarePlus, chip: 'bg-accent/15 text-accent' },
};

const FILTROS_VACIOS = { desde: '', hasta: '', clientId: '', tipo: '' };

// Fecha y hora en Guatemala, sin depender de la zona del equipo de quien mira.
const fechaHora = (iso) => new Intl.DateTimeFormat('es-GT', {
  timeZone: 'America/Guatemala', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
}).format(new Date(iso));

export default function AdminActividad() {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [page, setPage] = useState(1);
  const [clients, setClients] = useState([]);
  // Respuesta de la última consulta, marcada con los filtros que la pidieron: "cargando" = aún no llega la de los actuales.
  const [res, setRes] = useState({ clave: null, data: null, error: null }); // error: { sinMigrar, texto }
  const clave = JSON.stringify({ ...filtros, page });
  const loading = res.clave !== clave;
  const data = loading ? null : res.data;
  const error = loading ? null : res.error;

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
            sinMigrar: r?.status === 503 && r?.data?.code === 'REGISTRO_SIN_MIGRAR',
            texto: r?.data?.error || 'No se pudo cargar el registro. Revisa tu conexión e inténtalo de nuevo.',
          },
        });
      });
    return () => { vivo = false; };
  }, [filtros, page, clave]);

  const cambiar = (campo) => (e) => { setPage(1); setFiltros((f) => ({ ...f, [campo]: e.target.value })); };
  const hayFiltros = Object.values(filtros).some(Boolean);
  const total = data?.total || 0;
  const desdeN = total ? (data.page - 1) * data.pageSize + 1 : 0;
  const hastaN = total ? Math.min(data.page * data.pageSize, total) : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <Link to="/app/admin" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
          <ArrowLeft size={16} /> Gestión de usuarios
        </Link>
        <h1 className="title-xl mt-2">Registro de <span className="serif-accent">actividad</span></h1>
        <p className="text-ink-muted">
          Quién entró al portal del cliente, qué descargó y qué solicitudes creó. Es un registro: nadie puede editar ni borrar estas filas.
        </p>
      </div>

      <div className="card p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label htmlFor="act-desde" className="block text-sm font-medium text-ink-2 mb-1">Desde</label>
            <input id="act-desde" type="date" value={filtros.desde} max={filtros.hasta || undefined} onChange={cambiar('desde')} className="field w-full py-2" />
          </div>
          <div>
            <label htmlFor="act-hasta" className="block text-sm font-medium text-ink-2 mb-1">Hasta</label>
            <input id="act-hasta" type="date" value={filtros.hasta} min={filtros.desde || undefined} onChange={cambiar('hasta')} className="field w-full py-2" />
          </div>
          <div>
            <label htmlFor="act-cliente" className="block text-sm font-medium text-ink-2 mb-1">Empresa</label>
            <select id="act-cliente" value={filtros.clientId} onChange={cambiar('clientId')} className="field w-full py-2">
              <option value="">Todas</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="act-tipo" className="block text-sm font-medium text-ink-2 mb-1">Tipo de evento</label>
            <select id="act-tipo" value={filtros.tipo} onChange={cambiar('tipo')} className="field w-full py-2">
              <option value="">Todos</option>
              {Object.entries(TIPOS).map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}
            </select>
          </div>
          <button type="button" className="btn btn-ghost" disabled={!hayFiltros} onClick={() => { setPage(1); setFiltros(FILTROS_VACIOS); }}>
            <RotateCcw size={16} /> Quitar filtros
          </button>
        </div>
      </div>

      <div className="card overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-lg font-semibold text-ink flex items-center gap-2">
            <Activity size={18} className="text-info" /> Eventos
          </h2>
          {!loading && !error && (
            <span className="text-sm text-ink-muted">{total ? `${desdeN}–${hastaN} de ${total}` : 'Sin eventos'}</span>
          )}
        </div>

        {error ? (
          <div className="px-6 py-10 flex items-start gap-3 max-w-2xl">
            <AlertTriangle size={20} className={error.sinMigrar ? 'text-warn shrink-0 mt-0.5' : 'text-bad shrink-0 mt-0.5'} />
            <div>
              <p className="font-medium text-ink">{error.sinMigrar ? 'El registro todavía no está activado' : 'No se pudo cargar el registro'}</p>
              <p className="text-sm text-ink-muted mt-1">
                {error.sinMigrar
                  ? 'Falta preparar la base de datos para guardar la actividad (un paso que autoriza el dueño del sistema). Mientras tanto el portal funciona normal, pero no se anota nada.'
                  : error.texto}
              </p>
            </div>
          </div>
        ) : loading ? (
          <div className="px-6 py-10 text-center text-ink-muted">Cargando registro...</div>
        ) : total === 0 ? (
          <div className="px-6 py-10 text-center text-ink-muted">
            {hayFiltros ? 'No hay eventos con estos filtros.' : 'Todavía no hay actividad de clientes en el portal.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-base text-ink-2 uppercase text-xs font-bold">
                <tr>
                  <th className="px-6 py-3 whitespace-nowrap">Fecha y hora</th>
                  <th className="px-6 py-3">Tipo</th>
                  <th className="px-6 py-3">Empresa</th>
                  <th className="px-6 py-3">Persona</th>
                  <th className="px-6 py-3">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {data.items.map((f) => {
                  const t = TIPOS[f.type] || TIPOS.INGRESO;
                  return (
                    <tr key={f.id} className="hover:bg-surface-hover transition-colors align-top">
                      <td className="px-6 py-3 text-sm text-ink-2 whitespace-nowrap tabular-nums">{fechaHora(f.createdAt)}</td>
                      <td className="px-6 py-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-bold ${t.chip}`}>
                          <t.Icon size={12} /> {t.label}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-sm text-ink">{f.clientName || <span className="text-ink-muted">Sin empresa</span>}</td>
                      <td className="px-6 py-3 text-sm text-ink-2 whitespace-nowrap">{f.email}</td>
                      <td className="px-6 py-3 text-sm text-ink">
                        {f.detail}
                        {f.projectName && <span className="block text-xs text-ink-muted mt-0.5">{f.projectName}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!error && total > (data?.pageSize || 0) && (
          <div className="px-6 py-3 border-t border-surface-border flex items-center justify-end gap-2">
            <button type="button" className="btn btn-secondary" disabled={loading || page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft size={16} /> Anterior
            </button>
            <button type="button" className="btn btn-secondary" disabled={loading || hastaN >= total} onClick={() => setPage((p) => p + 1)}>
              Siguiente <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
