import { ClipboardList } from "lucide-react";

// Logo de la empresa del cliente, tal cual, sobre placa blanca. Viene con la sesión; sin logo no se muestra nada.
export function LogoEmpresa({ logo, nombre }) {
  return logo ? <span className="pt-logo-empresa"><img src={logo} alt={nombre || "Logo de su empresa"} /></span> : null;
}

// Encabezado marino de cada pantalla del portal, cortado a la derecha con la arista del cubo de la marca.
// lado: lo que va en el corte (una foto o el logo); acciones: botones de la pantalla.
export default function Franja({ titulo, texto, antes, lado, acciones }) {
  return (
    <header className="pt-franja sobre-marino">
      <div className="pt-franja-t">
        {antes}
        <h1 className="tit">{titulo}</h1>
        <p>{texto}</p>
      </div>
      {acciones && <div className="pt-franja-a">{acciones}</div>}
      <div className="pt-filo"><i /><i /><div>{lado || <span className="pt-cubo es-azul" aria-hidden="true"><ClipboardList /></span>}</div></div>
    </header>
  );
}
