import { Link } from "react-router-dom";
import { Pencil, Trash2 } from "lucide-react";
import Marca from "../plataforma/Marca";
import { formatWarrantyId } from "../../utils/formatters";
import { compras, equiposDe } from "../../utils/garantias";
import { fechaCorta, plural } from "../../utils/vigencia";

const llamar = (telefono) => `tel:${telefono.replace(/[^\d+]/g, "")}`;
const siLargo = (texto, tope) => (String(texto).length > tope ? "es-extenso" : "");

// Hoja con la factura del proveedor y, a su lado, lo que esa factura ampara. children: a quién o en qué proyecto.
function Compra({ compra, busca, children }) {
  const { supplierInvoiceNumber: numero, purchaseDate } = compra.primero;
  return (
    <section className="gar-compra">
      <div className="gar-hoja">
        <span>Factura</span>
        <b className={`tit ${siLargo(numero, 11)}`}><Marca texto={numero} busca={busca} numero /></b>
        <span>{fechaCorta(purchaseDate)}</span>
      </div>
      <div className="gar-ampara">
        <header>{children}</header>
        <ul>
          {compra.equipos.map((e) => (
            <li key={e.id}>
              <b className="tit" aria-label={`Cantidad ${e.quantity}`}>{e.quantity}</b>
              <p><Marca texto={e.description} busca={busca} /><small>{e.serialNumber ? <>Serie <Marca texto={e.serialNumber} busca={busca} numero /></> : "Sin serie"}</small></p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Acciones({ titulo, nota, onEliminar, ...editar }) {
  const Editar = editar.to ? Link : "button";
  return (
    <div className="gar-acciones">
      <div><h3 className="tit">{titulo}</h3>{nota && <p>{nota}</p>}</div>
      <Editar className="bot bot-suave" aria-label="Editar" title="Editar" {...editar}><Pencil aria-hidden="true" /><span>Editar</span></Editar>
      <button type="button" className="bot-ic es-rojo" aria-label="Eliminar" title="Eliminar" onClick={onEliminar}><Trash2 aria-hidden="true" /></button>
    </div>
  );
}

// Un proyecto de garantía: a la derecha de la lista, o solo en su página (pagina). aProveedor(id): a dónde lleva el nombre del proveedor.
export function FichaGarantia({ g, busca = "", pagina = false, aProveedor, onEliminar }) {
  const equipos = g.items || [];
  const lista = compras(equipos, busca);
  const cuantas = plural(lista.length, "factura", "facturas");
  const Titulo = pagina ? "h1" : "h2";
  const facturado = Boolean(g.clientInvoiceNumber);
  return (
    <article className="soli-ficha" aria-label={`Garantía ${formatWarrantyId(g.correlativo)}`}>
      <header>
        <p>
          <span>{g.client?.name || "Sin cliente"}{g.client?.taxId && <> <i className="gar-nit">NIT {g.client.taxId}</i></>}</span>
          <span className="junto">{formatWarrantyId(g.correlativo)}</span>
        </p>
        <Titulo className={`tit ${g.title.length > 70 ? "es-extenso" : ""}`}><Marca texto={g.title} busca={busca} /></Titulo>
      </header>
      <ol className="soli-cinta" style={{ "--columnas": facturado ? "minmax(0, 1fr) minmax(0, 1.75fr)" : "minmax(0, 1fr) minmax(0, 1fr)" }} aria-label="Facturas del proyecto">
        {facturado ? (
          <>
            <li className="es-pasada"><span>Comprado</span><small>{cuantas}</small></li>
            <li className="es-actual" aria-current="step">
              <span>Facturado{g.clientInvoiceDate && ` el ${fechaCorta(g.clientInvoiceDate)}`}</span>
              <b className={`tit ${siLargo(g.clientInvoiceNumber, 13)}`}><Marca texto={g.clientInvoiceNumber} busca={busca} numero /></b>
            </li>
          </>
        ) : (
          <>
            <li className="es-actual soli-PENDING" aria-current="step"><span>Comprado</span><b className="tit">{cuantas}</b></li>
            <li><span>Factura al cliente</span><small>Sin facturar aún</small></li>
          </>
        )}
      </ol>
      <Acciones titulo={plural(equipos.length, "equipo", "equipos")} to={`/app/warranties/edit/${g.id}`} onEliminar={() => onEliminar(g)}
        nota={<>Registró {g.createdBy?.name || g.createdBy?.email || "—"}, <span className="junto">{fechaCorta(g.createdAt)}</span></>} />
      <div className="gar-compras">
        {lista.length === 0 && <p>Este proyecto no tiene equipos registrados.</p>}
        {lista.map((c) => {
          const { supplier: p, supplierId } = c.primero;
          return (
            <Compra key={c.clave} compra={c} busca={busca}>
              {p ? <Link to={aProveedor(supplierId)} title="Ver proveedor"><Marca texto={p.name} busca={busca} /></Link> : <span>Sin proveedor</span>}
              {p?.phone && <a className={`gar-llamar ${siLargo(p.phone, 14)}`} href={llamar(p.phone)} aria-label={`Llamar a ${p.name}, ${p.phone}`}>{p.phone}</a>}
            </Compra>
          );
        })}
      </div>
    </article>
  );
}

// Un proveedor: a quién llamar y todo lo que se le ha comprado. aGarantia(id): a dónde lleva el título del proyecto.
// garantias: null si no cargaron; se dice y se ofrece reintentar en vez de mostrar que no tiene equipos.
export function FichaProveedor({ p, garantias, busca = "", aGarantia, onEditar, onEliminar, cargando, onReintentar }) {
  const equipos = garantias ? equiposDe(p, garantias) : [];
  const agregar = (campo, que) => <button type="button" className="soli-enlace" onClick={() => onEditar(p, campo)}>Agregar {que}</button>;
  return (
    <article className="soli-ficha" aria-label={`Proveedor ${p.name}`}>
      <header>
        <p><span>{p.taxId ? <>NIT <Marca texto={p.taxId} busca={busca} numero /></> : agregar("taxId", "NIT")}</span></p>
        <h2 className={`tit ${p.name.length > 70 ? "es-extenso" : ""}`}><Marca texto={p.name} busca={busca} /></h2>
      </header>
      <div className="gar-contacto">
        <div>
          <p>{p.contactName ? <Marca texto={p.contactName} busca={busca} /> : "Sin persona de contacto"}</p>
          {p.phone ? <a className={`tit ${siLargo(p.phone, 14)}`} href={llamar(p.phone)}><Marca texto={p.phone} busca={busca} numero /></a> : agregar("phone", "teléfono")}
        </div>
        <div>
          <p>Correo</p>
          {p.email ? <a href={`mailto:${p.email}`}><Marca texto={p.email} busca={busca} /></a> : agregar("email", "correo")}
        </div>
      </div>
      <Acciones titulo={!garantias ? "Equipos comprados" : equipos.length ? plural(equipos.length, "equipo comprado", "equipos comprados") : "Sin equipos"} type="button" onClick={() => onEditar(p)} onEliminar={() => onEliminar(p)} />
      <div className="gar-compras">
        {!garantias && <p>No se pudieron cargar. <button type="button" className="soli-enlace" disabled={cargando} onClick={onReintentar}>{cargando ? "Cargando..." : "Reintentar"}</button></p>}
        {garantias && equipos.length === 0 && <p>Aparecerán aquí cuando lo elija en un proyecto.</p>}
        {compras(equipos, busca).map((c) => {
          const { garantia: g } = c.primero;
          return (
            <Compra key={c.clave} compra={c} busca={busca}>
              <Link to={aGarantia(g.id)} title="Ver proyecto">{g.title}</Link>
              <span className="junto">{formatWarrantyId(g.correlativo)}</span>
            </Compra>
          );
        })}
      </div>
    </article>
  );
}
