import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import BitacoraPhoto from "../BitacoraPhoto";
import { fotoPortal } from "../../utils/portalFotos";

// Visor de fotos del portal del cliente: SOLO ver (sin editar pie, marcas ni quitar). Flechas y Esc.
export default function PortalLightbox({ photos, startIndex = 0, onClose }) {
  const [i, setI] = useState(startIndex);
  const caja = useRef(null);
  const foto = photos[i];

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + photos.length) % photos.length);
      if (e.key === "ArrowRight") setI((x) => (x + 1) % photos.length);
      if (e.key === "Tab") { // el foco no se sale del visor
        const lista = [...caja.current.querySelectorAll("button")];
        const k = lista.indexOf(document.activeElement);
        e.preventDefault();
        lista[(k + (e.shiftKey ? -1 : 1) + lista.length) % lista.length].focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, photos.length]);

  useEffect(() => {
    const previo = document.activeElement;
    caja.current?.querySelector("button").focus();
    return () => { if (previo?.isConnected) previo.focus({ preventScroll: true }); };
  }, []);

  if (!foto) return null;
  return createPortal(
    <div ref={caja} className="pt-visor sobre-marino" role="dialog" aria-modal="true" aria-label="Visor de fotos" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button type="button" className="es-cerrar" onClick={onClose} aria-label="Cerrar visor"><X aria-hidden="true" /></button>
      <div className="pt-visor-foto">
        <BitacoraPhoto key={foto.id} photoId={foto.id} alt={foto.caption || "Foto del trabajo"} eager contain fetcher={fotoPortal} className="w-full h-full" />
      </div>
      {foto.caption ? <p>{foto.caption}</p> : null}
      {photos.length > 1 && (
        <div className="pt-visor-pasar">
          <button type="button" onClick={() => setI((x) => (x - 1 + photos.length) % photos.length)} aria-label="Foto anterior"><ChevronLeft aria-hidden="true" /></button>
          <span>{i + 1} de {photos.length}</span>
          <button type="button" onClick={() => setI((x) => (x + 1) % photos.length)} aria-label="Foto siguiente"><ChevronRight aria-hidden="true" /></button>
        </div>
      )}
    </div>,
    document.body
  );
}
