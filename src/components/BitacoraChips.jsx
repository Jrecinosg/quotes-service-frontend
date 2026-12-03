import { Clock, CheckCircle2, AlertCircle, Calendar, CalendarRange, Hammer, LifeBuoy, FileText, MoonStar, UserRound, Wrench, ShieldCheck, CalendarCheck } from "lucide-react";
import { STALE_DAYS } from "../utils/bitacora";
import { APARTADOS } from "../config/informes";

// Chips de la Bitácora sobre fondo oscuro (colores de la especificación de diseño).
// Siempre ícono + palabra: nunca solo color.
const STATUS = {
  EN_CURSO: { label: "En curso", icon: Clock, bg: "rgb(var(--c-info) / .14)", fg: "rgb(var(--c-info))" },
  CON_PENDIENTES: { label: "Con pendientes", icon: AlertCircle, bg: "rgb(var(--c-warn) / .16)", fg: "rgb(var(--c-warn))" },
  TERMINADO: { label: "Terminado", icon: CheckCircle2, bg: "rgb(var(--c-ok) / .14)", fg: "rgb(var(--c-ok))" },
};

const chip = "inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-xs font-semibold whitespace-nowrap";
// Pastel sobre base sólida: se lee igual aunque el chip quede sobre el fondo vivo (aurora)
const tone = (bg, fg) => ({ background: `linear-gradient(${bg}, ${bg}), rgb(var(--c-surface))`, color: fg });

export function StatusChip({ status }) {
  const s = STATUS[status] || STATUS.EN_CURSO;
  const Icon = s.icon;
  return (
    <span className={chip} style={tone(s.bg, s.fg)}>
      <Icon size={12} aria-hidden="true" /> {s.label}
    </span>
  );
}

// Tipo de bitácora: Proyecto o Soporte mensual (los proyectos conservan además su duración 1 día / Varios días).
export function KindChip({ kind }) {
  if (kind === "DIARIO") {
    return (
      <span className={chip} style={tone("rgb(var(--c-ok) / .12)", "rgb(var(--c-ok))")}>
        <CalendarCheck size={12} aria-hidden="true" /> Reporte diario
      </span>
    );
  }
  const support = kind === "SOPORTE";
  const Icon = support ? LifeBuoy : Hammer;
  return (
    <span className={chip} style={support ? tone("rgb(var(--c-violet) / .14)", "rgb(var(--c-violet))") : tone("rgb(var(--c-info) / .1)", "rgb(var(--c-info))")}>
      <Icon size={12} aria-hidden="true" /> {support ? "Soporte mensual" : "Proyecto"}
    </span>
  );
}

export function TypeChip({ type }) {
  const multi = type === "VARIOS_DIAS";
  const Icon = multi ? CalendarRange : Calendar;
  return (
    <span className={chip} style={tone("rgb(var(--c-tint) / .07)", "rgb(var(--c-ink-2))")}>
      <Icon size={12} aria-hidden="true" /> {multi ? "Varios días" : "1 día"}
    </span>
  );
}

export function QuotationChip({ number }) {
  if (!number) return null;
  return (
    <span className={chip} style={tone("rgb(var(--c-tint) / .07)", "rgb(var(--c-ink-2))")}>
      <FileText size={12} aria-hidden="true" /> {number}
    </span>
  );
}

export function StaleChip() {
  return (
    <span className={chip} style={tone("rgb(var(--c-accent) / .14)", "rgb(var(--c-accent))")} title={`Sin actividad desde hace ${STALE_DAYS} días o más`}>
      <MoonStar size={12} aria-hidden="true" /> Sin movimiento
    </span>
  );
}

const ORIGIN = {
  CLIENTE: { label: "Cliente", icon: UserRound, bg: "rgb(var(--c-info) / .14)", fg: "rgb(var(--c-info))" },
  INTERNO: { label: "Interno", icon: Wrench, bg: "rgb(var(--c-tint) / .07)", fg: "rgb(var(--c-ink-2))" },
  GARANTIA: { label: "Garantía", icon: ShieldCheck, bg: "rgb(var(--c-ok) / .14)", fg: "rgb(var(--c-ok))" },
};

export function OriginChip({ origin }) {
  const o = ORIGIN[origin];
  if (!o) return null;
  const Icon = o.icon;
  return (
    <span className="inline-flex items-center gap-1 h-5 px-2 rounded-full text-[11px] font-semibold whitespace-nowrap" style={tone(o.bg, o.fg)}>
      <Icon size={11} aria-hidden="true" /> {o.label}
    </span>
  );
}

// Apartado (sistema) de un reporte de un cliente con apartados: punto de color + nombre corto.
export function ApartadoChip({ system }) {
  const a = APARTADOS[system];
  if (!a) return null;
  const fg = `rgb(var(--c-${a.token}))`;
  return (
    <span className={chip} style={tone(`rgb(var(--c-${a.token}) / .13)`, fg)}>
      <span className="w-2 h-2 rounded-full" style={{ background: fg }} aria-hidden="true" /> {a.corto}
    </span>
  );
}
