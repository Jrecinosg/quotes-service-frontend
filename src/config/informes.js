// Datos de los INFORMES FORMALES (diario, mensual y de proyecto). Un solo lugar para cambiarlos.
// Nada de esto es secreto. La imagen de la firma NO está aquí: vive en el servidor (GET /bitacora/signature, solo equipo).

/** Razón social (confirmada por el dueño 2026-12-03). */
export const EMPRESA = "Grupo AC Tecnoseguridad e Informática, S.A.";
export const EMPRESA_CONTACTO = "Avenida Hincapié 3-49 zona 13 · Tel. 2234-7254";

/** Quien firma todos los informes. */
export const FIRMANTE = { nombre: "Ing. José Recinos", cargo: "Gerente de Proyectos" };

/**
 * Letra de los informes. Helvetica viene integrada en el PDF (no se descarga ni se incrusta). Para cambiarla a una
 * letra incrustada (p. ej. Inter, licencia OFL) se registra con Font.register en InformeFormalPDF.jsx y se cambian
 * estos tres nombres; `sello` es el nombre PostScript de la letra regular (p. ej. "Inter-Regular"): el servidor la
 * busca en la hoja para estampar la fecha de emisión. Al cambiarla, sube PDF_DISENO_VERSION.
 */
export const FUENTE = { regular: "Helvetica", negrita: "Helvetica-Bold", sello: "Helvetica" };

/**
 * Versión del diseño del PDF guardado del reporte diario. Súbela (+1) cada vez que cambie el diseño, la letra, la
 * razón social o los técnicos: los PDF guardados con otra versión se regeneran solos en la siguiente descarga.
 */
export const PDF_DISENO_VERSION = 2;

/**
 * Técnicos: el registro guarda el nombre corto ("Carlos"); el informe imprime el nombre completo y la función.
 * La clave se compara sin mayúsculas ni tildes con el primer nombre guardado. Un nombre que no está aquí se imprime tal cual.
 */
export const TECNICOS = {
  Carlos: { nombre: "Carlos Flores", funcion: "Técnico instalador" },
  Brayan: { nombre: "Brayan García", funcion: "Técnico instalador" },
};
export const FUNCION_POR_DEFECTO = "Técnico";

/** Siglas del cliente en el código del documento (AC-ALP-D-AAAAMMDD). Sin entrada: 3 primeras letras del nombre. */
export const CODIGOS_CLIENTE = { 2: "ALP" };

/**
 * Apartados (sistemas). Qué cliente los usa lo decide el servidor (`client.systems`); aquí solo nombres, colores y ayuda.
 * Regla de marchamos para quien sube el reporte: rojo = videovigilancia, verde = alarmas, amarillo (fibra) = cualquiera
 * de los dos, azul y blanco NO se reportan (no son de Grupo AC).
 */
export const APARTADOS = {
  VIDEOVIGILANCIA: {
    titulo: "Videovigilancia y controles de acceso", corto: "Videovigilancia", color: "#0070C0", token: "info", sufijo: "VID",
    ayuda: "Cámaras, grabadores, molinetes, accesos, switches, red, racks, firewall, altavoces, teléfonos IP. Marchamo rojo (o amarillo si hay fibra).",
  },
  ALARMAS: {
    titulo: "Sistema de alarmas", corto: "Alarmas", color: "#D35400", token: "accent", sufijo: "ALA",
    ayuda: "Paneles, expansoras, beams, detectores de humo, estaciones manuales, botones de pánico, sirenas. Marchamo verde (o amarillo si hay fibra).",
  },
  HIGROMETROS: {
    titulo: "Higrómetros", corto: "Higrómetros", color: "#0F7B6C", token: "ok", sufijo: "HIG",
    ayuda: "Higrómetros y sus paneles.",
  },
};
export const ORDEN_APARTADOS = ["VIDEOVIGILANCIA", "ALARMAS", "HIGROMETROS"];
export const REGLA_MARCHAMOS = "Marchamos: rojo = videovigilancia · verde = alarmas · amarillo (fibra) = cualquiera de los dos · azul y blanco no se reportan.";

/** Fotos de un informe de proyecto (avance o final). */
export const MAX_FOTOS_PROYECTO = 8;

/**
 * Dónde estampa el servidor la fecha de emisión del reporte diario guardado ("Guatemala, <fecha>", alineada a la
 * derecha). Medido sobre el PDF real (scripts/informes-muestra.mjs lo comprueba): x = borde derecho, y = línea base,
 * en puntos PDF desde abajo. Si cambia el encabezado del diario, vuelve a medir y sube PDF_DISENO_VERSION.
 */
export const SELLO_EMISION = { x: 563.81, y: 679.38, size: 9, color: "1f2937" };
