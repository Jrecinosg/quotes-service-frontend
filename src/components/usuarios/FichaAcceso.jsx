import { createElement, useLayoutEffect, useRef } from "react";
import { ChevronDown, Trash2 } from "lucide-react";
import { ACCESOS, ALCANCE, SIN_EMPRESA, esCliente } from "../../utils/accesos";
import { fechaCorta } from "../../utils/vigencia";

// La puerta se abre más cuanto más alcanza el acceso: [ancho de la hoja, caída de la perspectiva]
const HOJA = { CLIENT: [27, 3], USER: [19, 5], ADMIN: [11, 7] };
export function Puerta({ rol }) {
  const [x, y] = HOJA[rol];
  return (
    <svg className="usu-puerta" viewBox="0 0 40 50" aria-hidden="true">
      <path fill="var(--marco)" d="M0 50V2a2 2 0 0 1 2-2h36a2 2 0 0 1 2 2v48z" />
      <path fill="var(--luz)" d="M4 4h32v46H4z" />
      <path key={rol} className="usu-hoja" fill="var(--hoja)" d={`M4 4L${x} ${4 + y}V${50 - y}L4 50z`} />
      <circle cx={x - 3} cy="28" r="1.5" fill="#fff" />
    </svg>
  );
}

export const Secciones = ({ lista, nombre }) => (
  <ul className={`usu-secciones ${lista.length === 3 ? "son-tres" : ""}`} aria-label={nombre}>
    {lista.map(([texto, icono]) => <li key={texto}>{createElement(icono, { "aria-hidden": true })}<span>{texto}</span></li>)}
  </ul>
);

function Alcance({ rol }) {
  const { titulo, nota, entra, noEntra } = ALCANCE[rol];
  return (
    <>
      <div className="usu-alcance"><Puerta rol={rol} /><div><h3 className="tit">{titulo}</h3><p>{nota}</p></div></div>
      <Secciones lista={entra} nombre="Entra a" />
      {noEntra.length > 0 && <div className={`usu-cerrado ${noEntra.length === 1 ? "es-fila" : ""}`}><h4>No entra a</h4><Secciones lista={noEntra} nombre="No entra a" /></div>}
    </>
  );
}

function Tipos({ rol, fijo, onElegir }) {
  return (
    <div className="usu-tipos" role="radiogroup" aria-required="true" aria-label="Tipo de acceso">
      {Object.entries(ACCESOS).map(([clave, nombre]) => (
        <label key={clave} className={rol === clave ? "es-elegido" : fijo ? "es-fijo" : undefined}>
          <input type="radio" name="rol" value={clave} checked={rol === clave} disabled={fijo && rol !== clave} onChange={() => onElegir(clave)} />
          <i /><b className="tit">{nombre}</b>
        </label>
      ))}
    </div>
  );
}

