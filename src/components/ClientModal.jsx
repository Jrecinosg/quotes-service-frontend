import { useRef, useState } from "react";
import { Save, Trash2, Upload } from "lucide-react";
import { clientService } from "../services/client.service";
import { olvidarLogos } from "../utils/bitacoraMemoria";
import { sinTildes } from "../utils/vigencia";
import { useAvisos } from "./plataforma/avisos";
import Ventana from "./plataforma/Ventana";
import logoGrupo from "../assets/logo-transparente.webp";
import "./ficha-cliente.css";

const MAX_LOGO_BYTES = 1.5 * 1024 * 1024; // holgado dentro del límite del servidor
const TIPOS_LOGO = ["image/png", "image/jpeg", "image/webp"]; // los que acepta el servidor (SVG no)
const ANCHO_NITIDO = 600;
const CAMPOS = ["name", "taxId", "contactName", "phone", "email", "address"];

const leerImagen = (archivo) => new Promise((resolver, rechazar) => {
  const lector = new FileReader();
  lector.onerror = rechazar;
  lector.onload = () => {
    const img = new Image();
    img.onerror = rechazar;
    img.onload = () => resolver({ datos: lector.result, ancho: img.naturalWidth });
    img.src = lector.result;
  };
  lector.readAsDataURL(archivo);
});

function Campo({ nombre, rotulo, opcional = true, ancho, error, accion, foco, ...resto }) {
  return (
    <div className={ancho ? "es-todo" : undefined}>
      <label>{rotulo}{opcional && <span> (opcional)</span>}
        <input name={nombre} autoComplete="off" required={!opcional} data-foco={foco === nombre ? "" : undefined}
          aria-invalid={error ? "true" : undefined} aria-describedby={`ficha-error-${nombre}`} {...resto} />
      </label>
      <div className="campo-error" id={`ficha-error-${nombre}`} role="alert">{error}{error && accion}</div>
    </div>
  );
}

