import { useLayoutEffect, useRef } from "react";
import { Check, ChevronDown } from "lucide-react";
import { DEMOS } from "./Demos";
import { GRUPOS } from "./datos";

// En escritorio: índice a la izquierda y detalle a la derecha. En celular el detalle se abre bajo su servicio.
// El servicio abierto lo guarda la portada, porque "Ver qué incluye" de la primera pantalla también lo elige.
export default function Soluciones({ sel, alElegir, alCotizar }) {
  const ancla = useRef(null);

  // Al cerrarse el detalle anterior la lista se encoge: se compensa para que el servicio tocado no salte.
  useLayoutEffect(() => {
    if (!ancla.current) return;
    const { nodo, y } = ancla.current;
    ancla.current = null;
    window.scrollBy({ top: nodo.getBoundingClientRect().top - y, behavior: "instant" });
  }, [sel]);
  const elegir = (id, nodo) => {
    if (id === sel) return;
    ancla.current = { nodo, y: nodo.getBoundingClientRect().top };
    alElegir(id);
  };

  return (
    <section className="gp-claro gp-sec" id="soluciones">
      <div className="gp-ancho">
        <div className="gp-cabeza">
          <h2>Ocho especialidades. Un solo equipo.</h2>
          <p>Las cámaras necesitan red, la red necesita protección y todo necesita quien responda. Lo diseñamos junto desde el principio.</p>
        </div>
        <div className="gp-indice">
          {GRUPOS.map((g) => (
            <div key={g.nombre} className="gp-grupo">
              <h3>{g.nombre}</h3>
              <ul>
                {g.servicios.map((s) => {
                  const abierto = s.id === sel, [Demo, ayuda] = DEMOS[s.id];
                  return (
                    <li key={s.id}>
                      <button type="button" className="gp-serv-b" id={`ver-${s.id}`} aria-expanded={abierto} aria-controls={`serv-${s.id}`} onClick={(x) => elegir(s.id, x.currentTarget)}>
                        {s.nombre}<ChevronDown aria-hidden="true" />
                      </button>
                      <div className="gp-detalle" id={`serv-${s.id}`} hidden={!abierto}>
                        {abierto && <>
                          <div className="gd">{<Demo />}</div>
                          <p className="gp-nota">Ejemplo ilustrativo.{ayuda && ` ${ayuda}`}</p>
                          <p className="gp-det-t">{s.texto}</p>
                          <ul className="gp-incluye">{s.incluye.map((t) => <li key={t}><Check aria-hidden="true" />{t}</li>)}</ul>
                          <a className="gp-b gp-b-tinta" href="#contacto" onClick={() => alCotizar(s.id)}>Cotizar {s.id === "ia" ? s.nombre.replace("A", "a") : s.nombre.toLowerCase()}</a>
                        </>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
