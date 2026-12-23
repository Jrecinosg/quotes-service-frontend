import { useRef, useState } from "react";
import { Save } from "lucide-react";
import { supplierService } from "../services/supplier.service";
import { useAvisos } from "./plataforma/avisos";
import Ventana from "./plataforma/Ventana";

const CAMPOS = ["name", "contactName", "phone", "email", "taxId"];

function Ficha({ onClose, supplierToEdit, onSuccess, foco = "name" }) {
  const { avisar } = useAvisos();
  const [datos, setDatos] = useState(() => Object.fromEntries(CAMPOS.map((k) => [k, supplierToEdit?.[k] || ""])));
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const formulario = useRef(null);

  const guardar = async (e) => {
    e.preventDefault();
    e.stopPropagation(); // puede estar abierta desde el formulario del proyecto
    if (guardando) return;
    const limpio = Object.fromEntries(CAMPOS.map((k) => [k, datos[k].trim()]));
    const malos = {};
    if (!limpio.name) malos.name = "Escriba el nombre.";
    if (limpio.email && !/^\S+@\S+\.\S+$/.test(limpio.email)) malos.email = "Revise el correo.";
    setErrores(malos);
    const primero = CAMPOS.find((k) => malos[k]);
    if (primero) { formulario.current.elements[primero].focus(); return; }
    setGuardando(true);
    try {
      const guardado = supplierToEdit ? await supplierService.update(supplierToEdit.id, limpio) : await supplierService.create(limpio);
      avisar(supplierToEdit ? "Cambios guardados" : "Proveedor guardado");
      onSuccess(guardado);
      onClose();
    } catch (error) {
      console.error(error);
      setGuardando(false);
      setErrores({ general: `No se pudo guardar. ${error.response?.data?.error || "Revise su conexión e intente de nuevo; lo escrito sigue aquí."}` });
    }
  };

  const campo = (nombre, rotulo, resto) => (
    <div>
      <label>{rotulo}{nombre !== "name" && <span> (opcional)</span>}
        <input name={nombre} value={datos[nombre]} autoComplete="off" required={nombre === "name"} data-foco={foco === nombre ? "" : undefined}
          aria-invalid={errores[nombre] ? "true" : undefined} aria-describedby={`prov-error-${nombre}`} onChange={(e) => setDatos({ ...datos, [nombre]: e.target.value })} {...resto} />
      </label>
      <div className="campo-error" id={`prov-error-${nombre}`} role="alert">{errores[nombre]}</div>
    </div>
  );

  return (
    <Ventana titulo={supplierToEdit ? "Editar proveedor" : "Nuevo proveedor"} ancha onCerrar={() => { if (!guardando) onClose(); }}>
      <form ref={formulario} onSubmit={guardar} noValidate>
        {campo("name", "Nombre del proveedor", { placeholder: "Ej. Distribuidora Tecnológica, S.A." })}
        <div className="ventana-dos">
          {campo("contactName", "Contacto", { placeholder: "Quién ve garantías" })}
          {campo("phone", "Teléfono", { type: "tel" })}
          {campo("email", "Correo", { type: "email" })}
          {campo("taxId", "NIT")}
        </div>
        <div className="campo-error" role="alert">{errores.general}</div>
        <div className="ventana-pie">
          <button type="button" className="bot bot-linea" disabled={guardando} onClick={onClose}>Cancelar</button>
          <button type="submit" className="bot bot-azul" disabled={guardando}><Save aria-hidden="true" />{guardando ? "Guardando..." : supplierToEdit ? "Guardar cambios" : "Guardar proveedor"}</button>
        </div>
      </form>
    </Ventana>
  );
}

// Crear o editar un proveedor, desde Garantías o desde un equipo del formulario. foco: campo donde empieza.
export default function SupplierModal({ isOpen, ...resto }) {
  return isOpen ? <Ficha {...resto} /> : null;
}
