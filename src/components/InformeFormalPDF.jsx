import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image, Font } from '@react-pdf/renderer';
import logo from '../assets/logo.png';
import { EMPRESA, EMPRESA_CONTACTO, FIRMANTE, FUENTE } from '../config/informes';
import { planearPaginas, anchoColumna } from '../utils/ajusteFotos';

// INFORMES FORMALES (diseño "Formal v3" aprobado por el dueño): reporte diario, reporte mensual e informe de proyecto.
// Tamaño carta, encabezado con código de documento, "Página X de Y" y firma de Grupo AC. Reciben datos ya armados por
// utils/informesFormales.js (lista blanca: sin horas ni pendientes).

Font.registerHyphenationCallback((word) => [word]);

const PT_MM = 72 / 25.4;
const PAGE_W = 612; // carta
const M_SIDE = 17 * PT_MM;
const CONTENT_W = PAGE_W - 2 * M_SIDE;
const INK = '#27303f';
const DARK = '#1f2937';
const MUTED = '#6b7280';
const SOFT = '#4b5563';
const LINE = '#cbd2dc';
const ORANGE = '#F46B20';
const BLUE = '#0066D6';
// Regla del dueño (2026-12-03): los apartados se intercalan azul y naranja según su número, en TODOS los informes
// (título, tabla y punto del resumen). Ningún apartado sale gris ni de otro color.
const alterno = (n) => (n % 2 ? BLUE : ORANGE);

// Mezcla un color con blanco o negro (equivale al color-mix del diseño).
const mix = (hex, other, t) => {
  const a = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const b = [1, 3, 5].map((i) => parseInt(other.slice(i, i + 2), 16));
  return `#${a.map((x, i) => Math.round(x * (1 - t) + b[i] * t).toString(16).padStart(2, '0')).join('')}`;
};

