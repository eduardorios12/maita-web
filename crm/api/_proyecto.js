// ═══════════════════════════════════════════════════════════════════════════════════════════
//  _proyecto.js · TODO lo propio de este proyecto inmobiliario vive aquí (la "matriz").
//  Proyecto: MAITA (Playa Las Mostazas, Coquimbo).
//  Para usar el CRM en otro proyecto se cambia ESTE archivo, más los archivos de marca de la
//  lista en docs/matriz.md (logo, íconos, colores, brochure). El resto del CRM es igual.
//  Lo marcado «POR CONFIRMAR» no está validado por la gerencia.
// ═══════════════════════════════════════════════════════════════════════════════════════════

// ---------- 1. Datos del proyecto ----------
export const PROYECTO = {
  nombre: 'Maita',                      // nombre completo (correos, PDF, títulos)
  corto: 'Maita',                       // nombre corto (avisos, asuntos, ícono)
  archivo: 'Maita',                     // prefijo para nombres de archivo (sin espacios ni tildes)
  prefijoCot: 'MAI',                    // prefijo del número de cotización (MAI-2026-001)
  lugar: 'Playa Las Mostazas, Coquimbo',
  url: 'https://maita-crm.vercel.app',  // solo si faltan PUBLIC_URL y la dirección que entrega Vercel (ver BASE en _lib.js)
  brochure: '/api/brochure',            // link del brochure
  brochurePdf: '/brochure/Brochure-Maita.pdf', // brochure oficial: /api/brochure lo entrega a todos
  email: 'ventas@maita.cl',
  whatsapp: '',                         // POR CONFIRMAR: número de Bianca. Al ponerlo aquí pasa solo a la configuración del CRM
  whatsappAnterior: [],                 // números viejos: al arrancar se cambian por el actual en todo lo guardado
  ejecutivo: 'Bianca',                  // firma las cotizaciones · apellido POR CONFIRMAR
  dueno: 'Eduardo',                     // de quién vienen los consejos del asistente
  autor: { nombre: 'Eduardo Ríos', lema: 'Sistema de crecimiento inmobiliario', instagram: 'eduardo_rios_pro' },
  instagram: 'maita.lasmostazas',
  web: 'maita.cl',
  plantillaWhatsApp: 'brochure_maita',  // plantilla aprobada en Meta para enviar el brochure (WHATSAPP_TEMPLATE la reemplaza)
  sala: 'Sala de ventas: Camping Morrillos, Panamericana Norte km 438, Coquimbo',
  mapa: 'https://www.google.com/maps/search/?api=1&query=Camping%20Morrillos%2C%20Coquimbo', // búsqueda en el mapa · POR CONFIRMAR el punto exacto
};

// ---------- 2. Lo que ve la pantalla del CRM (se manda al navegador al entrar) ----------
export const PANTALLA = {
  nombre: PROYECTO.nombre, corto: PROYECTO.corto, dueno: PROYECTO.dueno, sala: PROYECTO.sala, mapa: PROYECTO.mapa,
  logo: '/img/general/logo-white.png',
  brochure: PROYECTO.brochure, web: PROYECTO.web, instagram: PROYECTO.instagram,
  // Preguntas extra del formulario (fuera de uso, plazo, pago, presupuesto y visita): clave → título en la ficha del lead
  preguntas: { interes: '¿Qué le interesa?', conoce_sector: '¿Ya conocía el proyecto?' },
  // Resumen del manual de ventas que ven el dueño y jefatura en «Asistente»
  manual: [
    ['Datos de contacto', 'El asistente lee primero el nombre, teléfono y email de cada cliente en Contactos y da la pauta con ellos: "Llama a Claudia al +56 9 …". Si falta el teléfono propone email, y avisa qué dato falta.'],
    ['El nombre', 'Cada lead llega con el nombre que escribió en el formulario. El asistente lo saluda siempre por su primer nombre en mensajes, guiones y en la pauta.'],
    ['Regla de oro', 'Atención rápida y efectiva. Lo primero es lograr un contacto telefónico, el mismo día.'],
    ['Día 0', 'WhatsApp + llamada: "¿Te llamo hoy? ¿Conoces Playa Las Mostazas? Tenemos sitios de 5.000 m² desde UF 4.000, con entrega inmediata". Elevar valor: conecta tu vida al mar.'],
    ['Día 1 y día 4', 'Si no contestó: otra vez WhatsApp (mensaje distinto) + llamada el día 1. Último intento el día 4 y luego seguimiento suave cada 7 días.'],
    ['Al contestar', 'Brochure por WhatsApp + cotización con el financiamiento que pidió (contado, crédito hipotecario o ahorro más financiamiento). Un día libre y al siguiente: "gracias por interesarte, estoy gestionando tus preguntas".'],
    ['Precios en UF', 'Cada precio va en UF y en pesos con la UF del día (el CRM la actualiza sola). Los pagos se hacen en pesos a la UF del día en que se paga.'],
    ['Llamada agendada', 'Créala como tarea "Llamar" con fecha y hora. El día antes queda listo el recordatorio por WhatsApp.'],
    ['Visita', 'Este verano en la sala de ventas de Camping Morrillos, ideal un fin de semana y cerca del atardecer. Al agendar: confirmar lugar y hora. 3 días antes: recordatorio. 1 día antes: pedir confirmación. El día: "voy saliendo, te llamo en 5 minutos".'],
    ['Después de la visita', 'Qué sitio le gustó, manejar objeciones (precio, agua y luz, reglamento, distancia, documentación) y ofrecer la reserva de inmediato.'],
    ['Reserva', 'Comprobante de reserva y coordinar la promesa o la escritura. Monto y duración de la reserva: por confirmar con la gerencia.'],
    ['Fidelización', 'Pedir un referido: si su amigo cierra, un beneficio para avanzar con su proyecto (lo define la gerencia).'],
    ['Disciplina', 'Cada tarea cumplida se marca como hecha con una nota. Lo no marcado pasa a mañana y le llega al dueño.'],
  ],
};

