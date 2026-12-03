import { useState } from "react";
import { createPortal } from "react-dom";
import { X, Check } from "lucide-react";
import BitacoraPhoto from "./BitacoraPhoto";
import { MAX_FOTOS_PROYECTO } from "../config/informes";

/**
 * Elegir las fotos del informe de proyecto (máx. MAX_FOTOS_PROYECTO). Solo se ofrecen las marcadas para el informe.
 * Vienen preseleccionadas las primeras (por fecha); el orden del PDF es el de la bitácora.
 */
export default function InformeFotosModal({ photos, title, onCancel, onConfirm }) {
  const [chosen, setChosen] = useState(() => photos.slice(0, MAX_FOTOS_PROYECTO).map((p) => p.id));
  const full = chosen.length >= MAX_FOTOS_PROYECTO;
  const toggle = (id) => setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_FOTOS_PROYECTO ? prev : [...prev, id]));
  const ordered = () => photos.map((p) => p.id).filter((id) => chosen.includes(id));

  return createPortal(
    <div className="modal-overlay animate-overlay-in fixed inset-0 flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="card w-full max-w-3xl max-h-[92vh] overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="inf-fotos-title">
        <div className="px-6 py-4 flex justify-between items-center border-b border-line">
          <div>
            <h2 id="inf-fotos-title" className="text-ink font-semibold text-lg">{title}</h2>
            <p className="text-xs text-ink-muted mt-0.5">Elige hasta {MAX_FOTOS_PROYECTO} fotos para el informe · <span className="tabular-nums">{chosen.length} de {MAX_FOTOS_PROYECTO}</span></p>
          </div>
          <button type="button" onClick={onCancel} className="btn btn-ghost btn-icon" aria-label="Cerrar"><X size={20} /></button>
        </div>
        <div className="p-6">
          {photos.length === 0 ? (
            <p className="text-sm text-ink-muted text-center py-8">No hay fotos marcadas para el informe. Se generará sin registro fotográfico.</p>
          ) : (
            <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {photos.map((p, i) => {
                const on = chosen.includes(p.id);
                const blocked = !on && full;
                return (
                  <li key={p.id}>
                    <button type="button" onClick={() => toggle(p.id)} disabled={blocked} aria-pressed={on}
                      className="relative block w-full rounded-lg overflow-hidden text-left disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#00c2ff]"
                      style={{ boxShadow: on ? "0 0 0 3px #0A62FF" : "0 0 0 1px rgb(var(--c-line-strong))" }}
                      title={blocked ? `Máximo ${MAX_FOTOS_PROYECTO} fotos` : p.caption || `Foto ${i + 1}`}>
                      <BitacoraPhoto photoId={p.id} alt={p.caption || `Foto ${i + 1}`} className="w-full aspect-[4/3]" />
                      {on && <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-[#0A62FF] text-white flex items-center justify-center" aria-hidden="true"><Check size={14} /></span>}
                    </button>
                    <p className="text-xs text-ink-muted mt-1 truncate" title={p.caption || ""}>{p.caption || "Sin pie de foto"}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="px-6 pb-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="btn btn-secondary px-4 py-2">Cancelar</button>
          <button type="button" onClick={() => onConfirm(ordered())} className="btn btn-primary px-5 py-2">Generar informe</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