const s = StyleSheet.create({
  // Sin lineHeight en la hoja (se hereda al pie fijo y @react-pdf 4.3 deja de dibujarlo, comprobado): va en cada texto.
  page: { fontFamily: FUENTE.regular, fontSize: 9.5, color: INK, paddingTop: 15 * PT_MM, paddingBottom: 18 * PT_MM, paddingHorizontal: M_SIDE },
  pageCompact: { fontSize: 9, paddingTop: 10 * PT_MM, paddingBottom: 13 * PT_MM },
  bold: { fontFamily: FUENTE.negrita },
  header: { height: 50, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 0.8, borderBottomColor: '#d9dde4', paddingBottom: 6 },
  headerCompact: { height: 44 },
  brand: { flexDirection: 'row', alignItems: 'center' },
  logo: { width: 37.5, height: 37.5, objectFit: 'contain', marginRight: 9 },
  logoCompact: { width: 31.5, height: 31.5 },
  brandName: { fontFamily: FUENTE.negrita, fontSize: 11, color: DARK, lineHeight: 1.3 },
  brandSmall: { fontSize: 7.5, color: MUTED, lineHeight: 1.3 },
  ref: { alignItems: 'flex-end' },
  refKind: { fontSize: 8, color: SOFT, lineHeight: 1.4 },
  refCode: { fontFamily: FUENTE.negrita, fontSize: 9.5, color: DARK, lineHeight: 1.4 },
  rule: { height: 1.5, width: '28%', backgroundColor: ORANGE, marginBottom: 10.5 },
  ruleCompact: { marginBottom: 6 },
  dateRow: { height: 13.5, marginBottom: 6, alignItems: 'flex-end' },
  dateRowCompact: { marginBottom: 2 },
  date: { fontSize: 9, color: DARK, lineHeight: 1.5 },
  h1: { fontFamily: FUENTE.negrita, fontSize: 17, lineHeight: 1.25, letterSpacing: -0.3, color: DARK },
  lead: { fontSize: 9.5, color: SOFT, lineHeight: 1.5, marginTop: 1.5, marginBottom: 9 },
  leadCompact: { fontSize: 9, marginTop: 0, marginBottom: 4.5 },
  dataRow: { flexDirection: 'row' },
  dataK: { width: '17%', backgroundColor: '#f5f6f8', borderWidth: 0.6, borderColor: LINE, paddingVertical: 4, paddingHorizontal: 7, justifyContent: 'center' },
  dataKText: { fontFamily: FUENTE.negrita, fontSize: 7.5, color: SOFT, letterSpacing: 0.6, lineHeight: 1.3 },
  dataV: { width: '33%', borderWidth: 0.6, borderColor: LINE, paddingVertical: 4, paddingHorizontal: 7, justifyContent: 'center' },
  dataVWide: { width: '83%' },
  dataVText: { fontSize: 9, lineHeight: 1.35, color: INK },
  compactCell: { paddingVertical: 2.3 },
  h2: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1.4, paddingBottom: 2.5, marginTop: 12, marginBottom: 6 },
  h2Compact: { marginTop: 7.5, marginBottom: 4.5 },
  h2Square: { width: 6, height: 6, marginRight: 5.5 },
  h2Text: { fontFamily: FUENTE.negrita, fontSize: 9.5, letterSpacing: 0.9, lineHeight: 1.3 },
  // fontSize explícito: sin él, el lineHeight relativo se calcula sobre el tamaño por defecto (18) y separa de más.
  para: { fontSize: 9.5, textAlign: 'justify', lineHeight: 1.5, marginBottom: 3 },
  table: { width: '100%' },
  th: { flexDirection: 'row' },
  thCell: { paddingVertical: 4, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center' },
  thText: { fontFamily: FUENTE.negrita, fontSize: 7.5, letterSpacing: 0.6, textAlign: 'center', lineHeight: 1.3 },
  tr: { flexDirection: 'row', borderBottomWidth: 0.6, borderBottomColor: '#d5dae3' },
  td: { paddingVertical: 3, paddingHorizontal: 6, justifyContent: 'center', alignItems: 'center' },
  tdCompact: { paddingVertical: 2 },
  tdText: { fontSize: 8.8, lineHeight: 1.4, textAlign: 'center', color: INK },
  tdTextCompact: { lineHeight: 1.25 },
  dotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 5.5, height: 5.5, borderRadius: 3, marginRight: 4.5 },
  grid: { flexDirection: 'row', marginTop: 6.5 },
  photoBox: { width: '100%', backgroundColor: '#eef0f4', borderWidth: 0.6, borderColor: LINE, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  caption: { fontSize: 7.5, color: SOFT, marginTop: 2.5, lineHeight: 1.3 },
  note: { marginTop: 7.5, fontSize: 8.5, lineHeight: 1.35, color: SOFT },
  signBox: { width: 82 * PT_MM, alignSelf: 'center', alignItems: 'center', marginTop: 3 },
  signImg: { height: 19 * PT_MM, maxWidth: 60 * PT_MM, objectFit: 'contain', marginBottom: -4 * PT_MM },
  signImgCompact: { height: 14 * PT_MM },
  signSpace: { height: 19 * PT_MM - 4 * PT_MM },
  signLine: { width: '100%', borderTopWidth: 0.8, borderTopColor: DARK, paddingTop: 3, alignItems: 'center' },
  signText: { fontSize: 8.5, lineHeight: 1.45, color: INK, textAlign: 'center' },
  footer: { position: 'absolute', bottom: 9 * PT_MM, left: M_SIDE, right: M_SIDE, flexDirection: 'row', justifyContent: 'space-between' },
  footerText: { fontSize: 7, color: MUTED }, // sin lineHeight: con él @react-pdf 4.3 no dibuja el pie fijo
  // Letras que el sello de fecha necesita, invisibles (solo cuando la letra va incrustada: el sello usa la misma letra).
  sealGlyphs: { position: 'absolute', top: 2, left: 2, fontSize: 1, opacity: 0 },
});

