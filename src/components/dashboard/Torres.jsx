import { useState } from "react";
import { plural } from "../../utils/vigencia";

const NARANJA = ["#FFB733", "#FF8A00", "#E65400"];
const CELESTE = ["#63D2FF", "#1296FF", "#0A55E6"];
const PISO = 322;    // línea del piso dentro del dibujo
const CUBO = 30;     // medio ancho y alto de un cubo
const TOPE = 210;    // con muchas por día los cubos se aplanan para caber
const VACIA = Array(7).fill(null);

// "2026-09-21" -> fecha local (es un día de calendario, sin zona horaria)
const deClave = (clave) => { const [y, m, d] = clave.split("-").map(Number); return new Date(y, m - 1, d); };
const corto = (clave) => { const t = deClave(clave).toLocaleDateString("es-GT", { weekday: "short" }).replace(".", ""); return t.charAt(0).toUpperCase() + t.slice(1); };
const largo = (clave) => { const t = deClave(clave).toLocaleDateString("es-GT", { weekday: "long", day: "numeric" }); return t.charAt(0).toUpperCase() + t.slice(1); };

function Bloque({ x, y, alto, color }) {
  if (!alto) return null;
  const w = CUBO, m = CUBO / 2;
  return (
    <>
      <path fill={color[1]} d={`M${x - w} ${y}L${x} ${y + m}V${y + m - alto}L${x - w} ${y - alto}Z`} />
      <path fill={color[2]} d={`M${x + w} ${y}L${x} ${y + m}V${y + m - alto}L${x + w} ${y - alto}Z`} />
      <path fill={color[0]} d={`M${x} ${y - alto - m}L${x + w} ${y - alto}L${x} ${y - alto + m}L${x - w} ${y - alto}Z`} />
    </>
  );
}

// La semana en cubos: cada cubo es una cotización (naranja) o un cliente nuevo (celeste). Al señalar o tocar un día se lee su detalle.
// dias: [{ fecha, cotizaciones, clientes }]; sin datos quedan solo los pisos.
export default function Torres({ dias }) {
  const [elegido, setElegido] = useState(null);
  const dia = elegido === null ? null : dias?.[elegido];
  const mayor = Math.max(...(dias || []).map((d) => d.cotizaciones + d.clientes), 1);
  const cubo = Math.min(CUBO, TOPE / mayor);
  const alto = Math.max(mayor * cubo, 4 * CUBO);
  const detalle = (d) => `${plural(d.cotizaciones, "cotización", "cotizaciones")} y ${plural(d.clientes, "cliente nuevo", "clientes nuevos")}`;
  const nombre = (d, i) => (i === dias.length - 1 ? "Hoy" : corto(d.fecha));

  return (
    <div className="das-torres">
      <p className="das-leyenda">
        {dia ? <b>{elegido === dias.length - 1 ? "Hoy" : largo(dia.fecha)}</b> : dias && <b className="das-pista">Toque un día para ver su detalle</b>}
        <span><i />{dia ? plural(dia.cotizaciones, "cotización", "cotizaciones") : "Cotizaciones"}</span>
        <span><i />{dia ? plural(dia.clientes, "cliente nuevo", "clientes nuevos") : "Clientes nuevos"}</span>
      </p>
      <svg viewBox={`0 ${PISO - alto - 46} 640 ${alto + 98}`} preserveAspectRatio="xMidYMax meet" {...(dias ? { role: "img", "aria-label": `Últimos 7 días. ${dias.map((d, i) => `${nombre(d, i)}: ${detalle(d)}`).join("; ")}.` } : { "aria-hidden": true })}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") setElegido(null); }}>
        {(dias || VACIA).map((d, i) => {
          const x = 62 + i * 86;
          const total = d ? d.cotizaciones + d.clientes : 0;
          return (
            <g key={i} className={elegido === i ? "es-elegido" : undefined} onPointerEnter={() => d && setElegido(i)} onPointerDown={() => d && setElegido(i)}>
              <rect x={x - 43} y={PISO - alto - 46} width="86" height={alto + 98} fill="transparent" />
              <path className="das-piso" d={`M${x - 41} ${PISO}L${x} ${PISO + 20.5}L${x + 41} ${PISO}L${x} ${PISO - 20.5}Z`} />
              {d && <Bloque x={x} y={PISO} alto={d.cotizaciones * cubo} color={NARANJA} />}
              {d && <Bloque x={x} y={PISO - d.cotizaciones * cubo} alto={d.clientes * cubo} color={CELESTE} />}
              {total > 0 && <text className="es-total" x={x} y={PISO - total * cubo - 20}>{total}</text>}
              {d && <text x={x} y="366">{nombre(d, i)}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
