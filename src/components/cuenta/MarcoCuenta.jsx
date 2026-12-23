import { useEffect, useLayoutEffect, useRef } from "react";
import { FIGURAS, montarPiso } from "../../utils/cubos";
import logo from "../../assets/logo-transparente.webp";
import "./cuenta.css";

const ONDA_MS = 1800;

// Marco de las pantallas sin menú: entrar, restablecer contraseña, verificar correo y sin permiso.
// figura: clave de FIGURAS; dice con cubos en qué quedó el trámite. espera: el piso ondea mientras se trabaja.
export default function MarcoCuenta({ figura, espera = false, children }) {
  const lienzo = useRef(null);
  const franja = useRef(null);
  const piso = useRef(null);
  const actual = useRef(figura);

  // Mismos ambientes que la plataforma del equipo (styles/plataforma.css), solo mientras esta pantalla está abierta.
  useLayoutEffect(() => {
    document.documentElement.classList.add("plataforma");
    return () => document.documentElement.classList.remove("plataforma");
  }, []);

  useLayoutEffect(() => {
    piso.current = montarPiso(lienzo.current, FIGURAS[actual.current], () => franja.current?.offsetHeight || 0);
    return () => piso.current.quitar();
  }, []);

  useLayoutEffect(() => {
    if (actual.current === figura) return;
    actual.current = figura;
    piso.current.figura(FIGURAS[figura]);
  }, [figura]);

  useEffect(() => {
    if (!espera) return undefined;
    const reloj = setInterval(() => piso.current.ondear(), ONDA_MS);
    return () => clearInterval(reloj);
  }, [espera]);

  return (
    <main className="pantalla cue">
      <div className="cue-marca">
        <canvas ref={lienzo} aria-hidden="true" />
        <div className="cue-franja" ref={franja}>
          <i /><i /><i />
          <img src={logo} alt="Grupo AC, Tecnoseguridad e Informática" width="708" height="502" />
        </div>
      </div>
      <div className="cue-lado"><div className="cue-caja">{children}</div></div>
    </main>
  );
}
