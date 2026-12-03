// Genera PDF de MUESTRA de los informes formales con datos de prueba (no toca la API ni la base).
// Usa los mismos componentes y el mismo armado que el portal, y el sello de fecha del backend (si se indica la carpeta).
//
// Uso: node scripts/informes-muestra.mjs --fotos <carpeta con .jpg> --salida <carpeta> [--firma <png>] [--backend <carpeta del backend>]
//   Muestra: diario de Alpasa con todas las fotos de la carpeta (repartidas en apartados), diario de otro cliente,
//   mensual de Alpasa (todos y un apartado), mensual de otro cliente e informe de proyecto. La firma es un archivo
//   local: nunca se copia al repositorio.
import { build } from 'esbuild';
import { pathToFileURL } from 'url';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const fotosDir = arg('--fotos');
const salida = arg('--salida') || 'muestras';
const firmaPath = arg('--firma');
const backend = arg('--backend');
fs.mkdirSync(salida, { recursive: true });

const tmp = path.resolve('node_modules/.cache-informes-muestra.mjs');
fs.writeFileSync(path.resolve('node_modules/.cache-informes-entrada.js'),
  "export * from '../src/components/InformeFormalPDF.jsx'; export * from '../src/utils/informesFormales.js'; export * as cfg from '../src/config/informes.js';");
await build({ entryPoints: ['node_modules/.cache-informes-entrada.js'], bundle: true, format: 'esm', platform: 'node', outfile: tmp,
  loader: { '.png': 'dataurl', '.jsx': 'jsx', '.js': 'jsx' }, external: ['@react-pdf/renderer', 'react'], logLevel: 'error' });
const m = await import(pathToFileURL(tmp).href);
const React = (await import('react')).default;
const { renderToBuffer } = await import('@react-pdf/renderer');
const sello = backend ? createRequire(import.meta.url)(path.resolve(backend, 'src/utils/pdfSello.js')) : null;

// Dimensiones de un JPEG (marcador SOF) sin dependencias.
const jpegSize = (b) => {
  for (let i = 2; i < b.length;) {
    if (b[i] !== 0xff) { i += 1; continue; }
    const mk = b[i + 1];
    if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
    i += 2 + b.readUInt16BE(i + 2);
  }
  return { width: 4, height: 3 };
};
const archivos = fotosDir ? fs.readdirSync(fotosDir).filter((f) => /\.jpe?g$/i.test(f)).sort() : [];
const photoData = new Map();
archivos.forEach((f, i) => {
  const buf = fs.readFileSync(path.join(fotosDir, f));
  photoData.set(1000 + i, { src: `data:image/jpeg;base64,${buf.toString('base64')}`, ...jpegSize(buf) });
});
const firma = { src: firmaPath ? `data:image/png;base64,${fs.readFileSync(firmaPath).toString('base64')}` : null };

const SIS = ['VIDEOVIGILANCIA', 'ALARMAS', 'HIGROMETROS'];
const alpasa = { id: 2, name: 'Almacenadora del País, S.A.', systems: SIS };
const otro = { id: 4, name: 'Pharmalat, S.A.', systems: [] };
const pies = ['Cámara del área de carga', 'Molinete de garita 1', 'Marchamo rojo instalado', 'Botón de pánico', 'Sirena reemplazada', 'Marchamo verde instalado', 'Panel de higrómetros', 'Lectura registrada'];
const fotosAlpasa = [...photoData.keys()].map((id, i) => ({ id, caption: pies[i % pies.length], includeInReport: true, system: i < 14 ? 'VIDEOVIGILANCIA' : i < 26 ? 'ALARMAS' : 'HIGROMETROS', sortOrder: i }));
const dia = (d) => `2026-12-${String(d).padStart(2, '0')}T12:00:00.000Z`;

