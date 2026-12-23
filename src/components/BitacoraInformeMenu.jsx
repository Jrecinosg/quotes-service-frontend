import { useMemo, useState } from "react";
import { MessageCircle } from "lucide-react";
import { useAvisos } from "./plataforma/avisos";
import { BotonPdf, Elegir } from "./BitacoraPiezas";
import { formatShortDate, isDaily } from "../utils/bitacora";
import { bajarInforme, proyectoAlDia } from "../utils/bitacoraDescargas";
import { copyText, entryDays, selectEntries, whatsappText } from "../utils/bitacoraReport";
import { tieneTexto } from "../utils/bitacoraVista";

const NOMBRE = { dia: "Del día", avance: "Informe de avance", final: "Informe final" };

// Informe al cliente: del día, de avance o final, cada uno con su "Copiar texto para WhatsApp". Al cliente solo viaja trabajo
// realizado y fotos. Antes de armar algo se vuelve a pedir el proyecto al servidor.
export default function BitacoraInformeMenu({ project }) {
  const avisos = useAvisos();
  const dias = useMemo(() => entryDays(project), [project]);
  const [elegido, setElegido] = useState("");
  const day = dias.includes(elegido) ? elegido : dias[0] || "";
  const diario = isDaily(project);
  const cerrado = project.status === "TERMINADO";

  const bajar = async (variant, onProgreso) => {
    const data = await proyectoAlDia(project);
    return data ? bajarInforme(data, { variant, day }, avisos, onProgreso) : false;
  };
  const copiar = async (variant) => {
    const data = await proyectoAlDia(project);
    if (!data) return;
    const bien = await copyText(whatsappText({ project: data, variant, entries: selectEntries(data, { variant, day }) }));
    if (bien) avisos.avisar("Texto copiado, péguelo en WhatsApp");
    else avisos.fallo("No se pudo copiar el texto", "El navegador no dio permiso para copiar. Intente de nuevo.");
  };

  const fila = (variant, principal) => {
    const nombre = diario ? "Informe del reporte" : NOMBRE[variant];
    const sinTexto = !tieneTexto(selectEntries(project, { variant, day }));
    const elegirDia = variant === "dia" && !diario && dias.length > 0;
    return (
      <div className={`bit-informe-fila ${elegirDia ? "con-dia" : ""}`}>
        <BotonPdf className={principal ? "bot-azul" : "bot-suave"} bajar={(f) => bajar(variant, f)} disabled={sinTexto} title={sinTexto ? "Agregue al menos un reporte con texto" : undefined}>{nombre}</BotonPdf>
        {elegirDia && <Elegir rotulo="Día del informe" valor={day} onCambiar={setElegido} opciones={dias.map((d) => [d, formatShortDate(`${d}T12:00:00Z`, false)])} />}
        <button type="button" className="bot-ic" disabled={sinTexto} aria-label={`Copiar texto para WhatsApp (${nombre})`} title="Copiar texto para WhatsApp" onClick={() => copiar(variant)}><MessageCircle aria-hidden="true" /></button>
      </div>
    );
  };
  return (
    <section className="bit-informe" aria-label="Informe al cliente">
      <div>
        <h2 className="tit">Informe al cliente</h2>
        {!diario && cerrado && fila("final", true)}
        {fila("dia", diario)}
        {!diario && fila("avance")}
        <p>Solo trabajo realizado y fotos.{!diario && !cerrado && " El final se habilita al cerrar."}</p>
      </div>
    </section>
  );
}
