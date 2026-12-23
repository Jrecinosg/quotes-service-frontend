import { useEffect, useRef, useState } from "react";
import { AppWindow, BrainCircuit, BrickWallShield, Cctv, Network, RadioTower, Siren, X } from "lucide-react";
import { BARRA } from "./datos";
import respaldo1 from "./maqueta-1200.webp";
import respaldo2 from "./maqueta-2200.webp";
import respaldo3 from "./maqueta-2900.webp";

const Puerta = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="3" y="2" width="11" height="20" rx="1.5" /><path d="M10.5 12h.01" /><rect x="17.5" y="8" width="4" height="8" rx="1" /><path d="M19.5 11h.01" />
  </svg>
);
const ICONOS = { video: Cctv, alarmas: Siren, acceso: Puerta, redes: Network, enlaces: RadioTower, firewall: BrickWallShield, sistemas: AppWindow, ia: BrainCircuit };
const SERVICIOS = BARRA.flatMap((g) => g.servicios);

// "Nuevo" va pegado a la última palabra para que nunca quede solo en otro renglón.
function Nombre({ s }) {
  if (!s.nuevo) return s.nombre;
  const corte = s.nombre.lastIndexOf(" ") + 1;
  return <>{s.nombre.slice(0, corte)}<span className="ap-junto">{s.nombre.slice(corte)}<span className="ap-nuevo">Nuevo</span></span></>;
}

// El 3D espera a que la página termine de cargar y quede libre: primero el texto y la imagen fija, después la maqueta.
const paginaLibre = async () => {
  if (document.readyState !== "complete") await new Promise((r) => window.addEventListener("load", r, { once: true }));
  await new Promise((r) => (window.requestIdleCallback ? window.requestIdleCallback(r, { timeout: 2000 }) : setTimeout(r, 200)));
};

// Primera pantalla: el título, la maqueta de una empresa y los ocho servicios. Elegir uno acerca la maqueta a su equipo.
export default function Apertura({ alVer, alCotizar }) {
  const [sel, setSel] = useState(null);
  const [senal, setSenal] = useState(null); // servicio señalado al pasar por encima
  const [modo, setModo] = useState("espera"); // espera · 3d · fija
  const lienzo = useRef(null), escenario = useRef(null), puntos = useRef(null), ficha = useRef(null), barra = useRef(null);
  const motor = useRef(null), elegido = useRef(null);
  const s = SERVICIOS.find((x) => x.id === sel);

  useEffect(() => {
    let vivo = true, aLaVista = false;
    const io = new IntersectionObserver(async ([x]) => {
      aLaVista = x.isIntersecting;
      if (!aLaVista) return;
      await paginaLibre();
      if (!vivo || !aLaVista || motor.current) return; // si la persona ya bajó, la maqueta espera a que suba
      io.disconnect();
      try {
        const { montar } = await import("./maqueta/motor");
        if (!vivo) return;
        motor.current = montar({
          lienzo: lienzo.current, escenario: escenario.current, puntos: puntos.current, inicial: elegido.current,
          altoFicha: () => ficha.current?.offsetHeight ?? 0,
          alListo: () => setModo("3d"), alFallar: () => setModo("fija"),
        });
      } catch { if (vivo) setModo("fija"); }
    });
    io.observe(lienzo.current);
    return () => { vivo = false; io.disconnect(); motor.current?.quitar(); motor.current = null; };
  }, []);

  useEffect(() => { elegido.current = sel; motor.current?.elegir(sel); }, [sel]);

  const elegir = (id) => { setSenal(null); setSel((a) => (a === id ? null : id)); };
  const cerrar = () => { barra.current.querySelector(`[data-id="${sel}"]`)?.focus({ preventScroll: true }); setSel(null); };
  useEffect(() => {
    if (!sel) return undefined;
    const alTeclar = (e) => { if (e.key === "Escape") setSel(null); };
    window.addEventListener("keydown", alTeclar);
    return () => window.removeEventListener("keydown", alTeclar);
  }, [sel]);

  // Pasar sobre un servicio señala su equipo en la maqueta, y al revés.
  const senalar = (e) => { if (e.pointerType !== "touch") setSenal(e.target.closest("[data-id]")?.dataset.id ?? null); };

  return (
    <section className={`ap ${s ? "enfocada" : ""}`} id="inicio" onPointerOver={senalar} onPointerLeave={() => setSenal(null)} onFocus={senalar}>
      <div className="ap-cuerpo">
        <div className="ap-texto">
          <div className="ap-titulo"><h1>Telecomunicaciones <span>Tecnoseguridad e informática</span></h1></div>
          <p className="ap-bajada">Cámaras, alarmas, redes y sistemas para tu empresa. <b>Grupo AC</b> los diseña, instala y les da soporte en toda Guatemala.</p>
          <a className="gp-b gp-b-naranja" href="#contacto" onClick={() => sel && alCotizar(sel)}>Cotiza tu proyecto</a>
          <div className="ap-hueco">
            <p className="ap-guia"><i aria-hidden="true" /><span>En naranja, lo que instalamos.{" "}
              <span className="ap-largo">{modo === "fija" ? "Elige un servicio para conocerlo." : "Elige un servicio y míralo de cerca."}</span><span className="ap-corto">Toca un servicio.</span></span></p>
            <div className="ap-ficha" ref={ficha} aria-live="polite" hidden={!s}>
              {s && <>
                <h2>{s.nombre}</h2>
                <p>{s.texto}</p>
                <button type="button" className="ap-ver" onClick={() => alVer(s.id)}>Ver qué incluye</button>
                <button type="button" className="ap-cerrar" aria-label="Volver a la vista completa" onClick={cerrar}><X aria-hidden="true" /></button>
              </>}
            </div>
          </div>
        </div>
        <div className={`ap-lienzo ${modo === "3d" ? "lista" : modo}`} ref={lienzo}>
          <div className="ap-escenario" ref={escenario}>
            <img className="ap-respaldo" src={respaldo2} srcSet={`${respaldo1} 1200w, ${respaldo2} 2200w, ${respaldo3} 2900w`} sizes="(max-width: 860px) 120vw, 73vw" decoding="async"
              alt="Maqueta de una empresa: fachada con cámara, sirena y lector de acceso, torre con radioenlace, gabinete de red y oficina con pantallas" />
          </div>
          <div className="ap-puntos" ref={puntos} hidden={modo !== "3d"}>
            {SERVICIOS.map((x) => <button key={x.id} type="button" data-id={x.id} tabIndex={-1} className={senal === x.id && !sel ? "senal" : undefined} aria-label={x.nombre} onClick={() => elegir(x.id)}><span>{x.nombre}</span></button>)}
          </div>
        </div>
      </div>
      <div className="ap-servicios" ref={barra} role="group" aria-label="Lo que puedes contratar">
        {BARRA.map((g) => (
          <div key={g.nombre} className="ap-grupo">
            <h2>{g.nombre}</h2>
            <ul>
              {g.servicios.map((x) => {
                const Icono = ICONOS[x.id];
                return <li key={x.id}><button type="button" className="ap-serv" data-id={x.id} aria-pressed={x.id === sel} onClick={() => elegir(x.id)}><Icono strokeWidth={1.9} aria-hidden="true" /><span><Nombre s={x} /></span></button></li>;
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
