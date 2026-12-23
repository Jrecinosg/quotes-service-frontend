import React from 'react';
import { View, Svg, Path } from '@react-pdf/renderer';
import { formatShortDate, isOverdue, toIsoDay, ORIGINS } from '../utils/bitacora';
import { ANCHO, C, DocumentoEnFlujo, DocumentoGAC, Membrete, T, Tira, paginar, s } from './PdfBase';

// PENDIENTES PARA EL PERSONAL (uso interno), con el diseño y el paginador de los reportes (PdfBase.jsx).

const COLS = { caja: 20, quien: 74, fecha: 98, origen: 46 };
const TEXTO = ANCHO - COLS.caja - COLS.quien - COLS.fecha - COLS.origen;

const fmtDue = (p) => (p.dueDate ? formatShortDate(p.dueDate, false) : '—');
const byDue = (a, b) => ((toIsoDay(a.dueDate) || '9999') < (toIsoDay(b.dueDate) || '9999') ? -1 : 1);
// Abiertos primero (por fecha límite) y luego los hechos (si se incluyen).
const ordered = (rows) => [...rows.filter((p) => !p.done).sort(byDue), ...rows.filter((p) => p.done)];
const cuenta = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
const KIND_LABEL = { PROYECTO: 'Proyecto', SOPORTE: 'Soporte mensual', DIARIO: 'Reporte diario', SUELTOS: 'Sin proyecto' };
const tituloGrupo = (g) => `${KIND_LABEL[g.kind] || 'Proyecto'}: ${String(g.title).replace(' (sin proyecto)', '').replaceAll(' · ', ', ')}${g.quotationNumber && !String(g.title).includes(g.quotationNumber) ? `, ${g.quotationNumber}` : ''}`;

const Caja = ({ done }) => (
  <View style={{ width: COLS.caja }}>
    <View style={{ width: 10, height: 10, marginTop: 1.8, borderRadius: 2, borderWidth: 1, borderColor: C.grafito, backgroundColor: done ? C.grafito : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
      {done ? <Svg width={7} height={7} viewBox="0 0 10 10"><Path d="M1.5 5.2 L4 7.7 L8.5 2.3" stroke="#FFFFFF" strokeWidth={1.8} fill="none" /></Svg> : null}
    </View>
  </View>
);

const Encabezado = ({ compras }) => (
  <View style={s.filaEn}>
    <View style={{ width: COLS.caja }} />
    <T style={[s.b, { width: TEXTO }]}>{compras ? 'Artículo a comprar' : 'Pendiente'}</T>
    <T style={[s.b, { width: COLS.quien }]}>Responsable</T>
    <T style={[s.b, { width: COLS.fecha }]}>Fecha límite</T>
    <T style={[s.b, { width: COLS.origen }]}>{compras ? '' : 'Origen'}</T>
  </View>
);

const Fila = ({ p, today, compra }) => {
  const vencido = isOverdue(p, today);
  return (
    <View style={s.fila}>
      <Caja done={p.done} />
      <View style={{ width: TEXTO, paddingRight: 12 }}>
        <T style={p.done ? [s.g, { textDecoration: 'line-through' }] : null}>{compra ? p.text.charAt(0).toUpperCase() + p.text.slice(1) : p.text}</T>
        {compra && p.projectTitle ? <T style={s.g}>{p.projectTitle}</T> : null}
      </View>
      <T style={{ width: COLS.quien, paddingRight: 8 }}>{p.assignee || '—'}</T>
      <T style={[{ width: COLS.fecha, paddingRight: 4 }, vencido && s.b, vencido && { color: C.rojo }]}>{vencido ? `${fmtDue(p)}, vencido` : fmtDue(p)}</T>
      <T style={{ width: COLS.origen }}>{compra ? '' : ORIGINS[p.origin] || '—'}</T>
    </View>
  );
};

const Banda = ({ nombre, detalle }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: C.banda, paddingVertical: 5, paddingHorizontal: 8 }}>
    <T style={[s.h3, { flex: 1, paddingRight: 12 }]}>{nombre}</T>
    <T>{detalle}</T>
  </View>
);
const Grupo = ({ texto }) => <T style={[s.b, { paddingBottom: 3 }]}>{texto}</T>;

