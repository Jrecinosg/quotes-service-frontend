import { useState } from "react";
import { CheckCircle2, EyeOff, Flag, Images, Pencil, Trash2, Users } from "lucide-react";
import BitacoraPhoto from "./BitacoraPhoto";
import { APARTADOS, ORDEN_APARTADOS } from "../config/informes";
import { STAGES, formatLongDate, formatShortDate, isDone, toIsoDay } from "../utils/bitacora";
import { ICONO_BIT } from "../utils/bitacoraIconos";
import { foto } from "../utils/bitacoraMemoria";
import { MESES, mayuscula, partes } from "../utils/bitacoraVista";

const TOPE = 8; // más fotos que esto: se ven las primeras y un botón para el resto
// Cuántas van a media ficha para que las demás completen renglones de tres: nunca queda un hueco.
const medias = (n) => (n % 3 === 2 ? 2 : n % 3 === 1 ? 4 : n === 3 ? 0 : 6);

function Fotos({ lista, todas, onAbrir }) {
  const [abiertas, setAbiertas] = useState(false);
  if (!lista.length) return null;
  const vistas = lista.length > TOPE && !abiertas ? lista.slice(0, 5) : lista;
  const grandes = medias(vistas.length);
  return (
    <>
      <ul className={`bit-fotos ${vistas.length % 2 ? "es-impar" : ""}`}>
        {vistas.map((f, i) => {
          const n = todas.indexOf(f); // el visor recorre todas las fotos del día
          return (
            <li key={f.id} className={vistas.length === 1 ? "es-unica" : i < grandes ? "es-media" : ""}>
              <button type="button" className="bit-fx" aria-label={`Ampliar foto ${n + 1}${f.caption ? `: ${f.caption}` : ""}`} onClick={() => onAbrir(n)}>
                <BitacoraPhoto photoId={f.id} alt="" fetcher={foto} className="bit-foto" />
                {STAGES[f.stage] && <i>{STAGES[f.stage]}</i>}
              </button>
              <div>
                <p className={f.caption ? undefined : "es-sin-pie"}>{f.caption || "Sin pie de foto"}</p>
                {f.includeInReport === false && <p className="es-fuera"><EyeOff aria-hidden="true" />No va en el informe</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {lista.length > TOPE && (
        <button type="button" className="bot bot-suave bit-ver-fotos" aria-expanded={abiertas} onClick={() => setAbiertas((v) => !v)}>
          {abiertas ? "Mostrar solo las primeras" : <><Images aria-hidden="true" />Ver las {lista.length} fotos</>}
        </button>
      )}
    </>
  );
}

// Una jornada: qué se hizo (por apartado si el cliente los tiene), pruebas, resultados, personal, fotos y qué pendientes nacieron o se cerraron.
// clase: "jornada" | "visita" | "día"
export default function BitacoraDia({ entrada: e, numero, total, clase, nacidos, cerrados, entradas, resaltada, onEditar, onEliminar, onFoto, onIr }) {
  const { dia, mes, anio, semana } = partes(toIsoDay(e.date));
  const fotos = e.photos || [];
  const personal = Array.isArray(e.personnel) ? e.personnel : [];
  const apartados = ORDEN_APARTADOS.map((k) => ({ k, texto: (e.sections || []).find((s) => s.system === k)?.body, fotos: fotos.filter((f) => f.system === k) })).filter((a) => a.texto || a.fotos.length);
  const sueltas = fotos.filter((f) => !ORDEN_APARTADOS.includes(f.system));
  const largo = formatLongDate(e.date);
  return (
    <article className={`bit-dia ${resaltada ? "es-resaltada" : ""}`} id={`bit-dia-${e.id}`} aria-labelledby={`bit-dia-t${e.id}`}>
      <header>
        <b className="tit" aria-hidden="true">{dia}</b>
        <div>
          <h2 className="tit" id={`bit-dia-t${e.id}`}><span className="solo-lector">{largo}</span><span aria-hidden="true">{mayuscula(semana)}</span></h2>
          <p>{MESES[mes]} de {anio}, {clase === "jornada" ? "jornada" : `${clase} ${numero} de ${total}`}</p>
        </div>
        <button type="button" className="bot-ic" aria-label={`Editar ${largo}`} title="Editar" onClick={onEditar}><Pencil aria-hidden="true" /></button>
        {onEliminar && <button type="button" className="bot-ic es-rojo" aria-label={`Eliminar ${largo}`} title="Eliminar" onClick={onEliminar}><Trash2 aria-hidden="true" /></button>}
      </header>
      <div className="bit-dia-cuerpo">
        {e.body && <p className="bit-parrafo">{e.body}</p>}
        {apartados.map((a) => {
          const I = ICONO_BIT[a.k];
          return (
            <section key={a.k} className="bit-apartado">
              <h3 className="tit"><I aria-hidden="true" />{APARTADOS[a.k].titulo}</h3>
              {a.texto && <p className="bit-parrafo">{a.texto}</p>}
              <Fotos lista={a.fotos} todas={fotos} onAbrir={onFoto} />
            </section>
          );
        })}
        {(e.tests || e.results) && (
          <div className="bit-pruebas">
            {[["Pruebas realizadas", e.tests], ["Resultados", e.results]].map(([t, v]) => v && <div key={t}><h3>{t}</h3><p>{v}</p></div>)}
          </div>
        )}
        {personal.length > 0 && <p className="bit-personal"><Users aria-hidden="true" />{personal.join(", ")}</p>}
        {sueltas.length > 0 && (apartados.length
          ? <section className="bit-apartado"><h3 className="tit"><Images aria-hidden="true" />Fotos generales</h3><Fotos lista={sueltas} todas={fotos} onAbrir={onFoto} /></section>
          : <div><Fotos lista={sueltas} todas={fotos} onAbrir={onFoto} /></div>)}
        {(nacidos.length > 0 || cerrados.length > 0) && (
          <div className="bit-huella">
            {nacidos.map((p) => <p key={`n${p.id}`}><Flag aria-hidden="true" /><span>Nació aquí un pendiente: <b>{p.text}</b>{isDone(p) && ", ya cerrado"}</span></p>)}
            {cerrados.map((p) => {
              const origen = entradas.get(p.createdFromEntryId);
              return <p key={`c${p.id}`} className="es-ok"><CheckCircle2 aria-hidden="true" /><span>Se cerró aquí un pendiente: <b>{p.text}</b>{origen && <> <button type="button" className="bit-enlace" onClick={() => onIr(origen.id)}>nació el {formatShortDate(origen.date, false)}</button></>}</span></p>;
            })}
          </div>
        )}
      </div>
    </article>
  );
}
