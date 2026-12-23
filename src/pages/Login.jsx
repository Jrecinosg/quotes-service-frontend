import { useState, useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import MarcoCuenta from "../components/cuenta/MarcoCuenta";
import Mensaje from "../components/cuenta/Mensaje";

export default function Login() {
  const { login, signup, loginWithGoogle, resetPassword, user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const invitedEmail = searchParams.get("email") || "";
  const [isRegistering, setIsRegistering] = useState(searchParams.get("mode") === "register");
  const [email, setEmail] = useState(invitedEmail);
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(""); // correo al que se mandó el enlace de recuperación
  const [ocupado, setOcupado] = useState(""); // "entrar" | "enlace" mientras responde el servidor

  useEffect(() => {
    if (user) {
      navigate("/app");
    }
  }, [user, navigate]);

  const handleForgotPassword = async () => {
    setError("");
    setEnviado("");
    if (!email) {
      setError("Escriba primero su correo electrónico.");
      return;
    }

    setOcupado("enlace");
    try {
      await resetPassword(email);
      setEnviado(email);
    } catch (err) {
      console.error(err);
      setError("No se pudo enviar el correo de recuperación. Intente de nuevo.");
    } finally {
      setOcupado("");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setEnviado("");
    setOcupado("entrar");

    try {
      if (isRegistering) {
        try {
          await signup(email, password, name);
        } catch (signupErr) {
          // El correo ya tiene cuenta (de una invitacion anterior, por ejemplo):
          // en vez de dejar a la persona atascada en un error, se intenta
          // entrar directo con la misma contraseña que acaba de escribir.
          if (signupErr.code === 'auth/email-already-in-use') {
            await login(email, password);
          } else {
            throw signupErr;
          }
        }
      } else {
        await login(email, password);
      }
    } catch (err) {
      console.error(err);
      if (err.code === 'auth/invalid-credential') {
        setError(isRegistering
          ? "Ya tiene una cuenta con este correo, pero la contraseña no coincide. Use «¿Olvidó su contraseña?» para restablecerla."
          : "Correo o contraseña incorrectos.");
      }
      else if (err.code === 'auth/email-already-in-use') setError("Este correo ya está registrado.");
      else if (err.code === 'auth/weak-password') setError("La contraseña debe tener al menos 6 caracteres.");
      else setError("Ocurrió un error. Intente de nuevo.");
    } finally {
      setOcupado("");
    }
  };

  const cambiarModo = () => {
    setIsRegistering(!isRegistering);
    setError("");
    setEnviado("");
  };

  return (
    <MarcoCuenta figura="ac">
      <div>
        <h1 className="tit">{isRegistering ? "Crear cuenta" : "Bienvenido de nuevo"}</h1>
        <p className="cue-texto">Plataforma Grupo AC</p>
      </div>

      {error && <Mensaje id="cue-error">{error}</Mensaje>}
      {enviado && <Mensaje bien>Enviamos un enlace de recuperación a {enviado}.</Mensaje>}

      <form className="cue-form" onSubmit={handleSubmit} aria-describedby={error ? "cue-error" : undefined}>
        {isRegistering && (
          <div>
            <label htmlFor="cue-nombre">Nombre completo</label>
            <input id="cue-nombre" type="text" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Juan Pérez" />
          </div>
        )}
        <div>
          <label htmlFor="cue-correo">Correo electrónico</label>
          <input id="cue-correo" type="email" required autoComplete="username" value={email} readOnly={!!invitedEmail} aria-describedby={invitedEmail ? "cue-invitado" : undefined}
            onChange={(e) => setEmail(e.target.value)} placeholder="ejemplo@empresa.com" />
          {invitedEmail && <p className="cue-ayuda" id="cue-invitado">Esta invitación es solo para este correo.</p>}
        </div>
        <div>
          <label htmlFor="cue-clave">Contraseña</label>
          <input id="cue-clave" type="password" required autoComplete={isRegistering ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          {/* También al registrarse, por si el correo ya tenía cuenta y la contraseña no coincide */}
          <button type="button" className="cue-enlace cue-olvido" disabled={ocupado === "enlace"} onClick={handleForgotPassword}>{ocupado === "enlace" ? "Enviando el enlace..." : "¿Olvidó su contraseña?"}</button>
        </div>
        <button type="submit" className="bot bot-naranja" disabled={ocupado === "entrar"}>
          {ocupado === "entrar" ? (isRegistering ? "Creando la cuenta..." : "Entrando...") : isRegistering ? "Registrarse" : "Iniciar sesión"}
        </button>
      </form>

      <p className="cue-o">o continúe con</p>
      <button type="button" className="bot bot-linea" onClick={loginWithGoogle}>
        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" width="20" height="20" />Google
      </button>
      <p className="cue-cambio">
        {isRegistering ? "¿Ya tiene cuenta?" : "¿No tiene cuenta?"}{" "}
        <button type="button" className="cue-enlace" onClick={cambiarModo}>{isRegistering ? "Inicie sesión" : "Regístrese aquí"}</button>
      </p>
    </MarcoCuenta>
  );
}
