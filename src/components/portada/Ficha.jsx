import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import Cable from "./Cable";
import { DEMOS } from "./Demos";
import Icono from "./Icono";
import { SERVICIOS, nombreCorto } from "./datos";

// Foto de cada equipo de cerca: mientras llega la maqueta y si el equipo no puede con ella (scripts/respaldo-maqueta.py).
const FOTOS = import.meta.glob("./equipos/*.webp", { eager: true, import: "default" });
const RECUADRO_BAJO = "(min-width: 861px) and (max-height: 799px), (min-width: 861px) and (max-width: 1180px)";
function Foto({ id }) {
  return (
    <picture>
      <source media={id === "ia" ? "(min-width: 861px)" : RECUADRO_BAJO} srcSet={FOTOS[`./equipos/${id}-bajo.webp`]} />
      <img className={`fi-foto de-${id}`} src={FOTOS[`./equipos/${id}-normal.webp`]} alt="" loading="lazy" decoding="async" />
    </picture>
  );
}

// Lo que se toca: a la izquierda lo que pasó, a la derecha los controles. demostrar mueve la maqueta de arriba al mismo tiempo.
function Prueba({ s, demostrar, alCotizar }) {
  const d = DEMOS[s.id], { Resultado, Demo } = d;
  const [e, setE] = useState(d.inicial);
  useEffect(() => { demostrar(d.maqueta?.(e) ?? {}); }, [d, e, demostrar]);
  return (
    <div className="fi-prueba">
      <div className="fi-dicho">
        {s.ayuda && <p className="fi-ayuda">{s.ayuda}</p>}
        <div className="fi-res"><Resultado e={e} alCambiar={setE} alCotizar={alCotizar} /></div>
        {s.ayuda && <p className="fi-nota">Ejemplo ilustrativo</p>}
      </div>
      <div className="fi-demo"><Demo e={e} alCambiar={setE} /></div>
    </div>
  );
}

// La ficha del servicio elegido: qué es, qué incluye, su equipo de cerca (la misma maqueta, en vivo) y una demostración.
export default function Ficha({ ref, cerca, sel, foto, demostrar, alElegir, alCotizar }) {
  const i = SERVICIOS.findIndex((x) => x.id === sel), s = SERVICIOS[i], sigue = SERVICIOS[(i + 1) % SERVICIOS.length];
  return (
    <section className={`fi ${sel === "ia" ? "es-ia" : ""}`} ref={ref} aria-labelledby="fi-titulo">
      <Cable sel={sel} />
      <div className="gp-ancho fi-cuerpo">
        <div className="fi-info">
          <h2 id="fi-titulo" tabIndex={-1}>{s.nombre}</h2>
          <p className="fi-lema">{s.texto}</p>
          <ul className="fi-incluye" aria-label="Qué incluye">{s.incluye.map((t) => <li key={t}><Check strokeWidth={2.4} aria-hidden="true" />{t}</li>)}</ul>
          <a className="gp-b gp-b-naranja" href="#contacto" onClick={() => alCotizar(s.id)}>{s.cotizar ?? `Cotizar ${s.nombre.toLowerCase()}`}</a>
        </div>
        <div className="mq fi-cerca" ref={cerca}>
          {foto && <Foto id={sel} />}
          <canvas className="mq-relevo" data-relevo aria-hidden="true" />
        </div>
        <Prueba key={sel} s={s} demostrar={demostrar} alCotizar={alCotizar} />
        <button type="button" className="fi-siguiente" onClick={() => alElegir(sigue.id)}><Icono de={sigue.id} /><span>Siguiente: {nombreCorto(sigue)}</span></button>
      </div>
    </section>
  );
}
