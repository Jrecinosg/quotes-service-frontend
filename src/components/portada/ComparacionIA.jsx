import { PREGUNTAS } from "./datos";

// La demostración de Asesoría en IA: misma pregunta, dos respuestas.
// A propósito no se explica cómo se logra: solo se ve la diferencia.
export function PreguntaIA({ e, alCambiar, alCotizar }) {
  return (
    <>
      <h3>¿Todavía usas la IA solo como chat?</h3>
      <p>Una IA bien programada hace la diferencia. Hazles la misma pregunta a las dos.</p>
      <div className="gd-ops" role="group" aria-label="Elige un área">
        {PREGUNTAS.map((p, i) => <button key={p.area} type="button" aria-pressed={i === e} onClick={() => alCambiar(i)}>{p.area}</button>)}
      </div>
      <p className="gd-remate">¿Qué le preguntarías tú? <a className="gp-b" href="#contacto" onClick={() => alCotizar("ia")}>Cuéntanos</a></p>
    </>
  );
}

export function DueloIA({ e }) {
  const { pregunta, chat, lista } = PREGUNTAS[e];
  return (
    <div aria-live="polite">
      <p className="gd-pregunta">{pregunta}</p>
      <div className="gd-duelo">
        <article className="gd-comun">
          <h4>Un chat de IA</h4>
          <p>{chat}</p>
        </article>
        <article className="gd-experta">
          <h4>Una IA preparada para tu área <span>Cifras de ejemplo</span></h4>
          <p className="gd-dato">{lista.dato}</p>
          <p>{lista.frase}</p>
          <dl>{lista.filas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
          <p className="gd-cierre">{lista.cierre}</p>
        </article>
      </div>
    </div>
  );
}
