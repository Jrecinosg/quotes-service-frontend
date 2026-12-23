import { useState } from "react";
import { Check, Copy, Mail } from "lucide-react";
import { SERVICIOS } from "./datos";

const CORREO = "info@grupo-ac.com.gt";

// No hay servidor detrás: arma el mensaje y lo abre en el correo de la persona. La página no guarda ni envía nada.
export default function Contacto({ elegidos, alCambiar }) {
  const [d, setD] = useState({ nombre: "", empresa: "", mensaje: "" });
  const [copia, setCopia] = useState("");
  const campo = (k) => ({ value: d[k], onChange: (e) => { setCopia(""); setD({ ...d, [k]: e.target.value }); } });

  const nombres = SERVICIOS.filter((s) => elegidos.includes(s.id)).map((s) => s.nombre);
  const asunto = nombres.length ? `Proyecto: ${nombres.join(", ")}` : "Proyecto para Grupo AC";
  const cuerpo = [
    "Hola, quiero hablar sobre un proyecto.",
    nombres.length && `Me interesa: ${nombres.join(", ")}.`,
    d.mensaje.trim(),
    [d.nombre.trim(), d.empresa.trim()].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");
  const enlace = `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo.replace(/\n/g, "\r\n"))}`;

  const alternar = (id) => { setCopia(""); alCambiar(elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id]); };
  const copiar = async () => {
    try { await navigator.clipboard.writeText(`Para: ${CORREO}\nAsunto: ${asunto}\n\n${cuerpo}`); setCopia("si"); }
    catch { setCopia("no"); }
  };

  return (
    <section className="gp-contacto gp-sec" id="contacto">
      <div className="gp-ancho gp-dos">
        <div className="gp-cont-t">
          <h2>Cuéntanos qué necesitas proteger, conectar o automatizar.</h2>
          <p>Te contactamos para agendar una visita de diagnóstico.</p>
          <a className="gp-correo" href={`mailto:${CORREO}`}>{CORREO}</a>
        </div>
        <form className="gp-form" onSubmit={(e) => { e.preventDefault(); window.location.href = enlace; }}>
          <fieldset>
            <legend>Me interesa</legend>
            <div className="gp-chips">
              {SERVICIOS.map((s) => (
                <button key={s.id} type="button" aria-pressed={elegidos.includes(s.id)} onClick={() => alternar(s.id)}>{s.nombre}</button>
              ))}
            </div>
          </fieldset>
          <div className="gp-par">
            <label>Tu nombre<input type="text" autoComplete="name" {...campo("nombre")} /></label>
            <label>Tu empresa<input type="text" autoComplete="organization" {...campo("empresa")} /></label>
          </div>
          <label>Qué necesitas<textarea rows="3" {...campo("mensaje")} /></label>
          <div className="gp-acc">
            <button type="submit" className="gp-b gp-b-tinta"><Mail aria-hidden="true" />Abrir en mi correo</button>
            <button type="button" className="gp-b gp-b-linea" onClick={copiar}>{copia === "si" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}{copia === "si" ? "Mensaje copiado" : "Copiar mensaje"}</button>
          </div>
          <p className="gp-nota" role="status">{copia === "no" ? `No se pudo copiar. Escríbenos a ${CORREO}.` : "Se abre tu programa de correo con el mensaje listo. Tú lo envías."}</p>
        </form>
      </div>
    </section>
  );
}
