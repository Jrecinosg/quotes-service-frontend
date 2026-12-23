import { useState } from "react";
import { Lock, Save, Shield } from "lucide-react";
import Franja, { LogoEmpresa } from "../../components/portal/Franja";
import { usePortal } from "../../components/portal/portalContext";
import { useAvisos } from "../../components/plataforma/avisos";
import { useAuth } from "../../context/AuthContext";
import { userService } from "../../services/user.service";
import { ACCESOS } from "../../utils/accesos";
import { iniciales } from "../../utils/bitacoraVista";

// Mi perfil de una cuenta CLIENT: solo cambia el nombre; correo y rol se leen. El equipo ve ProfilePage.jsx (App.jsx decide).
export default function PortalPerfil() {
  const { user, setUser } = useAuth();
  const { avisar, fallo } = useAvisos();
  const { logo, empresa } = usePortal();
  const [name, setName] = useState(user?.name || "");
  const [loading, setLoading] = useState(false);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await userService.updateProfileName(name);
      setUser({ ...user, name });
      avisar("Perfil actualizado. Tu nombre ha sido modificado correctamente.");
    } catch (error) {
      console.error("Error al actualizar el perfil:", error);
      fallo("Error", "No se pudo actualizar el perfil.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <section>
      <Franja titulo="Mi perfil" texto="Gestiona tu información personal en el sistema."
        lado={logo ? <LogoEmpresa logo={logo} nombre={empresa} /> : <span className="pt-cubo es-azul tit" aria-hidden="true">{iniciales(user?.name || user?.email)}</span>} />
      <form className="pt-card pt-perfil entra" onSubmit={handleUpdate}>
        <div>
          <label htmlFor="pt-nombre">Nombre Completo</label>
          <input id="pt-nombre" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoComplete="name" required />
        </div>
        <div>
          <label htmlFor="pt-correo">Correo Electrónico</label>
          <span className="pt-fijo"><input id="pt-correo" type="email" value={user?.email || ""} disabled aria-describedby="pt-correo-nota" /><Lock aria-hidden="true" /></span>
          <small id="pt-correo-nota">El correo no puede ser modificado.</small>
        </div>
        <div>
          <span className="pt-rotulo">Rol asignado</span>
          <span className="pt-chip pt-rol"><Shield aria-hidden="true" />{ACCESOS[user?.role]}</span>
        </div>
        <button type="submit" className="bot bot-naranja" disabled={loading || name === user?.name} aria-busy={loading}>
          <Save aria-hidden="true" />{loading ? "Guardando..." : "Guardar Cambios"}
        </button>
      </form>
    </section>
  );
}
