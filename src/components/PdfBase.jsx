import React from 'react';
import { Page, Text, View, Document, StyleSheet, Image, Font, Svg, Path, G } from '@react-pdf/renderer';
import letraRegular from '../assets/fuentes/OpenSans-Regular.ttf';
import letraSemi from '../assets/fuentes/OpenSans-SemiBold.ttf';
import { CUBO_TRAZOS, CUBO_VISTA } from '../assets/cuboGrupoAC';
import { EMPRESA, EMPRESA_CONTACTO, FUENTE } from '../config/informes';
import { renglones } from '../utils/anchoTexto';

// BASE DE LOS PDF DE GRUPO AC (reportes y pendientes): letra, colores, piezas comunes y el PAGINADOR.
// Diseño aprobado por el dueño (2026-12-22). Hoja carta; medidas en puntos; tres tamaños de letra: 16 / 11 / 9.5.
//
// Paginador: el documento es una lista de BLOQUES indivisibles. Primero se dibuja una vez en una hoja muy alta para medir
// cada bloque de verdad; con esos altos se reparten en hojas (nada partido, ningún título solo al pie, la firma siempre
// acompañada) y se dibuja hoja por hoja. Bloque:
//   { el, mt?, k?, rep?, partir? }
//   el = lo que se dibuja · mt = aire antes (no se usa si abre la hoja) · k = va pegado al siguiente
//   rep = encabezado { el } que se repite si el bloque abre una hoja · partir = { texto, hacer(texto, n), minimo, fijo, ancho,
//   renglon } si es texto largo que puede seguir en la hoja siguiente (se corta entre oraciones); minimo = alto desde el que
//   se permite, fijo = alto que no es texto, ancho y renglon = medidas de la columna de texto

Font.register({ family: FUENTE.regular, src: letraRegular });
Font.register({ family: FUENTE.negrita, src: letraSemi });

export const HOJA = { ancho: 612, alto: 792, lado: 48.2, inicio: 30, sigue: 56, tope: 745 };
export const ANCHO = HOJA.ancho - 2 * HOJA.lado;
export const COLUMNA = (ANCHO - 18) / 3; // tres columnas iguales con 9 pt de separación
export const DOS_COLUMNAS = 2 * COLUMNA + 9;
export const C = { grafito: '#26272B', franja: '#3A3B40', naranja: '#F46C1F', tinta: '#33343A', gris: '#63656D', linea: '#E3E2DF', banda: '#F6F4F1', rojo: '#B42318', firma: '#1f2937' };

export const s = StyleSheet.create({
  page: { fontFamily: FUENTE.regular, fontSize: 9.5, color: C.tinta },
  t: { fontSize: 9.5, lineHeight: 1.45 },
  b: { fontFamily: FUENTE.negrita, color: C.grafito },
  g: { color: C.gris },
  h1: { fontFamily: FUENTE.negrita, fontSize: 16, lineHeight: 1.25, color: C.grafito },
  h3: { fontFamily: FUENTE.negrita, fontSize: 11, lineHeight: 1.35, color: C.grafito },
  p: { fontSize: 9.5, lineHeight: 1.5, textAlign: 'justify' },
  franja: { position: 'absolute', top: 0, left: 0, right: 0, height: 6, flexDirection: 'row', backgroundColor: C.franja },
  cuerpo: { position: 'absolute', left: HOJA.lado, width: ANCHO },
  marca: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  marcaIzq: { flexDirection: 'row', alignItems: 'center' },
  pie: { position: 'absolute', left: HOJA.lado, right: HOJA.lado, top: HOJA.alto - 26 - 13.8, flexDirection: 'row', justifyContent: 'space-between' },
  titulo: { paddingTop: 14, paddingBottom: 12 },
  tituloSub: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  tira: { borderTopWidth: 1.2, paddingTop: 6, paddingBottom: 3 },
  fila: { flexDirection: 'row', borderBottomWidth: 0.75, borderBottomColor: C.linea, paddingVertical: 4 },
  filaEn: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.naranja, paddingTop: 2, paddingBottom: 4 },
});

