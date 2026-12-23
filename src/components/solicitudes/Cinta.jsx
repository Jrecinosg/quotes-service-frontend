import { ETAPAS, NOMBRE, dia, diasDe } from "../../utils/solicitudes";
import { plural } from "../../utils/vigencia";

// El recorrido de UNA solicitud: marino = donde está ahora, azul claro = lo ya recorrido (con su fecha si el historial llegó).
export default function Cinta({ r, notas, seMueve }) {
  const actual = ETAPAS.indexOf(r.status);
  const dias = diasDe(r);
  return (
    <ol className={`soli-cinta ${seMueve ? "se-mueve" : ""}`} aria-label="Recorrido de la solicitud"
      style={{ "--columnas": ETAPAS.map((_, k) => (k === actual ? "minmax(0, var(--m, 1.75fr))" : "minmax(0, 1fr)")).join(" ") }}>
      {ETAPAS.map((e, k) => {
        if (k === actual) {
          return (
            <li key={e} className={`es-actual soli-${e}`} aria-current="step">
              <span>{NOMBRE[e]}</span>
              <b className="tit">{e === "DONE" ? dia(r.updatedAt) : dias < 1 ? "Hoy" : plural(dias, "día", "días")}</b>
            </li>
          );
        }
        const paso = k < actual && notas?.findLast((n) => n.statusTo === e);
        return <li key={e} className={paso ? "es-pasada" : undefined}><span>{NOMBRE[e]}</span>{paso && <small>{dia(paso.createdAt)}</small>}</li>;
      })}
    </ol>
  );
}