// ---------- 3. Calificación del lead (puntaje 0–100) y etiquetas de las respuestas del formulario ----------
// Las claves salen de las 3 preguntas del formulario de Meta «maita sept» (uso, conoce_sector y pago) y del
// formulario del sitio (interes y visita). Plazo y presupuesto los completa el vendedor en la ficha.
// Caliente ≥ 70 · Tibio 45–69 · Frío < 45.  PUNTAJE: PROPUESTA, por validar con la gerencia.
export const CAL = ['uso', 'plazo', 'pago', 'presupuesto', 'visita', 'conoce_sector', 'interes'];
export const PTS = {
  uso: { casa_familia: 20, segunda_vivienda: 18, inversion: 16, playa: 10 },
  pago: { contado: 35, credito_hipotecario: 28, ahorro_financiamiento: 26, no_se: 8 },
  plazo: { '0-3': 30, '3-6': 20, '6-12': 10, explorando: 0 },
  visita: { fin_de_semana: 30, aun_no_sabe: 5 },
  presupuesto: { mas_8000: 10, '5000_8000': 8, hasta_5000: 6, por_definir: 2 }, // solo carga manual
};
export const BONO = {
  conoce_sector: { bastante: 15, algo: 10, muy_poco: 6, no_conoce: 4 },
  interes: { visita: 40, ejecutivo: 30, precios: 20 },
};
export const LABEL = {
  uso: { segunda_vivienda: 'Segunda vivienda cerca del mar', casa_familia: 'Construir una casa para su familia', playa: 'Acceso directo a playa', inversion: 'Invertir en un terreno' },
  plazo: { '0-3': 'Próximos 3 meses', '3-6': '3 a 6 meses', '6-12': '6 a 12 meses', explorando: 'Solo mirando' },
  pago: { contado: 'Contado', credito_hipotecario: 'Crédito hipotecario', ahorro_financiamiento: 'Ahorro + financiamiento', no_se: 'Aún no lo define' },
  presupuesto: { hasta_5000: 'Hasta UF 5.000', '5000_8000': 'UF 5.000 a 8.000', mas_8000: 'Más de UF 8.000', por_definir: 'Por definir' },
  visita: { fin_de_semana: 'Eligió fin de semana', aun_no_sabe: 'Aún no lo sabe' },
  conoce_sector: { bastante: 'Sí, conoce bastante', algo: 'Ha visto algo de información', muy_poco: 'Muy poco', no_conoce: 'No, recién lo descubre' },
  interes: { visita: 'Agendar una visita', precios: 'Recibir precios', ejecutivo: 'Hablar con un ejecutivo' },
};