// Un código o enlace larguísimo no puede salirse de su columna: se puede cortar cada 8 letras. Las palabras normales no se parten.
const partirPalabra = (palabra) => (palabra && palabra.length > 34 ? palabra.match(/.{1,8}/gsu) : [palabra]);
const entera = (palabra) => [palabra];
// "bodega 17" no se separa al final del renglón: espacio duro entre el lugar y su número.
const unir = (t) => (typeof t === 'string' ? t.replace(/(\b(?:bodegas?|garitas?|rampas?|pasillos?|cajas?|cámaras?|niveles|nivel|zona|sector|andén|puertas?)) (?=\d)/giu, '$1\u00a0') : t);
export const T = ({ style, children, entero, ...r }) => (
  <Text hyphenationCallback={entero ? entera : partirPalabra} style={[s.t, ...(Array.isArray(style) ? style : [style])].filter(Boolean)} {...r}>
    {Array.isArray(children) ? children.map(unir) : unir(children)}
  </Text>
);

export const Cubo = ({ alto }) => (
  <Svg viewBox={CUBO_VISTA} style={{ height: alto, width: alto * 0.984 }}>
    {CUBO_TRAZOS.map(([color, d], i) => <Path key={i} d={d} fill={color} stroke={color} strokeWidth={0.25} fillRule="evenodd" />)}
  </Svg>
);

// Sello hexagonal (como el cubo del logo) de los apartados de Alpasa, con icono blanco.
const ICONOS = {
  VIDEOVIGILANCIA: 'M2.5 6.2 L16.8 10 L15.3 15.6 L1 11.8 Z M17.9 10.7 L22.5 11.9 L21.6 15.3 L17 14.1 Z M6 13.6 L9 14.4 V18 H14 V20.2 H7.5 A1.5 1.5 0 0 1 6 18.7 Z',
  ALARMAS: 'M7.6 4.1 L6.2 2.7 C3.8 4.5 2.2 7.3 2 10.5 H4 C4.2 7.8 5.5 5.5 7.6 4.1 Z M20 10.5 H22 C21.8 7.3 20.3 4.5 17.9 2.7 L16.5 4.1 C18.5 5.5 19.9 7.9 20 10.5 Z M18 11 C18 7.9 16.4 5.4 13.5 4.7 V4 A1.5 1.5 0 0 0 10.5 4 V4.7 C7.6 5.4 6 7.9 6 11 V16 L4 18 V19 H20 V18 L18 16 Z M12 22 A2 2 0 0 0 14 20 H10 A2 2 0 0 0 12 22 Z',
  HIGROMETROS: 'M15 13 V5 A3 3 0 0 0 9 5 V13 A5 5 0 1 0 15 13 Z M11 5 A1 1 0 0 1 13 5 V11 H11 Z',
};
export const tieneSello = (key) => !!ICONOS[key];
export const Sello = ({ sistema, color, lado }) => (
  <Svg viewBox="0 0 30 30" style={{ width: lado, height: lado }}>
    <Path d="M15 0 L28 7.5 V22.5 L15 30 L2 22.5 V7.5 Z" fill={color} />
    <G transform="translate(6 6) scale(0.75)"><Path d={ICONOS[sistema]} fill="#FFFFFF" fillRule="evenodd" /></G>
  </Svg>
);

const INTERNO = 'Uso interno, no entregar al cliente';
const Logo = ({ src, ancho, alto }) => (
  <View style={{ width: ancho, height: alto }}>
    <Image src={src} style={{ width: ancho, height: alto, objectFit: 'contain', objectPositionX: '100%', objectPositionY: '50%' }} />
  </View>
);
const Derecha = ({ interno, logo, ancho, alto }) => (interno ? <T style={[s.b, { color: C.rojo }]}>{INTERNO}</T> : logo ? <Logo src={logo} ancho={ancho} alto={alto} /> : null);

