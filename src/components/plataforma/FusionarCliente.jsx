import { useEffect, useRef, useState } from "react";
import { sinTildes } from "../../utils/vigencia";
import Ventana from "./Ventana";

const QUE_SE_PIERDE = [["phone", "teléfono"], ["email", "correo"], ["contactName", "contacto"], ["address", "dirección"], ["logoBase64", "logo"]];

const palabras = (nombre) => sinTildes(nombre).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((p) => p.length > 3);
const nit = (c) => sinTildes(c.taxId).trim();
const parecido = (a, b) => {
  if (nit(a) && nit(a) !== "c/f" && nit(a) === nit(b)) return "Mismo NIT";
  if (a.phone && a.phone === b.phone) return "Mismo teléfono";
  const suyas = palabras(b.name);
  return palabras(a.name).filter((p) => suyas.includes(p)).length > 1 ? "Nombre parecido" : "";
};

// Une una ficha repetida con la que se conserva: antes de confirmar se ve cuál se borra, cuál queda y qué dato se perdería.
export default function FusionarCliente({ cliente, clientes, onFusionar, onCerrar }) {
  const [texto, setTexto] = useState("");
  const [destino, setDestino] = useState(null);
  const [fusionando, setFusionando] = useState(false);
  const resumen = useRef(null);
  useEffect(() => { if (destino) resumen.current.scrollIntoView({ block: "nearest" }); }, [destino]);

  const busca = sinTildes(texto.trim());
  const opciones = clientes.filter((c) => c.id !== cliente.id && sinTildes(`${c.name} ${c.taxId || ""}`).includes(busca))
    .map((c) => ({ c, pista: parecido(cliente, c) })).sort((a, b) => !!b.pista - !!a.pista);
  const pierde = destino ? QUE_SE_PIERDE.filter(([k]) => cliente[k] && !destino[k]).map(([, t]) => t) : [];

  const fusionar = async () => {
    setFusionando(true);
    try { await onFusionar(destino); } finally { setFusionando(false); }
  };

  return (
    <Ventana titulo={`¿Con quién se une ${cliente.name}?`} className="cli-fusion" onCerrar={() => { if (!fusionando) onCerrar(); }}>
      <p>Elija la ficha que se conserva.</p>
      <input type="search" data-foco value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre o NIT" aria-label="Buscar la ficha que se conserva" autoComplete="off" />
      <ul>
        {opciones.map(({ c, pista }) => (
          <li key={c.id}>
            <label>
              <input type="radio" name="destino" checked={destino?.id === c.id} disabled={fusionando} onChange={() => setDestino(c)} />
              <span title={c.name}>{c.name}<small>{c.taxId ? `NIT ${c.taxId}` : "Sin NIT"}</small></span>
              {pista && <em>{pista}</em>}
            </label>
          </li>
        ))}
        {!opciones.length && <li className="cli-nada">Ninguna ficha coincide.</li>}
      </ul>
      {destino && (
        <div ref={resumen}>
          <div className="cli-une">
            <span><small>Se borra</small>{cliente.name}</span>
            <span><i /><i /><small>Se conserva</small>{destino.name}</span>
          </div>
          <p className="cli-consecuencia">
            Sus cotizaciones, solicitudes, garantías, bitácora y accesos al portal pasan a la ficha que se conserva.
            {pierde.length > 0 && <b> Antes copie de la ficha borrada: {pierde.join(", ")}. La otra no lo tiene y se perdería.</b>} No se puede deshacer.
          </p>
        </div>
      )}
      <div className="ventana-pie">
        <button type="button" className="bot bot-linea" disabled={fusionando} onClick={onCerrar}>Cancelar</button>
        <button type="button" className="bot bot-rojo" disabled={!destino || fusionando} onClick={fusionar}>{fusionando ? "Fusionando..." : destino ? "Fusionar y borrar la otra" : "Fusionar"}</button>
      </div>
    </Ventana>
  );
}
