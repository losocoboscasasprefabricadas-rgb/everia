export const WA = "573107546779";
export const WA_DISPLAY = "310 754 6779";
export const WA_LINK = `https://wa.me/${WA}`;

export const nav = [
  { to: "/", label: "Plan" },
  { to: "/embudo", label: "Embudo" },
  { to: "/equipo", label: "Equipo" },
  { to: "/whatsapp", label: "WhatsApp" },
  { to: "/contenidos", label: "Contenidos" },
  { to: "/campo", label: "Campo" },
  { to: "/agenda", label: "Agenda" },
  { to: "/everia", label: "Plano" },
  { to: "/everia/proyecto", label: "Everia" },
] as const;

export const productFacts = [
  { k: "Proyecto", v: "Everia" },
  { k: "Ubicación en pauta", v: "Tauramena · vereda El Jagüito" },
  { k: "Desde", v: "$22.000.000" },
  { k: "10 × 18", v: "$22.000.000" },
  { k: "10 × 20", v: "$24.500.000" },
  { k: "19 × 19", v: "$45.000.000" },
  { k: "Separación", v: "$1.000.000" },
  { k: "Inicial", v: "20% en hasta 30 días" },
  { k: "Saldo", v: "36 meses sin intereses" },
  { k: "Vías", v: "12 m · 70% ejecutadas" },
  { k: "Servicios hoy", v: "Red eléctrica" },
  { k: "Servicios del proyecto", v: "Pozo profundo, gas y energía" },
  { k: "Áreas comunes", v: "40% zonas verdes" },
  { k: "Escritura", v: "Al porcentaje, directo con la inmobiliaria" },
];

export const openData = [
  "Parques: en materiales aparece 2 y también 3. Publicar solo cuando quede un número.",
  "Canchas: en materiales aparece 3 y también 2. Misma regla.",
  "Minutos al Arca: no va en la pauta. En conciencia, si preguntan, decir la vereda y el acceso, no un tour.",
];