/** Encabezado de la primera hoja. Alto fijo (52): la fecha queda siempre en el mismo sitio, con o sin logo del cliente. */
export const Membrete = ({ logo, interno }) => (
  <View style={[s.marca, { height: interno ? 34 : 52 }]}>
    <View style={s.marcaIzq}>
      <Cubo alto={33} />
      <View style={{ marginLeft: 10 }}>
        <T style={s.b}>{EMPRESA}</T>
        <T style={s.g}>{EMPRESA_CONTACTO}</T>
      </View>
    </View>
    <Derecha interno={interno} logo={logo} ancho={150} alto={52} />
  </View>
);
const MembreteChico = ({ logo, interno, sinCubo }) => (
  <View style={[s.cuerpo, s.marca, { top: 19, height: 26 }]}>
    <View style={s.marcaIzq}>{sinCubo ? null : <Cubo alto={20} />}<T style={[s.b, { marginLeft: sinCubo ? 0 : 9 }]}>{EMPRESA}</T></View>
    <Derecha interno={interno} logo={logo} ancho={90} alto={26} />
  </View>
);

/** Título de sección con línea de color arriba. Con `sistema` lleva el sello hexagonal del apartado. */
export const TituloConSello = ({ texto, sistema, color, lado = 20 }) => (tieneSello(sistema) ? (
  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
    <Sello sistema={sistema} color={color} lado={lado} />
    <T style={[s.h3, { marginLeft: 9, flex: 1 }]}>{texto}</T>
  </View>
) : <T style={s.h3}>{texto}</T>);
export const Tira = ({ texto, sistema, color = C.naranja, abajo = 3, junto }) => (
  <View style={[s.tira, { borderTopColor: color, paddingTop: junto ? 4 : 6, paddingBottom: junto ? 1 : abajo }]}><TituloConSello texto={texto} sistema={sistema} color={color} /></View>
);

// Corta un texto para que lo de arriba quepa en `alto`: al final de una oración o párrafo y, solo si así se perdería mucho
// espacio, entre palabras (mejor después de una coma). `real` = alto medido del texto completo, para afinar el cálculo.
function cortarTexto({ texto, ancho, renglon }, alto, real) {
  const calcular = (t) => t.split(/\n+/).filter((l) => l.trim()).reduce((y, l, i) => y + (i ? 5 : 0) + renglones(l, ancho, 9.5) * renglon, 0);
  const escala = Math.max(1, real / calcular(texto));
  const cabe = (i) => calcular(texto.slice(0, i)) * escala <= alto && calcular(texto.slice(i)) >= 2 * renglon;
  const ultimo = (re) => [...texto.matchAll(re)].map((m) => m.index + m[0].length).filter(cabe).at(-1) || 0;
  const oracion = ultimo(/\n+|;\s+|[.!?]\s+(?=[\p{Lu}\d¿¡«])/gu);
  let i = oracion;
  if (calcular(texto.slice(0, oracion)) < alto * 0.6) {
    const palabra = ultimo(/\s+/g);
    const coma = ultimo(/,\s+/g);
    i = coma > palabra * 0.8 ? coma : palabra;
  }
  return i ? [texto.slice(0, i).trim(), texto.slice(i).trim()] : null;
}

