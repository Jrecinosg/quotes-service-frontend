import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Apertura from "./Apertura";
import Ficha from "./Ficha";
import { Barra, Tira } from "./Selector";
import useMaqueta from "./useMaqueta";
import usePegado from "./usePegado";
import useRecorrido from "./useRecorrido";

const quieta = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// La maqueta, la barra de servicios y la ficha son una sola pieza: tocar un equipo o una tecla baja a su ficha y la maqueta baja con ella.
// Mientras nadie elige, la ficha muestra Asesoría en IA. alTapar(sí): la barra llegó arriba y la cabecera debe esconderse.
export default function Servicios({ ref, alCotizar, alTapar }) {
  const casa = useRef(null), cerca = useRef(null), escenario = useRef(null), puntos = useRef(null), barra = useRef(null), ficha = useRef(null);
  const refs = useMemo(() => ({ casa, cerca, escenario, puntos }), []);
  const [sel, setSel] = useState("ia");
  const [elegido, setElegido] = useState(false);

  const { senal, senalar, callar, empezar } = useRecorrido(sel);
  const alListo = useCallback(() => empezar(quieta() || elegido || window.scrollY > 60), [empezar, elegido]);
  const { modo, llego, acercar, demostrar } = useMaqueta(refs, { sel, senal, alListo });
  const { pegada, tira, unida, tapada } = usePegado({ barra, ficha }, callar);
  useEffect(() => { alTapar(tapada); }, [tapada, alTapar]);

  /** Lo único que hay que hacer para ver un servicio: elegirlo. El contenido cambia al instante y la página baja. */
  const elegir = useCallback((id, ritmo) => {
    const arriba = ficha.current.getBoundingClientRect().top > parseFloat(getComputedStyle(ficha.current).scrollMarginTop) + 4;
    flushSync(() => { setSel(id); setElegido(true); });
    senalar(id); acercar(id);
    ficha.current.scrollIntoView({ block: "start", behavior: ritmo ?? (arriba && !quieta() ? "smooth" : "instant") });
    if (arriba) document.getElementById("fi-titulo").focus({ preventScroll: true });
  }, [senalar, acercar]);
  useImperativeHandle(ref, () => ({ elegir }), [elegir]);

  const activo = elegido || pegada || tira ? sel : null;
  const alSenalar = (e) => { if (e.pointerType !== "touch") senalar(e.target.closest(".ap-puntos [data-id], .se-barra [data-id]")?.dataset.id); };
  const alEnfocar = (e) => { const id = e.target.closest(".se-barra [data-id]")?.dataset.id; if (id) senalar(id); };
  return (
    <div className={`sv ${unida && elegido ? "unida" : ""}`} onPointerOver={alSenalar} onFocus={alEnfocar}>
      <Apertura refs={refs} modo={modo} senal={senal} alElegir={elegir} alCotizar={() => elegido && alCotizar(sel)} />
      <div id="soluciones">
        <Barra ref={barra} activo={activo} senal={senal} pegada={pegada} alElegir={elegir} />
        <Tira activo={activo} visible={tira} alElegir={elegir} />
        <Ficha ref={ficha} cerca={cerca} sel={sel} foto={modo !== "3d" || !llego} demostrar={demostrar} alElegir={elegir} alCotizar={alCotizar} />
      </div>
    </div>
  );
}
