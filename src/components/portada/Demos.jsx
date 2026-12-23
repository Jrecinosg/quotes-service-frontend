/* eslint-disable react-refresh/only-export-components -- archivo de piezas chicas que se exportan juntas en un mapa */
import { DueloIA, PreguntaIA } from "./ComparacionIA";

// Una demostración pequeña por servicio, para tocar. Todo es ilustrativo y local: no consulta nada.
// Cada una tiene su estado inicial, lo que dice (Resultado), lo que se toca (Demo) y, si mueve la maqueta de arriba, `maqueta`.

const dos = (n) => String(n).padStart(2, "0");

function Interruptor({ activo, alCambiar, children }) {
  return (
    <button type="button" className="gd-fila gd-inter" role="switch" aria-checked={activo} onClick={() => alCambiar(!activo)}>
      <span>{children}</span><i aria-hidden="true" />
    </button>
  );
}
const Estado = ({ children }) => <p className="gd-estado" role="status">{children}</p>;

/* ---------- Videovigilancia: plano con el ángulo de cada cámara ---------- */
// cono: esquina, giro inicial y final en grados, alcance
const CAMARAS = [
  { nombre: "Bodega", estado: "Movimiento", texto: "Cubre el pasillo y la zona de carga.", cono: [340, 20, 100, 170, 88] },
  { nombre: "Oficinas", estado: "Sin novedad", texto: "Cubre el área de trabajo.", cono: [20, 20, 10, 80, 66] },
  { nombre: "Recepción", estado: "Sin novedad", texto: "Cubre la puerta principal.", cono: [20, 190, 280, 350, 56] },
  { nombre: "Parqueo", estado: "Sin novedad", texto: "Cubre el portón y los espacios de visita.", cono: [340, 190, 190, 225, 78] },
];
const cono = ([x, y, a, b, r]) => {
  const p = (g) => `${(x + r * Math.cos((g * Math.PI) / 180)).toFixed(1)} ${(y + r * Math.sin((g * Math.PI) / 180)).toFixed(1)}`;
  return `M${x} ${y}L${p(a)}A${r} ${r} 0 0 1 ${p(b)}Z`;
};
const video = {
  inicial: 0,
  Resultado: ({ e }) => <><Estado>{CAMARAS[e].nombre}</Estado><p>{CAMARAS[e].texto}</p></>,
  Demo: ({ e, alCambiar }) => (
    <div className="gd-video">
      <svg className="gd-plano" viewBox="0 0 360 210" role="img" aria-label={`Plano con cuatro cámaras. Seleccionada: ${CAMARAS[e].nombre}`}>
        {CAMARAS.map((k, i) => <path key={k.nombre} d={cono(k.cono)} className={i === e ? "angulo si" : "angulo"} />)}
        <path d="M10 10H350V122M350 122H296M250 122H146M146 10V52M146 86V122M10 10V200H146V122M10 112H60M94 112H146" className="pared" />
        <path d="M146 200H350V122" className="lindero" />
        {CAMARAS.map((k, i) => <circle key={k.nombre} cx={k.cono[0]} cy={k.cono[1]} r="6" className={i === e ? "lente si" : "lente"} />)}
        <text x="136" y="102" textAnchor="end">Oficinas</text><text x="136" y="136" textAnchor="end">Recepción</text>
        <text x="158" y="112">Bodega</text><text x="158" y="190">Parqueo</text>
      </svg>
      <div className="gd-camaras" role="group" aria-label="Cámaras">
        {CAMARAS.map((k, i) => (
          <button key={k.nombre} type="button" aria-pressed={i === e} onClick={() => alCambiar(i)}>
            {k.nombre}<span className={k.estado === "Movimiento" ? "aviso" : ""}>{k.estado}</span>
          </button>
        ))}
      </div>
    </div>
  ),
};

/* ---------- Alarmas ---------- */
const alarmas = {
  inicial: [true, true, false],
  Resultado: ({ e }) => { const n = e.filter(Boolean).length; return <Estado>{n === 3 ? "Todo armado" : n ? `${n} de 3 zonas armadas` : "Todo desarmado"}</Estado>; },
  Demo: ({ e, alCambiar }) => (
    <div className="gd-lista">
      {["Perímetro", "Oficinas", "Bodega"].map((t, i) => (
        <Interruptor key={t} activo={e[i]} alCambiar={(v) => alCambiar(e.map((a, j) => (j === i ? v : a)))}>{t}</Interruptor>
      ))}
    </div>
  ),
};

/* ---------- Control de acceso: el estado son los últimos cuatro pasos, el más nuevo primero ---------- */
const GAFETES = {
  vigente: { nombre: "Vigente", abre: true, titulo: "Puerta abierta", texto: "Gafete vigente, dentro de su horario." },
  horario: { nombre: "Fuera de horario", abre: false, titulo: "Puerta cerrada", texto: "Gafete vigente, pero fuera de su horario." },
  vencido: { nombre: "Vencido", abre: false, titulo: "Puerta cerrada", texto: "Gafete vencido. El intento queda registrado." },
};
const acceso = {
  inicial: ["vigente", "vencido", "horario"],
  maqueta: ([ultimo]) => ({ puerta: GAFETES[ultimo].abre }),
  Resultado: ({ e }) => <><Estado>{GAFETES[e[0]].titulo}</Estado><p>{GAFETES[e[0]].texto}</p></>,
  Demo: ({ e, alCambiar }) => (
    <div className="gd-acceso">
      <div className="gd-ops" role="group" aria-label="Acercar un gafete">
        {Object.entries(GAFETES).map(([k, g]) => <button key={k} type="button" aria-pressed={e[0] === k} onClick={() => alCambiar([k, ...e].slice(0, 4))}>{g.nombre}</button>)}
      </div>
      <div className="gd-registro">
        <h3>Registro de cada paso</h3>
        <ul>{e.map((k, i) => <li key={i}><span>{GAFETES[k].nombre}</span><b className={GAFETES[k].abre ? "ok" : "mal"}>{GAFETES[k].titulo}</b></li>)}</ul>
      </div>
    </div>
  ),
};

