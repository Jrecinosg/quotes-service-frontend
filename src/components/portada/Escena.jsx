import { memo } from "react";

// Corte frontal de una empresa de noche: cerca, oficinas, bodega y enlace a otra sede. Todo vectorial.
// Qué se enciende en cada hora lo decide portada.css con data-ev en el contenedor (0 a 6, igual que NOCHE).
const PISO = 340;
const azar = (n) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v); }; // siempre da lo mismo
const ESTRELLAS = Array.from({ length: 80 }, (_, i) => [azar(i + 1) * 1600, 74 + azar(i + 200) * 130, 0.7 + azar(i + 400) * 0.9]);

// Rótulo junto a lo que señala: sin líneas guía. y es el borde superior; mide 30 de alto.
function Rotulo({ x, y, ancho, ev, children, alerta }) {
  return (
    <g className={`ev ev${ev}`}>
      <rect x={x} y={y} width={ancho} height="30" rx="7" fill="#0B0D16" stroke={alerta ? "#FF7B6B" : "#F9A94F"} strokeWidth="1.5" />
      <text x={x + ancho / 2} y={y + 21} textAnchor="middle" fill="#fff" fontSize="17" fontWeight="600">{children}</text>
    </g>
  );
}

// Torre: dos montantes y su celosía, calculados para que cada cruce caiga justo en el borde.
const NIVELES = [340, 298, 260, 226, 195, 167, 141, 118];
const izq = (y) => 1330 + (19 * (PISO - y)) / 222, der = (y) => 1382 - (19 * (PISO - y)) / 222;
const TORRE = `M${izq(340)} 340L${izq(118)} 118H${der(118)}L${der(340)} 340` + NIVELES.slice(1).map((y, i) => {
  const abajo = NIVELES[i];
  return `M${izq(abajo)} ${abajo}L${der(y)} ${y}M${der(abajo)} ${abajo}L${izq(y)} ${y}M${izq(y)} ${y}H${der(y)}`;
}).join("");

const Rack = ({ x }) => (
  <g transform={`translate(${x} 246)`}>
    <rect width="44" height="94" rx="3" fill="#0A0C15" stroke="#5A6078" strokeWidth="1.5" />
    {Array.from({ length: 8 }, (_, i) => (
      <g key={i}>
        <path d={`M5 ${11 + i * 10.4}h22`} stroke="#3A4058" strokeWidth="4" />
        <circle className="led" cx="34" cy={11 + i * 10.4} r="2" />
      </g>
    ))}
  </g>
);

const Estante = ({ x }) => (
  <g transform={`translate(${x} 232)`}>
    <path d="M0 0V108M84 0V108M0 34H84M0 70H84" stroke="#5A6078" strokeWidth="2" fill="none" />
    <g className="cajas">
      <path d="M6 14h22v19H6zM32 8h26v25H32zM8 46h30v23H8zM44 52h18v17H44zM5 82h24v26H5zM34 88h30v20H34z" />
    </g>
  </g>
);

const Puesto = ({ x }) => (
  <g transform={`translate(${x} 228)`}>
    <path d="M0-26H70M8-26V0M62-26V0" stroke="#5A6078" strokeWidth="2.5" />
    <rect className="pantalla" x="20" y="-52" width="32" height="20" rx="2" />
    <path d="M36-32v6" stroke="#5A6078" strokeWidth="2.5" />
  </g>
);

