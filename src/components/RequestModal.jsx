import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { requestService } from "../services/request.service";
import { clientService } from "../services/client.service";
import { MAX_TEXTO, MAX_TITULO } from "../utils/solicitudes";
import Ventana from "./plataforma/Ventana";

const porNombre = (a, b) => a.name.localeCompare(b.name, "es");

// El equipo registra una solicitud a nombre de un cliente (el portal del cliente tiene la suya: PortalSolicitudes.jsx).
// empresa: id del cliente ya elegido en la pantalla.
export default function RequestModal({ empresa = "", onClose, onSuccess }) {
  const [datos, setDatos] = useState({ clientId: String(empresa), title: "", description: "" });
  const [clientes, setClientes] = useState(null);
  const [sinClientes, setSinClientes] = useState(false);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const formulario = useRef(null);

  const cargar = () => clientService.getAll().then((l) => { setClientes([...l].sort(porNombre)); setSinClientes(false); })
    .catch((e) => { console.error(e); setSinClientes(true); });
  useEffect(() => { cargar(); }, []);

  const cerrar = () => { if (!guardando) onClose(); };
  const enviar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    const malos = {};
    if (!datos.clientId) malos.clientId = "Elija la empresa.";
    if (!datos.title.trim()) malos.title = "Escriba un título corto.";
    if (!datos.description.trim()) malos.description = "Cuente qué necesita el cliente.";
    setErrores(malos);
    const primero = Object.keys(malos)[0];
    if (primero) { formulario.current.elements[primero].focus(); return; }
    setGuardando(true);
    try {
      onSuccess(await requestService.create({ title: datos.title.trim(), description: datos.description.trim(), clientId: datos.clientId }));
    } catch (error) {
      console.error(error);
      setGuardando(false);
      setErrores({ general: `No se pudo enviar. ${error.response?.data?.error || "Revise su conexión e intente de nuevo; lo escrito sigue aquí."}` });
    }
  };

  const campo = (name) => ({
    name, value: datos[name], "aria-invalid": errores[name] ? "true" : undefined, "aria-describedby": `soli-error-${name}`,
    onChange: (e) => setDatos({ ...datos, [name]: e.target.value }),
  });
  const error = (name) => <div className="campo-error" id={`soli-error-${name}`} role="alert">{errores[name]}</div>;
  return (
    <Ventana titulo="Nueva solicitud" className="soli-ventana" onCerrar={cerrar}>
      <form ref={formulario} onSubmit={enviar} noValidate>
        <label>Empresa cliente
          <select {...campo("clientId")} data-foco={empresa ? undefined : ""}>
            <option value="">{clientes || sinClientes ? "Elija una empresa" : "Cargando empresas..."}</option>
            {clientes?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {error("clientId")}
        {sinClientes && <div className="campo-error" role="alert">No se pudieron cargar las empresas. <button type="button" className="soli-enlace" onClick={cargar}>Reintentar</button></div>}
        <label>Título
          <input {...campo("title")} data-foco={empresa ? "" : undefined} placeholder="Ej. Cámara sin señal en bodega 2" autoComplete="off" maxLength={MAX_TITULO} />
        </label>
        {error("title")}
        <label>Descripción
          <textarea {...campo("description")} placeholder="Qué pasa, dónde y desde cuándo" maxLength={MAX_TEXTO} />
        </label>
        {error("description")}
        <div className="ventana-pie">
          <div className="campo-error" role="alert">{errores.general}</div>
          <button type="button" className="bot bot-linea" disabled={guardando} onClick={cerrar}>Cancelar</button>
          <button type="submit" className="bot bot-azul" disabled={guardando}><Send aria-hidden="true" />{guardando ? "Enviando..." : "Enviar solicitud"}</button>
        </div>
      </form>
    </Ventana>
  );
}
