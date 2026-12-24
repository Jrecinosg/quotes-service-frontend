import { useEffect } from "react";
import respaldo1 from "./maqueta-1200.webp";
import respaldo2 from "./maqueta-2200.webp";
import respaldo3 from "./maqueta-2900.webp";
import respaldoMovil from "./maqueta-movil.webp";
import cubo from "./cubo.svg";
import nombre from "./nombre.svg";
import { SERVICIOS, nombreCorto } from "./datos";

// Primera pantalla: el título y la maqueta de una empresa. Tocar un equipo baja a su ficha.
export default function Apertura({ refs: { casa, escenario, puntos }, modo, senal, alElegir, alCotizar }) {
  // La entrada arranca cuando los cuadros ya van parejos: recién abierta, la página se traba un instante y se veía a golpes.
  useEffect(() => {
    // Encender la tarjeta gráfica la primera vez traba la página (~0.4 s): se paga aquí, con solo el título fijo a la vista.
    document.createElement("canvas").getContext("webgl2", { powerPreference: "high-performance", failIfMajorPerformanceCaveat: true })?.getExtension("WEBGL_lose_context")?.loseContext();
    let pide = 0, antes = performance.now(), parejos = 0;
    const limite = antes + 400, mira = (t) => {
      parejos = t - antes < 40 ? parejos + 1 : 0; antes = t;
      if (parejos < 2 && t < limite) pide = requestAnimationFrame(mira);
      else casa.current?.closest(".gac-landing")?.setAttribute("data-va", "");
    };
    pide = requestAnimationFrame(mira);
    return () => cancelAnimationFrame(pide);
  }, [casa]);
  const viva = modo === "3d"; // hasta entonces es una imagen: no se ofrece tocarla
  return (
    <section className="ap" id="inicio">
      <div className="ap-cuerpo">
        <div className="ap-texto">
          <div className="ap-titulo"><h1>Telecomunicaciones <span>Tecnoseguridad e informática</span></h1></div>
          {/* en celular el título es el logo; el h1 queda para lectores y buscadores */}
          <div className="ap-logo" aria-hidden="true"><img src={cubo} alt="" width="62" height="63" /><img src={nombre} alt="" width="168" height="22" /><p>Tecnoseguridad e Informática</p></div>
          <p className="ap-bajada"><span className="ap-largo">Cámaras, alarmas, redes y sistemas para tu empresa. <b>Grupo AC</b> los diseña, instala y les da soporte en toda Guatemala.</span>
            <span className="ap-corto">Cámaras, alarmas, redes y sistemas para tu empresa en toda Guatemala.</span></p>
          <a className="gp-b gp-b-naranja" href="#contacto" onClick={alCotizar}>Cotiza tu proyecto</a>
          <p className="ap-guia"><i aria-hidden="true" /><span>En naranja, lo que instalamos.{" "}
            <span className="ap-largo">{viva ? "Toca un equipo y conócelo." : "Elige un servicio para conocerlo."}</span>
            <span className="ap-corto">{viva ? "Toca un equipo." : "Toca un servicio."}</span></span></p>
        </div>
        <div className="mq ap-lienzo" ref={casa} data-fija={modo === "fija" ? "" : undefined}>
          <canvas className="mq-relevo" data-relevo aria-hidden="true" />
          <div className="ap-escenario" ref={escenario}>
            <picture>
              <source media="(max-width: 860px)" srcSet={respaldoMovil} />
              <img className="ap-respaldo" src={respaldo2} srcSet={`${respaldo1} 1200w, ${respaldo2} 2200w, ${respaldo3} 2900w`} sizes="73vw" decoding="async" fetchPriority="high" onLoad={(e) => e.currentTarget.setAttribute("data-cargada", "")}
                alt="Maqueta de una empresa: fachada con cámara, sirena y lector de acceso, torre con radioenlace, gabinete de red y oficina con pantallas" />
            </picture>
          </div>
          <div className="ap-puntos" ref={puntos} hidden={!viva}>
            {SERVICIOS.map((s) => (
              <button key={s.id} type="button" data-id={s.id} tabIndex={-1} className={s.id === senal ? "senal" : undefined} aria-label={s.nombre} onClick={() => alElegir(s.id)}><span>{nombreCorto(s)}</span></button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
