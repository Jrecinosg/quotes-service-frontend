import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { clientService } from "../../services/client.service";
import { coincideNumero, sinTildes } from "../../utils/vigencia";
import ClientModal from "../ClientModal";

const MAX_VISIBLES = 40;

// Elegir el cliente por nombre o NIT, o crearlo sin salir. Misma función que ClientSearch.jsx, que sigue en Garantías hasta su rediseño.
export default function CampoCliente({ cliente, onElegir, error }) {
  const [texto, setTexto] = useState("");
  const [abierta, setAbierta] = useState(false);
  const [todos, setTodos] = useState([]);
  const [creando, setCreando] = useState(false);
  const caja = useRef(null);
  const campo = useRef(null);
  const volverAlCampo = useRef(false);

  const cargar = () => clientService.getAll().then(setTodos).catch((e) => console.error("No se pudieron cargar los clientes:", e));
  useEffect(() => { cargar(); }, []);
  useEffect(() => {
    if (!cliente && volverAlCampo.current) { volverAlCampo.current = false; campo.current?.focus(); }
  }, [cliente]);

  const busca = sinTildes(texto.trim());
  const hallados = busca ? todos.filter((c) => sinTildes(`${c.name} ${c.taxId || ""}`).includes(busca) || coincideNumero(c.taxId, busca)) : [];
  const escrito = /^[\d\s-]+k?$/i.test(texto.trim()) ? "" : texto.trim(); // un NIT no es el nombre
  const elegir = (c) => { setTexto(""); setAbierta(false); onElegir(c); };

  // flechas entre el campo y las opciones; Escape cierra la lista
  const alTeclear = (e) => {
    if (e.key === "Escape" && abierta) { setAbierta(false); campo.current?.focus(); return; }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const lista = [campo.current, ...caja.current.querySelectorAll(".uc-opciones button")];
    const i = lista.indexOf(document.activeElement);
    if (lista.length < 2 || i < 0) return;
    e.preventDefault();
    lista[(i + (e.key === "ArrowDown" ? 1 : -1) + lista.length) % lista.length].focus();
  };

  if (cliente) {
    const datos = [`NIT ${cliente.taxId || "C/F"}`, cliente.address].filter(Boolean).join(", ");
    return (
      <div className="uc-cliente">
        <span className="uc-rotulo">Cliente</span>
        <div className="uc-elegido">
          <p>{cliente.name}<small>{datos}</small></p>
          <button type="button" className="bot-ic" aria-label="Cambiar cliente" title="Cambiar cliente" onClick={() => { volverAlCampo.current = true; onElegir(null); }}>
            <X aria-hidden="true" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="uc-cliente" ref={caja} onKeyDown={alTeclear} onBlur={(e) => { if (!creando && !caja.current?.contains(e.relatedTarget)) setAbierta(false); }}>
      <label className="uc-campo">
        Cliente
        <input ref={campo} data-campo="cliente" placeholder="Nombre o NIT" autoComplete="off" value={texto} aria-invalid={error ? "true" : undefined} aria-describedby="error-cliente"
          onChange={(e) => { setTexto(e.target.value); setAbierta(true); }} onFocus={() => setAbierta(true)} />
      </label>
      {abierta && busca && (
        <div className="uc-opciones" onMouseDown={(e) => e.preventDefault() /* el campo conserva el foco y la lista no se cierra antes del clic */}>
          {hallados.slice(0, MAX_VISIBLES).map((c) => (
            <button key={c.id} type="button" onClick={() => elegir(c)}>{c.name}<small>NIT {c.taxId || "C/F"}</small></button>
          ))}
          {hallados.length > MAX_VISIBLES && <small className="uc-hay-mas">Hay {hallados.length - MAX_VISIBLES} más: siga escribiendo.</small>}
          <button type="button" className="uc-crear" onClick={() => setCreando(true)}>Crear nuevo cliente</button>
        </div>
      )}
      <div className="campo-error" id="error-cliente" role="alert">{error}</div>
      <ClientModal isOpen={creando} nombreInicial={escrito} foco={escrito ? "taxId" : "name"} onClose={() => setCreando(false)} onSuccess={(nuevo) => { cargar(); setCreando(false); if (nuevo) elegir(nuevo); }} />
    </div>
  );
}