export const stages = [
  {
    n: "01",
    name: "Tráfico",
    owner: "Javier",
    tag: "—",
    goal: "Llevar gente nueva al WhatsApp con un dato que se entienda en un segundo.",
    enters: "Pauta y orgánicos de Facebook e Instagram, portafolio Finca Raíz Tauramena.",
    exits: "Chat abierto en el 310 754 6779.",
    does: "Pieza con 5 a 8 datos: precio, área, ciudad, separación, cuotas, avance. Título viral con cifra. Cuerpo en lista. CTA de una palabra.",
    never: "No gastar la pieza en referentes turísticos. No poner el número de un asesor externo. No prometer visita en el anuncio.",
  },
  {
    n: "02",
    name: "Ingreso",
    owner: "Adriana",
    tag: "NUEVO → CLASIFICADO",
    goal: "Ordenar el lead antes de que se enfríe: nombre, ciudad, qué vio y qué busca.",
    enters: "Primer mensaje del anuncio.",
    exits: "Ficha en la agenda + etiqueta + cápsula de conciencia o cita de llamada.",
    does: "Mensaje principal, clasificación, guía a la información y asignación de etapa. Si Adriana no está en 15 minutos, cubre Herney y lo anota.",
    never: "No dejar el chat en visto. No discutir el caso dentro del chat del cliente.",
  },
  {
    n: "03",
    name: "Conciencia",
    owner: "Herney",
    tag: "CONCIENCIA",
    goal: "Resolver la duda concreta y llevar siempre a una llamada, no a una visita todavía.",
    enters: "Lead clasificado que aún no entiende el producto.",
    exits: "Llamada o videollamada agendada, con día y hora.",
    does: "Cápsulas cortas: precio, pago, qué está hecho, qué tendrá, escritura, cómo es la visita. Una cápsula, una pregunta, un siguiente paso.",
    never: "No mandar un bloque de 20 mensajes. No agendar terreno sin conciencia.",
  },
  {
    n: "04",
    name: "Llamada",
    owner: "Herney",
    tag: "LLAMADA AGENDADA → LLAMADA HECHA",
    goal: "Que al colgar el cliente quede 10/10 en el producto y con un siguiente paso dicho en voz alta.",
    enters: "Hora acordada. Videollamada si hay que proyectar plano o KMZ.",
    exits: "Mensaje de cierre en el chat y etiqueta nueva.",
    does: "Guion fijo de ocho puntos. Pantalla compartida con mapa, precios y forma de pago. Al terminar, el texto de acuerdo.",
    never: "No improvisar cifras. No cerrar la llamada sin fecha del siguiente contacto.",
  },
  {
    n: "05",
    name: "Seguimiento",
    owner: "Yesenia",
    tag: "SEGUIMIENTO",
    goal: "Que el acuerdo de la llamada no se pierda entre cuatro personas.",
    enters: "Mensaje de cierre ya enviado.",
    exits: "Cita pedida a Everia, o remarketing con fecha.",
    does: "Controla el cumplimiento, recuerda, registra la respuesta y mueve la etiqueta.",
    never: "No reabrir el discurso de venta si Herney ya lo dio. Solo confirma y empuja el paso pactado.",
  },
  {
    n: "06",
    name: "Cita",
    owner: "Yesenia + Everia",
    tag: "CITA PROGRAMADA → CITA CONFIRMADA",
    goal: "Una visita con hora, punto de encuentro y anfitrión, visible para los dos lados.",
    enters: "Cliente que ya tuvo llamada y quiere ver el lote.",
    exits: "Fila en la agenda compartida, columna Oficina marcada.",
    does: "Coordina con la oficina de Everia en Tauramena. Confirma al cliente el día anterior. Si el fin de semana se llena, Javier decide quién viaja desde Yopal a apoyar.",
    never: "No asignar funciones a Jhonatan ni a Laura. Ellos reciben; nosotros coordinamos.",
  },
  {
    n: "07",
    name: "Visita",
    owner: "Everia en campo",
    tag: "VISITA HECHA / NO ASISTIÓ",
    goal: "Que el cliente vea el lote con alguien del proyecto y que el resultado vuelva el mismo día.",
    enters: "Cita confirmada.",
    exits: "Nota de retroalimentación: asistió o no, qué lote miró, siguiente paso.",
    does: "Jhonatan recibe en Tauramena. Si va el equipo de Yopal, apoya la visita y no la reemplaza. Yesenia registra.",
    never: "No dar por hecha una visita que no tiene nota. No asistió también es un resultado.",
  },
  {
    n: "08",
    name: "Cierre y remarketing",
    owner: "Yesenia + Herney",
    tag: "SEPARADO / FRÍO",
    goal: "Separar con $1.000.000 o dejar una fecha real de recontacto.",
    enters: "Visita hecha o lead que pidió tiempo.",
    exits: "Separación, o cápsula de remarketing con día de vuelta.",
    does: "Recordar separación, inicial del 20% y las 36 cuotas. Si se enfría, una pieza corta de precio, no un discurso nuevo.",
    never: "No borrar el chat ni la ficha. El frío se etiqueta, no se pierde.",
  },
];

export const labels = [
  { name: "NUEVO", use: "Acaba de escribir. Nadie ha clasificado." },
  { name: "CLASIFICADO", use: "Hay nombre, ciudad y motivo. Ya está en la agenda." },
  { name: "CONCIENCIA", use: "Está recibiendo cápsulas. Aún no hay llamada." },
  { name: "LLAMADA AGENDADA", use: "Día y hora puestos. Yesenia vigila que se cumpla." },
  { name: "LLAMADA HECHA", use: "Hubo voz. Falta el mensaje de acuerdo o ya se envió." },
  { name: "VIDEOLLAMADA", use: "Se proyectó pantalla: plano, KMZ o tabla de precios." },
  { name: "SEGUIMIENTO", use: "Hay siguiente paso con fecha. No está listo para terreno." },
  { name: "CITA PROGRAMADA", use: "Everia tiene el cupo. Falta confirmar con el cliente." },
  { name: "CITA CONFIRMADA", use: "Cliente y campo dijeron sí. Día anterior se reconfirma." },
  { name: "VISITA HECHA", use: "Estuvo en el lote. Hay nota de lo que vio." },
  { name: "NO ASISTIÓ", use: "No llegó. Yesenia reprograma una sola vez y luego pasa a frío." },
  { name: "SEPARADO", use: "Dejó $1.000.000. Pasa a control de inicial." },
  { name: "FRÍO", use: "Pidió tiempo. Tiene fecha de remarketing." },
  { name: "DESCARTADO", use: "No es el producto, no contesta tras dos toques, o pidió no escribir." },
];

