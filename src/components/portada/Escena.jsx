import { memo } from "react";

// Corte frontal de una empresa de noche: cerca, oficinas, bodega y enlace a otra sede. Todo vectorial.
// Qué se enciende en cada hora lo decide portada.css con data-ev en el contenedor (0 a 6, igual que NOCHE).
const PISO = 340;
const ESTRELLAS = Array.from({ length: 70 }, (_, i) => [(i * 397.3) % 1600, 4 + ((i * 73.7) % 170), 0.7 + ((i * 7) % 5) * 0.22]);

function Rotulo({ x, y, ancho, ev, children, alerta, hasta }) {
  return (
    <g className={`ev ev${ev}`}>
      {hasta && <path d={`M${x + ancho / 2} ${y + 34}L${hasta[0]} ${hasta[1]}`} stroke={alerta ? "#FF7B6B" : "#F9A94F"} strokeWidth="1.5" />}
      <rect x={x} y={y} width={ancho} height="34" rx="8" fill="#0B0D16" stroke={alerta ? "#FF7B6B" : "#F9A94F"} strokeWidth="1.5" />
      <text x={x + ancho / 2} y={y + 22.5} textAnchor="middle" fill="#fff" fontSize="17" fontWeight="600">{children}</text>
    </g>
  );
}

const Persona = ({ x }) => (
  <g transform={`translate(${x} ${PISO})`} className="persona">
    <circle cx="0" cy="-57" r="6.5" />
    <path d="M-9-40q0-8 9-8t9 8l-1 19h-3l-1 21h-4l0-19-1 19h-4l-1-21h-3z" />
  </g>
);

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
      <path className="ev ev4 pulso-malo" d="M1548 362H780" stroke="#FF7B6B" strokeWidth="4" strokeDasharray="5 26" strokeLinecap="round" />
      <g className="ev ev3"><rect x="1040" y="355" width="34" height="14" fill="#0B0D16" /><path d="M1046 355l10 14M1058 355l10 14" stroke="#FF7B6B" strokeWidth="3" strokeLinecap="round" /></g>

      {/* Cerca */}
      <path d="M20 270V340M66 270V340M112 270V340M158 270V340M204 270V340M250 270V340M20 284H280M20 306H280M20 328H280" className="linea" strokeWidth="2.5" />
      {/* Poste con cámara */}
      <path d="M296 340V184" stroke="#6A708A" strokeWidth="5" />
      <path className="ev ev2" d="M278 196L52 340H252Z" fill="url(#gp-cono)" />
      <path d="M296 188H282" stroke="#6A708A" strokeWidth="4" />
      <rect x="258" y="180" width="30" height="15" rx="4" fill="#DDE1EA" transform="rotate(-20 273 188)" />
      <g className="ev ev2">
        <Persona x={150} />
        <path d="M122 280V266H136M164 266H178V280M178 330V344H164M136 344H122V330" stroke="#F9A94F" strokeWidth="3" />
      </g>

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
      <path d="M500 340V304H572V340M494 304H578" stroke="#5A6078" strokeWidth="3" />
      <Rack x={632} /><Rack x={690} />
      {/* Puerta con lector */}
      <rect x="376" y="268" width="20" height="72" fill="#0B0D16" />
      <path d="M396 268V340" stroke="#C9CEDA" strokeWidth="4" className="hoja" />
      <rect x="364" y="292" width="10" height="16" rx="2" className="lector" />
      <g className="ev ev0"><Persona x={336} /></g>

      {/* Bodega en corte */}
      <path d="M800 340V198L1036 132L1272 198V340Z" className="muro" />
      <path d="M790 201L1036 132L1282 201" className="canto" strokeWidth="5" />
      <path d="M814 340V210L1036 148L1258 210V340Z" className="cuarto" />
      <path d="M814 340V210L1036 148L1258 210V340Z" fill="url(#gp-calida)" className="luz luz-bod" />
      <Estante x={836} /><Estante x={936} /><Estante x={1036} />
      <path d="M1148 340V244H1240V340M1148 260H1240M1148 276H1240M1148 292H1240M1148 308H1240M1148 324H1240" stroke="#7A8098" strokeWidth="2" />
      <path d="M1036 150V166M1026 166H1046L1041 176H1031Z" stroke="#7A8098" strokeWidth="2" fill="#0B0D16" />
      <circle className="sirena" cx="1282" cy="226" r="7" />

      {/* Torre y otra sede */}
      <path d="M1330 340L1349 44M1382 340L1363 44M1349 44H1363M1345 104L1368 140M1367 104L1341 170M1343 140L1373 200M1370 170L1337 236M1339 200L1377 270M1375 236L1332 304M1334 270L1382 338M1379 304L1330 338" className="linea" strokeWidth="2.5" />
      <path d="M1366 58q15 13 0 30z" fill="#DDE1EA" />
      <path d="M1498 340V282H1592V340ZM1548 282V236" className="muro linea" strokeWidth="2.5" />
      <path d="M1492 282H1598" className="canto" strokeWidth="4" />
      <path d="M1546 238q-15 9-8 26z" fill="#DDE1EA" />
      <path d="M1514 298h18v16h-18zM1558 298h18v16h-18z" className="ventana-sede" />
      <path className="ev ev3 pulso" d="M1376 74L1536 250" stroke="#F9A94F" strokeWidth="4" strokeDasharray="12 12" strokeLinecap="round" />

      {/* Zonas de alarma */}
      <g className="ev ev1" stroke="#F9A94F" strokeWidth="3" strokeDasharray="2 9" strokeLinecap="round">
        <path d="M10 340V258H290V340M376 340V120H776V340M796 340V195L1036 126L1276 195V340" />
      </g>
      <g className="ev ev4" stroke="#F9A94F" strokeWidth="3">
        <path d="M762 342q18-3 28-11q10 8 28 11v14q0 18-28 28q-28-10-28-28z" fill="#0B0D16" transform="translate(-26 -22)" />
        <path d="M752 336l9 9 15-17" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g className="ev ev5"><rect x="628" y="242" width="110" height="102" rx="6" stroke="#F9A94F" strokeWidth="3" /></g>
      <g className="ev ev6"><rect x="516" y="170" width="44" height="32" rx="5" stroke="#F9A94F" strokeWidth="3" /></g>

      <Rotulo ev={0} x={206} y={206} ancho={164} hasta={[334, 272]}>Salida registrada</Rotulo>
      <Rotulo ev={1} x={90} y={212} ancho={112}>Zona 1 lista</Rotulo>
      <Rotulo ev={1} x={520} y={76} ancho={112}>Zona 2 lista</Rotulo>
      <Rotulo ev={1} x={980} y={82} ancho={112}>Zona 3 lista</Rotulo>
      <Rotulo ev={2} x={82} y={212} ancho={176}>Persona detectada</Rotulo>
      <Rotulo ev={3} x={986} y={82} ancho={128} alerta hasta={[1056, 350]}>Fibra cortada</Rotulo>
      <Rotulo ev={3} x={1420} y={92} ancho={158} hasta={[1462, 166]}>Respaldo activo</Rotulo>
      <Rotulo ev={4} x={682} y={76} ancho={174} alerta hasta={[764, 306]}>Intento bloqueado</Rotulo>
      <Rotulo ev={5} x={600} y={76} ancho={172} hasta={[684, 240]}>Respaldo completo</Rotulo>
      <Rotulo ev={6} x={468} y={76} ancho={140} hasta={[538, 168]}>Resumen listo</Rotulo>
    </svg>
  );
});