function bloquesDePendientes(data, junto) {
  const companies = data.companies || [];
  const multi = data.mode === 'todos';
  const gen = data.generatedAt || new Date();
  const hora = `${gen.toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${gen.toLocaleTimeString('es-GT', { hour: 'numeric', minute: '2-digit' })}`;
  const today = new Date(gen.getTime() - gen.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const totalP = companies.reduce((n, c) => n + c.counts.pendientes, 0);
  const totalC = companies.reduce((n, c) => n + c.counts.compras, 0);
  const totales = `${multi ? `${cuenta(companies.length, 'empresa', 'empresas')}, ` : ''}${cuenta(totalP, 'pendiente', 'pendientes')}, ${cuenta(totalC, 'compra', 'compras')}`;
  const titulo = data.title || `Pendientes: ${data.clientName || companies[0]?.name || 'Cliente'}`;
  const sub = data.subtitle || data.filterLabel || 'Ordenados por proyecto y fecha límite';

  const bloques = [{
    el: (
      <View>
        <Membrete interno />
        <View style={{ paddingTop: junto ? 10 : 16, paddingBottom: junto ? 8 : 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <T style={[s.h1, { flex: 1, paddingRight: 16 }]}>{titulo}</T>
            <T style={{ paddingBottom: 1.5 }}>{totales}</T>
          </View>
          <View style={s.tituloSub}>
            <T style={[s.g, { flex: 1, paddingRight: 16 }]}>{sub}</T>
            <T style={s.g}>{hora}</T>
          </View>
        </View>
      </View>
    ),
  }];
  if (!companies.length) return [...bloques, { el: <T style={s.g}>No hay pendientes abiertos.</T>, mt: 6 }];

  // En una selección, o con una sola empresa, el resumen repetiría lo que ya dicen el encabezado y cada empresa.
  const conResumen = multi && !data.seleccion && companies.length > 1;
  if (conResumen) {
    const num = { width: 80, textAlign: 'right' };
    const en = (
      <View style={s.filaEn}><T style={[s.b, { flex: 1 }]}>Resumen por empresa</T><T style={[s.b, num]}>Pendientes</T><T style={[s.b, num]}>Compras</T></View>
    );
    bloques.push({ el: en, k: true });
    companies.forEach((c, i) => bloques.push({
      el: <View style={s.fila}><T style={{ flex: 1, paddingRight: 8 }}>{c.name}</T><T style={num}>{c.counts.pendientes}</T><T style={num}>{c.counts.compras}</T></View>,
      rep: { el: en },
      k: i === companies.length - 1, // el total nunca queda solo
    }));
    bloques.push({ el: <View style={s.fila}><T style={[s.b, { flex: 1 }]}>{`Total, ${cuenta(companies.length, 'empresa', 'empresas')}`}</T><T style={[s.b, num]}>{totalP}</T><T style={[s.b, num]}>{totalC}</T></View> });
  }

  bloques.push({ el: <Encabezado />, k: true, mt: conResumen ? 18 : 0 });
  companies.forEach((c) => {
    const banda = (detalle) => (multi ? <Banda nombre={c.name} detalle={detalle} /> : null);
    if (multi) bloques.push({ el: banda(`${cuenta(c.counts.pendientes, 'pendiente', 'pendientes')}, ${cuenta(c.counts.compras, 'compra', 'compras')}`), mt: junto ? 8 : 12, k: true, rep: { el: <Encabezado /> } });
    const compras = ordered(c.purchases || []);
    const grupos = [
      ...(c.groups || []).map((g) => ({ titulo: tituloGrupo(g), filas: ordered(g.pendings) })),
      ...(compras.length ? [{ titulo: 'Compras', filas: compras, compra: true }] : []),
    ];
    grupos.forEach((g) => {
      const arriba = <View><Encabezado compras={g.compra && !multi} />{multi ? <View style={{ marginTop: 8 }}>{banda('continuación')}</View> : null}</View>;
      const rep = { el: <View>{arriba}<View style={{ marginTop: 8 }}><Grupo texto={multi ? g.titulo : `${g.titulo} (continuación)`} /></View></View> };
      bloques.push({ el: <Grupo texto={g.titulo} />, mt: junto ? 6 : 9, k: true, rep: { el: arriba } });
      g.filas.forEach((p) => bloques.push({ el: <Fila p={p} today={today} compra={g.compra} />, rep }));
    });
  });

  // Lista para ir a comprar, con lo de todas las empresas junto (con una sola sería la misma lista que ya salió arriba).
  const conCompras = companies.filter((c) => c.purchases.length);
  if (multi && conCompras.length > 1) {
    const texto = `Lista de compras consolidada: ${cuenta(totalC, 'artículo', 'artículos')}, ${conCompras.length} empresas`;
    bloques.push({ el: <View><Tira texto={texto} /><Encabezado compras /></View>, mt: junto ? 14 : 22, k: true });
    const arriba = <View><Tira texto="Lista de compras consolidada (continuación)" /><Encabezado compras /></View>;
    conCompras.forEach((c) => {
      bloques.push({ el: <Grupo texto={c.name} />, mt: junto ? 6 : 9, k: true, rep: { el: arriba } });
      const rep = { el: <View>{arriba}<View style={{ marginTop: 8 }}><Grupo texto={c.name} /></View></View> };
      ordered(c.purchases).forEach((p) => bloques.push({ el: <Fila p={p} today={today} compra />, rep }));
    });
  }

  if (!multi) {
    bloques.push({
      mt: 20,
      el: <View><T style={s.b}>Notas</T>{[1, 2, 3].map((i) => <View key={i} style={{ height: 22, borderBottomWidth: 0.75, borderBottomColor: '#BDBCB8' }} />)}</View>,
    });
  }
  return bloques;
}

/** Datos con las hojas ya repartidas (data.plan). Si no se pudo medir, sale en flujo normal. */
export async function ajustarPendientes(data, renderizar) {
  try {
    return { ...data, plan: await paginar((junto) => bloquesDePendientes(data, junto), renderizar) };
  } catch (error) {
    console.warn('No se pudo repartir el PDF de pendientes en hojas:', error?.message || error);
    return data;
  }
}

/**
 * data = { mode: 'cliente' | 'todos', seleccion?, title?, subtitle?, filterLabel?, clientName?,
 *          companies: [{ name, groups: [{ title, kind, quotationNumber, pendings }], purchases: [{ text, assignee, dueDate, done, projectTitle }], counts: { pendientes, compras } }],
 *          generatedAt (Date), plan? }
 * 'cliente': una empresa, con renglones para notas. 'todos': resumen, una sección por empresa y la lista de compras consolidada.
 */
export const BitacoraPendientesDocument = ({ data }) => {
  const gen = data.generatedAt || new Date();
  const comun = {
    interno: true,
    pie: { izquierda: `Grupo AC, ${gen.toLocaleDateString('es-GT', { day: '2-digit', month: '2-digit', year: 'numeric' })}` },
    title: data.mode === 'todos' ? 'Pendientes - todas las empresas' : `Pendientes - ${data.clientName || ''}`,
  };
  return data.plan ? DocumentoGAC({ hojas: data.plan.hojas, ...comun }) : DocumentoEnFlujo({ bloques: bloquesDePendientes(data, false), ...comun });
};
