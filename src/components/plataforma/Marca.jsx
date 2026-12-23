import { coincideNumero, sinSeparadores, sinTildes } from "../../utils/vigencia";

// Resalta lo buscado dentro del texto, sin importar tildes ni mayúsculas. numero: tampoco importan los guiones.
export default function Marca({ texto, busca, numero = false }) {
    const plano = sinTildes(texto);
    let i = busca && plano.length === texto.length ? plano.indexOf(busca) : -1;
    let fin = i + busca.length;
    if (i < 0 && numero && coincideNumero(texto, busca)) {
        const lugares = [...texto].flatMap((letra, n) => (sinSeparadores(letra) ? [n] : [])); // dónde está cada cifra en el texto original
        const desde = sinSeparadores(texto).indexOf(sinSeparadores(busca));
        i = lugares[desde];
        fin = lugares[desde + sinSeparadores(busca).length - 1] + 1;
    }
    if (i < 0) return texto;
    return <>{texto.slice(0, i)}<mark>{texto.slice(i, fin)}</mark>{texto.slice(fin)}</>;
}