export const people = [
  {
    name: "Javier",
    role: "Tráfico y supervisión",
    team: "Equipo 1",
    does: [
      "Pauta, piezas y portafolio Finca Raíz Tauramena.",
      "Decide la parrilla por etapa, no por calendario rígido.",
      "Supervisa que el embudo no se salte pasos.",
      "Autoriza salidas de fin de semana cuando el campo se llena.",
    ],
  },
  {
    name: "Adriana",
    role: "Ingreso y clasificación",
    team: "Equipo 1",
    does: [
      "Primer mensaje del WhatsApp compartido.",
      "Pide nombre, ciudad y qué anuncio vio.",
      "Crea la ficha y pone la primera etiqueta.",
      "Entrega a Herney solo cuando el lead ya está ordenado.",
    ],
  },
  {
    name: "Herney",
    role: "Conciencia y llamada",
    team: "Equipo 2",
    does: [
      "Cápsulas que responden una duda y piden la llamada.",
      "Llama o hace la videollamada con el guion de ocho puntos.",
      "Deja el mensaje de acuerdo con su nombre y el siguiente paso.",
      "Concreta la intención de visita; no la opera en campo.",
    ],
  },
  {
    name: "Yesenia",
    role: "Control de citas",
    team: "Equipo 2",
    does: [
      "Vigila que la llamada y la visita ocurran.",
      "Coordina el cupo con la oficina de Everia.",
      "Registra asistencia, no-show y retroalimentación.",
      "Mueve remarketing y separaciones en la agenda.",
    ],
  },
];

export const capsules = [
  {
    title: "Qué es y dónde",
    text: "Everia es un proyecto de lotes en Tauramena, vereda El Jagüito. La venta la hacemos directo, sin intermediarios sueltos. ¿Desde qué ciudad estás mirando?",
  },
  {
    title: "Precios y medidas",
    text: "Hay tres medidas de entrada:\n• 10×18 — $22.000.000\n• 10×20 — $24.500.000\n• 19×19 — $45.000.000\n¿Cuál se acerca a lo que tienes en mente?",
  },
  {
    title: "Cómo se paga",
    text: "Separas con $1.000.000. La inicial es el 20% y tienes hasta 30 días para completarla. El saldo va a 36 meses sin intereses. ¿Te explico el número de una medida en una llamada de 10 minutos?",
  },
  {
    title: "Qué está hecho",
    text: "Hoy las vías de 12 metros van en un 70% y ya hay red eléctrica. No es un plano en el aire. Si quieres, en la llamada te muestro el avance y el plano.",
  },
  {
    title: "Qué tendrá",
    text: "El proyecto contempla piscina, portería, canchas, parques, zonas de BBQ, fogata y picnic, senderos y 40% de zonas verdes, más acueducto por pozo y red de gas. El número exacto de parques y canchas te lo confirmo en la llamada para no darte un dato cruzado.",
  },
  {
    title: "Escritura",
    text: "La escritura va al porcentaje, directo con la inmobiliaria. En la llamada te digo en qué momento queda cada pago amarrado al lote. ¿Te sirve hoy o mañana?",
  },
  {
    title: "La visita",
    text: "La visita no es el primer paso. Primero la llamada, para que llegues sabiendo precio, pago y qué vas a ver. En Tauramena te recibe la oficina de Everia. Nosotros te agendamos.",
  },
  {
    title: "Si pide tiempo",
    text: "Perfecto. Te dejo el dato que más te sirvió y te escribo el día que me indiques. Para no perderte entre chats: ¿el viernes o el lunes te queda mejor?",
  },
];

