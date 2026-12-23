import { formatWarrantyId } from "./formatters";
import { coincideNumero, sinTildes } from "./vigencia";

// busca: texto ya sin tildes ni mayúsculas. numero: series, facturas, NIT y teléfonos se encuentran con o sin guion.
const esta = (texto, busca, numero) => Boolean(busca && texto) && (sinTildes(texto).includes(busca) || (Boolean(numero) && coincideNumero(texto, busca)));

const DEL_EQUIPO = [["serialNumber", "Serie ", true], ["supplierInvoiceNumber", "Factura de compra ", true], ["description", "", false]];

// null = no coincide; {} = coincide en algo que el renglón ya muestra; { antes, texto, numero } = dónde coincidió, para decirlo.
export const hallarGarantia = (g, busca) => {
  if (!busca || esta(g.title, busca) || esta(g.client?.name, busca) || esta(formatWarrantyId(g.correlativo), busca) || esta(g.clientInvoiceNumber, busca, true)) return {};
  for (const i of g.items || []) {
    const campo = DEL_EQUIPO.find(([k, , numero]) => esta(i[k], busca, numero));
    if (campo) return { antes: campo[1], texto: i[campo[0]], numero: campo[2] };
    if (esta(i.supplier?.name, busca)) return { antes: "Comprado a ", texto: i.supplier.name };
  }
  return null;
};

export const hallarProveedor = (p, busca) => {
  if (!busca || esta(p.name, busca) || esta(p.contactName, busca) || esta(p.phone, busca, true)) return {};
  if (esta(p.taxId, busca, true)) return { antes: "NIT ", texto: p.taxId, numero: true };
  if (esta(p.email, busca)) return { antes: "", texto: p.email };
  return null;
};

export const faltaAlgo = (p) => !p.phone || !p.email || !p.taxId;

// Equipos comprados a un proveedor, cada uno con su proyecto.
export const equiposDe = (proveedor, garantias) => garantias.flatMap((g) => (g.items || []).filter((i) => i.supplierId === proveedor.id).map((i) => ({ ...i, garantia: g })));

// Una compra = una factura del proveedor (con su fecha) y los equipos que ampara. Lo que se buscó sale primero.
export const compras = (equipos, busca) => {
  const grupos = new Map();
  equipos.forEach((i) => {
    const clave = [i.supplierId, i.supplierInvoiceNumber, i.purchaseDate, i.garantia?.id].join("|");
    if (!grupos.has(clave)) grupos.set(clave, { clave, primero: i, equipos: [] });
    grupos.get(clave).equipos.push(i);
  });
  const hallada = ({ equipos: l }) => l.some((i) => DEL_EQUIPO.some(([k, , numero]) => esta(i[k], busca, numero)) || (!i.garantia && esta(i.supplier?.name, busca)));
  return [...grupos.values()].sort((a, b) => hallada(b) - hallada(a));
};
