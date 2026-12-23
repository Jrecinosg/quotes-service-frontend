// Descargas de informes desde la pantalla del equipo: los mismos avisos en la lista y dentro del proyecto. El PDF lo arma bitacoraPdfExport.js.
import { preguntar } from "../components/plataforma/preguntar";
import { bitacoraService } from "../services/bitacora.service";
import { isDaily } from "./bitacora";
import { guardarDetalle } from "./bitacoraMemoria";
import { downloadInformePdf } from "./bitacoraPdfExport";
import { photoCounts } from "./bitacoraReport";
import { tieneTexto } from "./bitacoraVista";
import { plural } from "./vigencia";

export const SIN_MEDIR = ["Revise el PDF antes de enviarlo", "No se pudieron acomodar las hojas como siempre: salió completo, pero puede traer espacios en blanco. Descárguelo de nuevo."];
export const SIN_FIRMA = ["PDF sin la imagen de la firma", "La firma aún no está cargada en el servidor: el informe salió con la línea de firma vacía."];

/** El proyecto al día. Si no hay conexión pregunta si usar `enPantalla` (nunca datos viejos sin avisar); null = no seguir. */
export async function proyectoAlDia(enPantalla) {
  try {
    return guardarDetalle(await bitacoraService.getProject(enPantalla.id));
  } catch {
    const usar = await preguntar({
      titulo: "No se pudo actualizar el proyecto",
      contenido: "Puede haber cambios nuevos (fotos, textos) que no se verían. ¿Generar con los datos que ya tenía en pantalla?",
      si: "Usar datos de la pantalla",
    });
    return usar ? enPantalla : null;
  }
}

// Servidor de versión vieja: sin `includeInReport` no se puede excluir nada; se avisa antes de seguir.
async function fotosConfirmadas(data, opciones) {
  const c = photoCounts(data, opciones);
  if (c.strict || (c.included === 0 && c.excluded === 0)) return true;
  return preguntar({
    titulo: "El servidor no informa qué fotos excluir",
    contenido: "Se incluirían TODAS las fotos, también las que marcó como «No incluir en el informe». Revise antes de enviarlo al cliente.",
    si: "Generar así",
  });
}

/**
 * Descarga un informe y avisa el resultado. data: proyecto completo. opciones: { variant, day }.
 * Devuelve true si se descargó. Un reporte diario baja siempre su PDF guardado.
 */
export async function bajarInforme(data, opciones, { avisar, fallo }, onProgreso) {
  try {
    if (!(await fotosConfirmadas(data, opciones))) return false;
    const res = await downloadInformePdf(data, opciones, onProgreso);
    if (res.cancelled) return false;
    if (res.firmaMissing) fallo(...SIN_FIRMA);
    else if (res.sinMedir) fallo(...SIN_MEDIR);
    else if (res.included === undefined) avisar("Informe descargado");
    else avisar(`Informe descargado: ${plural(res.included, "foto incluida", "fotos incluidas")}${res.strict && res.excluded ? `, ${plural(res.excluded, "excluida", "excluidas")}` : ""}`);
    return true;
  } catch (e) {
    console.error(e);
    fallo("No se pudo generar el PDF", e?.name === "PhotoDecodeError" ? e.message : "Revise su conexión e intente de nuevo.");
    return false;
  }
}

/** Un registro desde la lista: el reporte diario tal cual; en un proyecto, el informe final si ya cerró y si no el avance. */
export async function bajarRegistro(p, avisos, onProgreso) {
  let data;
  try {
    data = guardarDetalle(await bitacoraService.getProject(p.id));
  } catch (e) {
    console.error(e);
    avisos.fallo("No se pudo generar el PDF", "Revise su conexión e intente de nuevo.");
    return false;
  }
  if (!tieneTexto(data.entries)) {
    avisos.fallo("Aún no hay qué descargar", `Este ${isDaily(p) ? "reporte" : "registro"} no tiene texto de trabajo realizado. Agréguelo y vuelva a intentar.`);
    return false;
  }
  return bajarInforme(data, { variant: data.status === "TERMINADO" ? "final" : "avance" }, avisos, onProgreso);
}
