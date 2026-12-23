// Fechas y vigencia tal como se leen en pantalla. Solo usa lo que el servidor ya manda (createdAt, validUntil).
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIA = 864e5;

export const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

// Texto sin tildes ni mayúsculas, para comparar lo que se escribe en un buscador.
export const sinTildes = (texto) => String(texto ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Teléfono o NIT sin guiones, espacios ni paréntesis: «55000148» encuentra «5500-0148» y al revés.
const SEPARADORES = /[\s\-().]/g;
export const sinSeparadores = (texto) => sinTildes(texto).replace(SEPARADORES, "");
export const coincideNumero = (valor, busca) => /\d/.test(busca) && sinSeparadores(valor).includes(sinSeparadores(busca));

// "21 dic 2026", en la fecha local de quien mira (igual que formatDate).
export const fechaCorta = (valor) => {
  const d = new Date(valor);
  if (!valor || Number.isNaN(d.getTime())) return "---";
  return `${d.getDate()} ${MESES[d.getMonth()]} ${d.getFullYear()}`;
};

// Número de día local: restar dos da días de calendario, sin horas de por medio.
export const numeroDeDia = (valor) => {
  const d = new Date(valor);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DIA;
};
const lapso = (n) => (n > 60 ? `${Math.round(n / 30)} meses` : plural(n, "día", "días"));

export const DIAS_PRONTO = 7;

// estado: vigente | pronto (vence en 7 días o menos) | vencida | sinfecha (sin validUntil: no se asume vigente).
// usada: 0 a 1, cuánto de su vigencia ya pasó.
export const vigenciaDe = ({ validUntil, createdAt }, ahora = new Date()) => {
  if (!validUntil) return { estado: "sinfecha", texto: "Sin fecha de vencimiento", usada: 0, viva: false };
  const vence = numeroDeDia(validUntil);
  const hoy = numeroDeDia(ahora);
  const inicio = createdAt ? numeroDeDia(createdAt) : vence;
  const faltan = vence - hoy;
  const usada = vence > inicio ? Math.min(1, Math.max(0, (hoy - inicio) / (vence - inicio))) : 1;
  if (faltan < 0) return { estado: "vencida", faltan, texto: `Venció hace ${lapso(-faltan)}`, usada: 1, viva: false };
  const texto = faltan === 0 ? "Vence hoy" : faltan === 1 ? "Vence mañana" : `Vence en ${lapso(faltan)}`;
  return { estado: faltan <= DIAS_PRONTO ? "pronto" : "vigente", faltan, texto, usada, viva: true };
};
