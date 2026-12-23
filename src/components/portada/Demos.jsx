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

const Marco = ({ x, y, w, h }) => (
  <path d={`M${x} ${y + 7}V${y}H${x + 7}M${x + w - 7} ${y}H${x + w}V${y + 7}M${x + w} ${y + h - 7}V${y + h}H${x + w - 7}M${x + 7} ${y + h}H${x}V${y + h - 7}`} stroke="#F9A94F" strokeWidth="1.4" fill="none" />
);
const Silueta = ({ x, y, k = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${k})`} fill="#E9ECF3"><circle cy="-24" r="3.2" /><path d="M-5-15q0-5 5-5t5 5l-1 9h-1L2 0H0V-6 0H-2l-1-6h-1z" /></g>
);
const CAMARAS = [
  { nombre: "Pasillo", dibujo: <><path d="M0 0L62 34V52L0 90M160 0L98 34V52L160 90M62 34H98V52H62ZM24 13V76M136 13V76M42 23V65M118 23V65" stroke="#7C8296" strokeWidth="1" fill="none" /><path d="M0 90L62 52H98L160 90Z" fill="#2B3042" /><Silueta x={82} y={74} k={1.15} /><Marco x={71} y={40} w={22} h={38} /></>, nota: "Persona en zona" },
  { nombre: "Parqueo", dibujo: <><path d="M0 42H160V90H0Z" fill="#2B3042" /><path d="M20 90L44 46M64 90L72 46M108 90L100 46M150 90L128 46" stroke="#7C8296" strokeWidth="1" /><path d="M72 70q1-9 6-11 10-3 20 0 5 2 6 11l2 3v9h-5v4h-6v-4H81v4h-6v-4h-5v-9z" fill="#C9CEDA" /><path d="M77 69q1-6 4-7 7-2 14 0 3 1 4 7z" fill="#1A1D2B" /><Marco x={64} y={52} w={48} h={38} /></>, nota: "Vehículo detenido" },
  { nombre: "Bodega", dibujo: <><path d="M0 78H160V90H0Z" fill="#2B3042" /><path d="M8 14V80M52 14V80M8 34H52M8 56H52M108 14V80M152 14V80M108 34H152M108 56H152" stroke="#7C8296" strokeWidth="1.4" /><path d="M12 22h14v12H12zM30 18h16v16H30zM14 44h18v12H14zM36 40h12v16H36zM12 64h20v14H12zM112 20h18v14h-18zM136 24h12v10h-12zM112 42h12v14h-12zM128 38h20v18h-20zM116 62h28v16h-28z" fill="#5A6078" /></>, nota: "Sin novedad" },
  { nombre: "Entrada", dibujo: <><path d="M0 76H160V90H0Z" fill="#2B3042" /><path d="M54 14H106V76H54ZM80 14V76M20 20V76M140 20V76" stroke="#7C8296" strokeWidth="1.4" fill="none" /><path d="M56 16H79V75H56Z" fill="#FFC98A" opacity=".22" /><Silueta x={94} y={80} k={1.5} /><Marco x={81} y={36} w={26} h={48} /></>, nota: "Ingreso registrado" },
];

function Video() {
  const [sel, setSel] = useState(0);
  const c = CAMARAS[sel];
  return (
    <div className="gd-video">
      <figure><svg viewBox="0 0 160 90" role="img" aria-label={`Dibujo de la cámara ${c.nombre}: ${c.nota}`}>{c.dibujo}</svg>
        <figcaption><b>{c.nombre}</b><span>{c.nota}</span></figcaption></figure>
      <div className="gd-minis">
        {CAMARAS.map((k, i) => (
          <button key={k.nombre} type="button" aria-pressed={i === sel} onClick={() => setSel(i)}>
            <svg viewBox="0 0 160 90" aria-hidden="true">{k.dibujo}</svg><span>{k.nombre}</span>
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
      <svg className={`gd-enlace ${fibra ? "" : "cortada"}`} viewBox="0 0 360 130" role="img" aria-label={fibra ? "La fibra lleva el tráfico y el radioenlace espera" : "La fibra está cortada y el radioenlace lleva el tráfico"}>
        <path d="M50 96C50 126 310 126 310 96" className="via v-fibra" /><path d="M58 34Q180-12 302 34" className="via v-radio" />
        <path d="M22 96V52H78V96ZM282 96V52H338V96ZM50 52V34M310 52V34" className="sede" />
        <path d="M34 64h10v10H34zM56 64h10v10H56zM294 64h10v10h-10zM316 64h10v10h-10z" fill="#FFC98A" />
        {!fibra && <path d="M172 110l16 16M188 110l-16 16" stroke="#FF7B6B" strokeWidth="4" strokeLinecap="round" />}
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
  video: [Video, "Toca una cámara para verla en grande."],
  alarmas: [Alarmas, "Arma o desarma cada zona."],
  acceso: [Acceso, "Acerca un gafete a la puerta."],
  redes: [Redes, "Toca un puerto para saber qué conecta."],
  enlaces: [Enlaces, "Apaga la fibra y mira qué pasa."],
  firewall: [Firewall, "Apaga el firewall y mira quién entra."],
  sistemas: [Sistemas, "Avanza el pedido paso a paso."],
  ia: [Ia, null],
};
