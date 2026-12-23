import { Download } from "lucide-react";
import BitacoraPhoto from "../BitacoraPhoto";
import { fotoPortal } from "../../utils/portalFotos";
import { MESES, CORTO, bloquesVisibles, diaSemana, fechaLarga, referenciaDe } from "../../utils/portalBitacora";

// Los cubos de la fecha se intercalan azul y marino (diseño aprobado 2026-12-22). `turno` = posición en la lista.
const alterno = (n) => (n % 2 ? "es-marino" : "es-azul");

// Tarjeta de un reporte (un registro, un día) con la fecha en el cubo de la marca. Solo ver y descargar.
// `plain`: avance de proyecto (texto y fotos sin encabezado de apartado, como la maqueta).
export default function ReporteCard({ report, sys = "", onPhoto, onDownload, busy = false, plain = false, style, turno = 0 }) {
  const [, m, d] = report.day.split("-").map(Number);
  const ref = plain ? "" : referenciaDe(report.project);
  const blocks = bloquesVisibles(report, sys);
  // Con apartados, cada sistema es un bloque propio con su fecha (regla del dueño): dos sistemas = dos tarjetas.
  const grupos = !plain && blocks.length > 1 ? blocks.map((b) => [b]) : [blocks];
  return grupos.map((grupo, gi) => (
    <article key={grupo[0]?.key || gi} className="pt-card pt-day entra" style={style}>
      <div className="pt-dh">
        <div className="pt-drow">
          <div className={`pt-cubo ${alterno(turno + gi)}`} aria-hidden="true"><small>{MESES[m - 1].slice(0, 3)}</small><b className="tit">{d}</b></div>
          <div className="pt-dt">
            <h2 className="tit">{grupos.length > 1 ? grupo[0].title : diaSemana(report.day)}</h2>
            <p className="pt-meta">{grupos.length > 1 ? `${diaSemana(report.day)} ` : ""}{fechaLarga(report.day)}{report.personal.map((n) => `\u00a0· ${n.replace(/ /g, "\u00a0")}`)}</p>
            {ref ? <span className="pt-chip">{ref}</span> : null}
          </div>
        </div>
        {onDownload && gi === 0 && (
          <button type="button" className="bot bot-suave" onClick={onDownload} disabled={busy} aria-busy={busy}
            aria-label={`Descargar el PDF del ${fechaLarga(report.day)}${sys ? `, solo ${CORTO[sys]}` : ""}`}>
            <Download aria-hidden="true" /> PDF del día{sys ? ` (solo ${CORTO[sys]})` : ""}
          </button>
        )}
      </div>
      {grupo.map((b) => (
        <div key={b.key} className="pt-sx">
          {plain || grupos.length > 1 ? null : <h3>{b.title}</h3>}
          {b.text ? <p className="pt-txt">{b.text}</p> : null}
          {b.photos.length > 0 && (
            <div className="pt-ph">
              {b.photos.map((f, i) => (
                <button key={f.id} type="button" onClick={() => onPhoto(b.photos, i)} aria-label={f.caption ? `Ampliar foto: ${f.caption}` : "Ampliar foto"}>
                  <div className="pt-fx"><BitacoraPhoto photoId={f.id} alt={f.caption} fetcher={fotoPortal} className="w-full h-full" /></div>
                  {f.caption}
                </button>
              ))}
            </div>
          )}
        </div>
      ))}
    </article>
  ));
}
