import React from 'react';
import { View, Image } from '@react-pdf/renderer';
import { EMPRESA, FIRMANTE } from '../config/informes';
import { planearPaginas, medidasFila, textoPie, PIE } from '../utils/ajusteFotos';
import { ANCHO, C, COLUMNA, DOS_COLUMNAS, DocumentoEnFlujo, DocumentoGAC, HOJA, Membrete, T, Tira, TituloConSello, medirPiezas, paginar, paginarBloques, repartirODejar, s, tieneSello } from './PdfBase';

// INFORMES FORMALES: reporte diario, reporte mensual e informe de proyecto (diseño aprobado por el dueño, 2026-12-22).
// Reciben datos ya armados por utils/informesFormales.js (lista blanca: sin horas ni pendientes) y se dibujan con las
// piezas y el paginador de PdfBase.jsx. `ajustarInforme` reparte en hojas ANTES de dibujar (data.plan).
// Orden de todo informe con fotos (regla del dueño, 2026-12-04): primero todo lo escrito, la FIRMA justo después y de
// último el ANEXO FOTOGRÁFICO en el mismo orden.

// ---------- Piezas ----------
// aire: 'normal', 'medio' (reporte mensual) o 'poco' (para ahorrar una hoja casi vacía).
const Titular = ({ titulo, sub, derecha, aire }) => (
  <View style={{ paddingTop: { normal: 14, medio: 8, poco: 5 }[aire], paddingBottom: { normal: 12, medio: 8, poco: 5 }[aire] }}>
    <T style={s.h1}>{titulo}</T>
    <View style={[s.tituloSub, { marginTop: aire === 'normal' ? 4 : 2 }]}><T style={s.g}>{sub}</T>{derecha ? <T style={s.g}>{derecha}</T> : null}</View>
  </View>
);

// Ficha: filas de [clave, valor, ancho].
const Ficha = ({ filas, aire }) => (
  <View style={{ backgroundColor: C.banda, paddingTop: { normal: 10, medio: 6, poco: 5 }[aire], paddingBottom: { normal: 11, medio: 7, poco: 6 }[aire] }}>
    {filas.map((celdas, i) => (
      <View key={i} style={{ flexDirection: 'row', marginTop: i ? 9 : 0 }}>
        {celdas.map(([k, v, ancho]) => (
          <View key={k} style={{ width: ancho, paddingLeft: 10, paddingRight: 3 }}>
            <T style={s.g}>{k}</T>
            <T style={s.b}>{v}</T>
          </View>
        ))}
      </View>
    ))}
  </View>
);
const UNA = COLUMNA + 9;
const [DOS, TRES] = [2 * UNA, ANCHO];

// Sección: título en la primera columna y contenido en las otras dos.
const Seccion = ({ titulo, sistema, color = C.naranja, junto, children }) => (
  <View style={{ flexDirection: 'row', borderTopWidth: 1.2, borderTopColor: color, paddingTop: junto ? 5 : 8 }}>
    <View style={{ width: COLUMNA, paddingRight: 4 }}>
      <TituloConSello texto={titulo} sistema={sistema} color={color} lado={26} />
      {tieneSello(sistema) ? null : <View style={{ width: 22, height: 2.5, marginTop: 5, backgroundColor: color }} />}
    </View>
    <View style={{ width: DOS_COLUMNAS, marginLeft: 9 }}>{children}</View>
  </View>
);

