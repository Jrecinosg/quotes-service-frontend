// Textos de la portada pública. Aquí solo hay contenido: nada de cifras, clientes ni casos de la empresa.

// Una noche en tu empresa. min = minutos desde las 18:30.
export const NOCHE = [
  { min: 0, hora: "18:30", servicio: "Control de acceso", titulo: "Sale el último turno.",
    texto: "La puerta registra quién salió y a qué hora. Un gafete vencido ya no abre." },
  { min: 105, hora: "20:15", servicio: "Alarmas", titulo: "La alarma se arma por zonas.",
    texto: "Cerca, oficinas y bodega quedan vigiladas aunque nadie se haya acordado de activarla." },
  { min: 250, hora: "22:40", servicio: "Videovigilancia", titulo: "Alguien se acerca a la cerca.",
    texto: "La cámara distingue a una persona de una sombra y te avisa con la imagen." },
  { min: 405, hora: "01:15", servicio: "Fibra y radioenlaces", titulo: "Se corta la fibra. Nadie lo nota.",
    texto: "El radioenlace de respaldo toma el tráfico y la sucursal sigue conectada." },
  { min: 530, hora: "03:20", servicio: "Firewall", titulo: "Intentan entrar por internet.",
    texto: "El firewall rechaza la conexión antes de que llegue a tus servidores." },
  { min: 630, hora: "05:00", servicio: "Sistemas informáticos", titulo: "Termina el respaldo.",
    texto: "Tu información queda copiada antes de que alguien encienda la primera computadora." },
  { min: 735, hora: "06:45", servicio: "Inteligencia artificial", titulo: "Tu día empieza resuelto.",
    texto: "Lo que pasó, lo que está pendiente y lo que necesita tu decisión ya te espera en un resumen." },
];
export const FIN = 735;

export const GRUPOS = [
  { nombre: "Protege", servicios: [
    { id: "video", nombre: "Videovigilancia", texto: "Mira lo que pasa en tu operación, en vivo o en la grabación, desde un solo lugar.",
      incluye: ["Cámaras IP y grabadores", "Analítica de video con avisos", "Monitoreo centralizado de varias sedes"] },
    { id: "alarmas", nombre: "Alarmas", texto: "Detecta una intrusión en cuanto ocurre y sabe exactamente en qué zona fue.",
      incluye: ["Sensores de puerta, movimiento y perímetro", "Armado independiente por zonas", "Integración con tus cámaras"] },
    { id: "acceso", nombre: "Control de acceso", texto: "Decide quién entra, a dónde y en qué horario, y conserva el registro de cada paso.",
      incluye: ["Biometría y tarjetas", "Puertas, torniquetes y molinetes", "Integración con horarios y nómina"] },
  ] },
  { nombre: "Conecta", servicios: [
    { id: "redes", nombre: "Redes y cableado", texto: "Una red ordenada y documentada, lista para crecer sin volver a romper paredes.",
      incluye: ["Cableado estructurado de datos y eléctrico", "Racks, switches y Wi-Fi empresarial", "Puntos identificados y certificados"] },
    { id: "enlaces", nombre: "Fibra y radioenlaces", texto: "Une sedes, bodegas y sucursales sin depender de un único camino.",
      incluye: ["Fibra óptica", "Radioenlaces punto a punto", "Rutas de respaldo"] },
    { id: "firewall", nombre: "Firewall", texto: "Controla lo que entra y lo que sale de tu red, y separa lo que no debe mezclarse.",
      incluye: ["Bloqueo de conexiones no autorizadas", "Acceso remoto seguro", "Redes separadas para invitados, cámaras y oficina"] },
  ] },
  { nombre: "Automatiza", servicios: [
    { id: "sistemas", nombre: "Sistemas informáticos", texto: "Programas y equipos que siguen tu forma de trabajar, en vez de otra hoja de cálculo.",
      incluye: ["Sistemas a la medida de tu proceso", "Servidores, equipos y respaldos", "Soporte técnico"] },
    { id: "ia", nombre: "Asesoría en IA", texto: "Inteligencia artificial preparada para un área concreta de tu empresa, no un chat más.",
      incluye: ["Ventas y seguimiento a clientes", "Mercadeo y contenido", "Análisis y operación"] },
  ] },
];
export const SERVICIOS = GRUPOS.flatMap((g) => g.servicios);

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