export const callSteps = [
  "Nombre, ciudad y qué anuncio vio.",
  "Ubicación en una frase: Tauramena, vereda El Jagüito. Si es videollamada, abrir el KMZ.",
  "Qué está hecho hoy: vías al 70% y red eléctrica.",
  "Medidas y precios, solo las tres de la tabla.",
  "Forma de pago: separación, 20% y 36 meses sin intereses.",
  "Qué incluye el proyecto, sin inventar un número que no esté cerrado.",
  "Cómo es la visita: oficina Everia en Tauramena, punto de encuentro, día.",
  "Siguiente paso en voz alta y mensaje de acuerdo apenas cuelgue.",
];

export const pieces = [
  {
    id: "precio",
    stage: "Tráfico",
    title: "Lotes en Tauramena desde $22 millones",
    data: ["Desde $22 millones", "10×18", "Tauramena", "Separa $1 millón", "36 meses", "Sin intereses"],
    body: "Elige cómo entrar:\n• 10×18 — $22.000.000\n• 10×20 — $24.500.000\n• 19×19 — $45.000.000\nSeparas con $1.000.000.\nCompletas el 20% en 30 días.\nEl saldo queda a 36 meses sin intereses.\nVías de 12 m al 70% y red eléctrica.",
    cta: "Escribe INFO y te enviamos medidas y disponibilidad.",
  },
  {
    id: "separacion",
    stage: "Tráfico",
    title: "Separa tu lote en Tauramena con $1 millón",
    data: ["$1 millón", "Separa hoy", "Inicial 20%", "30 días", "36 cuotas", "0% interés"],
    body: "No necesitas el valor completo para apartar.\n• Separación: $1.000.000\n• Inicial: 20%\n• Plazo de la inicial: hasta 30 días\n• Saldo: 36 meses\n• Interés del saldo: ninguno\n• Ciudad: Tauramena, vereda El Jagüito",
    cta: "Escribe SEPARO y te decimos qué medidas siguen libres.",
  },
  {
    id: "medidas",
    stage: "Tráfico",
    title: "Tres medidas en Tauramena. Una cabe en tu bolsillo.",
    data: ["10×18", "$22 millones", "10×20", "$24,5 millones", "19×19", "$45 millones"],
    body: "Tres lotes, tres decisiones:\n• 10×18 — $22.000.000\n• 10×20 — $24.500.000\n• 19×19 — $45.000.000\nMismo proyecto. Misma forma de pago.\nSeparación de $1.000.000 y saldo a 36 meses sin intereses.",
    cta: "Responde con la medida — 10×18, 10×20 o 19×19 — y te armamos el número.",
  },
  {
    id: "avance",
    stage: "Tráfico",
    title: "En Tauramena las vías ya van al 70%",
    data: ["70% vías", "12 metros", "Red eléctrica", "Desde $22 millones", "Tauramena", "Entrega de info hoy"],
    body: "Esto ya no está solo en un render.\n• Vías de 12 metros al 70%\n• Red eléctrica en el proyecto\n• Lotes desde $22.000.000\n• Separación $1.000.000\n• 36 meses sin intereses\n• Vereda El Jagüito, Tauramena",
    cta: "Escribe AVANCE y te mandamos cómo está el terreno esta semana.",
  },
  {
    id: "cuota",
    stage: "Tráfico",
    title: "En Tauramena el saldo no te cobra intereses",
    data: ["36 meses", "Sin intereses", "Inicial 20%", "Separa $1 millón", "Desde $22 millones", "Tauramena"],
    body: "La cuenta, sin letra pequeña escondida:\n• Entras desde $22.000.000\n• Apartas con $1.000.000\n• El 20% lo completas en 30 días\n• Lo que falta se parte en 36 cuotas\n• Esas cuotas van sin intereses\n• Todo directo con la inmobiliaria",
    cta: "Escribe CUOTA y te calculamos una medida en el chat.",
  },
  {
    id: "ciudad",
    stage: "Tráfico",
    title: "Tauramena. Lote propio. Desde $22 millones.",
    data: ["Tauramena", "El Jagüito", "Desde $22 millones", "$1 millón aparta", "36 meses", "Sin intereses"],
    body: "Si buscas lote en Tauramena, aquí está el dato:\n• Vereda El Jagüito\n• Desde $22.000.000\n• 10×18, 10×20 y 19×19\n• Separación $1.000.000\n• Inicial del 20% en 30 días\n• Saldo a 36 meses sin intereses\n• Vías al 70% y red eléctrica",
    cta: "Escribe TAURAMENA. Te responde Finca Raíz Tauramena por este WhatsApp.",
  },
  {
    id: "conciencia-web",
    stage: "Conciencia",
    title: "Antes de ir al lote, mira los números",
    data: ["8 puntos", "10 minutos", "Precios", "Pago", "Vías 70%", "Luego la visita"],
    body: "La visita rinde cuando ya sabes qué vas a ver.\nEn una llamada corta revisamos:\n• Dónde queda, sin rodeos\n• Qué está construido\n• Las tres medidas\n• Separación, inicial y 36 meses\n• Quién te recibe en Tauramena",
    cta: "Responde LLAMADA y te proponemos dos horarios.",
  },
  {
    id: "remarketing",
    stage: "Remarketing",
    title: "Tu lote en Tauramena sigue desde $22 millones",
    data: ["Seguimos", "$22 millones", "$1 millón", "36 meses", "Sin intereses", "Cupos moviéndose"],
    body: "Te escribo para no dejarte el dato a medias.\n• Sigue desde $22.000.000\n• Separación $1.000.000\n• 36 meses sin intereses\n• Vías al 70%\nSi el momento cambió, dime una fecha y no te escribo antes.",
    cta: "Responde SIGO o una fecha. Con eso ordenamos tu seguimiento.",
  },
];

