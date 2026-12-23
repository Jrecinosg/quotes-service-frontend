import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { warrantyService } from "../services/warranty.service";
import { supplierService } from "../services/supplier.service";
import SupplierModal from "../components/SupplierModal";
import CampoCliente from "../components/plataforma/CampoCliente";
import { useAvisos } from "../components/plataforma/avisos";
import { formatWarrantyId, toDateInputValue } from "../utils/formatters";
import { useMedia } from "../utils/useMedia";
import "./cotizacion.css";
import "./solicitudes.css";
import "./garantias.css";

const RUTA = "/app/warranties";
let serie = 0; // identifica cada equipo en pantalla: quitar uno no mezcla los campos de los demás
const equipoVacio = () => ({ clave: ++serie, supplierId: "", description: "", quantity: 1, purchaseDate: "", supplierInvoiceNumber: "", serialNumber: "" });
const porNombre = (a, b) => a.name.localeCompare(b.name, "es");

const OBLIGATORIOS = [["description", "Describa el equipo."], ["supplierId", "Elija el proveedor."], ["supplierInvoiceNumber", "Falta la factura."], ["purchaseDate", "Falta la fecha."]];

function Campo({ nombre, rotulo, opcional, error, ayuda, ...resto }) {
  return (
    <>
      <label>{rotulo}{opcional && <i> (opcional)</i>}
        <input data-campo={nombre} autoComplete="off" aria-required={opcional ? undefined : "true"} aria-invalid={error ? "true" : undefined}
          aria-describedby={`error-${nombre}${ayuda ? ` ayuda-${nombre}` : ""}`} {...resto} />
      </label>
      {ayuda && <p className="gar-ayuda" id={`ayuda-${nombre}`}>{ayuda}</p>}
      <div className="campo-error" id={`error-${nombre}`} role="alert">{error}</div>
    </>
  );
}

