import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Phone, Send } from "lucide-react";
import { requestService } from "../../services/request.service";
import { formatRequestId } from "../../utils/formatters";
import { MAX_TEXTO, NOMBRE, dia, hora, quien } from "../../utils/solicitudes";
import { useAvisos } from "../plataforma/avisos";
import Cinta from "./Cinta";
import { ICONO } from "./iconos";

const borradores = new Map(); // observación a medio escribir de cada solicitud: cambiar de renglón no la borra

function Nota({ r, onAgregada }) {
  const { avisar, fallo } = useAvisos();
  const [texto, setTexto] = useState(() => borradores.get(r.id) || "");
  const [enviando, setEnviando] = useState(false);
  const escribir = (t) => { setTexto(t); if (t) borradores.set(r.id, t); else borradores.delete(r.id); };
  const agregar = async (e) => {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    try {
      const nota = await requestService.addNote(r.id, texto.trim());
      escribir("");
      onAgregada(nota);
      avisar("Observación agregada");
    } catch (error) {
      console.error(error);
      fallo("No se pudo agregar la observación", `Lo escrito sigue ahí. ${error.response?.data?.error || "Revise su conexión e intente de nuevo."}`);
    } finally {
      setEnviando(false);
    }
  };
  return (
    <form className="soli-nota" onSubmit={agregar}>
      <span className="soli-rotulo" id="soli-la-ve">La ve el cliente</span>
      <input value={texto} readOnly={enviando} placeholder="Agregar observación" aria-label="Agregar observación" aria-describedby="soli-la-ve" autoComplete="off" maxLength={MAX_TEXTO}
        onChange={(e) => escribir(e.target.value)} />
      <button type="submit" className="bot bot-suave" aria-label="Agregar observación" disabled={enviando || !texto.trim()}><Send aria-hidden="true" /><span>Agregar</span></button>
    </form>
  );
}

function Historial({ notas, nueva }) {
  // la primera nota es la creación, que ya se lee arriba; lo último va primero
  const lista = notas.slice(1).reverse();
  if (!lista.length) return null;
  return (
    <section className="soli-historial">
      <h3 className="tit">Historial</h3>
      <ol>
        {lista.map((n) => {
          const cambio = n.type === "STATUS_CHANGE";
          const automatica = cambio && /^Estado cambiado a /.test(n.body);
          return (
            <li key={n.id} className={`${cambio ? `soli-${n.statusTo}` : ""} ${n.id === nueva ? "es-nueva" : ""}`}>
              <p>{cambio && <b>Pasó a {NOMBRE[n.statusTo]}. </b>}{!automatica && n.body}</p>
              <small>{quien(n.createdBy)}, {dia(n.createdAt)}, {hora(n.createdAt)}</small>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// La solicitud completa: a la derecha de la lista, o sola en su página (pagina).
// notas: null mientras llega el historial. seMueve: acaba de cambiar de etapa.
export default function FichaSolicitud({ r, notas, errorNotas, onReintentar, onPasar, onNota, pagina = false, seMueve = false }) {
  const cuerpo = useRef(null);
  const [nueva, setNueva] = useState(null);
  const c = r.client || {};
  const autor = quien(r.createdBy);

  // en reposo el texto termina en un renglón entero; no esconde nada, el resto se desplaza
  useLayoutEffect(() => {
    const z = cuerpo.current;
    if (pagina) return undefined;
    const ajusta = () => {
      const previo = z.scrollTop;
      z.style.marginBottom = "";
      if (z.scrollHeight <= z.clientHeight + 1) return;
      z.scrollTop = 0;
      const fin = z.getBoundingClientRect().bottom;
      const rango = document.createRange();
      const pisos = [...z.querySelectorAll(".soli-texto, h3, li p, li small")].flatMap((e) => {
        rango.selectNodeContents(e);
        return [...rango.getClientRects()].map((q) => q.bottom);
      }).filter((y) => y <= fin - 2);
      if (pisos.length) z.style.marginBottom = `${Math.max(0, Math.floor(fin - Math.max(...pisos) - 3))}px`;
      z.scrollTop = previo;
    };
    ajusta();
    let vivo = true;
    document.fonts?.ready.then(() => { if (vivo) ajusta(); });
    const ojo = new ResizeObserver(ajusta);
    ojo.observe(z.parentElement);
    return () => { vivo = false; ojo.disconnect(); };
  }, [pagina, r, notas]);

  // lo recién escrito queda a la vista
  useEffect(() => {
    if (nueva) cuerpo.current.querySelector(".es-nueva")?.scrollIntoView({ block: "nearest" });
  }, [nueva]);

  const paso = (estado, clase) => {
    const Icono = ICONO[estado];
    return <button type="button" className={`bot ${clase}`} onClick={() => onPasar(r, estado)}><Icono aria-hidden="true" />Marcar {estado === "DONE" ? "finalizado" : "en proceso"}</button>;
  };
  const Titulo = pagina ? "h1" : "h2";
  return (
    <article className="soli-ficha" aria-label={`Solicitud ${formatRequestId(r.correlativo)}`}>
      <header>
        <p>
          <span title={c.name}>{c.name}</span>
          {pagina ? <span className="junto">{formatRequestId(r.correlativo)}</span>
            : <Link className="junto" to={`/app/requests/${r.id}`} title="Abrir en su propia página">{formatRequestId(r.correlativo)}</Link>}
        </p>
        <Titulo className={`tit ${r.title.length > 70 ? "es-extenso" : ""}`} title={pagina ? undefined : r.title}>{r.title}</Titulo>
      </header>
      <Cinta r={r} notas={notas} seMueve={seMueve} />
      <div className="soli-acciones">
        {r.status === "PENDING" ? <>{paso("IN_PROGRESS", "bot-azul")}{paso("DONE", "bot-linea")}</>
          : r.status === "IN_PROGRESS" ? paso("DONE", "bot-azul") : paso("IN_PROGRESS", "bot-linea")}
      </div>
      <div className="soli-cuerpo" ref={cuerpo} tabIndex={pagina ? undefined : 0} role="region" aria-label="Descripción e historial">
        <section>
          <div className="soli-autor">
            <span><span className="soli-sobra">Creada por </span>{autor}, {dia(r.createdAt)}<span className="soli-sobra">, {hora(r.createdAt)}</span></span>
            {c.phone && (
              <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} title={c.contactName ? `Llamar a ${c.contactName}` : "Llamar"} aria-label={`Llamar a ${c.contactName || c.name}, ${c.phone}`}>
                <Phone aria-hidden="true" />{c.contactName && c.contactName !== autor && <span className="soli-sobra">{c.contactName}</span>}<span>{c.phone}</span>
              </a>
            )}
          </div>
          {(r.description || "").split(/\n\s*\n/).filter((t) => t.trim()).map((t, i) => <p key={i} className="soli-texto">{t.trim()}</p>)}
        </section>
        {notas ? <Historial notas={notas} nueva={nueva} />
          : errorNotas ? (
            <section className="soli-historial" role="alert">
              <h3 className="tit">Historial</h3>
              <p>No se pudo cargar. <button type="button" className="soli-enlace" onClick={onReintentar}>Reintentar</button></p>
            </section>
          ) : <section className="soli-historial" aria-busy="true" aria-label="Cargando historial"><i className="hueso" style={{ width: "34%", height: 15 }} /><i className="hueso" style={{ width: "72%", height: 13 }} /></section>}
      </div>
      <Nota key={r.id} r={r} onAgregada={(nota) => { onNota(nota); setNueva(nota.id); }} />
    </article>
  );
}
