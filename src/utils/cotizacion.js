import { roundCurrency } from "./formatters";

// Reglas y cuentas de una cotización. Lo escrito se guarda tal cual, como texto: un signo menos, un decimal de más o una
// coma decimal se señalan; nunca se corrigen en silencio.
export const limpio = (v) => String(v ?? "").trim();
export const esDecimal2 = (v) => /^(\d+\.?\d{0,2}|\.\d{1,2})$/.test(limpio(v));
export const esEntero = (v) => /^\d+$/.test(limpio(v));
export const numero = (v) => Number(limpio(v)) || 0;
export const conMiles = (n) => Number(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// Al escribir se trabaja sin separador de miles; "1,450.00" pegado se acepta, "1450,50" queda como está (y se señala).
export const sinMiles = (v) => (/^\d{1,3}(,\d{3})+(\.\d*)?$/.test(limpio(v)) ? limpio(v).replaceAll(",", "") : v);

export const REGLAS = {
  quantity: { vale: (v) => esEntero(v) && numero(v) >= 1, texto: "Cantidad: un número entero, mínimo 1." },
  listPrice: { vale: (v) => limpio(v) === "" || esDecimal2(v), texto: "Precio: desde 0 y con 2 decimales como máximo. Los centavos van con punto." },
  discount: { vale: (v) => limpio(v) === "" || (esDecimal2(v) && numero(v) <= 100), texto: "Descuento: de 0 a 100, con 2 decimales como máximo. Los decimales van con punto." },
};
export const CAMPOS = Object.keys(REGLAS);
export const camposMalos = (it) => CAMPOS.filter((k) => !REGLAS[k].vale(it[k]));

let consecutivo = 0;
const clave = () => `r${(consecutivo += 1)}`;
export const renglonNuevo = () => ({ clave: clave(), quantity: "1", description: "", listPrice: "", discount: "", subtotalItem: 0 });

// Precio por unidad con el descuento aplicado (solo para mostrarlo, igual que siempre).
export const precioOferta = (it) => numero(it.listPrice) * (1 - numero(it.discount) / 100);

// Un renglón con un dato inválido no suma: el total nunca sale de algo que no se podría guardar.
export const conImporte = (it) => ({
  ...it,
  subtotalItem: camposMalos(it).length ? 0 : roundCurrency(numero(it.quantity) * precioOferta(it)),
});

// De la cotización guardada al formulario. El importe guardado se respeta hasta que ese renglón cambie.
export const renglonDe = (i) => {
  const dec = (v) => (Number(v) ? String(Number(v)) : "");
  const it = { clave: clave(), quantity: String(Number(i.quantity)), description: i.description, listPrice: dec(i.listPrice), discount: dec(i.discountPercent), subtotalItem: Number(i.subtotalItem) };
  return camposMalos(it).length ? { ...it, subtotalItem: 0 } : it;
};

export const renglonParaGuardar = (it) => ({
  quantity: numero(it.quantity),
  description: it.description,
  listPrice: numero(it.listPrice),
  discountPercent: numero(it.discount),
  subtotalItem: it.subtotalItem,
});

// El precio ya lleva IVA: el total suma los renglones YA redondeados y de ahí salen el subtotal y el IVA.
export const totalesDe = (items) => {
  const total = roundCurrency(items.reduce((acc, it) => acc + (Number(it.subtotalItem) || 0), 0));
  const subtotal = roundCurrency(total / 1.12);
  return { subtotal, tax: roundCurrency(total - subtotal), total };
};

// De un millón en adelante el monto baja un tamaño para que quepa entero.
export const claseMonto = (n) => (Math.abs(Number(n)) >= 1e6 ? " es-largo" : "");
