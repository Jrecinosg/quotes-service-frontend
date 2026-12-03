import { useMemo, useState } from "react";
import { Download, FileText, MessageCircle, Lock } from "lucide-react";
import Swal from "sweetalert2";
import { downloadInformePdf, downloadPendientesPdf } from "../utils/bitacoraPdfExport";
import { entryDays, selectEntries, whatsappText, copyText, photoCounts, VARIANTS } from "../utils/bitacoraReport";
import { bitacoraService } from "../services/bitacora.service";
import { formatShortDate, isDaily, openPendings } from "../utils/bitacora";
import { fotosDelInforme } from "../utils/informesFormales";
import InformeFotosModal from "./InformeFotosModal";

const toast = (title, icon = "success") => Swal.fire({ toast: true, position: "bottom-end", icon, title, showConfirmButton: false, timer: 2500 });

/**
 * Descargas del proyecto: 3 variantes del informe al cliente (día, avance, final), cada una con su botón
 * "Copiar texto para WhatsApp", y la hoja de pendientes del personal. Al cliente solo viaja trabajo realizado y fotos.
 */
export default function BitacoraInformeMenu({ project }) {
  const days = useMemo(() => entryDays(project), [project]);
  const [day, setDay] = useState("");
  const [busy, setBusy] = useState(null); // null | "dia" | "avance" | "final" | "pendientes"
  const [progress, setProgress] = useState("");
  const [picker, setPicker] = useState(null); // { variant, data, photos } mientras se eligen las fotos del informe de proyecto
  const chosenDay = day || days[0] || "";
  const open = openPendings(project).length;
  const daily = isDaily(project);

  // Antes de armar un informe o un texto se vuelve a pedir el proyecto al servidor (nunca datos viejos sin avisar).
  const freshProject = async () => {
    try {
      return await bitacoraService.getProject(project.id);
    } catch {
      const r = await Swal.fire({
        icon: "warning",
        title: "No se pudo actualizar el proyecto",
        text: "Puede haber cambios nuevos (fotos, textos) que no se verían. ¿Generar con los datos que ya tenías en pantalla?",
        showCancelButton: true,
        confirmButtonText: "Usar datos de la pantalla",
        cancelButtonText: "Cancelar",
        reverseButtons: true,
        focusCancel: true,
      });
      return r.isConfirmed ? project : null;
    }
  };

  // Servidor de versión vieja: sin `includeInReport` no se puede excluir nada; se avisa antes de seguir.
  const confirmLegacyPhotos = async (data, variant) => {
    const c = photoCounts(data, { variant, day: chosenDay });
    if (c.strict || (c.included === 0 && c.excluded === 0)) return true;
    const r = await Swal.fire({
      icon: "warning",
      title: "El servidor no informa qué fotos excluir",
      text: "Se incluirían TODAS las fotos, también las que marcaste como «No incluir en el informe». Revisa antes de enviarlo al cliente.",
      showCancelButton: true,
      confirmButtonText: "Generar así",
      cancelButtonText: "Cancelar",
      reverseButtons: true,
      focusCancel: true,
    });
    return r.isConfirmed;
  };

  // Texto general o de algún apartado.
  const hasText = (variant) => selectEntries(project, { variant, day: chosenDay }).some((e) => (e.body && e.body.trim()) || (e.sections || []).some((s) => s.body && s.body.trim()));

  // Avance/final: primero se eligen las fotos (máx. 8) y luego se genera.
  const download = async (variant, photoIds = null, ready = null) => {
    setBusy(variant);
    setProgress("Actualizando datos…");
    try {
      const data = ready || await freshProject();
      if (!data) return;
      if (!ready && !(await confirmLegacyPhotos(data, variant))) return;
      if (!daily && variant !== "dia" && photoIds === null) {
        setPicker({ variant, data, photos: fotosDelInforme(data, data.entries || []) });
        return;
      }
      const res = await downloadInformePdf(data, { variant, day: chosenDay, photoIds: photoIds || [] }, ({ step, done, total }) => setProgress(total ? `${step} ${done}/${total}` : step));
      if (res.cancelled) return;
      if (res.firmaMissing) {
        await Swal.fire({ icon: "warning", title: "PDF sin la imagen de la firma", text: "La firma aún no está cargada en el servidor: el informe salió con la línea de firma vacía." });
      } else if (res.included !== undefined) {
        const photos = `${res.included} ${res.included === 1 ? "foto incluida" : "fotos incluidas"}`;
        const excl = res.strict && res.excluded ? `, ${res.excluded} ${res.excluded === 1 ? "excluida" : "excluidas"}` : "";
        toast(`Informe descargado: ${photos}${excl}`);
      } else {
        toast("Informe descargado");
      }
    } catch (err) {
      const r = await Swal.fire({ title: "No se pudo generar el PDF", text: err?.name === "PhotoDecodeError" ? err.message : "Revisa tu conexión e inténtalo de nuevo.", icon: "error", showCancelButton: true, confirmButtonText: "Reintentar", cancelButtonText: "Cerrar" });
      if (r.isConfirmed) { setBusy(null); download(variant, photoIds, ready); return; }
    } finally {
      setBusy(null);
      setProgress("");
    }
  };

  const copy = async (variant) => {
    const data = await freshProject();
    if (!data) return;
    const text = whatsappText({ project: data, variant, entries: selectEntries(data, { variant, day: chosenDay }) });
    const ok = await copyText(text);
    toast(ok ? "Texto copiado, pégalo en WhatsApp" : "No se pudo copiar el texto", ok ? "success" : "error");
  };

  const pendientes = async () => {
    setBusy("pendientes");
    try {
      const list = (project.pendings || []).map((p) => ({ ...p, project: { id: project.id, name: project.name, kind: project.kind, quotation: project.quotation } }));
      await downloadPendientesPdf({ clientName: project.client?.name, filterLabel: project.name, pendings: list });
      toast("Pendientes descargados");
    } catch {
      Swal.fire("No se pudo generar el PDF", "Inténtalo de nuevo.", "error");
    } finally {
      setBusy(null);
    }
  };

  const row = (variant, extra = null) => {
    const disabled = !!busy || !hasText(variant);
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <button type="button" className={`btn ${variant === "final" ? "btn-primary" : "btn-secondary"} px-3 py-2 text-sm flex-1 flex items-center justify-center gap-2`} onClick={() => download(variant)} disabled={disabled} aria-busy={busy === variant}
            title={!hasText(variant) ? "Agrega al menos un reporte con texto" : undefined}>
            <Download size={16} /> {daily ? "Informe del reporte" : VARIANTS[variant].label}
          </button>
          <button type="button" className="btn btn-ghost btn-icon w-11 h-11 shrink-0 border border-line" onClick={() => copy(variant)} disabled={!hasText(variant)}
            aria-label={`Copiar texto para WhatsApp (${VARIANTS[variant].label})`} title="Copiar texto para WhatsApp">
            <MessageCircle size={17} />
          </button>
        </div>
        {extra}
      </div>
    );
  };

  return (
    <section className="card p-4 w-full lg:w-[320px]" aria-label="Descargas">
      <h2 className="text-ink font-semibold text-sm">Informe al cliente (PDF)</h2>
      <p className="text-xs text-ink-muted mt-0.5 flex items-center gap-1.5"><Lock size={11} aria-hidden="true" /> Solo trabajo realizado y fotos</p>
      <div className="mt-3 space-y-3">
        {row("dia", !daily && days.length > 0 && (
          <label className="flex items-center gap-2 text-xs text-ink-2">
            Día
            <select className="field h-9 py-1 text-sm flex-1" aria-label="Día del informe" value={chosenDay} onChange={(e) => setDay(e.target.value)} disabled={!!busy}>
              {days.map((d) => <option key={d} value={d}>{formatShortDate(`${d}T12:00:00Z`)}</option>)}
            </select>
          </label>
        ))}
        {!daily && row("avance")}
        {!daily && (project.status === "TERMINADO" ? row("final") : <p className="text-xs text-ink-muted">El informe final se habilita al cerrar el proyecto.</p>)}
      </div>
      {busy && busy !== "pendientes" && <p className="text-xs text-ink-muted text-center mt-3" role="status" aria-live="polite">{progress} · no cierres la página</p>}
      {picker && (
        <InformeFotosModal
          photos={picker.photos}
          title={picker.variant === "final" ? "Fotos del informe final" : "Fotos del informe de avance"}
          onCancel={() => setPicker(null)}
          onConfirm={(ids) => { const p = picker; setPicker(null); download(p.variant, ids, p.data); }}
        />
      )}
      <div className="mt-4 pt-3 border-t border-line">
        <button type="button" className="btn btn-ghost px-3 py-2 text-sm w-full flex items-center justify-center gap-2" onClick={pendientes} disabled={open === 0 || !!busy} aria-busy={busy === "pendientes"}
          title={open === 0 ? "No hay pendientes abiertos" : undefined}>
          <FileText size={16} /> Pendientes del personal (PDF)
        </button>
      </div>
    </section>
  );
}