function Logo({ logo, nombre, onCambiar, aviso, setAviso }) {
  const [encima, setEncima] = useState(false);
  const archivo = useRef(null);
  const recibir = async (f) => {
    if (!f) return;
    if (!TIPOS_LOGO.includes(f.type)) return setAviso("Ese archivo no sirve como logo. Use PNG, JPG o WEBP.");
    if (f.size > MAX_LOGO_BYTES) return setAviso(`Pesa ${(f.size / 1048576).toFixed(1)} MB. El límite es 1.5 MB.`);
    try {
      const { datos, ancho } = await leerImagen(f);
      onCambiar(datos);
      setAviso(ancho < ANCHO_NITIDO ? `Mide ${ancho} px de ancho: puede verse borroso. Pida al cliente uno más grande.` : "");
    } catch {
      setAviso("No se pudo leer esa imagen.");
    }
  };
  return (
    <div className="ficha-logo sobre-marino">
      <h3>Logo del cliente</h3>
      <p>PNG, JPG o WEBP, desde 600 px de ancho. Hasta 1.5 MB.</p>
      <label className={`ficha-placa ${logo ? "" : "es-vacia"} ${encima ? "es-encima" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setEncima(true); }} onDragLeave={() => setEncima(false)}
        onDrop={(e) => { e.preventDefault(); setEncima(false); recibir(e.dataTransfer.files[0]); }}>
        {logo ? <img src={logo} alt={`Logo de ${nombre || "este cliente"}`} /> : <b><Upload aria-hidden="true" />Elegir o arrastrar el logo</b>}
        <input ref={archivo} type="file" accept={TIPOS_LOGO.join(",")} aria-label="Subir logo"
          onChange={(e) => { recibir(e.target.files[0]); e.target.value = ""; /* permite elegir otra vez el mismo archivo */ }} />
      </label>
      {aviso && <div className="ficha-aviso" role="status">{aviso}</div>}
      {logo && (
        <div className="ficha-logo-acciones">
          <button type="button" className="bot" onClick={() => archivo.current.click()}><Upload aria-hidden="true" />Cambiar</button>
          <button type="button" className="bot" onClick={() => { onCambiar(""); setAviso(""); archivo.current.focus(); }}><Trash2 aria-hidden="true" />Quitar</button>
        </div>
      )}
      <div className="ficha-portal">
        <b>Así lo verá al entrar a su portal</b>
        <div>
          <img src={logoGrupo} alt="Grupo AC" width="708" height="502" />
          <span>{logo ? <img src={logo} alt="" /> : nombre.trim() || "Su logo aquí"}</span>
        </div>
      </div>
    </div>
  );
}

function Ficha({ onClose, clientToEdit, onSuccess, foco, nombreInicial, clientes, onAbrir }) {
  const { avisar } = useAvisos();
  const logoInicial = clientToEdit?.logoBase64 || "";
  const [datos, setDatos] = useState(() => Object.fromEntries(CAMPOS.map((k) => [k, clientToEdit?.[k] || (k === "name" && nombreInicial) || ""])));
  const [logo, setLogo] = useState(logoInicial);
  const [avisoLogo, setAvisoLogo] = useState("");
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const formulario = useRef(null);

  const mostrar = (nuevos) => {
    setErrores(nuevos);
    const primero = CAMPOS.find((k) => nuevos[k]);
    if (primero) formulario.current.elements[primero].focus();
  };

  const guardar = async (e) => {
    e.preventDefault();
    e.stopPropagation(); // la ventana puede estar abierta desde otro formulario (garantías, cotización): React le haría llegar este envío
    if (guardando) return;
    const limpio = Object.fromEntries(CAMPOS.map((k) => [k, datos[k].trim()]));
    const malos = {};
    if (!limpio.name) malos.name = "Escriba el nombre del cliente.";
    if (!limpio.taxId) malos.taxId = "Escriba el NIT, o C/F si no tiene.";
    if (limpio.email && !/^\S+@\S+\.\S+$/.test(limpio.email)) malos.email = "Revise el correo: le falta algo.";
    mostrar(malos);
    if (Object.keys(malos).length) return;

    // El logo solo viaja si cambió: pesa, y uno antiguo en SVG (que el servidor ya no acepta) impediría guardar los demás datos.
    const cuerpo = !clientToEdit || logo !== logoInicial ? { ...limpio, logoBase64: logo } : limpio;
    setGuardando(true);
    try {
      const guardado = clientToEdit ? await clientService.update(clientToEdit.id, cuerpo) : await clientService.create(cuerpo);
      olvidarLogos();
      avisar(clientToEdit ? "Cambios guardados" : "Cliente guardado");
      onSuccess(guardado);
      onClose();
    } catch (error) {
      console.error(error);
      setGuardando(false);
      const mensaje = error.response?.data?.error;
      if (/\bNIT\b/.test(mensaje)) {
        const nit = sinTildes(limpio.taxId);
        mostrar({ taxId: mensaje, dueno: clientes?.find((c) => c.id !== clientToEdit?.id && sinTildes(c.taxId).trim() === nit) });
      } else if (/logo/i.test(mensaje)) setAvisoLogo(mensaje);
      else mostrar({ general: `No se pudo guardar. ${mensaje || "Revise su conexión e intente de nuevo; lo escrito sigue aquí."}` });
    }
  };

  const campo = (nombre) => ({ nombre, foco: foco || "name", value: datos[nombre], error: errores[nombre], onChange: (e) => setDatos({ ...datos, [nombre]: e.target.value }) });
  const { dueno } = errores;
  return (
    <Ventana titulo={clientToEdit ? "Editar ficha" : "Nuevo cliente"} className="ficha-cliente" onCerrar={() => { if (!guardando) onClose(); }}>
      <form ref={formulario} onSubmit={guardar} noValidate>
        <div className="ficha-campos">
          <Campo {...campo("name")} rotulo="Nombre o razón social" opcional={false} ancho />
          <Campo {...campo("taxId")} rotulo="NIT" opcional={false} placeholder="C/F si no tiene"
            accion={dueno && onAbrir && <> <button type="button" onClick={() => { onClose(); onAbrir(dueno.id); }}>Abrir su ficha</button></>} />
          <Campo {...campo("contactName")} rotulo="Persona de contacto" />
          <Campo {...campo("phone")} rotulo="Teléfono" type="tel" />
          <Campo {...campo("email")} rotulo="Correo" type="email" />
          <Campo {...campo("address")} rotulo="Dirección" ancho />
        </div>
        <Logo logo={logo} nombre={datos.name} onCambiar={setLogo} aviso={avisoLogo} setAviso={setAvisoLogo} />
        <div className="ventana-pie">
          <div className="campo-error" role="alert">{errores.general}</div>
          <button type="button" className="bot bot-linea" disabled={guardando} onClick={onClose}>Cancelar</button>
          <button type="submit" className="bot bot-azul" disabled={guardando}>
            <Save aria-hidden="true" />{guardando ? "Guardando..." : clientToEdit ? "Guardar cambios" : "Guardar cliente"}
          </button>
        </div>
      </form>
    </Ventana>
  );
}

// Crear o editar un cliente. Se abre desde Clientes y desde los buscadores de cliente (CampoCliente).
// foco: campo donde empieza. nombreInicial: lo escrito en el buscador. clientes y onAbrir: ofrecen ir a la ficha que ya tiene ese NIT.
export default function ClientModal({ isOpen, ...resto }) {
  return isOpen ? <Ficha {...resto} /> : null;
}
