import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import BitacoraPhoto from "../BitacoraPhoto";
import { portalService } from "../../services/portal.service";

// Visor de fotos del portal del cliente: SOLO ver (sin editar pie, marcas ni quitar). Flechas y Esc.
export default function PortalLightbox({ photos, startIndex = 0, onClose }) {
  const [i, setI] = useState(startIndex);
  const foto = photos[i];

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + photos.length) % photos.length);
      if (e.key === "ArrowRight") setI((x) => (x + 1) % photos.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, photos.length]);

  if (!foto) return null;
  return createPortal(
    <div className="pt-root" style={{ minHeight: 0 }}>
      <div className="pt-lb" role="dialog" aria-modal="true" aria-label="Visor de fotos" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <button type="button" className="pt-lb-x" onClick={onClose} aria-label="Cerrar visor">✕</button>
        <div className="pt-lb-img">
          <BitacoraPhoto key={foto.id} photoId={foto.id} alt={foto.caption || "Foto del trabajo"} eager contain fetcher={portalService.getPhotoBlob} className="w-full h-full" />
        </div>
        {foto.caption ? <p>{foto.caption}</p> : null}
        {photos.length > 1 && (
          <div className="pt-lb-nav">
            <button type="button" onClick={() => setI((x) => (x - 1 + photos.length) % photos.length)} aria-label="Foto anterior">‹</button>
            <p style={{ alignSelf: "center" }}>{i + 1} de {photos.length}</p>
            <button type="button" onClick={() => setI((x) => (x + 1) % photos.length)} aria-label="Foto siguiente">›</button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
