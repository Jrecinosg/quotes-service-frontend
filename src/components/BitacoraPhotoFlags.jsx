import { Elegir } from "./BitacoraPiezas";
import { APARTADOS } from "../config/informes";
import { STAGES } from "../utils/bitacora";

// Apartado (solo clientes con apartados), etapa (Antes / Durante / Después) y casilla "No incluir en el informe
// al cliente" de una foto. Se usa al elegir fotos nuevas y al editar una foto ya subida.
export default function BitacoraPhotoFlags({ stage, includeInReport, system = null, systems = [], onChange, disabled = false }) {
  return (
    <div className="bit-banderas">
      {systems.length > 0 && <Elegir rotulo="Apartado" valor={system || ""} disabled={disabled} onCambiar={(v) => onChange({ system: v || null })} opciones={[["", "General"], ...systems.map((k) => [k, APARTADOS[k]?.corto || k])]} />}
      <Elegir rotulo="Etapa" valor={stage || ""} disabled={disabled} onCambiar={(v) => onChange({ stage: v || null })} opciones={[["", "Sin etapa"], ...Object.entries(STAGES)]} />
      <label className="bit-marca"><input type="checkbox" checked={includeInReport === false} disabled={disabled} onChange={(e) => onChange({ includeInReport: !e.target.checked })} /><span>No incluir en el informe al cliente</span></label>
    </div>
  );
}
