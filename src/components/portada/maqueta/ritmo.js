// Cuida la fluidez: si el equipo no alcanza, baja la nitidez mientras algo se mueve y, después, los cuadros por segundo. Nunca bajo 1 punto: se vería pixelada.
// Las personas nunca se detienen: detenerlas y soltarlas después se veía como si la página se trabara.
// Nunca es para siempre: tras unos segundos estables vuelve a probar; si otra vez no alcanza, espera el doble antes del siguiente intento.
const NITIDEZ = [3, 1.5, 1.5, 1]; // tope de puntos por punto de pantalla en cada nivel
const PAUSA = [0, 0, 30, 30]; // milisegundos mínimos entre cuadros: los dos últimos niveles dibujan a 30 por segundo
const ULTIMO = NITIDEZ.length - 1, PRUEBA = 5; // segundos

export function crearRitmo(alCambiar) {
  let nivel = 0, malos = 0, bien = 0, reloj = 0;
  const paciencia = NITIDEZ.map(() => PRUEBA);
  function pasar(n) {
    if (n > nivel) paciencia[n] = Math.min(paciencia[n] * 2, 160); // si vuelve a caer aquí, tarda más en reintentar
    nivel = n; malos = bien = 0; clearTimeout(reloj);
    if (nivel === ULTIMO) reloj = setTimeout(pasar, paciencia[ULTIMO] * 500, ULTIMO - 1); // a 30 por segundo los cuadros no dicen si ya alcanza: se reintenta por tiempo
    alCambiar();
  }
  return {
    get tope() { return NITIDEZ[nivel]; },
    /** milisegundos mínimos entre cuadros. */
    get pausa() { return PAUSA[nivel]; },
    /** real: milisegundos desde el cuadro anterior. */
    medir(real) {
      if (real >= 250) return; // venía de una pausa, no de un cuadro lento
      malos = real > (PAUSA[nivel] ? 45 : 34) ? malos + 1 : Math.max(0, malos - 1);
      bien = malos ? 0 : bien + real / 1000;
      if (malos > 8 && nivel < ULTIMO) pasar(nivel + 1);
      else if (nivel && nivel < ULTIMO && bien > paciencia[nivel] / 2) pasar(nivel - 1);
    },
    quitar() { clearTimeout(reloj); },
  };
}
