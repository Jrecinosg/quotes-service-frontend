import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AlertTriangle, Check, ChevronDown, Download, ImageOff } from "lucide-react";
import { useAvisos } from "./plataforma/avisos";
import { oirReducidas, reducida, reducidasFallidas, reintentarReducidas } from "../utils/bitacoraMemoria";
import { iniciales } from "../utils/bitacoraVista";

// El logo del cliente tal cual, sobre placa blanca; sin logo, sus iniciales en el cubo de la marca.
export function LogoCliente({ nombre, logo }) {
  return logo ? <span className="bit-logo"><img src={logo} alt="" /></span> : <span className="bit-cubo tit" aria-hidden="true">{iniciales(nombre)}</span>;
}

export function Elegir({ opciones, valor, onCambiar, rotulo, className = "", ...resto }) {
  return (
    <span className={`bit-elegir ${className}`}>
      <select aria-label={rotulo} value={valor} onChange={(e) => onCambiar(e.target.value)} {...resto}>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </span>
  );
}

/* ---------- fotos reducidas ---------- */
export function FotoReducida({ tam, id }) {
  const f = useSyncExternalStore(oirReducidas, () => reducida(tam, id));
  if (f?.url) return <img src={f.url} alt="" className="bit-foto" />;
  if (f?.estado === "falta" || f?.estado === "fallo") return <span className="bit-foto es-mal"><ImageOff aria-hidden="true" />{f.estado === "falta" ? "No disponible" : "No cargó"}</span>;
  return <span className="skeleton bit-foto" />;
}

/* ---------- lo que no se pudo traer: siempre a la vista, sin mover la página ---------- */
export function AvisoFallo({ children, ocupado = false, onReintentar }) {
  return (
    <div className="bit-fallo" role="alert"><AlertTriangle aria-hidden="true" /><p>{children}</p><button type="button" className="bot" disabled={ocupado} onClick={onReintentar}>{ocupado ? "Cargando..." : "Reintentar"}</button></div>
  );
}
export function AvisoFotos() {
  const n = useSyncExternalStore(oirReducidas, reducidasFallidas);
  return n > 0 && <AvisoFallo onReintentar={reintentarReducidas}>No cargaron todas las fotos.</AvisoFallo>;
}

let enCurso = false; // un PDF a la vez en toda la plataforma: cada uno gasta el cupo de peticiones del servidor
const CORTOS = [[/^Preparando fotos/, "Fotos"], [/^Leyendo registros/, "Registros"], [/^Generando/, "Generando"], [/^Guardando/, "Guardando"], [/^Servidor ocupado/, "Esperando"]];
const corto = ({ step = "", done, total }) => {
  const nombre = CORTOS.find(([r]) => r.test(step))?.[1] || "Preparando";
  return total && (nombre === "Fotos" || nombre === "Registros") ? `${nombre} ${done}/${total}` : nombre;
};

// Botón que descarga: el avance se ve en el mismo botón y al terminar dice "Descargado" dos segundos.
// bajar(onProgreso) devuelve true si el archivo se descargó; false si se canceló o ya se avisó del motivo.
export function BotonPdf({ bajar, children, className = "bot-suave", icono = Download, disabled, ...resto }) {
  const Icono = icono;
  const { avisar } = useAvisos();
  const [avance, setAvance] = useState(null); // { texto, parte } mientras se genera
  const [listo, setListo] = useState(false);
  const [ancho, setAncho] = useState(null);
  const vivo = useRef(true);
  const reloj = useRef(null);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; clearTimeout(reloj.current); }; }, []);

  const tocar = async (e) => {
    if (avance || listo) return;
    if (enCurso) { avisar("Espere a que termine el PDF que se está generando."); return; }
    enCurso = true;
    setAncho(e.currentTarget.offsetWidth); // el texto cambia; el botón no
    setAvance({ texto: "Preparando", parte: 0 });
    let bien = false;
    try {
      bien = await bajar((p) => { if (vivo.current) setAvance({ texto: corto(p), parte: p.total ? p.done / p.total : 0 }); });
    } finally {
      enCurso = false;
      if (vivo.current) {
        setAvance(null);
        if (bien) { setListo(true); reloj.current = setTimeout(() => setListo(false), 2000); } else setAncho(null);
      }
    }
  };
  return (
    <button type="button" {...resto} className={`bot ${listo ? "es-listo" : className} bit-pdf`} disabled={disabled} aria-busy={avance ? "true" : undefined}
      style={{ minWidth: ancho || undefined, "--parte": avance ? `${Math.round(avance.parte * 100)}%` : undefined }} onClick={tocar}>
      {listo ? <Check aria-hidden="true" /> : <Icono aria-hidden="true" />}<span>{listo ? "Descargado" : avance ? avance.texto : children}</span>
    </button>
  );
}
