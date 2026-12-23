import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "react-router-dom";
import { ChevronDown, Undo2 } from "lucide-react";
import { formatRequestId } from "../utils/formatters";
import { ETAPAS, NOMBRE, dia, diasDe, porAtencion } from "../utils/solicitudes";

// Tablero por etapas. Solo presentación + arrastrar y soltar: el cambio de estado real (confirmación, nota, correo al
// cliente) lo hace `onMove`, que es el mismo flujo de la ficha y responde true si el cambio quedó hecho.
const MOVE_PX = 6; // movimiento mínimo para que cuente como arrastre (y no como clic)
const VACIO = { PENDING: "Nada pendiente", IN_PROGRESS: "Nada en proceso", DONE: "Nada finalizado" };
const hace = (n) => (n < 1 ? "De hoy" : n === 1 ? "De ayer" : `Hace ${n} días`);

function Abrir({ r }) {
  const { search } = useLocation(); // con los filtros puestos, para volver a ellos
  return <Link className="soli-titulo" draggable={false} data-abre={r.id} to={`/app/requests/${r.id}`} state={{ busqueda: search }} title={r.title}>{r.title}</Link>;
}

function Devolver({ r, a, onMove }) {
  const texto = `Devolver ${formatRequestId(r.correlativo)} a ${NOMBRE[a]}`;
  return <button type="button" className="bot-ic" aria-label={texto} title={`Devolver a ${NOMBRE[a]}`} onClick={() => onMove(r, a)}><Undo2 aria-hidden="true" /></button>;
}

// Pendiente y en proceso: hoja completa, con la esquina más doblada mientras más espera. Finalizado: un renglón.
function Contenido({ r, onMove }) {
  if (r.status === "DONE") {
    return (
      <>
        <div>
          <Abrir r={r} />
          <small>{formatRequestId(r.correlativo)}, {dia(r.updatedAt)}<br />{r.client?.name}</small>
        </div>
        <Devolver r={r} a="IN_PROGRESS" onMove={onMove} />
      </>
    );
  }
  const pendiente = r.status === "PENDING";
  return (
    <div className="soli-papel">
      <div className="soli-folio">{formatRequestId(r.correlativo)}<b>{hace(diasDe(r))}</b></div>
      <div className="soli-que">
        <Abrir r={r} />
        <small title={r.client?.name}>{r.client?.name}</small>
      </div>
      <div className="soli-pie">
        <button type="button" className="soli-pasar" onClick={() => onMove(r, pendiente ? "IN_PROGRESS" : "DONE")}>{pendiente ? "Marcar en proceso" : "Marcar finalizado"}</button>
        {!pendiente && <Devolver r={r} a="PENDING" onMove={onMove} />}
      </div>
      <i className="soli-doblez" aria-hidden="true" />
    </div>
  );
}
const clase = (r) => (r.status === "DONE" ? "soli-hecha" : "soli-hoja");
const doblez = (r) => ({ "--f": `${Math.round(18 + Math.min(1, diasDe(r) / 14) * 14)}px` });