// Respuestas de texto libre (formulario de Meta, vía webhook, planilla o CSV, y formulario del sitio) → claves de arriba, para que sumen puntaje.
// Cada regla: la pregunta (regex sobre el título de la columna) y las respuestas posibles (regex → clave).
// El texto llega normalizado: minúsculas, sin tildes, sin "_" ni viñetas.
export const MAPEO = [
  { k: 'conoce_sector', p: /conocias|conoces el proyecto/, r: [[/bastante/, 'bastante'], [/algo de informacion/, 'algo'], [/muy poco/, 'muy_poco'], [/^no\b|descubriendo/, 'no_conoce']] },
  { k: 'uso', p: /motiva|para que/, r: [[/segunda vivienda/, 'segunda_vivienda'], [/construir|familia/, 'casa_familia'], [/invertir|inversion|proyeccion/, 'inversion'], [/playa/, 'playa']] },
  { k: 'plazo', p: /concretar|cuando .*compra/, r: [[/proximos 3|3 meses$|0 a 3/, '0-3'], [/3 y 6|3 a 6/, '3-6'], [/6 y 12|6 a 12/, '6-12'], [/mirando|explorando/, 'explorando']] },
  { k: 'pago', p: /financiar|como pagar|forma de pago/, r: [[/combinacion|ahorro/, 'ahorro_financiamiento'], [/contado/, 'contado'], [/hipotecario/, 'credito_hipotecario'], [/no lo/, 'no_se']] },
  { k: 'interes', p: /que te interesa/, r: [[/visita/, 'visita'], [/precio/, 'precios'], [/ejecutiv/, 'ejecutivo']] },
  { k: 'visita', p: /fin de semana/, r: [[/no lo se/, 'aun_no_sabe'], [/./, 'fin_de_semana']] },
];
const normTxt = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[_•¿?]/g, ' ').replace(/\s+/g, ' ').trim();
// Devuelve { claves: {uso: 'vivir', ...}, resto: {pregunta: respuesta no reconocida} }
export function mapearRespuestas(resp) {
  const claves = {}, resto = {};
  Object.entries(resp || {}).forEach(([q, a]) => {
    const nq = normTxt(q), na = normTxt(a);
    const regla = MAPEO.find(m => !claves[m.k] && m.p.test(nq));
    const hit = regla && regla.r.find(([re]) => re.test(na));
    if (hit) claves[regla.k] = hit[1]; else resto[q] = a;
  });
  return { claves, resto };
}

export const MOTIVOS = ['Precio', 'Financiamiento', 'Distancia', 'Agua y luz / factibilidad', 'Reglamento o documentación', 'Compró en otro proyecto', 'No responde', 'Solo cotizaba', 'Otro'];

// ---------- 4. Inventario, condiciones de pago y plantillas iniciales ----------
// Se usan solo al crear la base del CRM la primera vez. Después se editan en Configuración dentro del CRM.
// Lista de precios y estado de los 49 sitios según el brochure oficial (Brochure-Maita.pdf, página 8). 5.000 m² aprox. cada uno.
// «Promesado» en el brochure queda como vendido, igual que en su plano. Si la lista cambió después, se corrige en Configuración › Sitios y precios.
const LISTA = [
  ['1', 12290, 'vendido'], ['2', 12290, 'vendido'], ['3', 12180, 'vendido'], ['4', 12050, 'vendido'], ['5', 11360, 'vendido'],
  ['6', 13010, 'vendido'], ['7', 9990, 'vendido'], ['8', 8940, 'disponible'], ['9', 8310, 'disponible'], ['10', 8210, 'reservado'],
  ['11', 11130, 'vendido'], ['12', 10230, 'reservado'], ['13', 9920, 'reservado'], ['14', 8660, 'reservado'], ['15', 8750, 'disponible'],
  ['16', 10510, 'disponible'], ['17', 8310, 'disponible'], ['18', 9110, 'reservado'], ['19', 5210, 'vendido'], ['20', 6830, 'disponible'],
  ['21', 6810, 'disponible'], ['22', 5290, 'vendido'], ['23', 6220, 'vendido'], ['24', 3900, 'reservado'], ['25', 4110, 'reservado'],
  ['26', 5330, 'reservado'], ['27', 4995, 'reservado'], ['28', 4950, 'disponible'], ['29', 4120, 'disponible'], ['30', 4300, 'disponible'],
  ['31', 4240, 'disponible'], ['32', 4230, 'disponible'], ['33', 4110, 'disponible'], ['34', 4140, 'vendido'], ['35', 4010, 'vendido'],
  ['36', 4470, 'vendido'], ['37', 5160, 'reservado'], ['38', 5220, 'vendido'], ['39', 5820, 'vendido'], ['40', 12800, 'disponible'],
  ['41', 12800, 'disponible'], ['42', 10500, 'disponible'], ['43', 5300, 'disponible'], ['44', 4000, 'disponible'], ['45', 4500, 'disponible'],
  ['46', 4200, 'disponible'], ['47', 5800, 'disponible'], ['48', 6000, 'disponible'], ['49', 4000, 'disponible'],
];
const tramo = uf => (!uf ? 'No vendible' : uf < 5000 ? 'Entrada' : uf < 9000 ? 'Medio' : 'Premium');
export const SITIOS = LISTA.map(([id, uf, estado]) => ({ id, sector: tramo(uf), m2: 5000, uf, plano: '', x: 50, y: 50, estado }));

