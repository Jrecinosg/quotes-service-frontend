import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { userService } from "../services/user.service";
import { Puerta, Secciones } from "../components/usuarios/FichaAcceso";
import { ACCESOS, ALCANCE, SECCIONES } from "../utils/accesos";
import { figuraDeNombre, montarFrente } from "../utils/cubos";
import "./solicitudes.css";
import "./garantias.css";
import "./usuarios.css";
import "./perfil.css";

const LARGO = 28; // desde aquí el nombre del gafete baja un tamaño en celular

// Las iniciales escritas con los cubos de la marca. Cambian mientras se escribe el nombre.
function Iniciales({ nombre }) {
  const lienzo = useRef(null);
  const dibujo = useRef(null);
  const clave = figuraDeNombre(nombre).join();
  useLayoutEffect(() => {
    dibujo.current = montarFrente(lienzo.current, figuraDeNombre(""));
    return () => dibujo.current.quitar();
  }, []);
  useLayoutEffect(() => { dibujo.current.figura(clave.split(",")); }, [clave]);
  return <canvas ref={lienzo} aria-hidden="true" />;
}

// Mi perfil del equipo (ADMIN y USER): solo cambia el nombre; correo y rol se leen. La cuenta CLIENT usa portal/PortalPerfil.jsx.
export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [estado, setEstado] = useState(""); // "guardando" | "guardado" | "error"

  const limpio = name.trim();
  const cambio = name !== (user?.name || "");
  const guardando = estado === "guardando";
  const rol = ACCESOS[user.role] || ACCESOS.USER;
  const { entra, noEntra } = ALCANCE[user.role] || ALCANCE.USER;
  const correo = user.email || "";
  const arroba = correo.indexOf("@");

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (guardando || !cambio || !limpio) return;
    setEstado("guardando");
    try {
      await userService.updateProfileName(limpio);
      setUser({ ...user, name: limpio });
      setName(limpio);
      setEstado("guardado");
    } catch (error) {
      console.error("Error al actualizar el perfil:", error);
      setEstado("error");
    }
  };

  const mal = cambio && !limpio ? "Escriba su nombre" : estado === "error" ? "No se pudo guardar" : "";
  const aviso = mal || (guardando ? "" : cambio ? "Sin guardar" : estado === "guardado" ? "Nombre actualizado" : "");

  return (
    <div className="pantalla soli gar usu per">
      <header className="soli-cab entra"><h1 className="tit">Mi perfil</h1></header>
      <div className="per-zonas">
        <section className="per-gafete entra" style={{ "--i": 1 }} aria-label="Gafete">
          <i className="per-ranura" aria-hidden="true" />
          <div className="per-cubos"><Iniciales nombre={name} /></div>
          <div className="per-placa">
            <i /><i /><i />
            <h2 className={`tit ${limpio.length > LARGO ? "es-extenso" : ""}`}>{limpio || "\u00a0"}</h2>
            <p>{rol}</p>
          </div>
        </section>

        <form className="soli-ficha usu-ficha entra" style={{ "--i": 2 }} noValidate aria-label="Sus datos" onSubmit={handleUpdate}>
          <header>
            <div className="usu-rotulo">
              <label htmlFor="per-nombre">Nombre completo</label>
              <span id="per-aviso" role="status" className={mal ? "es-error" : estado === "guardado" && !cambio ? "es-bien" : undefined}>{aviso}</span>
            </div>
            <div className="per-nombre">
              <input id="per-nombre" className="usu-campo" type="text" value={name} readOnly={guardando} placeholder="Su nombre" autoComplete="name" aria-required="true"
                aria-invalid={mal ? "true" : undefined} aria-describedby="per-aviso" onChange={(e) => { setName(e.target.value); setEstado(""); }} />
              <button type="submit" className="bot bot-naranja" disabled={guardando || !cambio || !limpio}>{guardando ? "Guardando..." : "Guardar cambios"}</button>
            </div>
          </header>
          <div className="per-correo">
            <p className="usu-rotulo">Correo<span>No se puede cambiar</span></p>
            <b>{correo.slice(0, arroba)}<wbr />{correo.slice(arroba)}</b>
          </div>
          <p className="usu-rotulo per-rol">Rol asignado</p>
          <div className="usu-alcance">
            <Puerta rol={user.role} />
            <div>
              <h3 className="tit">{rol}</h3>
              <p>{noEntra.length ? `Entra a ${entra.length} de las ${SECCIONES.length} secciones del sistema.` : `Entra a las ${SECCIONES.length} secciones del sistema.`}</p>
            </div>
          </div>
          <Secciones lista={entra} nombre="Entra a" />
          {noEntra.length > 0 && <div className="usu-cerrado"><h4>No entra a</h4><Secciones lista={noEntra} nombre="No entra a" /></div>}
        </form>
      </div>
    </div>
  );
}