/* ---------- Redes y cableado ---------- */
const PUERTOS = ["Recepción", "Gerencia", "Contabilidad", "Impresora", "Wi-Fi piso 1", "Wi-Fi piso 2", "Cámara entrada", "Cámara bodega", "Lector puerta", "Teléfonos", "Libre", "Libre"];
const redes = {
  inicial: 7,
  Resultado: ({ e }) => <Estado>Puerto {dos(e + 1)}: {PUERTOS[e]}</Estado>,
  Demo: ({ e, alCambiar }) => (
    <div className="gd-puertos" role="group" aria-label="Puertos del panel">
      {PUERTOS.map((n, i) => (
        <button key={i} type="button" className={n === "Libre" ? "libre" : ""} aria-pressed={i === e} aria-label={`Puerto ${i + 1}: ${n}`} onClick={() => alCambiar(i)}>
          <svg viewBox="0 0 24 20" aria-hidden="true"><path d="M3 18V6h4V2h10v4h4v12z" /></svg><span>{dos(i + 1)}</span>
        </button>
      ))}
    </div>
  ),
};

/* ---------- Fibra y radioenlaces ---------- */
const enlaces = {
  inicial: true,
  maqueta: (fibra) => ({ radio: !fibra }),
  Resultado: ({ e }) => <Estado>{e ? "Conectados por fibra" : "Conectados por radioenlace"}</Estado>,
  Demo: ({ e, alCambiar }) => (
    <div className="gd-enlaces">
      <svg className={`gd-enlace ${e ? "" : "cortada"}`} viewBox="0 0 400 156" role="img" aria-label={e ? "La fibra lleva el tráfico y el radioenlace espera" : "La fibra está cortada y el radioenlace lleva el tráfico"}>
        <path d="M61 56V18H339V56" className="via v-radio" /><path d="M61 100V138H339V100" className="via v-fibra" />
        <rect x="2" y="54" width="118" height="48" rx="8" className="nodo" /><rect x="280" y="54" width="118" height="48" rx="8" className="nodo" />
        <text x="61" y="84">Sede central</text><text x="339" y="84">Sucursal</text>
        <rect x="100" y="4" width="200" height="28" className="tapa" /><rect x="132" y="124" width="136" height="28" className="tapa" />
        <text x="200" y="24" className={e ? "espera" : "uso"}>{e ? "Radioenlace en espera" : "Radioenlace en uso"}</text>
        <text x="200" y="144" className={e ? "uso" : "corte"}>{e ? "Fibra en uso" : "Fibra cortada"}</text>
      </svg>
      <Interruptor activo={e} alCambiar={alCambiar}>Fibra principal</Interruptor>
    </div>
  ),
};

/* ---------- Firewall ---------- */
const CONEXIONES = [["Gerencia, acceso remoto", true], ["Sucursal, sistema de ventas", true], ["Origen desconocido, escritorio remoto", false], ["Origen desconocido, cámaras", false]];
const firewall = {
  inicial: true,
  Resultado: ({ e, alCambiar }) => <div className="gd-grande"><Interruptor activo={e} alCambiar={alCambiar}>Firewall</Interruptor></div>,
  Demo: ({ e }) => (
    <ul className="gd-lista" aria-live="polite">
      {CONEXIONES.map(([t, buena]) => (
        <li key={t} className="gd-fila"><span>{t}</span><b className={buena ? "ok" : e ? "no" : "mal"}>{buena ? "Permitido" : e ? "Bloqueado" : "Adentro"}</b></li>
      ))}
    </ul>
  ),
};

/* ---------- Sistemas a la medida ---------- */
const ETAPAS = ["Solicitada", "Autorizada", "En camino", "Entregada"], FIN = ETAPAS.length - 1;
const sistemas = {
  inicial: 1,
  Resultado: ({ e }) => (
    <>
      <Estado>Compra de material: {ETAPAS[e].toLowerCase()}</Estado>
      <p>{e === FIN ? "Todos lo ven al mismo tiempo. Nadie tuvo que preguntar." : "Cada avance avisa a quien sigue, sin llamadas ni hojas sueltas."}</p>
    </>
  ),
  Demo: ({ e, alCambiar }) => (
    <div>
      <ol className="gd-etapas">{ETAPAS.map((t, i) => <li key={t} className={i <= e ? "ya" : ""}>{t}</li>)}</ol>
      <div className="gd-ops"><button type="button" onClick={() => alCambiar(e === FIN ? 0 : e + 1)}>{e === FIN ? "Empezar otra vez" : `Marcar ${ETAPAS[e + 1].toLowerCase()}`}</button></div>
    </div>
  ),
};

export const DEMOS = { video, alarmas, acceso, redes, enlaces, firewall, sistemas, ia: { inicial: 0, Resultado: PreguntaIA, Demo: DueloIA } };