const diarioAlpasa = {
  id: 41, kind: 'DIARIO', name: 'Reporte diario', client: alpasa, quotation: null,
  entries: [{
    id: 501, date: dia(3), body: '', personnel: ['Carlos', 'Brayan'], tests: '', results: '',
    sections: [
      { system: 'VIDEOVIGILANCIA', body: 'Se realizó mantenimiento a tres cámaras del área de carga y revisión del molinete de la garita 1. Se cambió un marchamo rojo.\n- Limpieza de domos y ajuste de enfoque.\n- Revisión de grabación en el NVR.' },
      { system: 'ALARMAS', body: 'Se probaron dos botones de pánico en la bodega AP1 y se reemplazó una sirena. Se cambió un marchamo verde.' },
      { system: 'HIGROMETROS', body: 'Se revisaron las lecturas en el panel de higrómetros.' },
    ],
    photos: fotosAlpasa,
  }],
};
const diarioOtro = {
  id: 42, kind: 'DIARIO', name: 'SO01086 · Soporte mensual de CCTV y red', client: otro, quotation: { number: 'SO01086' },
  entries: [{ id: 502, date: dia(2), body: 'Revisión general de cámaras y del grabador.\n- Se ajustó el enfoque de la cámara 4.', tests: 'Prueba de grabación de 10 minutos.', results: 'Graba correctamente.', personnel: ['Brayan', 'Ana'], sections: [], photos: fotosAlpasa.slice(0, 4).map((p) => ({ ...p, system: null })) }],
};
const mes = [
  diarioAlpasa,
  { id: 43, kind: 'DIARIO', name: 'Reporte diario', client: alpasa, entries: [{ id: 503, date: dia(1), body: 'Visita general de revisión (registro anterior sin apartado).', personnel: ['Carlos'], sections: [], photos: [] }] },
  { id: 44, kind: 'DIARIO', name: 'Reporte diario', client: alpasa, entries: [{ id: 504, date: dia(8), body: '', personnel: ['Carlos', 'Brayan'], sections: [{ system: 'VIDEOVIGILANCIA', body: 'Mantenimiento a tres cámaras del área de carga y revisión del molinete de la garita 1, con limpieza de domos, ajuste de enfoque, revisión de la grabación en el NVR y verificación de los accesos de la garita principal.' }, { system: 'ALARMAS', body: 'Prueba de botones de pánico y reemplazo de una sirena.' }], photos: [] }] },
  { id: 45, kind: 'DIARIO', name: 'Reporte diario', client: alpasa, entries: [{ id: 505, date: dia(15), body: '', personnel: ['Brayan'], sections: [{ system: 'VIDEOVIGILANCIA', body: 'Ordenamiento de cableado en rack y revisión del firewall.' }, { system: 'HIGROMETROS', body: 'Revisión de lecturas en el panel de higrómetros.' }], photos: [] }] },
];
const proyecto = {
  id: 31, kind: 'PROYECTO', name: 'Instalación de cámaras en bodega AP2', client: alpasa, quotation: { number: 'SO01090' }, status: 'TERMINADO',
  finalSummary: 'Se instalaron 6 cámaras IP y un grabador en la bodega AP2, con cableado nuevo y pruebas de grabación.',
  entries: [
    { id: 601, date: dia(9), body: '', personnel: ['Carlos', 'Brayan'], sections: [{ system: 'VIDEOVIGILANCIA', body: 'Tendido de cableado y montaje de 3 cámaras.' }], photos: fotosAlpasa.slice(0, 5) },
    { id: 602, date: dia(10), body: '', personnel: ['Carlos', 'Brayan'], sections: [{ system: 'VIDEOVIGILANCIA', body: 'Montaje de 3 cámaras restantes y configuración del grabador.' }], photos: fotosAlpasa.slice(5, 12) },
  ],
};

const HOY = '2026-12-03';
const out = (nombre, buf) => { fs.writeFileSync(path.join(salida, nombre), buf); console.log('  ', nombre, `${(buf.length / 1024).toFixed(0)} KB`); };
const render = (Comp, data) => renderToBuffer(React.createElement(Comp, { data }));

console.log('Paso 1/4: diarios (puede tardar ~1 min con muchas fotos; no cierres)');
// a) Versión para GUARDAR (sin fecha de emisión) + sello del backend = lo que baja el usuario
const dGuardar = m.armarDiario({ project: diarioAlpasa, entries: diarioAlpasa.entries, photoData, issuedOn: null, firma });
const guardado = await render(m.DiarioDocument, dGuardar);
out('diario_alpasa_guardado_sin_fecha.pdf', guardado);
// b) Versión con la fecha impresa por el propio PDF (para medir y comparar con el sello)
out('diario_alpasa_referencia_fecha_impresa.pdf', await render(m.DiarioDocument, { ...dGuardar, issuedLine: m.lineaGuatemala(HOY) }));
if (sello) {
  const s = { x: m.cfg.SELLO_EMISION.x, y: m.cfg.SELLO_EMISION.y, size: m.cfg.SELLO_EMISION.size, font: m.cfg.FUENTE.sello, color: `#${m.cfg.SELLO_EMISION.color}` };
  sello.comprobarSellable(guardado, s);
  out('Diario_Alpasa_35_fotos.pdf', sello.estamparEmision(guardado, s, HOY));
}
const dOtro = m.armarDiario({ project: diarioOtro, entries: diarioOtro.entries, photoData, issuedOn: HOY, firma });
// Mismo caso que el PDF real con hoja vacía al final: cliente sin apartados, texto general y TODAS las fotos juntas.
const todasGenerales = { ...diarioOtro, entries: [{ ...diarioOtro.entries[0], photos: fotosAlpasa.map((p) => ({ ...p, system: null })) }] };
out('Diario_otro_cliente_todas_las_fotos.pdf', await render(m.DiarioDocument, m.armarDiario({ project: todasGenerales, entries: todasGenerales.entries, photoData, issuedOn: HOY, firma })));
out('Diario_otro_cliente.pdf', await render(m.DiarioDocument, dOtro));

console.log('Paso 2/4: mensuales');
out('Mensual_Alpasa_todos.pdf', await render(m.MensualDocument, m.armarMensual({ client: alpasa, projects: mes, month: '2026-12', issuedOn: '2027-01-03', firma })));
out('Mensual_Alpasa_alarmas.pdf', await render(m.MensualDocument, m.armarMensual({ client: alpasa, projects: mes, month: '2026-12', issuedOn: '2027-01-03', soloApartado: 'ALARMAS', firma })));
const otroMes = [diarioOtro, { id: 46, kind: 'SOPORTE', name: 'Soporte mensual', client: otro, entries: [{ id: 506, date: dia(20), body: 'Cambio de fuente de poder del switch principal.', personnel: ['Carlos'], sections: [], photos: [] }] }];
out('Mensual_otro_cliente.pdf', await render(m.MensualDocument, m.armarMensual({ client: otro, projects: otroMes, month: '2026-12', issuedOn: '2027-01-03', firma })));

console.log('Paso 3/4: informe de proyecto');
out('Proyecto_final.pdf', await render(m.ProyectoDocument, m.armarProyecto({ project: proyecto, variant: 'final', photoIds: fotosAlpasa.slice(0, 8).map((p) => p.id), photoData, issuedOn: HOY, firma })));

console.log('Paso 4/4: listo');
fs.unlinkSync(tmp);
fs.unlinkSync(path.resolve('node_modules/.cache-informes-entrada.js'));
