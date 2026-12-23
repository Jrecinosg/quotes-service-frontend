import { useLayoutEffect, useRef, useState } from "react";
import { conMiles, esDecimal2, limpio, numero, sinMiles } from "../../utils/cotizacion";

// Número que se escribe con libertad y se lee con formato: al entrar se selecciona completo (sin miles); al salir, si es válido y
// es dinero, queda con miles y centavos. Lo inválido se queda tal como se escribió, para poder verlo y corregirlo.
export default function CampoNumero({ value, onChange, dinero = false, ...resto }) {
  const campo = useRef(null);
  const [dentro, setDentro] = useState(false);
  useLayoutEffect(() => { if (dentro) campo.current.select(); }, [dentro]);
  const formato = dinero && !dentro && limpio(value) !== "" && esDecimal2(value) ? conMiles(numero(value)) : value;
  return (
    <input
      {...resto}
      ref={campo}
      inputMode="decimal"
      autoComplete="off"
      value={formato}
      onChange={(e) => onChange(sinMiles(e.target.value))}
      onFocus={() => setDentro(true)}
      onBlur={() => setDentro(false)}
    />
  );
}
