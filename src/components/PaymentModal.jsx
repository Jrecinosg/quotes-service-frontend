import { useRef, useState } from "react";
import { quotationService } from "../services/quotation.service";
import { formatCurrency, roundCurrency } from "../utils/formatters";
import { esDecimal2, limpio, numero } from "../utils/cotizacion";
import { useAvisos } from "./plataforma/avisos";
import CampoNumero from "./plataforma/CampoNumero";
import Ventana from "./plataforma/Ventana";

const todayInputValue = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const TIPOS = [["ANTICIPO", "Anticipo"], ["FINAL", "Pago final"]];
const vacioO2 = (v) => limpio(v) === "" || esDecimal2(v);

// Qué falta o está mal. La retención va de 0 a 100 % y nunca puede ser mayor que el pago.
const revisar = (f) => ({
  amount: limpio(f.amount) === "" ? "Escriba el monto." : !esDecimal2(f.amount) || numero(f.amount) < 0.01 ? "Mayor que 0, con 2 decimales como máximo." : "",
  receivedDate: f.receivedDate ? "" : "Falta la fecha.",
  taxWithholdingPercent: !vacioO2(f.taxWithholdingPercent) || numero(f.taxWithholdingPercent) > 100 ? "De 0 a 100, con 2 decimales como máximo." : "",
  taxWithholdingAmount: !vacioO2(f.taxWithholdingAmount)
    ? "Desde 0, con 2 decimales como máximo."
    : esDecimal2(f.amount) && numero(f.taxWithholdingAmount) > numero(f.amount) ? "No puede ser mayor que el monto." : "",
});

// Se monta al abrir, así cada pago empieza en blanco.
export default function PaymentModal({ onClose, quotationId, pendiente, onSuccess }) {
  const { avisar } = useAvisos();
  const forma = useRef(null);
  const [f, setF] = useState(() => ({ type: "ANTICIPO", receivedDate: todayInputValue(), amount: "", taxWithholdingPercent: "", taxWithholdingAmount: "", notes: "" }));
  const [errores, setErrores] = useState({});
  const [fallo, setFallo] = useState("");
  const [saving, setSaving] = useState(false);

  const cambiar = (cambio) => {
    const nuevo = { ...f, ...cambio };
    setF(nuevo);
    // lo ya señalado se quita en cuanto queda bien; no se regaña mientras se escribe
    if (Object.values(errores).some(Boolean)) {
      const ahora = revisar(nuevo);
      setErrores(Object.fromEntries(Object.keys(ahora).map((k) => [k, errores[k] ? ahora[k] : ""])));
    }
  };

  // El % es solo de apoyo: calcula el monto retenido, pero se puede
  // editar el monto a mano si el % no calza exacto (redondeos, etc).
  const cambiarPorcentaje = (valor) => {
    const pct = numero(valor);
    const calcula = esDecimal2(valor) && pct > 0 && pct <= 100 && esDecimal2(f.amount) && numero(f.amount) > 0;
    cambiar({ taxWithholdingPercent: valor, taxWithholdingAmount: calcula ? String(roundCurrency(numero(f.amount) * (pct / 100))) : "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const e2 = revisar(f);
    setErrores(e2);
    const malo = Object.keys(e2).find((k) => e2[k]);
    if (malo) { forma.current.querySelector(`[name="${malo}"]`)?.focus(); return; }
    setSaving(true);
    setFallo("");
    try {
      await quotationService.addPayment(quotationId, {
        type: f.type,
        receivedDate: f.receivedDate,
        amount: numero(f.amount),
        taxWithholdingPercent: limpio(f.taxWithholdingPercent) ? numero(f.taxWithholdingPercent) : null,
        taxWithholdingAmount: limpio(f.taxWithholdingAmount) ? numero(f.taxWithholdingAmount) : null,
        notes: f.notes.trim()
      });
      avisar("Pago guardado");
      onSuccess();
      onClose();
    } catch (error) {
      setFallo(error.response?.data?.error || "No se pudo registrar el pago. Lo escrito sigue aquí: intente de nuevo.");
      setSaving(false);
    }
  };

  const atributos = (k) => ({ name: k, "aria-invalid": errores[k] ? "true" : undefined, "aria-describedby": `pago-${k}` });
  const aviso = (k) => <div className="campo-error" id={`pago-${k}`} role="alert">{errores[k]}</div>;

  return (
    <Ventana titulo="Registrar pago" ancha className="uc-pago" onCerrar={() => { if (!saving) onClose(); }}>
      <p className="uc-pago-saldo">Saldo pendiente <b className="junto">{formatCurrency(pendiente)}</b></p>
      <form ref={forma} onSubmit={handleSubmit} noValidate>
        <fieldset className="selector">
          <legend className="solo-lector">Tipo de pago</legend>
          {TIPOS.map(([id, texto]) => (
            <label key={id}><input type="radio" name="type" value={id} checked={f.type === id} onChange={() => cambiar({ type: id })} /><span>{texto}</span></label>
          ))}
        </fieldset>
        <div className="ventana-dos">
          <div>
            <label>Monto acordado<CampoNumero dinero data-foco placeholder="0.00" value={f.amount} onChange={(v) => cambiar({ amount: v })} {...atributos("amount")} /></label>
            {aviso("amount")}
          </div>
          <div>
            <label>Fecha en que se recibió<input type="date" value={f.receivedDate} onChange={(e) => cambiar({ receivedDate: e.target.value })} {...atributos("receivedDate")} /></label>
            {aviso("receivedDate")}
          </div>
        </div>
        <div className="ventana-dos">
          <div>
            <label>% retenido <span>(opcional)</span><CampoNumero placeholder="0" value={f.taxWithholdingPercent} onChange={cambiarPorcentaje} {...atributos("taxWithholdingPercent")} /></label>
            {aviso("taxWithholdingPercent")}
          </div>
          <div>
            <label>Monto retenido<CampoNumero dinero placeholder="Se calcula solo" value={f.taxWithholdingAmount} onChange={(v) => cambiar({ taxWithholdingAmount: v })} {...atributos("taxWithholdingAmount")} /></label>
            {aviso("taxWithholdingAmount")}
          </div>
        </div>
        <label>Notas <span>(opcional)</span><input name="notes" placeholder="Ej. número de depósito" autoComplete="off" value={f.notes} onChange={(e) => cambiar({ notes: e.target.value })} /></label>
        <div className="campo-error" role="alert">{fallo}</div>
        <div className="ventana-pie">
          <button type="button" className="bot bot-linea" disabled={saving} onClick={onClose}>Cancelar</button>
          <button type="submit" className="bot bot-azul" disabled={saving}>{saving ? "Guardando..." : "Guardar pago"}</button>
        </div>
      </form>
    </Ventana>
  );
}
