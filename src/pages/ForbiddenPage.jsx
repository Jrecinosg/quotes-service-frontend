import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import MarcoCuenta from "../components/cuenta/MarcoCuenta";
import Mensaje from "../components/cuenta/Mensaje";
import Titulo from "../components/cuenta/Titulo";

export default function ForbiddenPage() {
  const { user, logout } = useAuth();
  const [salida, setSalida] = useState(""); // "saliendo" | "lista" | "error"

  const handleLogout = async () => {
    setSalida("saliendo");
    try {
      await logout();
      setSalida("lista");
    } catch (err) {
      console.error(err);
      setSalida("error");
    }
  };

  // Se espera a que la sesión quede cerrada de verdad: con la sesión abierta, la pantalla de entrar regresa al sistema.
  if (salida === "lista" && !user) return <Navigate to="/login" replace />;

  return (
    <MarcoCuenta figura="alto">
      <Titulo titulo="No tiene permiso para entrar aquí">Su cuenta no puede ver esta sección. Si cree que es un error, avise al administrador del sistema.</Titulo>
      {salida === "error" && <Mensaje>No se pudo cerrar la sesión. Intente de nuevo.</Mensaje>}
      <div className="cue-botones">
        <Link to="/app" className="bot bot-naranja">Volver al inicio</Link>
        <button type="button" className="bot bot-linea" disabled={salida === "saliendo" || salida === "lista"} onClick={handleLogout}>{salida === "saliendo" || salida === "lista" ? "Cerrando sesión..." : "Cerrar sesión"}</button>
      </div>
    </MarcoCuenta>
  );
}