export default function RequestsBoard({ requests, chico, onMove }) {
  const [drag, setDrag] = useState(null); // { r, w, h }: tarjeta que se está llevando
  const [over, setOver] = useState(null); // columna bajo el cursor
  const ghostRef = useRef(null);
  const pend = useRef(null);
  const overRef = useRef(null);
  const onMoveRef = useRef(onMove);
  useEffect(() => { onMoveRef.current = onMove; });

  const porEtapa = useMemo(() => {
    const mapa = { PENDING: [], IN_PROGRESS: [], DONE: [] };
    [...requests].sort(porAtencion).forEach((r) => mapa[r.status]?.push(r));
    return mapa;
  }, [requests]);
  const [todas, setTodas] = useState(false); // las finalizadas empiezan recortadas

  const place = (x, y) => {
    const p = pend.current;
    if (ghostRef.current && p) ghostRef.current.style.transform = `translate(${x - p.ox}px, ${y - p.oy}px)`;
  };

  const handleMove = useCallback((ev) => {
    const p = pend.current;
    if (!p) return;
    if (!p.dragging) {
      if (Math.hypot(ev.clientX - p.sx, ev.clientY - p.sy) < MOVE_PX) return;
      p.dragging = true;
      document.body.classList.add("select-none", "cursor-grabbing");
      setDrag({ r: p.r, w: p.rect.width, h: p.rect.height });
    }
    place(ev.clientX, ev.clientY);
    const col = document.elementFromPoint(ev.clientX, ev.clientY)?.closest("[data-col]")?.dataset.col || null;
    if (col !== overRef.current) {
      overRef.current = col;
      setOver(col);
    }
  }, []);

  const finish = useCallback(async (ev, cancelled) => {
    const p = pend.current;
    pend.current = null;
    document.body.classList.remove("select-none", "cursor-grabbing");
    if (!p || !p.dragging) return; // fue un clic: el enlace de la tarjeta funciona normal
    // Evita que el clic que cierra el arrastre abra el detalle por accidente.
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener("click", stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", stop, { capture: true }), 0);

    const target = cancelled ? null : overRef.current;
    overRef.current = null;
    setOver(null);
    let ok = false;
    if (target && target !== p.r.status) {
      const llevada = ghostRef.current;
      if (llevada) llevada.style.visibility = "hidden"; // que no asome detrás de la ventana de confirmación
      ok = await onMoveRef.current(p.r, target);
      if (llevada) llevada.style.visibility = "";
    }
    if (ok) { setDrag(null); return; }
    // Sin cambio: la tarjeta vuelve a su lugar con resorte.
    const g = ghostRef.current;
    if (g) {
      g.style.transition = "transform 480ms var(--spring-soft)";
      g.style.transform = `translate(${p.rect.left}px, ${p.rect.top}px)`;
      setTimeout(() => setDrag(null), 480);
    } else setDrag(null);
  }, []);

  const start = (e, r) => {
    if (e.button !== 0 || e.pointerType === "touch") return; // en táctil se usan los botones de la tarjeta
    if (e.target.closest("a, button")) return;
    const rect = e.currentTarget.getBoundingClientRect();
    pend.current = { r, sx: e.clientX, sy: e.clientY, ox: e.clientX - rect.left, oy: e.clientY - rect.top, rect, dragging: false };
    const quitar = () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", alSoltar);
      window.removeEventListener("pointercancel", alCancelar);
    };
    const alSoltar = (ev) => { quitar(); finish(ev, false); };
    const alCancelar = (ev) => { quitar(); finish(ev, true); };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", alSoltar);
    window.addEventListener("pointercancel", alCancelar);
  };

  useEffect(() => () => document.body.classList.remove("select-none", "cursor-grabbing"), []);

  // Al aparecer el fantasma se coloca bajo el cursor antes del primer movimiento.
  useEffect(() => {
    const p = pend.current;
    if (drag && p && ghostRef.current) ghostRef.current.style.transform = `translate(${p.rect.left}px, ${p.rect.top}px)`;
  }, [drag]);

  const tope = chico ? 4 : 6;
  const etapa = (e) => <>{NOMBRE[e]}<span>{porEtapa[e].length}</span></>;
  const esDestino = (e) => over === e && drag && drag.r.status !== e;
  const irA = (e) => document.getElementById(`soli-etapa-${e}`)?.scrollIntoView({ block: "start" });

  return (
    <div className="soli-tablero">
      <ol className="soli-cinta entra" style={{ "--i": 1 }}>
        {ETAPAS.map((e, i) => (
          <li key={e} data-col={e} className={`soli-${e} ${i ? "" : "es-actual"}`}>
            {chico ? <button type="button" className="tit" onClick={() => irA(e)}>{etapa(e)}</button> : <h2 className="tit">{etapa(e)}</h2>}
          </li>
        ))}
      </ol>
      <div className="soli-columnas">
        {ETAPAS.map((e) => {
          const items = porEtapa[e];
          const visibles = e === "DONE" && !todas ? items.slice(0, tope) : items;
          return (
            <section key={e} id={`soli-etapa-${e}`} data-col={e} aria-label={`${NOMBRE[e]}: ${items.length}`} className={esDestino(e) ? "es-destino" : undefined}>
              {chico && <h2 className="tit">{etapa(e)}</h2>}
              <ul className={e === "DONE" ? "es-hechas" : undefined}>
                {visibles.map((r, i) => (
                  <li key={r.id} className={`${clase(r)} soli-${e} entra ${drag?.r.id === r.id ? "es-ida" : ""}`} style={{ "--i": Math.min(i, 8) + 2, ...doblez(r) }} onPointerDown={(ev) => start(ev, r)}>
                    <Contenido r={r} onMove={onMove} />
                  </li>
                ))}
                {!items.length && <li className="soli-nadie">{esDestino(e) ? "Suelte aquí" : VACIO[e]}</li>}
              </ul>
              {e === "DONE" && items.length > tope && (
                <button type="button" className="soli-mas" aria-expanded={todas} onClick={() => setTodas(!todas)}>{todas ? "Ver menos" : `Ver las otras ${items.length - tope}`}<ChevronDown aria-hidden="true" /></button>
              )}
            </section>
          );
        })}
      </div>

      {drag && createPortal(
        <div ref={ghostRef} className={`pantalla soli soli-fantasma ${clase(drag.r)} soli-${drag.r.status}`} style={{ width: drag.w, ...doblez(drag.r) }} aria-hidden="true">
          <Contenido r={drag.r} onMove={() => {}} />
        </div>, document.body)}
    </div>
  );
}