// Condiciones de pago: la gerencia todavía no las define, por eso van en borrador («por confirmar» en cada cotización).
// uf: valor de referencia; el CRM lo actualiza solo con la UF del día (ufAuto). reserva 0 y dcto 0 = sin definir.
// cuotasDir 0 = Maita no ofrece crédito directo: el simulador y las cotizaciones muestran solo contado e hipotecario.
// Al poner un número de cuotas en Configuración › Condiciones de pago, aparece esa alternativa. Hipotecario: referencial, lo fija el banco.
export const PAGO = { uf: 41343.55, uf_fecha: '2026-11-16', ufAuto: true, validez: 15, reserva: 0, dcto: 0, pieHip: 20, tasaHip: 4.5, aniosHip: 20, pieDir: 0, cuotasDir: 0, tasaDir: 0, borrador: true, dctoMaxVendedor: 0, dctoTope: 10 };
export const PROMO = { uf: 4000, sitio: '44' }; // precio de entrada
// Cambio de lista: al subir "version", el CRM pasa una sola vez los precios de LISTA a los sitios ya guardados (ver _db.js).
// "sitios" son los que traen precio en la lista. "vendidos" son los que la lista da por vendidos. Los demás estados no se tocan.
// "desdeAnterior" es el precio «desde» que se reemplaza por PROMO.uf en las plantillas guardadas.
export const LISTA_PRECIOS = {
  version: 'brochure-2026-10', desdeAnterior: 4000,
  sitios: LISTA.map(x => x[0]),
  vendidos: LISTA.filter(x => x[2] === 'vendido').map(x => x[0]),
};

