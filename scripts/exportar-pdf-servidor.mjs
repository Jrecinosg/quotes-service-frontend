// Copia el DISEÑO de los informes formales al backend, para que el SERVIDOR arme los PDF del portal del cliente con la
// firma incrustada (la imagen de la firma nunca llega al navegador de un cliente).
//
// Fuente única del diseño: src/components/InformeFormalPDF.jsx + src/utils/informesFormales.js (+ config/informes.js).
// Este script los empaqueta (esbuild, ya instalado con Vite) en UN archivo que el backend carga con import():
//   <backend>/src/informes/generado/informesPdf.mjs
// No se edita a mano: si cambia el diseño, se corre de nuevo y se commitea en el backend (y se sube PDF_DISENO_VERSION
// si cambia el reporte diario guardado).
//
// Uso: node scripts/exportar-pdf-servidor.mjs [--backend ../quotes-service-backend] [--revisar]
//   --revisar: no escribe; termina con código 1 si la copia del backend no corresponde a las fuentes actuales.
import { build } from 'esbuild';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const backend = path.resolve(arg('--backend') || '../quotes-service-backend');
const revisar = process.argv.includes('--revisar');
const destino = path.join(backend, 'src', 'informes', 'generado', 'informesPdf.mjs');

const FUENTES = [
  'src/components/InformeFormalPDF.jsx', 'src/utils/informesFormales.js', 'src/config/informes.js',
  'src/utils/bitacora.js', 'src/utils/bitacoraReport.js', 'src/utils/ajusteFotos.js', 'src/utils/anchoTexto.js',
  'src/components/PdfBase.jsx', 'src/assets/cuboGrupoAC.js', 'src/assets/fuentes/OpenSans-Regular.ttf', 'src/assets/fuentes/OpenSans-SemiBold.ttf',
];
const huella = crypto.createHash('sha256');
// Saltos de linea normalizados: la huella no cambia si git los convierte (Windows/Linux).
const leer = (f) => (/\.(png|ttf)$/.test(f) ? fs.readFileSync(f) : fs.readFileSync(f, 'utf8').split(String.fromCharCode(13, 10)).join(String.fromCharCode(10)));
for (const f of FUENTES) huella.update(f).update(leer(f));
const firmaFuentes = huella.digest('hex').slice(0, 16);

console.log('Paso 1/2: empaquetando el diseño de los informes (unos segundos)');
// Entrada en memoria, resuelta desde esta carpeta: un archivo dentro de node_modules tomaría el src/ de otra copia del
// proyecto cuando node_modules es un enlace (worktree).
const entrada = [
  "export { DiarioDocument, MensualDocument, ProyectoDocument, ajustarInforme } from './src/components/InformeFormalPDF.jsx';",
  "export { armarDiario, armarMensual, armarProyecto, fotosDelInforme, fotosInformeAutomatico } from './src/utils/informesFormales.js';",
  "export { PDF_DISENO_VERSION, APARTADOS, ladoDeFoto } from './src/config/informes.js';",
].join('\n');
const r = await build({
  stdin: { contents: entrada, resolveDir: process.cwd(), loader: 'js' }, bundle: true, format: 'esm', platform: 'node', write: false, legalComments: 'none',
  loader: { '.png': 'dataurl', '.ttf': 'dataurl', '.jsx': 'jsx', '.js': 'jsx' }, external: ['@react-pdf/renderer', 'react'], logLevel: 'error',
});
const codigo = r.outputFiles[0].text;
const cabecera = [
  '// ARCHIVO GENERADO: no editar a mano. Origen: quotes-service-frontend (scripts/exportar-pdf-servidor.mjs).',
  `// Huella de las fuentes: ${firmaFuentes} (${FUENTES.join(', ')}).`,
  '// Diseño de los informes formales para que el servidor arme los PDF del portal del cliente. Sin secretos: la firma',
  '// NO está aquí (la lee el servidor de la base de datos al generar el PDF).',
  '',
].join('\n');
const salida = cabecera + codigo;

if (revisar) {
  const actual = fs.existsSync(destino) ? fs.readFileSync(destino, 'utf8') : '';
  const ok = actual.includes(`Huella de las fuentes: ${firmaFuentes} `);
  console.log(ok ? 'Paso 2/2: la copia del backend está al día' : `Paso 2/2: la copia del backend NO corresponde a las fuentes (${destino})`);
  process.exit(ok ? 0 : 1);
}
fs.mkdirSync(path.dirname(destino), { recursive: true });
fs.writeFileSync(destino, salida);
// Versión del diseño aparte (JSON): el servidor la necesita para reconocer el PDF guardado del reporte diario aunque no
// cargue el generador.
const { PDF_DISENO_VERSION } = await import(pathToFileURL(path.resolve('src/config/informes.js')).href);
fs.writeFileSync(destino.replace(/\.mjs$/, '.json'), `${JSON.stringify({ huella: firmaFuentes, pdfDisenoVersion: PDF_DISENO_VERSION }, null, 2)}\n`);
console.log(`Paso 2/2: listo -> ${destino} (${(salida.length / 1024).toFixed(0)} KB, huella ${firmaFuentes})`);
