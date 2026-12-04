import { Download } from "lucide-react";
import BitacoraPhoto from "../BitacoraPhoto";
import { portalService } from "../../services/portal.service";
import { MESES, CORTO, bloquesVisibles, diaSemana, fechaLarga, referenciaDe } from "../../utils/portalBitacora";

// Los bloques se intercalan azul y naranja (regla del dueño), igual que en los PDF. `turno` = posición en la lista.
// k-v = azul, k-a = naranja (portal.css).
const alterno = (n) => (n % 2 ? "k-a" : "k-v");

// Tarjeta de un reporte (un registro, un día) con la ficha de calendario azul. Solo ver y descargar.
// `plain`: avance de proyecto (texto y fotos sin encabezado de apartado, como la maqueta).
export default function ReporteCard({ report, sys = "", onPhoto, onDownload, busy = false, plain = false, style, turno = 0 }) {
  const [, m, d] = report.day.split("-").map(Number);
  const ref = plain ? "" : referenciaDe(report.project);
  const blocks = bloquesVisibles(report, sys);
  // Con apartados, cada sistema es un bloque propio con su fecha (regla del dueño): dos sistemas = dos tarjetas.
  const grupos = !plain && blocks.length > 1 ? blocks.map((b) => [b]) : [blocks];
  return grupos.map((grupo, gi) => (
    <article key={grupo[0]?.key || gi} className="pt-card pt-day" style={style}>
      <div className="pt-dh">
        <div className="pt-drow">
          <div className="pt-tile" aria-hidden="true"><small>{MESES[m - 1].slice(0, 3)}</small><b>{d}</b></div>
          <div>
            <h2>{grupos.length > 1 ? grupo[0].title : diaSemana(report.day)}</h2>
            <p className="pt-meta">{grupos.length > 1 ? `${diaSemana(report.day)} ` : ""}{fechaLarga(report.day)}{report.personal.length ? ` · ${report.personal.join(" · ")}` : ""}</p>
            {ref ? <span className="pt-chip">{ref}</span> : null}
          </div>
        </div>
        {onDownload && gi === 0 && (
          <button type="button" className="pt-btn pt-ghost" onClick={onDownload} disabled={busy} aria-busy={busy}
            aria-label={`Descargar el PDF del ${fechaLarga(report.day)}${sys ? `, solo ${CORTO[sys]}` : ""}`}>
            <Download size={15} aria-hidden="true" /> PDF del día{sys ? ` (solo ${CORTO[sys]})` : ""}
          </button>
        )}
      </div>
      {grupo.map((b, i) => {
        const bi = gi + i;
        const contenido = (
          <>
            {b.text ? <p className="pt-txt">{b.text}</p> : null}
            {b.photos.length > 0 && (
              <div className="pt-ph">
                {b.photos.map((f, i) => (
                  <button key={f.id} type="button" onClick={() => onPhoto(b.photos, i)} aria-label={f.caption ? `Ampliar foto: ${f.caption}` : "Ampliar foto"}>
                    <div className="pt-w"><BitacoraPhoto photoId={f.id} alt={f.caption} fetcher={portalService.getPhotoBlob} /></div>
                    {f.caption}
                  </button>
                ))}
              </div>
            )}
          </>
        );
        return plain
          ? <div key={b.key} className={`pt-sx ${alterno(turno + bi)}`}>{contenido}</div>
          : <div key={b.key} className={`pt-sx ${alterno(turno + bi)}`}>{grupos.length > 1 ? null : <h3>{b.title}</h3>}{contenido}</div>;
      })}
    </article>
  ));
}
