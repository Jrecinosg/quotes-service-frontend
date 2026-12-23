import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import Escena from "./Escena";
import { FIN, NOCHE } from "./datos";

const tramo = (m, a, b) => Math.min(1, Math.max(0, (m - a) / (b - a)));
const reloj = (m) => {
  const t = (18 * 60 + 30 + Math.round(m)) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};
const indice = (m) => NOCHE.findLastIndex((e) => e.min <= m + 0.5);
const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// La apertura: el visitante mueve la hora y ve qué sistema responde en cada momento de la noche.
// Avanza sola UNA vez, se detiene al primer toque y no arranca si la persona pidió menos movimiento.
export default function Noche({ children }) {
  const raiz = useRef(null), regla = useRef(null), hora = useRef(null), min = useRef(0);
  const [ev, setEv] = useState(0);
  const [corre, setCorre] = useState(() => !quieto());
  const e = NOCHE[ev];

  // El cielo, el reloj y la perilla se mueven directo en el DOM: React solo entra cuando cambia el momento.
  const poner = useCallback((m) => {
    min.current = m;
    const s = raiz.current.style, i = indice(m);
    s.setProperty("--tarde", 1 - tramo(m, 0, 190));
    s.setProperty("--alba", tramo(m, 560, FIN));
    s.setProperty("--estrellas", tramo(m, 50, 240) * (1 - tramo(m, 590, 715)));
    s.setProperty("--avance", m / FIN);
    regla.current.value = m;
    regla.current.setAttribute("aria-valuetext", `${reloj(m)}, ${NOCHE[i].servicio}`);
    hora.current.textContent = reloj(m);
    setEv(i);
  }, []);

  const irA = (m) => { setCorre(false); raiz.current.classList.remove("desliza"); poner(m); };

  useEffect(() => {
    if (!corre) return undefined;
    const PAUSA = 4600, PASO = 1000;
    let cuadro, antes = 0, lleva = 0, visible = true, desde = min.current;
    const nodo = raiz.current;
    const io = new IntersectionObserver(([x]) => { visible = x.isIntersecting; }, { threshold: 0.25 });
    io.observe(nodo);
    const ciclo = (t) => {
      const d = antes ? Math.min(t - antes, 100) : 0;
      antes = t;
      if (visible) {
        lleva += d;
        const k = indice(desde);
        if (k >= NOCHE.length - 1) { setCorre(false); return; }
        if (lleva > PAUSA) {
          nodo.classList.add("desliza");
          const p = Math.min(1, (lleva - PAUSA) / PASO), suave = p * p * (3 - 2 * p);
          poner(desde + (NOCHE[k + 1].min - desde) * suave);
          if (p === 1) { desde = NOCHE[k + 1].min; lleva = 0; }
        }
      }
      cuadro = requestAnimationFrame(ciclo);
    };
    cuadro = requestAnimationFrame(ciclo);
    return () => { cancelAnimationFrame(cuadro); io.disconnect(); nodo.classList.remove("desliza"); };
  }, [corre, poner]);

  const alFinal = ev === NOCHE.length - 1 && !corre;
  const alternar = () => {
    if (alFinal) poner(0);
    setCorre((c) => !c);
  };

  return (
    <section className="gp-noche" id="inicio" ref={raiz} data-ev={ev}>
      <div className="gp-cielo" aria-hidden="true"><i className="c-noche" /><i className="c-tarde" /><i className="c-alba" /></div>
      {children}
      <div className="gp-vista"><Escena /></div>
      <div className="gp-suelo">
        <div className="gp-ancho">
          <div className="gp-tiempo">
            <button type="button" className="gp-play" onClick={alternar}
              aria-label={corre ? "Pausar el recorrido" : alFinal ? "Repetir la noche" : "Reproducir la noche"}>
              {corre ? <Pause /> : alFinal ? <RotateCcw /> : <Play />}
            </button>
            <div className="gp-regla">
              <input ref={regla} type="range" min="0" max={FIN} step="5" defaultValue="0" aria-label="Hora de la noche"
                aria-valuetext={`${NOCHE[0].hora}, ${NOCHE[0].servicio}`}
                onChange={(x) => { setCorre(false); raiz.current.classList.add("desliza"); poner(Number(x.target.value)); }} />
              <div className="gp-horas">
                {NOCHE.map((n, i) => (
                  <button key={n.hora} type="button" style={{ left: `${(n.min / FIN) * 100}%` }} aria-pressed={i === ev}
                    aria-label={`${n.hora}, ${n.servicio}`} onClick={() => irA(n.min)}>{n.hora}</button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="gp-lectura gp-ancho">
        <div>
          <p className="gp-reloj" ref={hora}>{NOCHE[0].hora}</p>
          <div>
            <p className="gp-serv">{e.servicio}</p>
            <h2>{e.titulo}</h2>
          </div>
          <p className="gp-que">{e.texto}</p>
        </div>
      </div>
    </section>
  );
}
