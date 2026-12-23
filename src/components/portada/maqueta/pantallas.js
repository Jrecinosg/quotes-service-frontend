// Lo que se ve en los monitores de la maqueta. Son pantallas de ejemplo y así se rotulan: sin datos ni clientes reales.
const rr = (x, a, b, w, h, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
const tx = (x, s, a, b, f, c, al = "left") => { x.font = f + ", system-ui, sans-serif"; x.fillStyle = c; x.textAlign = al; x.fillText(s, a, b); };

export const FUENTES = ["700 30px Archivo", "600 30px Archivo", "600 30px Manrope", "700 30px Manrope"];

export const SISTEMA = { ancho: 1536, alto: 868, dibuja: (x, w, h) => {
  x.fillStyle = "#F4F5F7"; x.fillRect(0, 0, w, h); x.fillStyle = "#212957"; x.fillRect(0, 0, 250, h); tx(x, "Tu sistema", 34, 72, '700 34px Archivo', "#fff"); ["Pedidos", "Inventario", "Clientes", "Reportes"].forEach((s, i) => { if (!i) rr(x, 18, 116, 214, 62, 12, "#F68A1B"); tx(x, s, 38, 157 + i * 76, '600 27px Manrope', i ? "#D5DAEE" : "#12141F"); });
  tx(x, "Pedidos", 296, 84, '700 48px Archivo', "#12141F"); rr(x, 1270, 40, 226, 62, 12, "#F68A1B"); tx(x, "Nuevo pedido", 1383, 80, '700 27px Manrope', "#12141F", "center");
  rr(x, 296, 134, 1200, 270, 18, "#fff"); tx(x, "Entregas por día (ejemplo)", 328, 184, '600 27px Manrope', "#434859"); [64, 92, 76, 118, 104, 142, 128, 164, 150].forEach((v, i) => rr(x, 336 + i * 126, 380 - v, 84, v, 8, i === 7 ? "#F68A1B" : "#C5CCE4"));
  rr(x, 296, 430, 1200, 404, 18, "#fff"); [["Ruta norte", "En camino", "#FFE6C7"], ["Bodega central", "Preparando", "#DFE5F7"], ["Sucursal sur", "Entregado", "#CFF1E0"], ["Mostrador", "Entregado", "#CFF1E0"]].forEach(([a, e, c], i) => { const y = 494 + i * 96; tx(x, a, 332, y + 10, '700 30px Manrope', "#12141F"); rr(x, 800, y - 34, 440, 66, 0, "#fff"); rr(x, 820, y - 4, 300, 14, 7, "#E6E8EE"); rr(x, 820, y - 4, [160, 80, 300, 300][i], 14, 7, "#212957"); rr(x, 1256, y - 32, 208, 58, 12, c); tx(x, e, 1360, y + 7, '700 26px Manrope', "#12141F", "center"); if (i < 3) { x.fillStyle = "#E6E8EE"; x.fillRect(332, y + 46, 1130, 2); } });
} };

export const RESUMEN = { ancho: 2048, alto: 1130, dibuja: (x, w, h) => {
  x.fillStyle = "#171A2B"; x.fillRect(0, 0, w, h); tx(x, "Buenos días.", 110, 210, '700 118px Archivo', "#fff"); tx(x, "3 asuntos necesitan tu decisión.", 110, 326, '600 72px Archivo', "#FFB45A");
  [["Ventas", "Mensajes de seguimiento listos para enviar"], ["Mercadeo", "Publicaciones de la semana por aprobar"], ["Operación", "Solicitud al técnico ya redactada"]].forEach(([a, b], i) => { const y = 410 + i * 200; rr(x, 110, y, 1828, 168, 28, "#252A42"); rr(x, 110, y, 16, 168, 8, "#F68A1B"); tx(x, a, 176, y + 104, '700 58px Archivo', "#fff"); tx(x, b, 540, y + 102, '600 48px Manrope', "#D3D8EA"); });
  tx(x, "Pantalla de ejemplo", 110, 1078, '600 36px Manrope', "#A9B0C8");
} };
