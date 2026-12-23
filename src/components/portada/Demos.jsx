/* eslint-disable react-refresh/only-export-components -- archivo de piezas chicas que se exportan juntas en un mapa */
import { useState } from "react";

// Una demostración pequeña por servicio, para tocar. Todo es ilustrativo y local: no consulta nada.

function Interruptor({ activo, alCambiar, children }) {
  return (
    <button type="button" className="gd-fila gd-inter" role="switch" aria-checked={activo} onClick={() => alCambiar(!activo)}>
      <span>{children}</span><i aria-hidden="true" />
    </button>
  );
}

// Plano con el ángulo de cada cámara. Cono: esquina, giro inicial y final en grados, alcance.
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

function Video() {
  const [sel, setSel] = useState(0);
  const c = CAMARAS[sel];
  return (
    <div className="gd-video">
      <div>
        <svg className="gd-plano" viewBox="0 0 360 210" role="img" aria-label={`Plano con cuatro cámaras. Seleccionada: ${c.nombre}`}>
          {CAMARAS.map((k, i) => <path key={k.nombre} d={cono(k.cono)} className={i === sel ? "angulo si" : "angulo"} />)}
          <path d="M10 10H350V122M350 122H296M250 122H146M146 10V52M146 86V122M10 10V200H146V122M10 112H60M94 112H146" className="pared" />
          <path d="M146 200H350V122" className="lindero" />
          {CAMARAS.map((k, i) => <circle key={k.nombre} cx={k.cono[0]} cy={k.cono[1]} r="6" className={i === sel ? "lente si" : "lente"} />)}
          <text x="136" y="102" textAnchor="end">Oficinas</text><text x="136" y="136" textAnchor="end">Recepción</text>
          <text x="158" y="112">Bodega</text><text x="158" y="190">Parqueo</text>
        </svg>
        <p role="status">{c.texto}</p>
      </div>
      <div className="gd-camaras" role="group" aria-label="Cámaras">
        {CAMARAS.map((k, i) => (
          <button key={k.nombre} type="button" aria-pressed={i === sel} onClick={() => setSel(i)}>
            {k.nombre}<span className={k.estado === "Movimiento" ? "aviso" : ""}>{k.estado}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function Alarmas() {
  const [z, setZ] = useState([true, true, false]);
  const n = z.filter(Boolean).length;
  return (
    <>
      <p className="gd-estado" role="status">{n === 3 ? "Todo armado" : n ? `${n} de 3 zonas armadas` : "Todo desarmado"}</p>
      {["Perímetro", "Oficinas", "Bodega"].map((t, i) => (
        <Interruptor key={t} activo={z[i]} alCambiar={(v) => setZ(z.map((a, j) => (j === i ? v : a)))}>{t}</Interruptor>
      ))}
    </>
  );
}

const GAFETES = {
  vigente: ["ok", "Puerta abierta", "Gafete vigente, dentro de su horario."],
  horario: ["no", "Puerta cerrada", "Gafete vigente, pero fuera de su horario."],
  vencido: ["no", "Puerta cerrada", "Gafete vencido. El intento queda registrado."],
};
function Acceso() {
  const [g, setG] = useState("vigente");
  const [tipo, titulo, texto] = GAFETES[g];
  return (
    <>
      <div className={`gd-puerta es-${tipo}`} role="status">
        <svg viewBox="0 0 90 110" aria-hidden="true"><path d="M12 106V6H66V106" stroke="#7C8296" strokeWidth="3" fill="#0B0D16" />
          {tipo === "ok" ? <path d="M12 6L40 18V100L12 106Z" fill="#C9CEDA" /> : <path d="M15 9H63V106H15Z" fill="#C9CEDA" />}
          <rect x="74" y="50" width="12" height="20" rx="3" className="gd-lector" /></svg>
        <div><p className="gd-estado">{titulo}</p><p>{texto}</p></div>
      </div>
      <div className="gd-opciones" role="group" aria-label="Acercar un gafete">
        {[["vigente", "Vigente"], ["horario", "Fuera de horario"], ["vencido", "Vencido"]].map(([k, t]) => (
          <button key={k} type="button" aria-pressed={g === k} onClick={() => setG(k)}>{t}</button>
        ))}
      </div>
    </>
  );
}

const PUERTOS = ["Recepción", "Gerencia", "Contabilidad", "Impresora", "Wi-Fi piso 1", "Wi-Fi piso 2", "Cámara entrada", "Cámara bodega", "Lector puerta", "Teléfonos", "Libre", "Libre"];
function Redes() {
  const [p, setP] = useState(7);
  return (
    <>
      <p className="gd-estado" role="status">Puerto {String(p + 1).padStart(2, "0")}: {PUERTOS[p]}</p>
      <div className="gd-puertos" role="group" aria-label="Puertos del panel">
        {PUERTOS.map((n, i) => (
          <button key={i} type="button" className={n === "Libre" ? "libre" : ""} aria-pressed={i === p} aria-label={`Puerto ${i + 1}: ${n}`} onClick={() => setP(i)}>
            <svg viewBox="0 0 24 20" aria-hidden="true"><path d="M3 18V6h4V2h10v4h4v12z" /></svg><span>{String(i + 1).padStart(2, "0")}</span>
          </button>
        ))}
      </div>
    </>
  );
}

function Enlaces() {
  const [fibra, setFibra] = useState(true);
  return (
    <>
      <p className="gd-estado" role="status">{fibra ? "Conectados por fibra" : "Conectados por radioenlace"}</p>
      <svg className={`gd-enlace ${fibra ? "" : "cortada"}`} viewBox="0 0 400 156" role="img" aria-label={fibra ? "La fibra lleva el tráfico y el radioenlace espera" : "La fibra está cortada y el radioenlace lleva el tráfico"}>
        <path d="M61 56V18H339V56" className="via v-radio" /><path d="M61 100V138H339V100" className="via v-fibra" />
        <rect x="2" y="54" width="118" height="48" rx="8" className="nodo" /><rect x="280" y="54" width="118" height="48" rx="8" className="nodo" />
        <text x="61" y="84">Sede central</text><text x="339" y="84">Sucursal</text>
        <rect x="100" y="4" width="200" height="28" className="tapa" /><rect x="132" y="124" width="136" height="28" className="tapa" />
        <text x="200" y="24" className={fibra ? "espera" : "uso"}>{fibra ? "Radioenlace en espera" : "Radioenlace en uso"}</text>
        <text x="200" y="144" className={fibra ? "uso" : "corte"}>{fibra ? "Fibra en uso" : "Fibra cortada"}</text>
      </svg>
      <Interruptor activo={fibra} alCambiar={setFibra}>Fibra principal</Interruptor>
    </>
  );
}

function Firewall() {
  const [on, setOn] = useState(true);
  return (
    <>
      <Interruptor activo={on} alCambiar={setOn}>Firewall</Interruptor>
      <ul className="gd-lista" aria-live="polite">
        {[["Gerencia, acceso remoto", true], ["Sucursal, sistema de ventas", true], ["Origen desconocido, escritorio remoto", false], ["Origen desconocido, cámaras", false]].map(([t, bueno]) => (
          <li key={t}><span>{t}</span><b className={bueno ? "ok" : on ? "no" : "mal"}>{bueno ? "Permitido" : on ? "Bloqueado" : "Adentro"}</b></li>
        ))}
      </ul>
    </>
  );
}

const ETAPAS = ["Solicitada", "Autorizada", "En camino", "Entregada"];
function Sistemas() {
  const [n, setN] = useState(1);
  const fin = n === ETAPAS.length - 1;
  return (
    <>
      <p className="gd-estado" role="status">Compra de material: {ETAPAS[n].toLowerCase()}</p>
      <ol className="gd-etapas">{ETAPAS.map((t, i) => <li key={t} className={i <= n ? "ya" : ""}>{t}</li>)}</ol>
      <p>{fin ? "Todos lo ven al mismo tiempo. Nadie tuvo que preguntar." : "Cada avance avisa a quien sigue, sin llamadas ni hojas sueltas."}</p>
      <div className="gd-opciones"><button type="button" onClick={() => setN(fin ? 0 : n + 1)}>{fin ? "Empezar otra vez" : `Marcar ${ETAPAS[n + 1].toLowerCase()}`}</button></div>
    </>
  );
}

const Ia = () => (
  <div className="gd-ia">
    <p className="gd-estado">¿Cómo van mis ventas este mes?</p>
    <p className="gd-tenue">Un chat te explica cómo averiguarlo.</p>
    <p className="gd-clara">Una IA preparada para tu empresa te lo contesta.</p>
    <div className="gd-opciones"><a href="#ia">Ver la diferencia</a></div>
  </div>
);

export const DEMOS = {
  video: [Video, "Elige una cámara y mira qué zona cubre."],
  alarmas: [Alarmas, "Arma o desarma cada zona."],
  acceso: [Acceso, "Acerca un gafete a la puerta."],
  redes: [Redes, "Toca un puerto para saber qué conecta."],
  enlaces: [Enlaces, "Apaga la fibra y mira qué pasa."],
  firewall: [Firewall, "Apaga el firewall y mira quién entra."],
  sistemas: [Sistemas, "Avanza el pedido paso a paso."],
  ia: [Ia, null],
};