// Texto -> párrafos justificados; "- ", "* " o "• " al inicio de línea salen como viñeta con sangría.
// Un enlace no se justifica (abriría huecos) ni se parte con un guion agregado: si no cabe, sigue en otro renglón
const ENLACE = /https?:\/\/|www\.|\S{35,}/;
const cortarEnlaces = (t) => t.replace(/\S{55,}/g, (x) => {
  const partes = [];
  let resto = x;
  while (resto.length > 54) {
    const i = Math.max(...['/', '-', '?', '&', '=', '_', '.'].map((c) => resto.lastIndexOf(c, 53))) + 1 || 54;
    partes.push(resto.slice(0, i));
    resto = resto.slice(i);
  }
  return [...partes, resto].filter(Boolean).join(' ');
});
const RUBRO = /^(Pruebas realizadas|Resultados):$/;
const Parrafos = ({ texto }) => String(texto || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((linea, i, todas) => {
  if (RUBRO.test(linea)) return <T key={i} style={[s.b, { marginTop: i ? 7 : 0 }]}>{linea}</T>;
  const m = linea.match(/^[-*•]\s+(.*)$/);
  const mt = !i ? 0 : RUBRO.test(todas[i - 1]) ? 1 : m ? 3 : 5;
  const enlace = ENLACE.test(linea);
  const estilo = [s.p, enlace && { textAlign: 'left' }];
  const sinCorte = (t) => (enlace ? cortarEnlaces(t) : t);
  if (!m) return <T key={i} entero={enlace} style={[...estilo, { marginTop: mt }]}>{sinCorte(linea)}</T>;
  return (
    <View key={i} style={{ flexDirection: 'row', marginTop: mt }}>
      <T style={[s.p, { width: 11 }]}>•</T>
      <T entero={enlace} style={[...estilo, { width: DOS_COLUMNAS - 11 }]}>{sinCorte(m[1])}</T>
    </View>
  );
});

// Sección de texto: si es larga puede seguir en la hoja siguiente, con su título y "(continuación)".
const seccionDeTexto = ({ n, titulo, sistema, color, texto }, junto) => {
  const hacer = (t, parte) => ({
    el: <Seccion titulo={`${n}. ${titulo}${parte ? ' (continuación)' : ''}`} sistema={sistema} color={color} junto={junto}><Parrafos texto={t} /></Seccion>,
    mt: junto ? 9 : 15,
    partir: { texto: t, hacer, minimo: 95, fijo: junto ? 6.2 : 9.2, ancho: DOS_COLUMNAS, renglon: 14.25 },
  });
  return hacer(texto, 0);
};

const FIRMA_ANCHO = 232;
const Firma = ({ n, firma, junto }) => (
  <View style={{ borderTopWidth: 1.2, borderTopColor: C.naranja, paddingTop: junto ? 5 : 8 }}>
    <View style={{ position: 'absolute', left: 0, top: junto ? 5 : 8 }}>
      <T style={s.h3}>{`${n}. Firma de responsabilidad`}</T>
      <View style={{ width: 22, height: 2.5, marginTop: 5, backgroundColor: C.naranja }} />
    </View>
    {/* Medidas de los reportes anteriores: línea de 232 x 1.6 pt centrada en la hoja; la imagen (142 x 54) la cruza 12 pt. */}
    <View style={{ width: FIRMA_ANCHO, marginLeft: (ANCHO - FIRMA_ANCHO) / 2, marginTop: 46 }}>
      <View style={{ borderTopWidth: 1.6, borderTopColor: C.firma, paddingTop: 3, alignItems: 'center' }}>
        <T style={s.b}>{FIRMANTE.nombre}</T>
        <T>{FIRMANTE.cargo}</T>
        <T>{EMPRESA}</T>
        <T>{firma.fecha}</T>
      </View>
      {firma.src ? <Image src={firma.src} style={{ position: 'absolute', left: (FIRMA_ANCHO - 142) / 2, top: 12 - 54, width: 142, height: 54, objectFit: 'contain' }} /> : null}
    </View>
  </View>
);

// Tabla con encabezado de columnas. cols = [{ t, ancho }].
const Fila = ({ cols, celdas, en, junto }) => (
  <View style={en ? s.filaEn : [s.fila, { paddingVertical: junto ? 1.2 : 3 }]}>
    {cols.map((c, i) => <T key={i} style={[{ width: c.ancho, paddingRight: i < cols.length - 1 ? 12 : 0 }, en && s.b]}>{celdas ? celdas[i] : c.t}</T>)}
  </View>
);
const COLS_RESUMEN = (tipo) => [{ t: 'No.', ancho: 28 }, { t: tipo, ancho: 287.6 }, { t: 'Actividades', ancho: 74 }, { t: 'Días', ancho: 126 }];
const COLS_ACTIVIDAD = [{ t: 'Fecha', ancho: 42 }, { t: 'Actividad realizada', ancho: 371.6 }, { t: 'Personal técnico', ancho: 102 }];

const conTira = (tira, en) => <View>{tira}{en}</View>;
/** Tabla en bloques: título + encabezado pegados a la primera fila; si sigue en otra hoja se repiten. */
const bloquesDeTabla = ({ titulo, sistema, color, cols, filas, conEncabezado = true, mt, junto }) => {
  const en = <Fila cols={cols} en />;
  const rep = { el: conTira(<Tira texto={`${titulo} (continuación)`} sistema={sistema} color={color} junto={junto} />, en) };
  return [
    { el: conTira(<Tira texto={titulo} sistema={sistema} color={color} junto={junto} />, conEncabezado ? en : null), mt, k: true },
    ...filas,
  ].map((b, i) => (i ? { ...b, rep } : b));
};
// Una actividad larguísima (más de un tercio de hoja) puede seguir en otra hoja como renglón completo "08 dic (cont.)".
const FILA_LARGA = 200;
const filaDeActividad = ([fecha, actividad, personal], junto) => {
  const hacer = (t, parte) => ({
    el: <Fila cols={COLS_ACTIVIDAD} celdas={[parte ? `${fecha} (cont.)` : fecha, t, personal]} junto={junto} />,
    partir: { texto: t, hacer, minimo: FILA_LARGA, fijo: 7, ancho: 359.6, renglon: 13.8 },
  });
  return hacer(actividad, 0);
};
// Informe de proyecto: cada fecha es un renglón (fecha y técnicos a la izquierda, lo que se hizo a la derecha).
const filaDeFecha = (fecha, personal, texto, junto) => {
  const hacer = (t, parte) => ({
    el: (
      <View style={{ flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: C.linea, paddingVertical: junto ? 5 : 8 }}>
        <View style={{ width: COLUMNA, paddingRight: 6 }}>
          <T style={s.b}>{parte ? `${fecha} (continuación)` : fecha}</T>
          <T style={s.g}>{personal}</T>
        </View>
        <View style={{ width: DOS_COLUMNAS, marginLeft: 9 }}><Parrafos texto={t} /></View>
      </View>
    ),
    partir: { texto: t, hacer, minimo: FILA_LARGA, fijo: 17, ancho: DOS_COLUMNAS, renglon: 14.25 },
  });
  return hacer(texto, 0);
};

// ---------- Bloques de cada documento ----------
const minusculaInicial = (t) => (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

function seccionPersonal(n, personal, junto) {
  return {
    mt: junto ? 9 : 15,
    el: (
      <Seccion titulo={`${n}. Personal técnico responsable`} junto={junto}>
        {personal.map((p, i) => (
          <View key={i} style={{ flexDirection: 'row', paddingBottom: 3 }}>
            <T style={[s.g, { width: 18 }]}>{String(i + 1)}</T>
            <T style={[s.b, { width: DOS_COLUMNAS - 18 - COLUMNA, paddingRight: 8 }]}>{p.nombre}</T>
            <T style={{ width: COLUMNA }}>{p.funcion}</T>
          </View>
        ))}
      </Seccion>
    ),
  };
}

const cabecera = (data, titulo, sub, derecha, filas, aire, aireTitulo = aire) => ({
  el: <View><Membrete logo={data.logo} /><Titular titulo={titulo} sub={sub} derecha={derecha} aire={aireTitulo} /><Ficha filas={filas} aire={aire} /></View>,
});

function bloquesDiario(data, junto) {
  // El título nunca cambia de aire: el servidor estampa la fecha en ese punto exacto (SELLO_EMISION).
  const extra = new Map((data.extraRows || []).flat());
  const corto = extra.has('Sistemas') ? 'Sistemas' : extra.has('Apartado') ? 'Apartado' : null;
  const filas = [[['Cliente', data.clientName, corto ? UNA : DOS], ['Fecha del trabajo', data.workDate, corto ? UNA : UNA - 9], ...(corto ? [[corto, extra.get(corto), UNA - 9]] : [])]];
  if (extra.has('Referencia')) filas.push([['Referencia', extra.get('Referencia'), TRES]]);
  const bloques = [cabecera(data, 'Informe diario de trabajos realizados', data.blocks.some((b) => b.photos?.length) ? 'Detalle de actividades y registro fotográfico' : 'Detalle de actividades', data.issuedLine, filas, junto ? 'medio' : 'normal', 'normal')];
  let n = 0;
  if (data.personal.length) bloques.push(seccionPersonal(++n, data.personal, junto));
  for (const b of data.blocks) if (String(b.text || '').trim()) bloques.push(seccionDeTexto({ n: ++n, titulo: b.title, sistema: b.key, color: tieneSello(b.key) ? b.color : C.naranja, texto: b.text }, junto));
  const grupos = data.blocks.filter((b) => b.photos?.length).map((b) => ({ nombre: b.key === 'GENERAL' ? '' : b.title, sistema: b.key, color: b.color, photos: b.photos }));
  return { bloques, n, grupos, codigo: `Informe diario de servicio ${data.code}` };
}

function bloquesProyecto(data, junto) {
  const d = new Map(data.dataRows.flat());
  const filas = [
    d.has('Cotización') ? [['Proyecto', d.get('Proyecto'), DOS], ['Cotización', d.get('Cotización'), UNA - 9]] : [['Proyecto', d.get('Proyecto'), TRES]],
    [['Cliente', d.get('Cliente'), DOS], ['Fecha de emisión', d.get('Fecha de emisión'), UNA - 9]],
  ];
  const bloques = [cabecera(data, data.title, data.lead, data.issuedLine, filas, junto ? 'medio' : 'normal')];
  let n = 0;
  if (data.summary) bloques.push(seccionDeTexto({ n: ++n, titulo: 'Resumen', texto: data.summary }, junto));
  for (const t of data.tables) {
    const titulo = `${++n}. ${t.title}`;
    const rep = { el: <Tira texto={`${titulo} (continuación)`} sistema={t.key} color={t.color} /> };
    bloques.push({ el: <Tira texto={titulo} sistema={t.key} color={t.color} />, mt: junto ? 9 : 15, k: true });
    t.rows.forEach((r, i) => bloques.push({ ...filaDeFecha(t.fechas?.[i] || r[0], r[2], t.textos?.[i] || r[1], junto), rep }));
  }
  const grupos = (data.blocks || []).filter((b) => b.photos?.length).map((b) => ({ nombre: b.title, photos: b.photos }));
  return { bloques, n, grupos, codigo: `${data.kindLabel.replace(' de proyecto', '')} ${data.code}` };
}

function bloquesMensual(data, junto) {
  const filas = [[['Cliente', data.clientName, 150], ['Período', data.period, 146], ['Empresa', EMPRESA, ANCHO - 296]]];
  const bloques = [cabecera(data, data.title, data.subtitle, data.issuedLine, filas, junto ? 'poco' : 'medio')];
  let n = 1;
  const cols = COLS_RESUMEN(data.summaryLabel || 'Sistema');
  const mt = junto ? 5 : 9;
  bloques.push(...bloquesDeTabla({
    titulo: '1. Resumen del período', color: C.naranja, cols, mt, junto,
    filas: data.summary.map((r, i) => ({ el: <Fila cols={cols} celdas={[String(i + 1), r.title, String(r.activities), r.days]} junto={junto} /> })),
  }));
  data.tables.forEach((t, i) => bloques.push(...bloquesDeTabla({
    titulo: `${++n}. ${t.title}`, sistema: t.key, color: t.color, cols: COLS_ACTIVIDAD, conEncabezado: i === 0, mt, junto, filas: t.rows.map((r) => filaDeActividad(r, junto)),
  })));
  bloques.at(-1).k = true; // la nota y la firma nunca van solas: las acompaña el último renglón
  bloques.push({ el: <T style={s.g}>El registro fotográfico de cada actividad consta en el informe diario de la fecha correspondiente.</T>, mt: 4, k: true });
  return { bloques, n, grupos: [], codigo: `Reporte mensual de servicios ${data.code}` };
}

/** Todo lo que el documento dibuja: bloques escritos (con la firma al final), anexo numerado después de ella y su código. */
function partes(Component, data, junto = false) {
  const hacer = Component === MensualDocument ? bloquesMensual : Component === ProyectoDocument ? bloquesProyecto : bloquesDiario;
  const { bloques, grupos, codigo, ...r } = hacer(data, junto);
  let { n } = r;
  if (bloques.length > 1) bloques.at(-1).k = true; // la firma va pegada a lo último escrito
  bloques.push({ el: <Firma n={++n} firma={data.firma} junto={junto} />, mt: junto ? 7 : 15 });
  const anexo = grupos.map((g) => {
    const titulo = `${++n}. Anexo fotográfico${g.nombre ? `: ${minusculaInicial(g.nombre)}` : ''}`;
    const tira = (texto) => <Tira texto={texto} sistema={g.sistema} color={tieneSello(g.sistema) ? g.color : C.naranja} abajo={6} />;
    return { titulo: tira(titulo), sigue: tira(`${titulo} (continuación)`), photos: g.photos };
  });
  return { bloques, anexo, codigo };
}

// ---------- Anexo fotográfico ----------
const FilaFotos = ({ fotos, h, gap = null }) => {
  const m = medidasFila(fotos, h, ANCHO, gap);
  return (
    <View style={{ flexDirection: 'row', height: m.alto }}>
      {fotos.map((p, i) => (
        <View key={p.number} style={{ width: m.anchos[i], marginRight: i < fotos.length - 1 ? m.gap : 0 }}>
          <Image src={p.src} style={{ width: m.anchos[i], height: h, objectFit: 'contain' }} />
          <T style={[s.g, { width: m.anchos[i], marginTop: PIE.arriba, lineHeight: PIE.renglon / PIE.tamano }]}>
            <T style={s.b}>{textoPie(p).match(/^Fig\. \d+\.?/)[0]}</T>{textoPie(p).replace(/^Fig\. \d+\.?/, '')}
          </T>
        </View>
      ))}
    </View>
  );
};

const AIRE_ANEXO = 12;
const hojasDelAnexo = (anexo, paginas) => paginas.map((filas) => filas.flatMap((f, i) => [
  ...(f.lead ? [{ el: f.lead === 'full' ? anexo[f.blk].titulo : anexo[f.blk].sigue, mt: i ? AIRE_ANEXO : 0 }] : []),
  { el: <FilaFotos fotos={anexo[f.blk].photos.slice(f.from, f.from + f.count)} h={f.h} gap={f.gap} />, mt: 0 },
]));

// Respaldo sin medir: 3 fotos por fila, todas del mismo alto.
const enFlujo = (anexo) => anexo.flatMap((a) => {
  const filas = [];
  for (let i = 0; i < a.photos.length; i += 3) filas.push(a.photos.slice(i, i + 3));
  return filas.map((fotos, i) => ({ mt: i ? 0 : AIRE_ANEXO, el: <View>{i ? null : a.titulo}<FilaFotos fotos={fotos} h={124} /></View> }));
});

// Letras que el sello de fecha necesita, fuera de la hoja: la letra incrustada solo trae las que la hoja usa.
const LetrasDelSello = ({ letras }) => (letras ? <T style={{ position: 'absolute', top: -40, left: 2, fontSize: 1, opacity: 0 }}>{letras}</T> : null);

const Documento = ({ tipo, data, titulo, asunto }) => {
  const p = data.plan || partes(tipo, data);
  const comun = { logo: data.logo, pie: { izquierda: 'Documento confidencial', codigo: p.codigo }, antes: <LetrasDelSello letras={data.sealGlyphs} />, title: titulo, subject: asunto };
  return p.hojas ? DocumentoGAC({ hojas: p.hojas, ...comun }) : DocumentoEnFlujo({ bloques: [...p.bloques, ...enFlujo(p.anexo)], ...comun });
};

/**
 * REPORTE DIARIO. data = { code, issuedLine|null, clientName, workDate, extraRows: [[k,v]...], personal: [{nombre,funcion}],
 *   blocks: [{ key, title, color, text, photos: [{ number, src, width, height, caption }] }], logo|null, firma: { src|null, fecha }, sealGlyphs? }
 * issuedLine null = PDF para guardar: la fecha de emisión la estampa el servidor al descargar.
 */
export const DiarioDocument = ({ data }) => Documento({ tipo: DiarioDocument, data, titulo: `Informe diario ${data.code}`, asunto: 'Informe diario de trabajos realizados' });

/**
 * REPORTE MENSUAL (sin fotos). data = { code, issuedLine, title, subtitle, period, clientName, logo|null,
 *   summary: [{ title, activities, days }], tables: [{ key, title, color, rows: [[fecha, actividad, personal]] }], firma }
 */
export const MensualDocument = ({ data }) => Documento({ tipo: MensualDocument, data, titulo: `${data.title} ${data.code}`, asunto: 'Reporte mensual de servicios' });

/**
 * INFORME DE PROYECTO (avance o final). data = { code, kindLabel, title, lead, issuedLine, dataRows, summary, logo|null,
 *   tables: [{ key, title, color, rows, fechas, textos }], blocks: [{ title, photos }] (anexo por fecha), firma }
 */
export const ProyectoDocument = ({ data }) => Documento({ tipo: ProyectoDocument, data, titulo: `${data.kindLabel} ${data.code}`, asunto: data.kindLabel });

// Hojas ya repartidas de un informe. `renderizar(elemento)` se usa para medir los bloques reales.
async function planDelInforme(Component, data, renderizar) {
  const { anexo, codigo } = partes(Component, data);
  const escrito = (j) => partes(Component, data, j).bloques;
  if (!anexo.length) return { hojas: (await paginar(escrito, renderizar)).hojas, codigo };
  const altos = await medirPiezas(anexo.flatMap((a) => [a.titulo, a.sigue]), renderizar);
  const bloques = anexo.map((a, i) => ({ fotos: a.photos, lead: altos[2 * i], cont: altos[2 * i + 1], mt: AIRE_ANEXO }));
  const completo = async (junto) => {
    const { hojas, fin } = await paginarBloques(escrito(junto), renderizar);
    const plan = planearPaginas(bloques, { alto: HOJA.tope - HOJA.sigue, primera: HOJA.tope - fin, contentW: ANCHO });
    if (!plan) throw new Error('El anexo no se pudo repartir');
    const [primera, ...resto] = hojasDelAnexo(anexo, plan.paginas);
    if (primera.length) primera[0].mt = AIRE_ANEXO;
    return { costo: plan.costo, hojas: [...hojas.slice(0, -1), [...hojas.at(-1), ...primera], ...resto] };
  };
  const normal = await completo(false);
  // Con menos aire en lo escrito si así se ahorra una hoja, o si en las mismas hojas las fotos quedan claramente mejor.
  const junto = await completo(true);
  const mejora = junto.hojas.length < normal.hojas.length || (junto.hojas.length === normal.hojas.length && junto.costo < normal.costo - 4);
  return { hojas: (mejora ? junto : normal).hojas, codigo };
}

/** Datos del informe con data.plan. Si no se pudo medir ni al segundo intento: data.sinMedir = true (sale el respaldo). */
export const ajustarInforme = (Component, data, renderizar) => repartirODejar(data, (r) => planDelInforme(Component, data, r), renderizar);