/** Reparte los bloques ya medidos (b.h, b.rep.h). Devuelve { hojas: [[{ el, mt }]], fin } o { corte: { i, partes } }. */
function repartir(bloques) {
  const hojas = [[]];
  let y = HOJA.inicio;
  const util = HOJA.tope - HOJA.sigue;
  let reintento = -1; // bloque que ya se pasó a una hoja nueva: si ahí tampoco cabe ni se puede cortar, se dibuja igual
  for (let i = 0; i < bloques.length;) {
    let j = i;
    while (bloques[j].k && j < bloques.length - 1) j += 1;
    const grupo = bloques.slice(i, j + 1);
    const vacia = !hojas.at(-1).length;
    const alto = grupo.reduce((t, b, n) => t + b.h + (n === 0 && vacia ? 0 : b.mt || 0), 0);
    const libre = HOJA.tope - y;
    if (alto > libre + 0.5 || (grupo[0].salto && !vacia)) {
      // ¿Hay un texto largo en el grupo que pueda empezar aquí y seguir en la otra hoja?
      let antes = 0;
      for (let n = 0; n < grupo.length; n += 1) {
        const b = grupo[n];
        antes += n === 0 && vacia ? 0 : b.mt || 0;
        const { partir: p } = b;
        if (p) {
          const cabe = Math.min(libre - antes, b.h - 45); // al menos tres renglones acompañan a lo que sigue (la firma)
          const conviene = !grupo[0].salto && (b.h > util || (b.h >= p.minimo && libre > 90));
          if (conviene && cabe >= 60) {
            const partes = cortarTexto(p, cabe - p.fijo - 2, b.h - p.fijo);
            if (partes) return { corte: { i: i + n, partes } };
          }
        }
        antes += b.h;
      }
      if (!vacia && reintento !== i) {
        hojas.push([]);
        y = HOJA.sigue;
        if (grupo[0].rep) { hojas.at(-1).push({ el: grupo[0].rep.el, mt: 0 }); y += grupo[0].rep.h; }
        // Se vuelve a evaluar el grupo en la hoja nueva (puede ser más alto que la hoja completa).
        if (grupo[0].salto) bloques[i] = { ...grupo[0], salto: false };
        const altoNuevo = grupo.reduce((t, b, n) => t + b.h + (n === 0 && !grupo[0].rep ? 0 : b.mt || 0), 0);
        if (altoNuevo > HOJA.tope - y && grupo.some((b) => b.partir && b.h > 120)) { reintento = i; continue; }
      }
    }
    for (const b of grupo) {
      const mt = hojas.at(-1).length ? b.mt || 0 : 0;
      hojas.at(-1).push({ el: b.el, mt });
      y += mt + b.h;
    }
    i = j + 1;
  }
  return { hojas, fin: y };
}

const DocMedir = ({ piezas, onRender }) => (
  <Document onRender={onRender}>
    <Page size={[HOJA.ancho, 14400]} style={s.page}>
      <View style={{ marginLeft: HOJA.lado, width: ANCHO }}>
        {piezas.map((el, i) => <View key={i} medir={i} wrap={false}>{el}</View>)}
      </View>
    </Page>
  </Document>
);

/** Alto real de cada pieza, dibujándolas una vez en hojas muy altas. */
export async function medirPiezas(piezas, renderizar) {
  if (!piezas.length) return [];
  let layout = null;
  await renderizar(<DocMedir piezas={piezas} onRender={(r) => { layout = r._INTERNAL__LAYOUT__DATA_; }} />);
  const altos = [];
  const recorrer = (nodo) => {
    if (nodo.props?.medir !== undefined) altos[nodo.props.medir] = nodo.box.height;
    else (nodo.children || []).forEach(recorrer);
  };
  (layout?.children || []).forEach(recorrer);
  if (altos.length !== piezas.length || altos.some((h) => !(h >= 0))) throw new Error('No se pudieron medir los bloques del PDF');
  return altos;
}

/** Mide y reparte una lista de bloques, cortando los textos largos donde haga falta. -> { hojas, fin } */
export async function paginarBloques(bloques, renderizar) {
  const lista = [...bloques];
  for (let vuelta = 0; vuelta < 40; vuelta += 1) {
    const reps = [...new Set(lista.map((b) => b.rep).filter((r) => r && r.h === undefined))];
    const nuevos = lista.filter((b) => b.h === undefined);
    const altos = await medirPiezas([...reps.map((r) => r.el), ...nuevos.map((b) => b.el)], renderizar);
    [...reps, ...nuevos].forEach((x, i) => { x.h = altos[i]; });
    const r = repartir(lista);
    if (!r.corte) return r;
    const b = lista[r.corte.i];
    const n = b.partir.n || 0;
    lista.splice(r.corte.i, 1, ...r.corte.partes.map((texto, i) => {
      const nuevo = b.partir.hacer(texto, n + i);
      return { ...nuevo, rep: b.rep, k: i === 0 ? false : b.k, salto: i === 1, partir: { ...nuevo.partir, n: n + i } };
    }));
  }
  throw new Error('El texto no se pudo repartir en hojas');
}

/**
 * Reparte un documento en hojas. crear(junto) devuelve los bloques; junto = true, los mismos con menos aire: solo se usa
 * si así desaparece una última hoja casi vacía.
 */