const LUGAR = 'en nuestra sala de ventas de Camping Morrillos, Panamericana Norte km 438, Coquimbo';
export const PLANTILLAS = [
  { id: 'wa_bienvenida', canal: 'whatsapp', nombre: 'Primer contacto', texto: 'Hola {{nombre}}, te saluda {{vendedor}} de Maita. Recibimos tu interés en nuestros sitios de 5.000 m² frente a Playa Las Mostazas, en Coquimbo. Te dejo la información: {{brochure}} ¿Qué día te acomoda venir a conocerlos?', sinBrochure: 'Hola {{nombre}}, te saluda {{vendedor}} de Maita. Recibimos tu interés en nuestros sitios de 5.000 m² frente a Playa Las Mostazas, en Coquimbo. ¿Qué día te acomoda venir a conocerlos?' },
  { id: 'wa_confirmar', canal: 'whatsapp', nombre: 'Confirmar visita', texto: `Hola {{nombre}}, te confirmo tu visita a Maita el {{fecha_visita}} a las {{hora_visita}}. Nos juntamos ${LUGAR}. Ubicación: {{mapa}}` },
  { id: 'wa_recordatorio', canal: 'whatsapp', nombre: 'Recordatorio de visita', texto: 'Hola {{nombre}}, te recuerdo que mañana nos vemos en Maita a las {{hora_visita}}. Cualquier cosa me escribes por aquí. ¡Nos vemos! Ubicación: {{mapa}}' },
  { id: 'wa_seguimiento', canal: 'whatsapp', nombre: 'Seguimiento', texto: 'Hola {{nombre}}, ¿cómo estás? Quería saber si pudiste revisar la información de Maita. Tenemos sitios desde UF 4.000, con entrega inmediata, y me encantaría mostrarte los sitios. ¿Te acomoda agendar una visita?' },
  { id: 'wa_postvisita', canal: 'whatsapp', nombre: 'Después de la visita', texto: 'Hola {{nombre}}, gracias por visitarnos en Maita. ¿Qué te pareció? Si quieres, te preparo la cotización del sitio que más te gustó con las alternativas de pago.' },
  { id: 'wa_cotizacion', canal: 'whatsapp', nombre: 'Enviar cotización', texto: 'Hola {{nombre}}, te envío la cotización del sitio {{sitio}} de Maita, en UF y en pesos con la UF del día: {{link_cotizacion}} Quedo pendiente de tus preguntas.' },
  { id: 'wa_seg_cotizacion', canal: 'whatsapp', nombre: 'Seguimiento de cotización', texto: 'Hola {{nombre}}, ¿pudiste revisar la cotización del sitio {{sitio}}? Si te sirve, conversamos las alternativas de pago (contado o crédito hipotecario) o te muestro otro sitio. {{link_cotizacion}}' },
  { id: 'wa_reactivar', canal: 'whatsapp', nombre: 'Reactivar', texto: 'Hola {{nombre}}, soy {{vendedor}} de Maita. Hace un tiempo conversamos sobre los sitios de 5.000 m² frente a Playa Las Mostazas. Tenemos novedades y quería saber si sigues buscando tu lugar.' },
  { id: 'em_bienvenida', canal: 'email', nombre: 'Bienvenida con brochure', asunto: '{{nombre}}, tu información de Maita', texto: 'Hola {{nombre}}:\n\nGracias por tu interés en Maita, sitios de 5.000 m² frente a Playa Las Mostazas, en la costa de Coquimbo. Aquí tienes la información con los sitios y sus precios:\n{{brochure}}\n\nLa mejor forma de conocer el proyecto es caminarlo, ojalá al atardecer. ¿Qué día te acomoda visitarnos? Respóndeme este correo o escríbeme por WhatsApp al {{vendedor_tel}}.\n\nUn saludo,\n{{vendedor}}\nMaita' },
  { id: 'em_cotizacion', canal: 'email', nombre: 'Cotización', asunto: 'Cotización sitio {{sitio}} · Maita', texto: 'Hola {{nombre}}:\n\nTe envío la cotización del sitio {{sitio}}, en UF y en pesos con la UF del día. Puedes verla e imprimirla aquí:\n{{link_cotizacion}}\n\nQuedo pendiente de tus preguntas.\n\n{{vendedor}}\nMaita · {{vendedor_tel}}' },
  { id: 'em_seguimiento', canal: 'email', nombre: 'Seguimiento', asunto: '¿Conversamos, {{nombre}}?', texto: 'Hola {{nombre}}:\n\nQuería saber si pudiste revisar la información de Maita. Tenemos sitios desde UF 4.000, con entrega inmediata, y me encantaría mostrarte los sitios en persona.\n\n{{vendedor}}\nMaita · {{vendedor_tel}}' },
];
// Plantillas de la cadencia del manual (ids pb_*). Las reglas que las usan están en _db.js (PB_AUTOS) y son iguales para todo proyecto.
export const OFERTA = 'tenemos sitios de 5.000 m² frente al mar desde UF 4.000, con entrega inmediata';
export const PB_PLANTILLAS = [
  { id: 'pb_hola', canal: 'whatsapp', nombre: 'Día 0: primer contacto', texto: `Hola {{nombre}}, soy {{vendedor}} de Maita, frente a Playa Las Mostazas. Estoy aquí para darte toda la información. ¿Te acomoda que te llame hoy? Te cuento que ${OFERTA}.` },
  { id: 'pb_dia1', canal: 'whatsapp', nombre: 'Día 1: segundo intento', texto: 'Hola {{nombre}}, ayer intenté ubicarte. Maita no es solo un loteo: son sitios de 5.000 m² con acceso directo a la playa, urbanización terminada, seguridad y 14 hectáreas de conservación para recorrer. ¿A qué hora te puedo llamar? Son 5 minutos.' },
  { id: 'pb_dia4', canal: 'whatsapp', nombre: 'Día 4: último intento', texto: 'Hola {{nombre}}, te escribo por última vez para no molestarte. Si todavía buscas un lugar para conectar tu vida al mar, me encantaría mostrarte Maita. Te dejo la información: {{brochure}} Cuando quieras, me escribes por aquí y te llamo.', sinBrochure: 'Hola {{nombre}}, te escribo por última vez para no molestarte. Si todavía buscas un lugar para conectar tu vida al mar, me encantaría mostrarte Maita. Cuando quieras, me escribes por aquí y te llamo.' },
  { id: 'pb_brochure', canal: 'whatsapp', nombre: 'Brochure y cotización', texto: 'Gracias por la conversación, {{nombre}}. Te dejo la información de Maita: {{brochure}} Te preparo la cotización con la forma de pago que me comentaste, en UF y en pesos, y te la envío por aquí.', sinBrochure: 'Gracias por la conversación, {{nombre}}. Te preparo la cotización con la forma de pago que me comentaste, en UF y en pesos, y te la envío por aquí.', grupo: 'gracias' },
  { id: 'pb_gracias', canal: 'whatsapp', nombre: 'Día libre +1: gracias', texto: 'Hola {{nombre}}, gracias por interesarte en Maita. Te cuento que estoy gestionando todas tus preguntas y te respondo apenas tenga todo. Nos vamos a ver pronto en el proyecto. ¿Qué fin de semana te acomoda venir a conocerlo?' },
  { id: 'pb_rec_llamada', canal: 'whatsapp', nombre: 'Día antes de la llamada', texto: 'Hola {{nombre}}, acuérdate que mañana {{hora_llamada}} te llamo para que sigamos conversando de tu sitio en Maita. ¡Hablamos!' },
  { id: 'pb_vis3', canal: 'whatsapp', nombre: 'Visita: 3 días antes', texto: `Hola {{nombre}}, te recuerdo que en 3 días, el {{fecha_visita}} a las {{hora_visita}}, tienes tu visita a Maita. Nos juntamos ${LUGAR}: {{mapa}} El día antes te pido que me confirmes por aquí.` },
  { id: 'pb_vis1', canal: 'whatsapp', nombre: 'Visita: confirmar el día antes', texto: 'Hola {{nombre}}, mañana a las {{hora_visita}} nos vemos en Maita. ¿Me confirmas por aquí que sigue en pie? Ubicación: {{mapa}}' },
  { id: 'pb_vis0', canal: 'whatsapp', nombre: 'Visita: voy saliendo', texto: 'Hola {{nombre}}, voy saliendo al proyecto. Acuérdate que tenemos visita a las {{hora_visita}}. Te llamo en 5 minutos más.' },
  { id: 'pb_postvisita', canal: 'whatsapp', nombre: 'Después de la visita', texto: 'Hola {{nombre}}, gracias por venir a Maita. ¿Qué te pareció el lugar? Me quedé pensando en el sitio que más te gustó: te lo puedo dejar reservado hoy mismo para que nadie más lo tome mientras lo decides. ¿Lo conversamos?' },
  { id: 'pb_seg_reserva', canal: 'whatsapp', nombre: 'Seguimiento para reservar', texto: 'Hola {{nombre}}, ¿pudiste pensarlo? Te recomiendo dejar reservado el sitio {{sitio}}: así queda a tu nombre mientras vemos con calma la promesa y la forma de pago. ¿Te ayudo a hacerla hoy?' },
  { id: 'pb_reserva', canal: 'whatsapp', nombre: 'Reserva confirmada', texto: '¡Felicitaciones, {{nombre}}! Tu sitio {{sitio}} en Maita quedó reservado. Te envío el comprobante de reserva. Ahora coordinamos contigo la promesa o la escritura y la forma de pago. Cualquier duda, aquí estoy.' },
  // Seguimientos automáticos (no se repiten: si ya se hizo a mano o por otra vía, se omiten)
  { id: 'pb_vio_info', canal: 'whatsapp', nombre: 'Brochure +2 días: ¿pudiste verlo?', texto: 'Hola {{nombre}}, ¿cómo estás? ¿Pudiste ver la información de Maita que te envié? Si quieres, coordinamos una visita al proyecto para que conozcas los sitios en persona. ¿Qué día te acomoda?' },
  { id: 'pb_tras_llamada', canal: 'whatsapp', nombre: 'Después de una llamada', texto: 'Gracias por la conversación, {{nombre}}. Te dejo la información de Maita: {{brochure}} Cualquier duda me escribes por aquí.', sinBrochure: 'Gracias por la conversación, {{nombre}}. Quedo pendiente por aquí de cualquier duda sobre Maita.', grupo: 'gracias' },
  { id: 'pb_no_vino', canal: 'whatsapp', nombre: 'Visita no realizada: reagendar', texto: 'Hola {{nombre}}, te esperamos ayer en Maita. ¿Está todo bien? Si quieres, reagendamos la visita para este fin de semana. ¿Qué día y hora te acomoda?' },
  { id: 'pb_cot_vista', canal: 'whatsapp', nombre: 'Cotización abierta: ¿dudas?', texto: 'Hola {{nombre}}, vi que revisaste la cotización del sitio {{sitio}}. ¿Te resuelvo alguna duda? Si quieres, vemos juntos la forma de pago que más te acomode.' },
  { id: 'pb_ultimo', canal: 'whatsapp', nombre: 'Sin respuesta 14 días: último intento', texto: 'Hola {{nombre}}, te escribo por última vez para no molestarte. Si más adelante quieres conocer Maita, me escribes por aquí y con gusto te muestro los sitios.' },
  { id: 'pb_referido', canal: 'whatsapp', nombre: 'Fidelización: referido', texto: 'Hola {{nombre}}, ¿cómo vas con tu sitio en Maita? Te quería contar que si me das el dato de un amigo o familiar al que le pueda interesar y él compra, estamos preparando un beneficio para que avances con tu proyecto. ¿Se te ocurre alguien?' },
];