// Registrar o editar un proyecto: a la izquierda de quién es, a la derecha qué se compró. Cada equipo lleva su proveedor, fecha y factura.
export default function WarrantyProjectForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { avisar, fallo } = useAvisos();
  const una = useMedia("(max-width: 787px)");
  const [folio, setFolio] = useState(null);
  const [cargando, setCargando] = useState(Boolean(id));
  const [guardando, setGuardando] = useState(false);
  const [client, setClient] = useState(null);
  const [header, setHeader] = useState({ title: "", clientInvoiceNumber: "", clientInvoiceDate: "" });
  const [items, setItems] = useState(() => [equipoVacio()]);
  const [suppliers, setSuppliers] = useState([]);
  const [sinProveedores, setSinProveedores] = useState(false); // no se pudieron traer
  const [paraEquipo, setParaEquipo] = useState(null); // equipo que pidió crear el proveedor: al guardarlo queda elegido ahí
  const [errores, setErrores] = useState({});
  const [nuevo, setNuevo] = useState(null);
  const formulario = useRef(null);

  const recibirProveedores = useCallback(() => supplierService.getAll()
    .then((l) => { setSuppliers([...l].sort(porNombre)); setSinProveedores(false); })
    .catch((e) => { console.error(e); setSinProveedores(true); }), []);
  useEffect(() => { recibirProveedores(); }, [recibirProveedores]);

  useEffect(() => {
    if (!id) return undefined;
    let vivo = true;
    warrantyService.getById(id)
      .then((g) => {
        if (!vivo) return;
        setFolio(formatWarrantyId(g.correlativo));
        setClient(g.client);
        setHeader({ title: g.title || "", clientInvoiceNumber: g.clientInvoiceNumber || "", clientInvoiceDate: toDateInputValue(g.clientInvoiceDate) });
        setItems((g.items?.length ? g.items : [{}]).map((i) => ({
          ...equipoVacio(),
          supplierId: i.supplierId ? String(i.supplierId) : "",
          description: i.description || "",
          quantity: Number(i.quantity) || 1,
          purchaseDate: toDateInputValue(i.purchaseDate),
          supplierInvoiceNumber: i.supplierInvoiceNumber || "",
          serialNumber: i.serialNumber || "",
        })));
        setCargando(false);
      })
      .catch((e) => {
        if (!vivo) return;
        console.error(e);
        fallo("No se pudo abrir el proyecto", e.response?.data?.error || "Revise su conexión e intente de nuevo.");
        navigate(RUTA, { replace: true });
      });
    return () => { vivo = false; };
  }, [id, navigate, fallo]);

  // el equipo recién agregado recibe el foco
  useEffect(() => { if (nuevo) formulario.current?.querySelector(`[data-campo="${nuevo}.description"]`)?.focus(); }, [nuevo]);

  const limpiar = (k) => setErrores((e) => (e[k] ? { ...e, [k]: undefined } : e));
  const cambiarItem = (clave, campo, valor) => {
    setItems((prev) => prev.map((i) => (i.clave === clave ? { ...i, [campo]: valor } : i)));
    limpiar(`${clave}.${campo}`);
  };
  const agregar = () => { const e = equipoVacio(); setItems((prev) => [...prev, e]); setNuevo(e.clave); };
  const salir = (destino) => navigate(destino ? (una ? `${RUTA}/${destino}` : `${RUTA}?ver=${destino}`) : RUTA);

  const revisar = () => {
    const e = {};
    if (!client) e.cliente = "Elija el cliente.";
    if (!header.title.trim()) e.title = "Escriba un título.";
    items.forEach((i) => {
      OBLIGATORIOS.forEach(([k, t]) => { if (!i[k].trim()) e[`${i.clave}.${k}`] = t; });
      if (!(Number(i.quantity) >= 1)) e[`${i.clave}.quantity`] = "Mínimo 1.";
      else if (!Number.isInteger(Number(i.quantity))) e[`${i.clave}.quantity`] = "Sin decimales.";
    });
    // una fecha a medio escribir llega vacía: se avisa en vez de perderla
    formulario.current.querySelectorAll('input[type="date"]').forEach((c) => { if (c.validity.badInput) e[c.dataset.campo] = "Complete la fecha."; });
    return e;
  };

  const guardar = async (ev) => {
    ev.preventDefault();
    if (guardando) return;
    const malos = revisar();
    setErrores(malos);
    if (Object.keys(malos).length) {
      [...formulario.current.querySelectorAll("[data-campo]")].find((c) => malos[c.dataset.campo])?.focus();
      return;
    }
    const payload = {
      clientId: client.id,
      title: header.title.trim(),
      clientInvoiceNumber: header.clientInvoiceNumber.trim(),
      clientInvoiceDate: header.clientInvoiceDate,
      items: items.map((i) => ({
        supplierId: Number(i.supplierId),
        description: i.description.trim(),
        quantity: Number(i.quantity),
        purchaseDate: i.purchaseDate,
        supplierInvoiceNumber: i.supplierInvoiceNumber.trim(),
        serialNumber: i.serialNumber.trim(),
      })),
    };
    setGuardando(true);
    try {
      const guardado = id ? await warrantyService.update(id, payload) : await warrantyService.create(payload);
      avisar(id ? "Cambios guardados" : `${formatWarrantyId(guardado.correlativo)} registrada`);
      salir(id || guardado.id);
    } catch (error) {
      console.error(error);
      setGuardando(false);
      fallo("No se pudo guardar el proyecto", `Lo escrito sigue aquí. ${error.response?.data?.error || "Revise su conexión e intente de nuevo."}`);
    }
  };

  // Enter en un campo no envía el proyecto a medias. Las ventanas de cliente y proveedor quedan fuera: ahí Enter sí guarda la ficha.
  const alTeclear = (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT" && e.currentTarget.contains(e.target)) e.preventDefault(); };

  const proveedorCreado = (p) => {
    setSuppliers((prev) => [...prev.filter((x) => x.id !== p.id), p].sort(porNombre));
    cambiarItem(paraEquipo, "supplierId", String(p.id));
  };

  const dato = (k) => ({ nombre: k, value: header[k], error: errores[k], onChange: (e) => { setHeader({ ...header, [k]: e.target.value }); limpiar(k); } });
  const botones = (
    <div className="gar-botones">
      <button type="button" className="bot bot-linea" disabled={guardando} onClick={() => salir(id)}>Cancelar</button>
      <button type="submit" className="bot bot-azul" disabled={guardando}>{guardando ? "Guardando..." : id ? "Guardar cambios" : "Registrar garantía"}</button>
    </div>
  );

  return (
    <div className={`pantalla soli gar gar-forma ${una ? "es-una" : ""}`}>
      <header className="soli-cab entra"><h1 className="tit">{id ? `Editar ${folio || "proyecto"}` : "Nuevo proyecto"}</h1></header>
      {cargando ? (
        <div className="soli-zonas" aria-busy="true" aria-label="Cargando proyecto">
          <div className="gar-proyecto">{[1, 2, 3].map((k) => <i key={k} className="hueso" style={{ height: 56 }} />)}</div>
          <div className="soli-ficha"><header><i className="hueso" style={{ width: "46%", height: 26 }} /></header><div className="gar-equipo"><i className="hueso" style={{ height: 48 }} /></div></div>
        </div>
      ) : (
        <form ref={formulario} className="soli-zonas" noValidate onSubmit={guardar} onKeyDown={alTeclear}>
          <section className="gar-proyecto entra" style={{ "--i": 1 }} aria-label="Datos del proyecto">
            <CampoCliente cliente={client} error={errores.cliente} onElegir={(c) => { setClient(c); limpiar("cliente"); }} />
            <div><Campo {...dato("title")} rotulo="Título del proyecto" placeholder="Ej. Instalación CCTV bodega 2" /></div>
            <div><Campo {...dato("clientInvoiceNumber")} rotulo="Factura al cliente" opcional ayuda="Puede completarla después" /></div>
            <div><Campo {...dato("clientInvoiceDate")} rotulo="Fecha de esa factura" type="date" opcional /></div>
            {!una && botones}
          </section>
          <section className="soli-ficha entra" style={{ "--i": 2 }} aria-label="Equipos comprados">
            <header>
              <h2 className="tit">Equipos comprados</h2>
              <p>Cada equipo lleva su proveedor, su fecha de compra y su factura.</p>
            </header>
            {items.map((item, n) => {
              const campo = (k) => ({ nombre: `${item.clave}.${k}`, value: item[k], error: errores[`${item.clave}.${k}`], onChange: (e) => cambiarItem(item.clave, k, e.target.value) });
              const prov = campo("supplierId");
              return (
                <div key={item.clave} className={`gar-equipo ${item.clave === nuevo ? "es-nuevo" : ""}`}>
                  <header>
                    <h3 className="tit">Equipo {n + 1}</h3>
                    {items.length > 1 && <button type="button" className="bot-ic es-rojo" aria-label={`Quitar equipo ${n + 1}`} title="Quitar este equipo" onClick={() => setItems((prev) => prev.filter((i) => i.clave !== item.clave))}><Trash2 aria-hidden="true" /></button>}
                  </header>
                  <div className="gar-campos">
                    <div className="es-todo"><Campo {...campo("description")} rotulo="Descripción" placeholder="Ej. Cámara IP domo 4 MP" /></div>
                    <div className="es-proveedor">
                      <div className="gar-sobre">
                        <label htmlFor={`prov-${item.clave}`}>Proveedor</label>
                        <button type="button" className="soli-enlace" onClick={() => setParaEquipo(item.clave)}>Nuevo proveedor</button>
                      </div>
                      <span className="gar-elige">
                        <select id={`prov-${item.clave}`} data-campo={prov.nombre} value={prov.value} onChange={prov.onChange} aria-required="true" aria-invalid={prov.error ? "true" : undefined} aria-describedby={`error-${prov.nombre}`}>
                          <option value="">Elija un proveedor</option>
                          {suppliers.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                        <ChevronDown aria-hidden="true" />
                      </span>
                      <div className="campo-error" id={`error-${prov.nombre}`} role="alert">
                        {sinProveedores ? <>No se pudieron cargar los proveedores. <button type="button" className="soli-enlace" onClick={recibirProveedores}>Reintentar</button></> : prov.error}
                      </div>
                    </div>
                    <div className="es-cantidad"><Campo {...campo("quantity")} rotulo="Cant." aria-label="Cantidad" type="number" min="1" /></div>
                    <div className="es-factura"><Campo {...campo("supplierInvoiceNumber")} rotulo="Factura" placeholder="Del proveedor" /></div>
                    <div><Campo {...campo("purchaseDate")} rotulo="Comprado el" type="date" /></div>
                    <div><Campo {...campo("serialNumber")} rotulo="Serie" opcional /></div>
                  </div>
                </div>
              );
            })}
            <button type="button" className="bot bot-suave gar-agrega" onClick={agregar}><Plus aria-hidden="true" />Agregar equipo</button>
          </section>
          {una && botones}
        </form>
      )}
      {/* fuera del formulario: su Enter y su envío no le llegan al proyecto */}
      <SupplierModal isOpen={paraEquipo !== null} onClose={() => setParaEquipo(null)} onSuccess={proveedorCreado} />
    </div>
  );
}