export async function paginar(crear, renderizar) {
  const normal = await paginarBloques(crear(false), renderizar);
  if (normal.hojas.length < 2 || normal.fin > 420) return normal;
  const junto = await paginarBloques(crear(true), renderizar);
  return junto.hojas.length < normal.hojas.length ? junto : normal;
}

/** Documento ya repartido. hojas = [[{ el, mt }]]; pie = { izquierda, codigo }. */
export const DocumentoGAC = ({ hojas, logo, interno, pie, antes = null, ...meta }) => (
  <Document author={EMPRESA} creator="Grupo AC" language="es-GT" {...meta}>
    {hojas.map((items, n) => (
      <Page key={n} size="LETTER" style={s.page}>
        <View style={s.franja}><View style={{ width: 398, height: 6, backgroundColor: C.naranja }} /></View>
        {n === 0 ? antes : <MembreteChico logo={logo} interno={interno} />}
        <View style={[s.cuerpo, { top: n === 0 ? HOJA.inicio : HOJA.sigue }]}>
          {items.map((it, i) => <View key={i} style={{ marginTop: it.mt }}>{it.el}</View>)}
        </View>
        <View style={s.pie}>
          <T style={s.g}>{pie.izquierda}</T>
          <T style={s.g}>{`${pie.codigo ? `${pie.codigo}, página` : 'Página'} ${n + 1} de ${hojas.length}`}</T>
        </View>
      </Page>
    ))}
  </Document>
);

/**
 * Respaldo si no se pudo medir: los mismos bloques en flujo normal. Lo que va pegado (título, encabezado, primer renglón) viaja
 * junto, y desde la segunda hoja se repite el encabezado (sin el cubo: @react-pdf no dibuja trazos ahí). La primera hoja empieza donde siempre (sello de fecha).
 */
export const DocumentoEnFlujo = ({ bloques, logo, interno, pie, antes = null, title, subject }) => {
  const grupos = [];
  bloques.forEach((b, i) => { if (i && bloques[i - 1].k) grupos.at(-1).push(b); else grupos.push([b]); });
  const largo = (g) => g.some((b) => b.partir && b.partir.texto.length > 1800);
  return (
    <Document author={EMPRESA} creator="Grupo AC" language="es-GT" title={title} subject={subject}>
      <Page size="LETTER" style={[s.page, { paddingTop: HOJA.sigue, paddingBottom: HOJA.alto - HOJA.tope, paddingHorizontal: HOJA.lado }]}>
        <View style={s.franja} fixed><View style={{ width: 398, height: 6, backgroundColor: C.naranja }} /></View>
        {antes}
        <View fixed style={{ position: 'absolute', top: 0, left: 0, width: HOJA.ancho, height: HOJA.sigue }}
          render={({ pageNumber }) => (pageNumber > 1 ? <MembreteChico logo={logo} interno={interno} sinCubo /> : null)} />
        <View style={s.pie} fixed>
          <Text style={{ fontSize: 9.5, color: C.gris }}>{pie.izquierda}</Text>
          <Text style={{ fontSize: 9.5, color: C.gris }} render={({ pageNumber, totalPages }) => `${pie.codigo ? `${pie.codigo}, página` : 'Página'} ${pageNumber} de ${totalPages}`} />
        </View>
        {grupos.map((g, i) => (
          <View key={i} wrap={largo(g)} style={{ marginTop: i ? 0 : HOJA.inicio - HOJA.sigue }}>
            {g.map((b, j) => <View key={j} wrap={!!b.partir} style={{ marginTop: b.mt || 0 }}>{b.el}</View>)}
          </View>
        ))}
      </Page>
    </Document>
  );
};

/** Intenta repartir dos veces. Si no se puede, devuelve los datos con sinMedir = true: sale el respaldo y quien llama avisa. */
export async function repartirODejar(data, crearPlan, renderizar) {
  for (let intento = 1; intento <= 2; intento += 1) {
    try {
      return { ...data, plan: await crearPlan(renderizar) };
    } catch (error) {
      console.error(`No se pudo repartir el PDF en hojas (intento ${intento} de 2):`, error?.message || error);
    }
  }
  return { ...data, sinMedir: true };
}