const Header = ({ kind, code, compact }) => (
  <View>
    <View style={[s.header, compact && s.headerCompact]}>
      <View style={s.brand}>
        <Image src={logo} style={[s.logo, compact && s.logoCompact]} />
        <View>
          <Text style={s.brandName}>{EMPRESA}</Text>
          <Text style={s.brandSmall}>{EMPRESA_CONTACTO}</Text>
        </View>
      </View>
      <View style={s.ref}>
        <Text style={s.refKind}>{kind}</Text>
        <Text style={s.refCode}>{code}</Text>
      </View>
    </View>
    <View style={[s.rule, compact && s.ruleCompact]} />
  </View>
);

// "Guatemala, <fecha>". Sin `text` deja el mismo espacio vacío: el servidor estampa ahí la fecha de la descarga.
const DateLine = ({ text, compact }) => (
  <View style={[s.dateRow, compact && s.dateRowCompact]}>{text ? <Text style={s.date}>{text}</Text> : null}</View>
);

const Footer = ({ code }) => (
  <View style={s.footer} fixed>
    <Text style={s.footerText}>{EMPRESA} · Documento confidencial</Text>
    <Text style={s.footerText} render={({ pageNumber, totalPages }) => `${code} · Página ${pageNumber} de ${totalPages}`} />
  </View>
);

// Tabla de datos de 2 columnas (clave/valor, clave/valor). Una fila con un solo par ocupa todo el ancho.
const DataTable = ({ rows, compact }) => (
  <View>
    {rows.map((pairs, i) => (
      <View key={i} style={s.dataRow} wrap={false}>
        {pairs.map(([k, v]) => (
          <React.Fragment key={k}>
            <View style={[s.dataK, compact && s.compactCell]}><Text style={s.dataKText}>{String(k).toUpperCase()}</Text></View>
            <View style={[s.dataV, pairs.length === 1 && s.dataVWide, compact && s.compactCell]}><Text style={s.dataVText}>{v}</Text></View>
          </React.Fragment>
        ))}
      </View>
    ))}
  </View>
);

const SectionTitle = ({ n, title, compact }) => {
  const color = alterno(n);
  return (
  <View style={[s.h2, compact && s.h2Compact, { borderBottomColor: color }]} minPresenceAhead={60} wrap={false}>
    <View style={[s.h2Square, { backgroundColor: color }]} />
    <Text style={[s.h2Text, { color }]}>{`${n}. ${String(title).toUpperCase()}`}</Text>
  </View>
  );
};

