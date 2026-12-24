import { useLayoutEffect, useRef } from "react";
import Icono from "./Icono";
import cubo from "./cubo.svg";
import { GRUPOS, SERVICIOS, nombreCorto } from "./datos";

function Tecla({ s, activa, senal, alElegir, children }) {
  return (
    <button type="button" className={`se-tecla ${senal ? "senal" : ""}`} data-id={s.id} data-s={s.id} aria-current={activa ? "true" : undefined} onClick={() => alElegir(s.id)}>
      <Icono de={s.id} />{children}
    </button>
  );
}
const Volver = ({ className }) => <a className={className} href="#inicio" aria-label="Volver a la maqueta"><img src={cubo} alt="" width="44" height="45" /></a>;

// La barra de servicios. Al bajar se pega arriba dejando solo las teclas. activo: el servicio encendido (o ninguno).
export function Barra({ ref, activo, senal, pegada, alElegir }) {
  return (
    <nav className={`se-barra ${pegada ? "pegada" : ""}`} ref={ref} aria-labelledby="se-titulo">
      <Volver className="se-volver" />
      <h2 id="se-titulo">Elige lo que te interesa</h2>
      <div className="se-grupos">
        {GRUPOS.map((g) => (
          <div key={g.nombre} className="se-grupo">
            <h3>{g.nombre}</h3>
            <ul className="se-teclas">
              {g.servicios.map((s) => (
                <li key={s.id} data-s={s.id}>
                  <Tecla s={s} activa={s.id === activo} senal={s.id === senal} alElegir={alElegir}>
                    <span className={s.corto ? "se-largo" : undefined}>{s.corte ? <>{s.corte[0]} <br />{s.corte[1]}</> : s.nombre}</span>
                    {s.corto && <span className="se-corto">{s.corto}</span>}
                    {s.nuevo && <b className="se-nuevo">Nuevo</b>}
                  </Tecla>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  );
}

// En celular, cuando la barra ya quedó arriba, la reemplaza esta tira que se desliza de lado.
export function Tira({ activo, visible, alElegir }) {
  const cinta = useRef(null);
  useLayoutEffect(() => { // la tecla encendida queda al centro
    const c = cinta.current, t = c.querySelector("[aria-current]");
    if (t && c.clientWidth) c.scrollLeft += t.getBoundingClientRect().left - c.getBoundingClientRect().left - (c.clientWidth - t.offsetWidth) / 2;
  }, [activo, visible]);
  return (
    <nav className={`se-tira ${visible ? "si" : ""}`} aria-label="Cambiar de servicio">
      <Volver className="se-subir" />
      <div className="se-cinta" ref={cinta}>
        {SERVICIOS.map((s) => <Tecla key={s.id} s={s} activa={s.id === activo} alElegir={alElegir}><span>{nombreCorto(s)}</span></Tecla>)}
      </div>
    </nav>
  );
}
