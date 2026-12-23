import Ventana from "./Ventana";

// Pregunta de sí o no que se puede hacer desde cualquier función (ver preguntar.js). El foco inicia en la opción que no cambia nada.
export default function Pregunta({ titulo, contenido, si, no = "Cancelar", rojo = false, onResponder }) {
  return (
    <Ventana titulo={titulo} alerta className="es-pregunta" onCerrar={() => onResponder(false)}>
      {typeof contenido === "string" ? <p>{contenido}</p> : contenido}
      <div className="ventana-pie">
        {/* para borrar, la salida es la discreta; en un aviso, la acción sugerida es volver a editar */}
        <button type="button" className={`bot ${rojo ? "bot-linea" : "bot-azul"}`} style={rojo ? undefined : { order: 2 }} data-foco onClick={() => onResponder(false)}>{no}</button>
        <button type="button" className={`bot ${rojo ? "bot-rojo" : "bot-linea"}`} onClick={() => onResponder(true)}>{si}</button>
      </div>
    </Ventana>
  );
}