// Tabla de lista con celdas centradas. `widths` en % (mismos anchos en todas las tablas del documento).
const ListTable = ({ cols, rows, widths, color = '#0066D6', compact }) => {
  const head = mix(color, '#ffffff', 0.87);
  const headText = mix(color, '#000000', 0.2);
  return (
    <View style={s.table}>
      <View style={[s.th, { backgroundColor: head }]} wrap={false}>
        {cols.map((c, i) => (
          <View key={c} style={[s.thCell, { width: `${widths[i]}%` }]}><Text style={[s.thText, { color: headText }]}>{c.toUpperCase()}</Text></View>
        ))}
      </View>
      {rows.map((r, ri) => (
        <View key={ri} style={s.tr} wrap={false}>
          {r.map((cell, i) => (
            <View key={i} style={[s.td, compact && s.tdCompact, { width: `${widths[i]}%` }]}>
              {cell && typeof cell === 'object' && cell.dot ? (
                <View style={s.dotRow}><View style={[s.dot, { backgroundColor: cell.dot }]} /><Text style={[s.tdText, compact && s.tdTextCompact]}>{cell.text}</Text></View>
              ) : (
                <Text style={[s.tdText, compact && s.tdTextCompact]}>{cell}</Text>
              )}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
};

// Texto -> párrafos; "- ", "* " o "• " al inicio de línea salen con viñeta.
const Paragraphs = ({ text }) => String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line, i) => {
  const m = line.match(/^[-*•]\s+(.*)$/);
  if (/^(Pruebas realizadas|Resultados):$/.test(line)) return <Text key={i} style={[s.para, s.bold, { marginTop: 3 }]}>{line}</Text>;
  return <Text key={i} style={s.para}>{m ? `•  ${m[1]}` : line}</Text>;
});

// Fotos 3 por fila en recuadros iguales (como el diseño), SIN recortar: cada foto se ajusta dentro de su recuadro.
// La altura de la fila sigue a la foto más alta (horizontal 4:3 = 124 pt; vertical hasta 200 pt: caben 3 filas por hoja).
const GAP = 9;
const COL_W = (CONTENT_W - 2 * GAP) / 3;
const MIN_H = COL_W * 0.75;
const MAX_H = 200;
const aspectOf = (p) => (p.width > 0 && p.height > 0 ? p.width / p.height : 4 / 3);
const rowHeight = (row) => Math.min(Math.max(MIN_H, ...row.map((p) => COL_W / aspectOf(p))), MAX_H);
const photoRows = (photos) => {
  const rows = [];
  for (let i = 0; i < photos.length; i += 3) rows.push(photos.slice(i, i + 3));
  return rows;
};

const PhotoRow = ({ row }) => {
  const h = rowHeight(row);
  return (
    <View style={s.grid}>
      {row.map((p, i) => {
        const a = aspectOf(p);
        const w = Math.min(COL_W, h * a);
        return (
          <View key={p.number} style={{ width: COL_W, marginRight: i < 2 ? GAP : 0 }}>
            <View style={[s.photoBox, { height: h }]}>
              <Image src={p.src} style={{ width: w, height: w / a }} />
            </View>
            <Text style={s.caption}><Text style={s.bold}>{`Fig. ${p.number}.`}</Text>{p.caption ? ` ${p.caption}` : ''}</Text>
          </View>
        );
      })}
    </View>
  );
};

// Cada fila es indivisible. `lead` (título y texto corto del apartado) viaja pegado a la primera fila:
// un apartado nunca queda con su título solo al pie de una hoja y las fotos en la siguiente.
// `tail` (la firma) viaja pegada a la última fila: la firma nunca queda sola en una hoja.
const PhotoGrid = ({ photos, lead = null, tail = null }) => photoRows(photos).map((row, ri, all) => (
  <View key={ri} wrap={false}>
    {ri === 0 ? lead : null}
    <PhotoRow row={row} />
    {ri === all.length - 1 ? tail : null}
  </View>
));

// `before`: texto que viaja pegado a la firma (la firma nunca queda sola en una hoja).
const Signature = ({ n, firma, compact, before = null }) => (
  <View wrap={false} style={{ marginTop: compact ? 3 : 6 }}>
    {before}
    <SectionTitle n={n} title="Firma de responsabilidad" compact={compact} />
    <View style={s.signBox}>
      {firma.src ? <Image src={firma.src} style={[s.signImg, compact && s.signImgCompact]} /> : <View style={s.signSpace} />}
      <View style={s.signLine}>
        <Text style={[s.signText, s.bold]}>{FIRMANTE.nombre}</Text>
        <Text style={s.signText}>{FIRMANTE.cargo}</Text>
        <Text style={s.signText}>{EMPRESA}</Text>
        <Text style={s.signText}>{firma.fecha}</Text>
      </View>
    </View>
  </View>
);

const SealGlyphs = ({ glyphs }) => (glyphs ? <Text style={s.sealGlyphs}>{glyphs}</Text> : null);

const LEAD_MAX_CHARS = 700;
const GroupLabel = ({ text }) => (text ? <Text style={[s.para, s.bold, { marginTop: 4, marginBottom: 0, color: SOFT }]}>{text}</Text> : null);

// ---- ORDEN DE TODO INFORME CON FOTOS (regla del dueño, 2026-12-04): primero TODO lo escrito (fecha por fecha o apartado
// por apartado), la FIRMA justo después de lo escrito y de último el ANEXO FOTOGRÁFICO en el mismo orden. Las fotos nunca
// interrumpen el texto ni van antes de la firma.
// ---- AJUSTE HOJA POR HOJA (utils/ajusteFotos.js). data.plan = hojas ya calculadas; data.medir = pasada de medición.
// bloques del anexo: [{ key, n, title, photos }]
const Lead = ({ b }) => <SectionTitle n={b.n} title={b.title} />;

const FittedRow = ({ photos, h }) => {
  const w = anchoColumna(photos.length, CONTENT_W);
  return (
    <View style={[s.grid, photos.length === 1 ? { justifyContent: 'center' } : null]}>
      {photos.map((p, i) => {
        const a = aspectOf(p);
        const iw = Math.min(w, h * a);
        return (
          <View key={p.number} style={{ width: w, marginRight: i < photos.length - 1 ? GAP : 0 }}>
            <View style={[s.photoBox, { height: h }]}>
              <Image src={p.src} style={{ width: iw, height: iw / a }} />
            </View>
            <Text style={s.caption}><Text style={s.bold}>{`Fig. ${p.number}.`}</Text>{p.caption ? ` ${p.caption}` : ''}</Text>
          </View>
        );
      })}
    </View>
  );
};

const FittedBlocks = ({ bloques, plan }) => plan.flatMap((items, page) => items.map((it, i) => {
  const b = bloques[it.blk];
  const nueva = page > 0 && i === 0;
  return (
    <View key={`${page}-${i}`} wrap={false} break={nueva}>
      {!it.count ? <Lead b={b} /> : null}
      {it.lead === 'full' ? <Lead b={b} /> : null}
      {it.lead === 'cont' ? <SectionTitle n={b.n} title={`${b.title} (continuación)`} /> : null}
      {it.count ? <FittedRow photos={b.photos.slice(it.from, it.from + it.count)} h={it.h} /> : null}
    </View>
  );
}));

// Pasada de medición (hoja muy alta): cada pieza suelta y marcada para leer su alto real.
const Probe = ({ bloques }) => (
  <View>
    {bloques.map((b, i) => (
      <View key={b.key || i}>
        <View medir={`lead:${i}`}><Lead b={b} /></View>
        <View medir={`cont:${i}`}><SectionTitle n={b.n} title={`${b.title} (continuación)`} /></View>
      </View>
    ))}
  </View>
);

const paginaDe = (data) => (data.medir === 'alturas' ? [612, 14400] : 'LETTER');

// Texto y anexo de un informe diario o de proyecto, con la numeración de apartados ya resuelta.
function partesDelInforme(Component, data) {
  let n = 0;
  let origen = [];
  if (Component === DiarioDocument) {
    n = data.personal.length > 0 ? 1 : 0;
    origen = data.blocks;
  } else if (Component === ProyectoDocument) {
    n = (data.summary ? 1 : 0) + data.tables.length;
    if (data.blocks?.length) origen = data.blocks;
    else if (data.photos.length) origen = [{ key: 'F', title: '', text: '', photos: data.photos }];
  }
  const textos = origen.filter((b) => String(b.text || '').trim()).map((b) => ({ key: b.key || b.title, n: ++n, title: b.title, text: b.text }));
  const grupos = origen.flatMap((b) => (b.groups?.length
    ? b.groups.map((g) => ({ nombre: g.label, photos: g.photos }))
    : [{ nombre: b.title === 'Trabajos realizados' ? '' : b.title, photos: b.photos || [] }])).filter((g) => g.photos?.length);
  const anexo = grupos.map((g, i) => ({ key: `A${i}`, title: g.nombre ? `Anexo fotográfico · ${g.nombre}` : 'Anexo fotográfico', photos: g.photos }));
  // La firma toma el número que sigue a lo escrito; el anexo se numera después de ella.
  const firmaN = ++n;
  return { textos, anexo: anexo.map((b) => ({ ...b, n: ++n })), firmaN };
}

// data.medir: 'alturas' (hoja muy alta, mide los títulos del anexo) | 'inicio' (hojas normales, ubica dónde empieza).
const Cuerpo = ({ Component, data }) => {
  const { textos, anexo, firmaN } = partesDelInforme(Component, data);
  const signature = <Signature n={firmaN} firma={data.firma} />;
  return (
    <>
      {textos.map((b, i) => {
        // La firma viaja pegada al último texto: nunca queda sola en una hoja.
        const tail = i === textos.length - 1 ? signature : null;
        const corto = String(b.text).length <= LEAD_MAX_CHARS;
        return (
          <View key={b.key} wrap={!corto}>
            <SectionTitle n={b.n} title={b.title} />
            <Paragraphs text={b.text} />
            {tail}
          </View>
        );
      })}
      {!textos.length && signature}
      {anexo.length > 0 && (data.medir === 'alturas' ? <Probe bloques={anexo} />
        : data.medir === 'inicio' ? <View medir="inicio" style={{ height: 1 }} />
          : data.plan ? <FittedBlocks bloques={anexo} plan={data.plan} />
            : anexo.map((b) => <PhotoGrid key={b.key} photos={b.photos} lead={<Lead b={b} />} />))}
    </>
  );
};

const MEDIDAS = { contentW: CONTENT_W, alto: 792 - 15 * PT_MM - 18 * PT_MM - 5, paddingTop: 15 * PT_MM };

/**
 * REPORTE DIARIO. data = { code, issuedLine|null, clientName, workDate, extraRows: [[k,v]...], personal: [{nombre,funcion}],
 *   blocks: [{ title, color, text, photos: [{ number, src, width, height, caption }] }], firma: { src|null, fecha }, sealGlyphs? }
 * issuedLine null = PDF para guardar: la fecha de emisión la estampa el servidor al descargar.
 */
export const DiarioDocument = ({ data }) => {
  let n = 0;
  const rows = [[['Cliente', data.clientName], ['Fecha del trabajo', data.workDate]], ...(data.extraRows || []).filter((r) => r.length)];
  return (
    <Document onRender={data.onRender} title={`Informe diario ${data.code}`} author={EMPRESA} subject="Informe diario de trabajos realizados">
      <Page size={paginaDe(data)} style={s.page}>
        <Footer code={data.code} />
        <SealGlyphs glyphs={data.sealGlyphs} />
        <Header kind="Informe diario de servicio" code={data.code} />
        <DateLine text={data.issuedLine} />
        <Text style={s.h1}>Informe diario de trabajos realizados</Text>
        <Text style={s.lead}>Detalle de actividades y registro fotográfico</Text>
        <DataTable rows={rows} />
        {data.personal.length > 0 && (
          <View>
            <SectionTitle n={++n} title="Personal técnico responsable" />
            <ListTable cols={['No.', 'Nombre', 'Función']} widths={[12, 58, 30]} color={alterno(n)}
              rows={data.personal.map((p, i) => [String(i + 1), p.nombre, p.funcion])} />
          </View>
        )}
        <Cuerpo Component={DiarioDocument} data={data} />
      </Page>
    </Document>
  );
};

/**
 * REPORTE MENSUAL (sin fotos). data = { code, issuedLine, issuedDate, title, subtitle, period, clientName,
 *   summary: [{ title, color, activities, days }], tables: [{ title, color, rows: [[fecha, actividad, personal]] }], firma }
 */
export const MensualDocument = ({ data }) => {
  let n = 0;
  return (
    <Document title={`${data.title} ${data.code}`} author={EMPRESA} subject="Reporte mensual de servicios">
      <Page size="LETTER" style={[s.page, s.pageCompact]}>
        <Footer code={data.code} />
        <Header kind="Reporte mensual de servicios" code={data.code} compact />
        <DateLine text={data.issuedLine} compact />
        <Text style={s.h1}>{data.title}</Text>
        <Text style={[s.lead, s.leadCompact]}>{data.subtitle}</Text>
        <DataTable compact rows={[[['Empresa', EMPRESA], ['Período', data.period]], [['Cliente', data.clientName], ['Fecha de emisión', data.issuedDate]]]} />
        <SectionTitle n={++n} title="Resumen del período" compact />
        <ListTable compact cols={['No.', data.summaryLabel || 'Sistema', 'Actividades', 'Días con trabajo']} widths={[10, 48, 18, 24]}
          rows={data.summary.map((r, i) => [String(i + 1), { dot: alterno(i + 2), text: r.title }, String(r.activities), r.days])} />
        {data.tables.map((t) => {
          const num = ++n;
          return (
            <View key={t.title}>
              <SectionTitle n={num} title={t.title} compact />
              <ListTable compact cols={['Fecha', 'Actividad realizada', 'Personal técnico']} widths={[12, 58, 30]} color={alterno(num)} rows={t.rows} />
            </View>
          );
        })}
        <Signature n={++n} firma={data.firma} compact
          before={<Text style={s.note}>El registro fotográfico de cada actividad consta en el informe diario de la fecha correspondiente.</Text>} />
      </Page>
    </Document>
  );
};

/**
 * INFORME DE PROYECTO (avance o final). data = { code, kindLabel, title, lead, issuedLine, dataRows, summary,
 *   tables: [{ title, color, rows }], photos: [...] (máx. 8, elegidas por el equipo), firma,
 *   blocks?: [{ title, text, photos } | { title, groups: [{ label, photos }] }] (modo automático: avance por fecha / antes y después) }
 */
export const ProyectoDocument = ({ data }) => {
  let n = 0;
  return (
    <Document onRender={data.onRender} title={`${data.kindLabel} ${data.code}`} author={EMPRESA} subject={data.kindLabel}>
      <Page size={paginaDe(data)} style={s.page}>
        <Footer code={data.code} />
        <Header kind={data.kindLabel} code={data.code} />
        <DateLine text={data.issuedLine} />
        <Text style={s.h1}>{data.title}</Text>
        <Text style={s.lead}>{data.lead}</Text>
        <DataTable rows={data.dataRows} />
        {data.summary ? (
          <View>
            <SectionTitle n={++n} title="Resumen" />
            <Paragraphs text={data.summary} />
          </View>
        ) : null}
        {data.tables.map((t) => {
          const num = ++n;
          return (
            <View key={t.title}>
              <SectionTitle n={num} title={t.title} />
              <ListTable cols={['Fecha', 'Actividad realizada', 'Personal técnico']} widths={[12, 58, 30]} color={alterno(num)} rows={t.rows} />
            </View>
          );
        })}
        <Cuerpo Component={ProyectoDocument} data={data} />
      </Page>
    </Document>
  );
};

/**
 * Datos del informe con el plan de hojas (data.plan). Hace una pasada de medición con `renderizar(elemento)` y calcula
 * cuántas fotos van por fila y con qué alto. Si algo falla, devuelve los datos tal cual (diseño de filas fijas).
 */
export async function ajustarInforme(Component, data, renderizar) {
  const { anexo } = partesDelInforme(Component, data);
  if (!anexo.length) return data;
  try {
    const medir = async (modo) => {
      let layout = null;
      await renderizar(React.createElement(Component, { data: { ...data, medir: modo, onRender: (r) => { layout = r._INTERNAL__LAYOUT__DATA_; } } }));
      const marcas = {};
      const recorrer = (nodo, arriba, hoja) => {
        const top = arriba + (nodo.box?.top || 0);
        const id = nodo.props?.medir;
        if (id && !marcas[id]) marcas[id] = { top, height: nodo.box.height, hoja };
        (nodo.children || []).forEach((h) => recorrer(h, top, hoja));
      };
      (layout?.children || []).forEach((pagina, i) => recorrer(pagina, 0, i));
      return marcas;
    };
    const marcas = await medir('alturas');
    const { inicio } = await medir('inicio');
    const bloques = anexo.map((b, i) => ({
      fotos: b.photos,
      lead: marcas[`lead:${i}`].height,
      cont: marcas[`cont:${i}`].height,
      tail: 0,
    }));
    // `inicio` sale de una pasada con hojas normales: lo ya ocupado en la hoja donde empieza el anexo.
    const plan = planearPaginas(bloques, { alto: MEDIDAS.alto, primera: inicio.top - MEDIDAS.paddingTop, contentW: MEDIDAS.contentW });
    return plan ? { ...data, plan } : data;
  } catch (error) {
    console.warn('No se pudo ajustar las fotos del informe:', error?.message || error);
    return data;
  }
}

