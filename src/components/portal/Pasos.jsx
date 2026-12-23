import { ETAPAS } from "../../utils/solicitudes";

// En qué paso va una solicitud: tres pliegues de la cinta de marca (el estado también está escrito al lado).
export default function Pasos({ estado }) {
  const actual = Math.max(0, ETAPAS.indexOf(estado));
  return <span className="sol-pasos" aria-hidden="true">{ETAPAS.map((e, i) => <i key={e} className={i <= actual ? "es-hecho" : undefined} />)}</span>;
}
