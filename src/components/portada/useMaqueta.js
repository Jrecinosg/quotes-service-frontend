import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

// El 3D espera a que la página cargue, a que texto y barra terminen de entrar y a que quede libre:
// prepararlo traba el equipo medio segundo y, si cae durante la entrada, se ve a golpes.
const paginaLibre = async () => {
  if (document.readyState !== "complete") await new Promise((r) => window.addEventListener("load", r, { once: true }));
  const entran = [...document.querySelectorAll(".ap-texto > *, .se-barra > *")].flatMap((e) => e.getAnimations().map((a) => a.finished));
  await Promise.race([Promise.allSettled(entran), new Promise((r) => setTimeout(r, 2500))]);
  await new Promise((r) => (window.requestIdleCallback ? window.requestIdleCallback(r, { timeout: 2000 }) : setTimeout(r, 200)));
};

/**
 * Una sola maqueta para dos lugares: la primera pantalla (casa) y la ficha del servicio (cerca).
 * refs: { casa, cerca, escenario, puntos } · sel: servicio de la ficha · senal: equipo contorneado · alListo(): la maqueta ya se ve
 * Devuelve modo ("espera" · "3d" · "fija"), acercar(id) para llevarla a la ficha, demostrar(d) y si ya estuvo en la ficha (`llego`).
 */
export default function useMaqueta({ casa, cerca, escenario, puntos }, { sel, senal, alListo }) {
  const [modo, setModo] = useState("espera");
  const [llego, setLlego] = useState(false);
  const motor = useRef(null), ahora = useRef({ enFicha: false, demo: {}, sel, senal, alListo });
  useEffect(() => { Object.assign(ahora.current, { sel, alListo }); });
  useEffect(() => { ahora.current.senal = senal; motor.current?.resaltar(senal); }, [senal]);

  const mudar = useCallback((enFicha, id, opciones) => {
    ahora.current.enFicha = enFicha;
    if (enFicha) setLlego(true);
    motor.current?.mudar(enFicha ? cerca.current : casa.current, enFicha ? id : null, opciones);
  }, [casa, cerca]);

  useEffect(() => {
    let vivo = true, aLaVista = false, cargando = false;
    const lugares = [casa.current, cerca.current];
    const cargar = async () => {
      if (cargando) return;
      cargando = true;
      espera.disconnect();
      try {
        // los programas gráficos se compilan ya, mientras entra el texto; lo pesado espera a que la página quede libre
        const libre = paginaLibre();
        const { montar } = await import("./maqueta/motor");
        if (!vivo) return;
        const a = ahora.current;
        motor.current = montar({
          casa: casa.current, escenario: escenario.current, puntos: puntos.current, libre,
          alListo: () => { flushSync(() => setModo("3d")); a.alListo(); }, alFallar: () => setModo("fija"),
        });
        motor.current?.demo(a.demo); motor.current?.resaltar(a.senal);
        if (a.enFicha) motor.current?.mudar(cerca.current, a.sel);
      } catch { if (vivo) setModo("fija"); }
    };
    const visibles = new Set();
    const espera = new IntersectionObserver((xs) => {
      for (const x of xs) if (x.isIntersecting) visibles.add(x.target); else visibles.delete(x.target);
      aLaVista = visibles.size > 0;
      if (aLaVista) cargar();
    });
    // Si la persona baja o sube por su cuenta, la maqueta la acompaña al lugar que más se ve.
    const sigue = new IntersectionObserver((xs) => {
      for (const x of xs) if (x.intersectionRatio >= .55) mudar(x.target === lugares[1], ahora.current.sel, { directo: true });
    }, { threshold: [.55] });
    for (const l of lugares) { espera.observe(l); sigue.observe(l); }
    return () => { vivo = false; espera.disconnect(); sigue.disconnect(); motor.current?.quitar(); motor.current = null; };
  }, [casa, cerca, escenario, puntos, mudar]);

  const acercar = useCallback((id) => mudar(true, id), [mudar]);
  const demostrar = useCallback((d) => { ahora.current.demo = d; motor.current?.demo(d); }, []);
  return { modo, llego, acercar, demostrar };
}
