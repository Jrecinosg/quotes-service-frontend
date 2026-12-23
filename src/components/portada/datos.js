// Textos de la portada pública. Aquí solo hay contenido: nada de cifras, clientes ni casos de la empresa.

// corte: dónde se parte el nombre en su tecla · corto: el nombre cuando hay poco espacio · ayuda: qué se puede tocar en su demostración
export const GRUPOS = [
  { nombre: "Seguridad electrónica", servicios: [
    { id: "video", nombre: "Videovigilancia", texto: "Mira lo que pasa en tu operación, en vivo o en la grabación, desde un solo lugar.",
      incluye: ["Cámaras IP y grabadores", "Analítica de video con avisos", "Monitoreo centralizado de varias sedes"], ayuda: "Elige una cámara y mira qué zona cubre." },
    { id: "alarmas", nombre: "Alarmas", texto: "Detecta una intrusión y te indica en qué zona fue.",
      incluye: ["Sensores de puerta, movimiento y perímetro", "Armado independiente por zonas", "Integración con tus cámaras"], ayuda: "Arma o desarma cada zona." },
    { id: "acceso", nombre: "Control de acceso", corte: ["Control de", "acceso"], texto: "Decide quién entra, a dónde y en qué horario, y conserva el registro de cada paso.",
      incluye: ["Biometría y tarjetas", "Puertas y torniquetes", "Integración con horarios y nómina"], ayuda: "Acerca un gafete a la puerta." },
  ] },
  { nombre: "Redes y conexión", servicios: [
    { id: "redes", nombre: "Redes y cableado", corte: ["Redes y", "cableado"], texto: "Una red ordenada y documentada, lista para crecer sin volver a romper paredes.",
      incluye: ["Cableado estructurado de datos y eléctrico", "Racks, switches y Wi-Fi empresarial", "Puntos identificados y certificados"], ayuda: "Toca un puerto para saber qué conecta." },
    { id: "enlaces", nombre: "Fibra y radioenlaces", corte: ["Fibra y", "radioenlaces"], texto: "Une sedes, bodegas y sucursales sin depender de un único camino.",
      incluye: ["Fibra óptica", "Radioenlaces punto a punto", "Rutas de respaldo"], ayuda: "Apaga la fibra y mira qué pasa." },
    { id: "firewall", nombre: "Firewall", texto: "Controla lo que entra y lo que sale de tu red, y separa lo que no debe mezclarse.",
      incluye: ["Bloqueo de conexiones no autorizadas", "Acceso remoto seguro", "Redes separadas para invitados, cámaras y oficina"], ayuda: "Apaga el firewall y mira quién entra." },
  ] },
  { nombre: "Sistemas", servicios: [
    { id: "sistemas", nombre: "Sistemas a la medida", corte: ["Sistemas", "a la medida"], texto: "Programas y equipos que siguen tu forma de trabajar, en vez de otra hoja de cálculo.",
      incluye: ["Sistemas a la medida de tu proceso", "Servidores, equipos y respaldos", "Soporte técnico"], ayuda: "Avanza el pedido paso a paso." },
    { id: "ia", nombre: "Asesoría en inteligencia artificial", corte: ["Asesoría en", "inteligencia artificial"], corto: "Asesoría en IA", nuevo: true,
      texto: "Inteligencia artificial preparada para un área concreta de tu empresa, no un chat más.",
      incluye: ["Ventas y seguimiento a clientes", "Mercadeo y contenido", "Análisis y operación"], cotizar: "Quiero una IA para mi empresa" },
  ] },
];
export const SERVICIOS = GRUPOS.flatMap((g) => g.servicios);
export const nombreCorto = (s) => s.corto ?? s.nombre;

// Misma pregunta, dos respuestas. Todas las cifras son de ejemplo y así se rotulan en pantalla.
export const PREGUNTAS = [
  { area: "Ventas", pregunta: "¿Cómo van mis ventas este mes?",
    chat: "No tengo acceso a los datos de tu empresa. En general, conviene comparar tus ingresos con los del mes anterior, revisar cuáles son tus productos más vendidos y dar seguimiento a tus clientes.",
    lista: { dato: "Q 184,500", frase: "12 % menos que el mes pasado a esta misma fecha.",
      filas: [["Cotizaciones que vencen esta semana", "7"], ["Clientes frecuentes que aún no compran", "3"]],
      cierre: "Dejé escritos los 7 mensajes de seguimiento. ¿Los envío?" } },
  { area: "Mercadeo", pregunta: "¿Qué publico esta semana?",
    chat: "Podrías publicar consejos útiles, promociones o testimonios de clientes. Recuerda usar imágenes atractivas, mantener la constancia y responder los comentarios de tu comunidad.",
    lista: { dato: "3 publicaciones", frase: "Listas, con los productos que más te preguntaron esta semana.",
      filas: [["Martes, 12:00", "Video corto"], ["Jueves, 18:00", "Antes y después"], ["Sábado, 9:00", "Promoción"]],
      cierre: "Textos e imágenes preparados. Solo falta tu visto bueno." } },
  { area: "Operación", pregunta: "¿Qué está pasando en mi bodega?",
    chat: "No puedo ver tu bodega. Te sugiero revisar tus reportes con regularidad, verificar el inventario y confirmar que tus cámaras y equipos funcionen correctamente.",
    lista: { dato: "2 asuntos", frase: "Necesitan tu atención antes de las 9:00.",
      filas: [["Cámaras sin señal desde las 6:40", "2"], ["Despacho atrasado, ruta norte", "35 min"]],
      cierre: "La solicitud al técnico ya está redactada. ¿La envío?" } },
  { area: "Análisis", pregunta: "¿Con qué productos estoy perdiendo dinero?",
    chat: "Para saberlo necesitas calcular el margen de cada producto: precio de venta menos costo. Considera también los gastos fijos y variables. Si me compartes los datos, puedo explicarte la fórmula.",
    lista: { dato: "Q 1,700", frase: "Es lo que perdiste este mes en dos productos vendidos bajo su costo.",
      filas: [["Cable de 2 m, 300 vendidos", "Q 1,230"], ["Adaptador, 200 vendidos", "Q 470"]],
      cierre: "Preparé la lista de precios corregida para que la apruebes." } },
];

export const PASOS = [
  ["Diagnóstico", "Visitamos el sitio y vemos qué necesita de verdad tu operación."],
  ["Diseño", "Proponemos la solución completa, con cada sistema pensado para trabajar con los demás."],
  ["Instalación", "La ejecuta el mismo equipo que la diseñó."],
  ["Soporte", "Mantenimiento y seguimiento cuando ya está en operación."],
];

export const RAZONES = [
  ["Canal autorizado", "Equipos certificados de las marcas del sector."],
  ["Garantía de fabricante", "Vigente en cada proyecto que entregamos."],
  ["Equipo propio", "El mismo del diseño a la instalación."],
  ["Soporte con seguimiento", "Pides, consultas y revisas desde tu portal."],
];