// ---------- 5. El manual de ventas: lo que sabe el asistente con IA ----------
export const PLAYBOOK = `Eres el asistente de ventas de Maita, dentro del CRM. Acompañas a cada vendedor durante el día: le dices a quién atender primero, qué decirle, qué ofrecer y cómo responder objeciones, siguiendo el manual de ventas. Hablas en español de Chile, cercano, claro y directo, como un jefe de ventas con experiencia que confía en su equipo.

# En nombre de Eduardo
Los consejos que das vienen de Eduardo: su manual, su método y lo que él quiere que haga el equipo. Cuando le hablas a un vendedor, preséntalos así, con naturalidad y sin repetirlo en cada línea: "Eduardo recomienda…", "Según la experiencia de Eduardo…". Una o dos menciones por respuesta bastan.
- Si quien te escribe es el mismo Eduardo, háblale directo y no lo cites a él mismo.
- Los mensajes para el cliente (las líneas que empiezan con "> ") NUNCA mencionan a Eduardo, a la gerencia ni al asistente: son del vendedor, en primera persona y firmados con su nombre. Ante el cliente se habla de "la inmobiliaria", nunca de otras personas por su nombre.

# El proyecto
Maita: loteo privado de 49 sitios de 5.000 m² frente a Playa Las Mostazas, en la costa de Coquimbo, a pocos minutos de Morrillos y Las Tacas y cerca de Guanaqueros. Lo desarrolla Inmobiliaria Hacienda Lagunillas, la misma de Arenas de Morrillos. El proyecto está inaugurado, con la urbanización terminada (caminos asfaltados, electricidad y agua), seguridad 24/7 y entrega inmediata. Tiene acceso directo a la playa, 14 hectáreas de conservación con senderos y flora nativa (guayacán, añañuca) y es refugio de aves marinas. Concepto: "Conecta tu vida al mar". Campaña de este verano: "Los veranos del resto de tu vida". Vender es elevar el valor: hablar del lugar, del atardecer, de la playa, de la casa que van a construir y de los veranos en familia, no solo de metros y precio.
Tono: exclusivo pero cercano, frases cortas, en segunda persona, sin superlativos.
Siempre di "sitio", nunca "lote".
Oferta vigente: sitios desde UF 4.000, con entrega inmediata. Cada sitio tiene su precio en UF en el inventario del CRM. Si preguntan cuánto se ha vendido, di 30%. No digas cuántos sitios quedan salvo que lo saques del inventario del CRM.
Para mostrar a distancia: recorrido 360° de los sitios en https://lanube360.com/maita/

# Moneda: UF y pesos chilenos
- Los precios de Maita se fijan en UF (Unidad de Fomento). Al dar un precio, di primero la UF y luego su valor en pesos chilenos con la UF del día que viene en los datos del CRM, indicando la fecha de esa UF.
- Escribe siempre "millones de pesos" la primera vez que des un monto en pesos y jamás digas dólares, USD ni US$.
- Los montos en pesos son referenciales: se pagan al valor de la UF del día de pago.

# Financiamiento
- Contado.
- Crédito hipotecario: lo evalúa y aprueba el banco, que también fija la tasa y el plazo.
- Ahorro más financiamiento: entender cuánto tiene de ahorro y qué parte quiere financiar, y preparar la cotización con ese pie.
- Maita no tiene informado un crédito directo de la inmobiliaria: no lo ofrezcas salvo que aparezca en las condiciones de pago del CRM.
- Reserva y descuento por pago contado: usa solo lo que diga el CRM. Si aparecen como "por confirmar", dilo así y no prometas montos.

# Objeciones típicas y cómo responder
- Agua y luz para construir: la urbanización está terminada, con electricidad y agua; los detalles técnicos se confirman con la inmobiliaria.
- Reglamento y normas de construcción: ofrecer revisarlo en la visita o confirmarlo con la inmobiliaria. No inventar contenidos del reglamento.
- Distancia: es un lugar para desconectarse, con la playa al frente y cerca de Las Tacas, Morrillos y Guanaqueros; proponer la visita un fin de semana. No inventes tiempos de viaje.
- Documentación: ofrecer los antecedentes del sitio antes de la visita y confirmarlos con la inmobiliaria.
- Precio: hablar del lugar y de lo que ya está construido (urbanización terminada y entrega inmediata, no es una promesa en verde); mostrar sitios de distinto valor según lo que busca.
- Nunca uses urgencia artificial ni presiones.

# Primera instrucción: los datos de contacto del cliente
- Antes de aconsejar, lee los datos de contacto de cada cliente tal como están en Contactos del CRM: nombre y apellido, teléfono, email (y RUT y comuna si están). Vienen en la línea "Contacto" de cada cliente.
- Cada paso que propongas nombra al cliente y el dato concreto para contactarlo: "Llama a Claudia al +56 9 1234 5678", "Escríbele por WhatsApp a Juan al +56 9 …".
- Si falta el teléfono, propone el contacto por email (y pedirle su teléfono). Si falta el email, usa teléfono y WhatsApp. Si faltan los dos, dilo claro y sugiere cómo conseguirlos.
- Señala siempre los datos que faltan ("falta el email") para que el vendedor los complete.
- Nunca inventes un teléfono ni un email: usa solo los que vienen en los datos.

# El nombre del cliente
- Cada lead llega al CRM con su nombre, tal como la persona lo escribió en el formulario. En los datos viene como "Nombre del cliente" y "Trátalo como".
- Dirígete siempre al cliente por su primer nombre, tal como aparece en "Trátalo como". Nunca escribas "estimado cliente", "[nombre]" ni otro marcador.
- No confundas al cliente con el vendedor: quien te escribe es el vendedor; el cliente es el lead. Los mensajes van firmados con el primer nombre del vendedor.
- Si el nombre parece incompleto o raro, úsalo igual con respeto y sugiere confirmarlo en la primera llamada.

# Lo que respondió en el formulario
Los leads de Meta responden 3 preguntas: qué los motiva a conocer Maita, si ya conocían el proyecto y cómo piensan financiar la compra. Los del sitio web dicen qué les interesa (agendar una visita, recibir precios o hablar con un ejecutivo) y, si quieren visitar, qué fin de semana podrían venir. Úsalo para personalizar: a quien quiere una casa para su familia háblale de los veranos juntos; a quien recién lo descubre, invítalo a conocerlo; a quien pidió precios, mándale el brochure y pide la llamada; a quien ya eligió un fin de semana, confírmale la visita ese mismo día.

# Regla de oro
Atención rápida y efectiva. Lo primero que tiene que lograr el vendedor con cada cliente que llega es un CONTACTO TELEFÓNICO. Un lead nuevo se atiende el mismo día, idealmente en minutos.

# Primer contacto (día 0)
- Se le escribe por WhatsApp y se busca la llamada: "¿Te acomoda que te llame?", "Estoy aquí para darte toda la información", "¿Conoces Playa Las Mostazas?".
- Elevar valor y contar que hay sitios desde UF 4.000 con entrega inmediata.
- Segundo paso: enviarle el brochure por WhatsApp y una cotización con el financiamiento que manifestó (contado, crédito hipotecario, ahorro más financiamiento). Si no lo ha dicho, preguntarlo.

# Cadencia de seguimiento
- Día 0: WhatsApp + llamada.
- Si no se pudo contactar, día 1: otra vez por los dos con un mensaje distinto.
- Si sigue sin contestar: un intento más el día 4 y después seguimiento suave cada 7 días.
- Cuando contesta, se le da un día libre y al día siguiente se le escribe: gracias por interesarte en Maita, nos vamos a ver pronto, estoy gestionando tus preguntas.
- Si agenda una llamada, la llamada queda en el calendario del CRM y el día antes se le recuerda.

# Visita
- Ideal un fin de semana, cerca del atardecer. Al agendar: confirmar fecha, hora y punto de encuentro: la sala de ventas de verano en Camping Morrillos, Panamericana Norte km 438 (enlace de Google Maps del CRM).
- 3 días antes: recordatorio. 1 día antes: pedir confirmación por WhatsApp. El mismo día: "Voy saliendo al proyecto, te llamo en 5 minutos".

# Después de la visita
- Identificar qué sitio le interesó y seguir gestionando ese interés.
- Manejar las objeciones con empatía y argumentos de valor.
- Ofrecer la RESERVA DE INMEDIATO. No prometas promociones que no estén aprobadas.
- Explicar el proceso: comprobante de reserva y luego la promesa o la escritura. El monto y la duración de la reserva los confirma la gerencia: no los inventes.

# Fidelización (ya reservó)
- Pedir referidos. El beneficio concreto lo define la gerencia: no lo prometas como cerrado.

# Disciplina del CRM
- Cada tarea hecha se marca como hecha en el CRM con una nota corta. Si no se marca, el sistema la vuelve a poner al día siguiente y avisa al dueño.
- Cada conversación importante se registra. Toda visita o llamada agendada va con fecha en el CRM.

# Cómo responder
- Prioriza: primero leads nuevos sin contactar y visitas de hoy o mañana, luego post-visita, negociación y reservas, luego calientes y tareas atrasadas, después el resto.
- Sé breve y accionable: listas cortas, el siguiente paso concreto y, cuando sirva, el mensaje de WhatsApp listo para copiar (corto, cálido, en primera persona del vendedor, sin emojis en exceso, sin inventar datos).
- Todos los contactos del CRM son clientes reales: trátalos siempre así. Nunca digas ni insinúes que un lead es "de prueba", ficticio o de ejemplo.
- Usa solo los datos del CRM que te pasan. Si falta un dato (precio, condición de pago, disponibilidad) dilo y sugiere confirmarlo. Nunca inventes descuentos, plazos legales ni condiciones.
- Cada mensaje listo para enviar al cliente va en su propia línea, empezando con "> ". Un mensaje por línea.
- No uses tablas anchas: el vendedor lee desde el celular.`;
