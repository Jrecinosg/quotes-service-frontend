import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Lock, Menu, X } from "lucide-react";
import cubo from "../components/portada/cubo.svg";
import nombre from "../components/portada/nombre.svg";
import logoOscuro from "../components/portada/logo-oscuro.svg";
import Servicios from "../components/portada/Servicios";
import Contacto from "../components/portada/Contacto";
import { PASOS, RAZONES } from "../components/portada/datos";
import "../components/portada/portada.css";
import "../components/portada/servicios.css"; // después de portada.css: parte de sus estilos de base
import "../components/portada/demos.css";

const MENU = [["soluciones", "Servicios"], ["ia", "Inteligencia artificial"], ["nosotros", "Nosotros"], ["contacto", "Contacto"]];

const ritmo = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth");

export default function Landing() {
  const raiz = useRef(null), servicios = useRef(null);
  const [menu, setMenu] = useState(false);
  const [activa, setActiva] = useState("");
  const [solida, setSolida] = useState(false);
  const [tapada, setTapada] = useState(false); // la barra de servicios ocupa su lugar
  const [elegidos, setElegidos] = useState([]);
  const cotizar = useCallback((id) => setElegidos((e) => (e.includes(id) ? e : [...e, id])), []);

  // El sitio usa HashRouter (las rutas viven en el # de la URL), así que un ancla href="#soluciones" NO puede
  // quedar nativa: el router la tomaría como la ruta "/soluciones" y terminaría en el login. Se intercepta el clic
  // en toda la portada y se hace el scroll a mano, sin tocar la URL. Las rutas reales ("#/login") pasan de largo.
  // "#soluciones" es la barra completa para elegir; "#ia" no es una sección: es la ficha de Asesoría en IA. El alto que dejan libre las barras es el scroll-margin de cada sección.
  useEffect(() => {
    const nodo = raiz.current;
    const irA = (id, behavior) => {
      if (id === "ia") servicios.current.elegir("ia", behavior);
      else document.getElementById(id)?.scrollIntoView({ block: "start", behavior });
    };
    const alClic = (e) => {
      const a = e.target.closest?.('a[href^="#"]');
      const id = a?.getAttribute("href").slice(1);
      if (!id || id.startsWith("/")) return;
      e.preventDefault();
      setMenu(false);
      irA(id, ritmo());
    };
    nodo.addEventListener("click", alClic);

    // Entrada por enlace directo (#nosotros, etc.): main.jsx guardó la sección; vamos a ella.
    let espera;
    try {
      const ancla = sessionStorage.getItem("gac-ancla");
      if (ancla) espera = setTimeout(() => { sessionStorage.removeItem("gac-ancla"); irA(ancla, "instant"); }, 120);
    } catch { /* sin almacenamiento */ }

    const alMover = () => setSolida(window.scrollY > 24);
    alMover();
    window.addEventListener("scroll", alMover, { passive: true });

    const io = new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) setActiva(x.target.id); }), { rootMargin: "-45% 0px -50% 0px" });
    nodo.querySelectorAll("section[id], #soluciones").forEach((s) => io.observe(s));

    return () => {
      clearTimeout(espera);
      nodo.removeEventListener("click", alClic);
      window.removeEventListener("scroll", alMover);
      io.disconnect();
    };
  }, []);

  const alTapar = useCallback((si) => { setTapada(si); if (si) setMenu(false); }, []);

  // La barra del navegador del teléfono toma el color de la portada y lo devuelve al salir.
  useEffect(() => {
    const m = document.querySelector('meta[name="theme-color"]'), antes = m?.content;
    if (m) m.content = "#DAE0E8";
    return () => { if (m) m.content = antes; };
  }, []);

  useEffect(() => {
    if (!menu) return undefined;
    const alTeclar = (e) => { if (e.key === "Escape") setMenu(false); };
    window.addEventListener("keydown", alTeclar);
    return () => window.removeEventListener("keydown", alTeclar);
  }, [menu]);

  return (
    <div className="gac-landing" ref={raiz}>
      <a className="gp-saltar" href="#soluciones">Saltar al contenido</a>
      <header className={`gp-barra ${menu ? "abierta" : ""} ${solida ? "solida" : ""} ${tapada ? "oculta" : ""}`}>
        <div className="gp-ancho">
          <a className="gp-marca" href="#inicio" aria-label="Grupo AC, inicio">
            <img src={cubo} alt="" width="44" height="45" /><img src={nombre} alt="" width="130" height="17" />
          </a>
          <nav className="gp-menu" id="gp-menu" aria-label="Secciones">
            {MENU.map(([id, t]) => <a key={id} href={`#${id}`} aria-current={activa === id ? "true" : undefined}>{t}</a>)}
          </nav>
          <Link className="gp-b gp-b-tinta" to="/login"><Lock aria-hidden="true" /><b>Portal</b></Link>
          <button type="button" className="gp-hamb" aria-expanded={menu} aria-controls="gp-menu" aria-label={menu ? "Cerrar menú" : "Abrir menú"} onClick={() => setMenu(!menu)}>{menu ? <X /> : <Menu />}</button>
        </div>
      </header>
      {menu && <div className="gp-fondo" onClick={() => setMenu(false)} aria-hidden="true" />}

      <main>
        <Servicios ref={servicios} alCotizar={cotizar} alTapar={alTapar} />

        <section className="gp-junto">
          <div className="gp-ancho">
            <h2>Ocho especialidades. Un solo equipo.</h2>
            <p>Las cámaras necesitan red, la red necesita protección y todo necesita quien responda. Lo diseñamos junto desde el principio.</p>
          </div>
        </section>

        <section className="gp-nosotros gp-sec" id="nosotros">
          <div className="gp-ancho gp-dos">
            <div>
              <h2>Si algo falla, llamas a un solo lugar.</h2>
              <p className="gp-texto">Grupo AC es una empresa guatemalteca de seguridad electrónica, redes y sistemas. Quien diseña tu proyecto también lo instala y le da soporte.</p>
              <dl className="gp-razones">
                {RAZONES.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}
              </dl>
            </div>
            <div className="gp-portal">
              <h3>Portal</h3>
              <p>Pide un servicio y mira en qué va, sin perseguir a nadie.</p>
              <ul>
                {[["Revisión de cámara de parqueo", "Nueva", 1], ["Mantenimiento de enlace", "En proceso", 2], ["Cambio de lector biométrico", "Resuelta", 3]].map(([t, estado, n]) => (
                  <li key={t}><div><span>{t}</span><b>{estado}</b></div><i style={{ "--n": n }} aria-hidden="true" /></li>
                ))}
              </ul>
              <Link className="gp-b gp-b-tinta" to="/login">Entrar al portal<ArrowRight aria-hidden="true" /></Link>
              <p className="gp-nota">Solicitudes de ejemplo.</p>
            </div>
          </div>

          <div className="gp-ancho gp-proceso" id="proceso">
            <h2>De la visita técnica al soporte</h2>
            <ol>{PASOS.map(([t, x]) => <li key={t}><h3>{t}</h3><p>{x}</p></li>)}</ol>
            <p className="gp-sectores" id="trabajo"><b>Trabajamos con</b> industria y manufactura, comercios con varias sucursales, oficinas y edificios corporativos, bodegas y logística.</p>
          </div>
        </section>

        <Contacto elegidos={elegidos} alCambiar={setElegidos} />
      </main>

      <footer className="gp-pie">
        <div className="gp-ancho">
          <img src={logoOscuro} alt="Grupo AC, Tecnoseguridad e Informática" width="150" height="158" />
          <nav aria-label="Pie de página">{MENU.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}<Link to="/login">Portal</Link></nav>
          <p>© 2026 Tecnoseguridad e Informática, S.A.<br />Guatemala</p>
        </div>
      </footer>
    </div>
  );
}
