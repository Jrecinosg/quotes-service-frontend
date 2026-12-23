import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { applyActionCode } from "firebase/auth";
import { auth } from "../firebase";
import MarcoCuenta from "../components/cuenta/MarcoCuenta";
import Titulo from "../components/cuenta/Titulo";

const UNO_NUEVO = "Inicie sesión y le enviaremos uno nuevo.";
// [figura, título, texto]
const ESTADOS = {
  verificando: ["sobre", "Verificando su correo", "Un momento, por favor."],
  listo: ["visto", "Correo verificado", "Ya puede iniciar sesión."],
  vencido: ["roto", "Este enlace ya venció", UNO_NUEVO],
  usado: ["roto", "Este enlace ya no sirve", "Ya fue usado o no es válido. Si ya verificó su correo, inicie sesión. Si no, al iniciar sesión le enviaremos uno nuevo."],
  sincodigo: ["roto", "Este enlace no es válido", UNO_NUEVO],
  error: ["sobre", "No se pudo verificar", "Ocurrió un error. Abra otra vez el enlace que le llegó por correo."],
};

// Pantalla a la que llega el enlace del correo "Verifica tu correo". El código del enlace
// se usa una sola vez, por eso se guarda en una referencia para no aplicarlo dos veces
// (el modo estricto de React ejecuta los efectos dos veces en desarrollo).
export default function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get("oobCode");
  const aplicado = useRef(false);

  const [estado, setEstado] = useState(oobCode ? "verificando" : "sincodigo");

  useEffect(() => {
    if (!oobCode || aplicado.current) return;
    aplicado.current = true;

    applyActionCode(auth, oobCode)
      .then(() => setEstado("listo"))
      .catch((err) => {
        console.error(err);
        if (err.code === "auth/expired-action-code") setEstado("vencido");
        else if (err.code === "auth/invalid-action-code") setEstado("usado");
        else setEstado("error");
      });
  }, [oobCode]);

  const [figura, titulo, texto] = ESTADOS[estado];
  const espera = estado === "verificando";
  return (
    <MarcoCuenta figura={figura} espera={espera}>
      <Titulo titulo={titulo} foco={!espera && !!oobCode}>{texto}</Titulo>
      {espera ? <i className="cue-gira" aria-hidden="true" /> : <Link to="/login" className="bot bot-naranja">Ir a iniciar sesión</Link>}
    </MarcoCuenta>
  );
}
