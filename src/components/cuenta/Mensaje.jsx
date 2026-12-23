import { CircleCheck, TriangleAlert } from "lucide-react";

// Mensaje dentro del formulario: un error o algo que ya quedó hecho.
export default function Mensaje({ id, bien = false, children }) {
  const Icono = bien ? CircleCheck : TriangleAlert;
  return <p id={id} className={`cue-mensaje ${bien ? "es-bien" : ""}`} role={bien ? "status" : "alert"}><Icono aria-hidden="true" /><span>{children}</span></p>;
}