export default memo(function Escena() {
  return (
    <svg className="gp-escena" viewBox="0 0 1600 380" fill="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="gp-calida" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFC98A" stopOpacity=".62" /><stop offset="1" stopColor="#F68A1B" stopOpacity=".2" /></linearGradient>
        <linearGradient id="gp-fria" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#A9C4E6" stopOpacity=".22" /><stop offset="1" stopColor="#A9C4E6" stopOpacity=".06" /></linearGradient>
        <linearGradient id="gp-cono" x1="1" y1="0" x2="0.35" y2="1"><stop stopColor="#FFD9A8" stopOpacity=".62" /><stop offset="1" stopColor="#FFD9A8" stopOpacity=".06" /></linearGradient>
      </defs>

      <g className="estrellas" fill="#fff">{ESTRELLAS.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} opacity={0.35 + (i % 4) * 0.18} />)}</g>

      {/* Volcanes en el horizonte */}
      <path className="monte lejos" d="M0 262C90 240 170 196 236 142q14-11 26 0c18 18 30 30 44 34 20-6 40-34 62-60q12-12 26 1c52 58 128 112 236 146 60 14 120 10 190 0 110-20 214-94 296-196q17-18 36 0c76 92 176 164 300 192 60 12 110 8 148 2v80H0Z" />
      <path className="monte cerca" d="M0 300c120-22 220-30 330-14 150 20 300 14 460-6 180-22 330-14 480 6 120 14 230 6 330-12v70H0Z" />

      <rect y={PISO} width="1600" height="60" fill="#0B0D16" />

      {/* Enlace subterráneo de fibra */}
      <path className="fibra" d="M664 340V362H1548V340" strokeWidth="3" />
      <path className="ev ev4 pulso-malo" d="M1548 362H984" stroke="#FF7B6B" strokeWidth="4" strokeDasharray="5 26" strokeLinecap="round" />

      {/* Cerca */}
      <path d="M20 270V340M66 270V340M112 270V340M158 270V340M204 270V340M250 270V340M20 284H280M20 306H280M20 328H280" className="linea" strokeWidth="2.5" />
      {/* Poste con cámara */}
      <path d="M296 340V184" stroke="#6A708A" strokeWidth="5" />
      <path className="ev ev2" d="M278 196L52 340H252Z" fill="url(#gp-cono)" />
      <path d="M296 188H282" stroke="#6A708A" strokeWidth="4" />
      <path d="M256 192L282 181L287 191L261 202Z" fill="#DDE1EA" />
      <path className="ev ev2" d="M66 262V340M112 262V340M158 262V340M204 262V340M56 284H214M56 306H214M56 328H214" stroke="#F9A94F" strokeWidth="3" />

      {/* Oficinas en corte */}
      <path d="M380 340V124H772V340Z" className="muro" />
      <path d="M372 124H780" className="canto" strokeWidth="5" />
      <rect x="392" y="138" width="368" height="90" className="cuarto" />
      <rect x="392" y="240" width="200" height="100" className="cuarto" />
      <rect x="604" y="240" width="156" height="100" className="cuarto" />
      <rect x="392" y="138" width="368" height="90" fill="url(#gp-calida)" className="luz luz-ofi" />
      <rect x="392" y="240" width="200" height="100" fill="url(#gp-calida)" className="luz luz-rec" />
      <rect x="604" y="240" width="156" height="100" fill="url(#gp-fria)" />
      <Puesto x={412} /><Puesto x={502} /><Puesto x={592} /><Puesto x={676} />
      <path d="M512 340V306H576V340M506 306H582" stroke="#5A6078" strokeWidth="3" />
      <Rack x={632} /><Rack x={690} />
      {/* Puerta de recepción con su lector en la pared */}
      <path d="M410 340V264H448V340" className="puerta" strokeWidth="3" />
      <rect x="456" y="306" width="9" height="15" rx="2" className="lector" />
      <path className="ev ev0" d="M406 340V260H470V340" stroke="#F9A94F" strokeWidth="3" />

      {/* Bodega en corte */}
      <path d="M800 340V198L1036 132L1272 198V340Z" className="muro" />
      <path d="M790 201L1036 132L1282 201" className="canto" strokeWidth="5" />
      <path d="M814 340V210L1036 148L1258 210V340Z" className="cuarto" />
      <path d="M814 340V210L1036 148L1258 210V340Z" fill="url(#gp-calida)" className="luz luz-bod" />
      <Estante x={836} /><Estante x={936} /><Estante x={1036} />
      <path d="M1148 340V244H1240V340M1148 260H1240M1148 276H1240M1148 292H1240M1148 308H1240M1148 324H1240" stroke="#7A8098" strokeWidth="2" />

      {/* Torre y otra sede */}
      <path d={TORRE} className="linea" strokeWidth="2.5" />
      <path d="M1364 126q15 13 0 30z" fill="#DDE1EA" />
      <path d="M1498 340V282H1592V340ZM1548 282V236" className="muro linea" strokeWidth="2.5" />
      <path d="M1492 282H1598" className="canto" strokeWidth="4" />
      <path d="M1546 238q-15 9-8 26z" fill="#DDE1EA" />
      <path d="M1510 296H1566V306H1510Z" className="ventana-sede" />
      <path className="ev ev3 pulso" d="M1376 142L1534 246" stroke="#F9A94F" strokeWidth="4" strokeDasharray="12 12" strokeLinecap="round" />

      {/* Zonas de alarma */}
      <g className="ev ev1" stroke="#F9A94F" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round">
        <path d="M10 340V258H290V340M376 340V120H776V340M796 340V195L1036 126L1276 195V340" />
      </g>
      <path className="ev ev4" d="M760 340q12-2 20-9q8 7 20 9v12q0 15-20 23q-20-8-20-23zM772 351l6 6 11-12" fill="#0B0D16" stroke="#F9A94F" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect className="ev ev5" x="626" y="243" width="114" height="100" rx="6" stroke="#F9A94F" strokeWidth="3" />
      <rect className="ev ev6" x="517" y="172" width="42" height="28" rx="4" stroke="#F9A94F" strokeWidth="3" />

      <Rotulo ev={0} x={474} y={258} ancho={112}>Salida 18:30</Rotulo>
      <Rotulo ev={1} x={82} y={218} ancho={134}>Zona 1 armada</Rotulo>
      <Rotulo ev={1} x={509} y={80} ancho={134}>Zona 2 armada</Rotulo>
      <Rotulo ev={1} x={969} y={86} ancho={134}>Zona 3 armada</Rotulo>
      <Rotulo ev={2} x={30} y={222} ancho={206}>Movimiento en la cerca</Rotulo>
      <Rotulo ev={3} x={980} y={347} ancho={126} alerta>Fibra cortada</Rotulo>
      <Rotulo ev={3} x={1436} y={98} ancho={148}>Respaldo activo</Rotulo>
      <Rotulo ev={4} x={812} y={347} ancho={164} alerta>Intento bloqueado</Rotulo>
      <Rotulo ev={5} x={600} y={347} ancho={166}>Respaldo completo</Rotulo>
      <Rotulo ev={6} x={470} y={139} ancho={136}>Resumen listo</Rotulo>
    </svg>
  );
});
