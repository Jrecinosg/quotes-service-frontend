import { useState } from "react";
import { PREGUNTAS } from "./datos";

// Misma pregunta, dos respuestas. A propósito no se explica cómo se logra: solo se ve la diferencia.
export default function ComparacionIA({ alCotizar }) {
  const [i, setI] = useState(0);
  const { pregunta, chat, lista } = PREGUNTAS[i];
  return (
    <section className="gp-ia gp-sec" id="ia">
      <div className="gp-ancho">
        <div className="gp-cabeza">
          <h2>¿Todavía usas la IA solo como chat?</h2>
          <p>Una IA bien programada hace la diferencia. Hazles la misma pregunta a las dos.</p>
        </div>
        <div className="gp-areas" role="group" aria-label="Elige un área">
          {PREGUNTAS.map((p, k) => <button key={p.area} type="button" aria-pressed={k === i} onClick={() => setI(k)}>{p.area}</button>)}
        </div>
        <div className="gp-duelo" aria-live="polite">
          <p className="gp-pregunta">{pregunta}</p>
          <article className="gp-comun">
            <h3>Un chat de IA</h3>
            <p>{chat}</p>
          </article>
          <article className="gp-experta">
            <h3>Una IA preparada para tu área <span>Cifras de ejemplo</span></h3>
            <p className="gp-dato">{lista.dato}</p>
            <p className="gp-frase">{lista.frase}</p>
            <dl>{lista.filas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
            <p className="gp-cierre">{lista.cierre}</p>
          </article>
        </div>
        <div className="gp-remate">
          <p>¿Qué le preguntarías tú?</p>
          <a className="gp-b gp-b-naranja" href="#contacto" onClick={() => alCotizar("ia")}>Quiero una IA para mi empresa</a>
        </div>
      </div>
    </section>
  );
}
