import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import BitacoraPhoto from "./BitacoraPhoto";
import BitacoraPhotoFlags from "./BitacoraPhotoFlags";
import { useAvisos } from "./plataforma/avisos";
import { preguntar } from "./plataforma/preguntar";
import { bitacoraService } from "../services/bitacora.service";
import { confirmInternalData, scanFields } from "../utils/bitacoraDetect";
import { foto } from "../utils/bitacoraMemoria";

const ENFOCABLES = "button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)";

// Visor de fotos de un día: flechas, Esc para cerrar, pie editable, etapa, apartado y quitar foto.
// soloVer: lo que se ve no está al día, no se puede cambiar nada. sinActualizar: además, porque falló; se dice y se puede reintentar.
export default function BitacoraLightbox({ photos, startIndex, soloVer = false, sinActualizar = false, onClose, onChanged, systems = [] }) {
  const { avisar, fallo } = useAvisos();
  const [index, setIndex] = useState(startIndex);
  const photo = photos[index];
  const [caption, setCaption] = useState(photo?.caption || "");
  const [busy, setBusy] = useState(false);
  const caja = useRef(null);
  // si el pie cambió en el servidor y aquí no se ha escrito nada, se ve el nuevo
  const [visto, setVisto] = useState(photo);
  if (photo && photo !== visto) {
    setVisto(photo);
    if (photo.id === visto?.id && caption.trim() === (visto.caption || "")) setCaption(photo.caption || "");
  }
  const cambiado = caption.trim() !== (photo?.caption || "");

  // el pie escrito y sin guardar no se pierde al pasar de foto o cerrar
  const seguir = async (accion) => {
    if (cambiado && !(await preguntar({ titulo: "¿Descartar el pie de foto?", contenido: "Lo que escribió no se ha guardado.", si: "Descartar", no: "Seguir editando" }))) return;
    accion();
  };
  const go = (delta) => seguir(() => {
    const next = (index + delta + photos.length) % photos.length;
    setIndex(next);
    setCaption(photos[next].caption || "");
  });

  const teclas = useRef(null);
  useEffect(() => {
    teclas.current = (e) => {
      if (e.defaultPrevented || document.querySelector(".velo")) return; // hay una pregunta encima (o esta tecla la acaba de cerrar)
      if (e.key === "Escape") { e.preventDefault(); seguir(onClose); return; }
      if (e.key === "Tab") {
        const lista = [...caja.current.querySelectorAll(ENFOCABLES)];
        const dentro = caja.current.contains(document.activeElement);
        if (!dentro || (!e.shiftKey && document.activeElement === lista.at(-1))) { e.preventDefault(); lista[0].focus(); }
        else if (e.shiftKey && document.activeElement === lista[0]) { e.preventDefault(); lista.at(-1).focus(); }
        return;
      }
      if (photos.length < 2 || /^(TEXTAREA|SELECT|INPUT)$/.test(e.target.tagName)) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
  });
  useEffect(() => {
    const previo = document.activeElement;
    const alTeclear = (e) => teclas.current(e);
    caja.current?.querySelector(".es-cerrar").focus();
    window.addEventListener("keydown", alTeclear);
    return () => { window.removeEventListener("keydown", alTeclear); if (previo?.isConnected) previo.focus({ preventScroll: true }); };
  }, []);

  if (!photo) return null;

  const hacer = async (accion, titulo, bien) => {
    setBusy(true);
    try {
      await accion();
      avisar((await onChanged()) ? bien : "Se guardó, pero no se pudo actualizar esta pantalla");
      return true;
    } catch (e) {
      console.error(e);
      fallo(titulo, e.response?.data?.error || "Revise su conexión e intente de nuevo.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const saveCaption = async () => {
    if (!cambiado || busy || soloVer) return;
    if (!(await confirmInternalData(scanFields([{ label: "Pie de foto", text: caption }]), "Guardar así"))) return;
    hacer(() => bitacoraService.updatePhoto(photo.id, { caption: caption.trim() }), "No se pudo guardar el pie de foto", "Pie de foto guardado");
  };
  const saveFlags = (patch) => hacer(() => bitacoraService.updatePhoto(photo.id, patch), "No se pudo guardar el cambio de la foto", "Foto actualizada");
  const remove = async () => {
    if (!(await preguntar({ titulo: "¿Quitar esta foto?", contenido: "Dejará de verse en la bitácora y en el informe.", si: "Sí, quitar", rojo: true }))) return;
    if (await hacer(() => bitacoraService.deletePhoto(photo.id), "No se pudo quitar la foto", "Foto quitada")) onClose();
  };

  return createPortal(
    <div className="bit-visor" ref={caja} role="dialog" aria-modal="true" aria-label="Visor de fotos">
      <figure className="sobre-marino">
        <BitacoraPhoto key={photo.id} photoId={photo.id} alt={photo.caption || `Foto ${index + 1}`} eager contain fetcher={foto} className="bit-visor-foto" />
        <button type="button" className="es-cerrar" aria-label="Cerrar visor" onClick={() => seguir(onClose)}><X aria-hidden="true" /></button>
        {photos.length > 1 && <button type="button" className="es-antes" aria-label="Foto anterior" onClick={() => go(-1)}><ChevronLeft aria-hidden="true" /></button>}
        {photos.length > 1 && <button type="button" className="es-despues" aria-label="Foto siguiente" onClick={() => go(1)}><ChevronRight aria-hidden="true" /></button>}
      </figure>
      <div className="bit-visor-datos">
        {sinActualizar && <div><p className="bit-visor-nota" role="alert">Solo lectura: no se pudo actualizar el proyecto. <button type="button" className="bit-enlace" onClick={onChanged}>Reintentar</button></p></div>}
        <div>
          <b>Foto {index + 1} de {photos.length}</b>
          <textarea className="bit-campo" rows={caption.length > 34 ? 2 : 1} placeholder="Pie de foto" aria-label="Pie de foto" maxLength={500} readOnly={soloVer} value={caption} onChange={(e) => setCaption(e.target.value.replace(/[\r\n]+/g, " "))} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); saveCaption(); } }} />
          <button type="button" className="bot bot-azul" disabled={busy || soloVer || !cambiado} onClick={saveCaption}>Guardar pie</button>
        </div>
        <div>
          <BitacoraPhotoFlags stage={photo.stage} includeInReport={photo.includeInReport !== false} system={photo.system} systems={systems} disabled={busy || soloVer} onChange={saveFlags} />
          <button type="button" className="bot es-quitar" disabled={busy || soloVer} onClick={remove}><Trash2 aria-hidden="true" />Quitar foto</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
