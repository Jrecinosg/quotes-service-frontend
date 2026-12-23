import { useState } from "react";
import { Check, Copy, Mail, TriangleAlert } from "lucide-react";
import { SERVICIOS, nombreCorto } from "./datos";

const CORREO = "info@grupo-ac.com.gt";

// Para navegadores que no dan permiso al portapapeles: se copia desde un cuadro de texto que nadie ve.
function copiarALaAntigua(texto) {
  const foco = document.activeElement, t = document.createElement("textarea");
  t.value = texto; t.readOnly = true; t.style.cssText = "position:fixed;top:0;opacity:0;font-size:16px";
  document.body.append(t); t.select();
  try { return document.execCommand("copy"); } catch { return false; } finally { t.remove(); foco?.focus({ preventScroll: true }); }
}
const RESULTADO = { "": [Copy, "Copiar mensaje"], si: [Check, "Mensaje copiado"], no: [TriangleAlert, "No se pudo copiar"] };

// No hay servidor detrás: arma el mensaje y lo abre en el correo de la persona. La página no guarda ni envía nada.
export default function Contacto({ elegidos, alCambiar }) {
  const [d, setD] = useState({ nombre: "", empresa: "", mensaje: "" });
  const [copia, setCopia] = useState("");
  const campo = (k) => ({ value: d[k], onChange: (e) => { setCopia(""); setD({ ...d, [k]: e.target.value }); } });

  const nombres = SERVICIOS.filter((s) => elegidos.includes(s.id)).map(nombreCorto);
  const asunto = nombres.length ? `Proyecto: ${nombres.join(", ")}` : "Proyecto para Grupo AC";
  const cuerpo = [
    "Hola, quiero hablar sobre un proyecto.",
    nombres.length && `Me interesa: ${nombres.join(", ")}.`,
    d.mensaje.trim(),
    [d.nombre.trim(), d.empresa.trim()].filter(Boolean).join("\n"),
  ].filter(Boolean).join("\n\n");
  const enlace = `mailto:${CORREO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo.replace(/\n/g, "\r\n"))}`;

  const alternar = (id) => { setCopia(""); alCambiar(elegidos.includes(id) ? elegidos.filter((x) => x !== id) : [...elegidos, id]); };
  const mensaje = `Para: ${CORREO}\nAsunto: ${asunto}\n\n${cuerpo}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(mensaje); setCopia("si"); }
    catch { setCopia(copiarALaAntigua(mensaje) ? "si" : "no"); }
  };

  const [IconoCopia, textoCopia] = RESULTADO[copia];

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
                <button key={s.id} type="button" aria-pressed={elegidos.includes(s.id)} onClick={() => alternar(s.id)}>{nombreCorto(s)}</button>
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
            <button type="button" className="gp-b gp-b-linea" onClick={copiar}><IconoCopia aria-hidden="true" />{textoCopia}</button>
          </div>
          {copia === "no" && <label>Cópialo desde aquí<textarea rows="6" readOnly value={mensaje} onFocus={(e) => e.target.select()} /></label>}
          <p className="gp-nota" role="status">{copia === "no" ? `Tu navegador no permitió copiar. Copia el texto de arriba o escríbenos a ${CORREO}.` : copia === "si" ? "Mensaje copiado. Pégalo donde quieras enviarlo." : "Se abre tu programa de correo con el mensaje listo. Tú lo envías."}</p>
        </form>
      </div>
    </section>
  );
}