// clientes: null mientras cargan. suya: la empresa que ya tiene, para mostrarla aunque la lista no haya llegado.
function Empresa({ valor, clientes, fallaron, suya, error, onElegir, onReintentar }) {
  const opciones = clientes || (suya ? [suya] : []);
  return (
    <div className="usu-empresa">
      <label className="usu-rotulo" htmlFor="usu-empresa">Empresa cliente<span id="usu-error-empresa" role="status" className={error ? "es-error" : undefined}>{error || "Obligatorio"}</span></label>
      {clientes?.length === 0 ? <p className="usu-falta">Todavía no hay clientes registrados. Cree uno primero en Clientes.</p>
        : fallaron ? <p className="usu-falta">No se pudieron cargar las empresas. <button type="button" className="soli-enlace" onClick={onReintentar}>Reintentar</button></p>
        : (
          <span className="usu-elige">
            <select id="usu-empresa" className="usu-campo" data-campo="empresa" value={valor} disabled={!clientes} aria-required="true" aria-invalid={error ? "true" : undefined} aria-describedby="usu-error-empresa" onChange={(e) => onElegir(e.target.value)}>
              <option value="">{clientes ? "Elija una empresa" : "Cargando empresas..."}</option>
              {opciones.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" />
          </span>
        )}
    </div>
  );
}

// El correo completo en un renglón: el mayor de tres tamaños que quepa. Si ninguno alcanza, se parte después de la arroba.
const TAMANOS = ["", "es-medio", "es-angosto"];
function Correo({ correo, pagina }) {
  const Titulo = pagina ? "h1" : "h2";
  const titulo = useRef(null);
  useLayoutEffect(() => {
    const el = titulo.current;
    const ajusta = () => {
      el.classList.add("se-mide");
      for (const t of TAMANOS) {
        el.classList.remove(...TAMANOS.filter(Boolean));
        if (t) el.classList.add(t);
        if (el.scrollWidth <= el.clientWidth) break;
      }
      el.classList.remove("se-mide");
    };
    ajusta();
    let vivo = true;
    document.fonts?.ready.then(() => { if (vivo) ajusta(); });
    let ancho = el.clientWidth;
    const ojo = new ResizeObserver(() => { if (el.clientWidth !== ancho) { ancho = el.clientWidth; ajusta(); } });
    ojo.observe(el);
    return () => { vivo = false; ojo.disconnect(); };
  }, [correo]);
  const arroba = correo.indexOf("@");
  return <Titulo ref={titulo} className="tit usu-correo">{correo.slice(0, arroba)}<wbr />{correo.slice(arroba)}</Titulo>;
}

const enviar = (guardar) => (e) => { e.preventDefault(); guardar(); };

// Una persona que ya tiene acceso. datos: { role, clientId } en edición; cambio: difieren de lo guardado.
export function FichaPersona({ u, datos, cambio, esYo, unico, guardando, error, clientes, fallaron, pagina, onCambiar, onCancelar, onGuardar, onQuitar, onReintentar }) {
  let estado = esCliente(u) ? (u.client ? "Cliente" : SIN_EMPRESA) : esYo ? "Su cuenta" : "Equipo interno";
  if (cambio) estado = esYo && datos.role !== "ADMIN" ? "Al guardar dejará de ver esta pantalla" : datos.role === u.role ? "Cambio de empresa sin guardar" : `Hoy es ${ACCESOS[u.role].toLowerCase()}`;
  return (
    <form className="soli-ficha usu-ficha" noValidate aria-label={`Acceso de ${u.email}`} onSubmit={enviar(onGuardar)}>
      <header>
        <p><span role="status">{estado}</span><span>Invitado el {fechaCorta(u.invitedAt)}</span></p>
        <Correo correo={u.email} pagina={pagina} />
      </header>
      <Tipos rol={datos.role} fijo={unico || guardando} onElegir={(role) => onCambiar({ role })} />
      {datos.role === "CLIENT" && <Empresa valor={datos.clientId} clientes={clientes} fallaron={fallaron} suya={u.client} error={error.empresa} onElegir={(clientId) => onCambiar({ clientId })} onReintentar={onReintentar} />}
      <Alcance rol={datos.role} />
      <div className="usu-pie">
        {cambio ? (
          <>
            <button type="button" className="bot bot-linea" disabled={guardando} onClick={onCancelar}>Cancelar</button>
            <button type="submit" className="bot bot-azul" disabled={guardando}>{guardando ? "Guardando..." : "Guardar cambios"}</button>
          </>
        ) : unico ? <p>Es el único administrador. Nombre a otro antes de cambiar o quitar este acceso.</p>
          : esYo ? <p>Nadie puede quitarse su propio acceso.</p>
          : <button type="button" className="bot usu-quitar" data-quitar onClick={onQuitar}><Trash2 aria-hidden="true" />Quitar acceso</button>}
      </div>
    </form>
  );
}

// Invitar por correo. repetido: la persona que ya tiene ese correo.
export function FichaInvitacion({ datos, repetido, guardando, error, clientes, fallaron, pagina, onCambiar, onCancelar, onGuardar, onVer, onReintentar }) {
  const Titulo = pagina ? "h1" : "h2";
  return (
    <form className="soli-ficha usu-ficha" noValidate aria-label="Invitar persona" onSubmit={enviar(onGuardar)}>
      <header>
        <Titulo className="tit">Invitar persona</Titulo>
        <div className="usu-rotulo">
          <label htmlFor="usu-correo">Correo</label>
          <span id="usu-error-correo" role="status" className={error.correo ? "es-error" : undefined}>
            {error.correo || (repetido ? <>Ya es {ACCESOS[repetido.role].toLowerCase()}. <button type="button" onClick={() => onVer(repetido)}>Ver su acceso</button></> : "Obligatorio")}
          </span>
        </div>
        <input id="usu-correo" className="usu-campo" data-campo="correo" type="email" value={datos.email} disabled={guardando} placeholder="correo@empresa.com" autoComplete="off" aria-required="true"
          aria-invalid={error.correo ? "true" : undefined} aria-describedby="usu-error-correo" onChange={(e) => onCambiar({ email: e.target.value })} />
      </header>
      <Tipos rol={datos.role} fijo={guardando} onElegir={(role) => onCambiar({ role })} />
      {datos.role === "CLIENT" && <Empresa valor={datos.clientId} clientes={clientes} fallaron={fallaron} error={error.empresa} onElegir={(clientId) => onCambiar({ clientId })} onReintentar={onReintentar} />}
      <Alcance rol={datos.role} />
      <div className="usu-pie">
        <p className="usu-nota">Le llega un correo para entrar.</p>
        <button type="button" className="bot bot-linea" disabled={guardando} onClick={onCancelar}>Cancelar</button>
        <button type="submit" className="bot bot-azul" disabled={guardando}>{guardando ? "Enviando..." : "Enviar invitación"}</button>
      </div>
    </form>
  );
}
