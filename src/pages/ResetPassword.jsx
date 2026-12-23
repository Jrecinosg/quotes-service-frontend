import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { confirmPasswordReset } from "firebase/auth";
import { auth } from "../firebase";
import MarcoCuenta from "../components/cuenta/MarcoCuenta";
import Mensaje from "../components/cuenta/Mensaje";
import Titulo from "../components/cuenta/Titulo";

const PEDIR_OTRO = "Pida uno nuevo en la pantalla de entrar, con «¿Olvidó su contraseña?».";
// Cuando ya no hay nada que escribir: [figura, título, texto]
const FINAL = {
  listo: ["abierto", "Contraseña actualizada", "Ya puede iniciar sesión con la nueva."],
  vencido: ["roto", "Este enlace ya venció", PEDIR_OTRO],
  usado: ["roto", "Este enlace ya no sirve", `Ya fue usado o no es válido. ${PEDIR_OTRO}`],
  sincodigo: ["roto", "Este enlace no es válido", PEDIR_OTRO],
};

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const oobCode = searchParams.get("oobCode");

  const [password, setPassword] = useState("");
  const [error, setError] = useState(null); // { texto, campo }: campo si lo que falla es la contraseña escrita
  const [final, setFinal] = useState(oobCode ? "" : "sincodigo");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await confirmPasswordReset(auth, oobCode, password);
      setFinal("listo");
    } catch (err) {
      console.error(err);
      if (err.code === "auth/expired-action-code") setFinal("vencido");
      else if (err.code === "auth/invalid-action-code") setFinal("usado");
      else if (err.code === "auth/weak-password") setError({ campo: true, texto: "La contraseña debe tener al menos 6 caracteres." });
      else setError({ texto: "Ocurrió un error. Intente de nuevo." });
    } finally {
      setSubmitting(false);
    }
  };

  if (final) {
    const [figura, titulo, texto] = FINAL[final];
    return (
      <MarcoCuenta figura={figura}>
        <Titulo titulo={titulo} foco={final !== "sincodigo"}>{texto}</Titulo>
        <Link to="/login" className="bot bot-naranja">Ir a iniciar sesión</Link>
      </MarcoCuenta>
    );
  }

  return (
    <MarcoCuenta figura="candado">
      <Titulo titulo="Nueva contraseña">Escriba la contraseña con la que va a entrar de ahora en adelante.</Titulo>
      {error && <Mensaje id="cue-error">{error.texto}</Mensaje>}
      <form className="cue-form" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="cue-clave">Contraseña nueva</label>
          <input id="cue-clave" type="password" required minLength={6} autoComplete="new-password" value={password} readOnly={submitting}
            aria-invalid={error?.campo ? "true" : undefined} aria-describedby={error ? "cue-error cue-minimo" : "cue-minimo"} onChange={(e) => setPassword(e.target.value)} />
          <p className="cue-ayuda" id="cue-minimo">6 caracteres como mínimo.</p>
        </div>
        <button type="submit" className="bot bot-naranja" disabled={submitting}>{submitting ? "Guardando..." : "Guardar contraseña"}</button>
      </form>
    </MarcoCuenta>
  );
}