export const kmzLayers = [
  "Acceso desde el casco de Tauramena hasta la vereda El Jagüito.",
  "Portería y punto de encuentro de la visita.",
  "Vías ya ejecutadas y tramos que faltan.",
  "Manzanas con las tres medidas: 10×18, 10×20 y 19×19.",
  "Zonas verdes y áreas comunes proyectadas.",
  "Norte, para que el cliente se oriente en la videollamada.",
];

export const agendaColumns = [
  { name: "Cliente", note: "Nombre como se presenta. Si viene en pareja, los dos." },
  { name: "Cel", note: "El número con el que escribe al 310 754 6779." },
  { name: "Ciudad", note: "De dónde es. Sirve para la llamada y para saber si puede ir el fin de semana." },
  { name: "Observaciones", note: "Qué anuncio vio, qué medida preguntó, objeción abierta." },
  { name: "JAV · ADR · HER · YES", note: "Quién tocó el caso. Se marca, no se discute en el chat." },
  { name: "Oficina", note: "Everia ya tiene el cupo de visita." },
  { name: "Plano", note: "Se mostró plano o KMZ en la videollamada." },
  { name: "Venta", note: "Dejó separación." },
  { name: "Etiqueta", note: "La misma del WhatsApp. Si no coinciden, manda la agenda y se corrige el chat." },
  { name: "Próxima", note: "Día del siguiente toque. Sin fecha, el lead no existe." },
];

export type Lead = {
  id: string;
  cliente: string;
  cel: string;
  ciudad: string;
  obs: string;
  jav: boolean;
  adr: boolean;
  her: boolean;
  yes: boolean;
  oficina: boolean;
  plano: boolean;
  venta: boolean;
  etiqueta: string;
  proxima: string;
  nota: string;
};

export const emptyLead = (): Lead => ({
  id: crypto.randomUUID(),
  cliente: "",
  cel: "",
  ciudad: "",
  obs: "",
  jav: false,
  adr: false,
  her: false,
  yes: false,
  oficina: false,
  plano: false,
  venta: false,
  etiqueta: "NUEVO",
  proxima: "",
  nota: "",
});
