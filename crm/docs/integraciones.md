# Leads y CRM de Maita

## Rutas
| Ruta | Qué es |
|---|---|
| `/crm` | CRM de ventas (con usuario y contraseña) |
| `POST /api/lead` | Recibe el formulario de maita.cl, califica, guarda y avisa |
| `/api/hook?a=meta` | Webhook de los formularios de Meta |
| `/api/brochure` | Brochure oficial en PDF |
| `/cotizacion?n=…&k=…` | Cotización pública para el cliente |

## Dónde se guardan los leads
En un **Vercel Blob privado**, solo de Maita. Todo vive en `crm/db.json`, con respaldo diario. Las variables de entorno están en el `README.md`.

## Google Sheets (copia de cada lead)
Planilla opcional de respaldo (por ejemplo "Leads Maita (CRM)").
1. En la planilla: **Extensiones > Apps Script**. Borra lo que haya y pega el contenido de `docs/apps-script-sheets.js` (con la clave real en `CLAVE`). Guarda.
2. **Implementar > Nueva implementación**. Tipo: **Aplicación web**. Ejecutar como: **Yo**. Quién tiene acceso: **Cualquier usuario**. Implementar y autorizar.
3. Copia la URL de la aplicación web (termina en `/exec`) y pégala en Vercel como `GOOGLE_SHEETS_WEBHOOK_URL`.
4. `GOOGLE_SHEETS_SECRET` en Vercel debe ser igual a `CLAVE` del script (evita que otros escriban en la planilla).

## Google Chat (aviso inmediato al equipo)
1. En Google Chat crea un espacio, por ejemplo "Ventas Maita".
2. Nombre del espacio > **Apps e integraciones > Webhooks > Agregar webhook**, nombre "Leads web".
3. Copia la URL y pégala en Vercel como `GOOGLE_CHAT_WEBHOOK_URL`.
Cada lead llega con su temperatura (🔥 caliente, 🌤️ tibio, ❄️ frío), sus respuestas, un link directo a su WhatsApp y el link a su ficha en el CRM.

## WhatsApp automático al cliente
Hoy funciona así: desde el CRM, ventas responde con plantillas en un clic y el brochure en PDF.

Para que el brochure le llegue **solo**, sin que el cliente toque nada, se necesita la **API de WhatsApp Business (Meta Cloud API)**:
1. Cuenta de Meta Business verificada y una app en developers.facebook.com con el producto WhatsApp.
2. Un número dedicado para la API (no puede estar usándose en la app normal de WhatsApp ni en WhatsApp Business del celular).
3. Un token permanente (usuario del sistema) y el **Phone number ID**.
4. Una plantilla aprobada por Meta, categoría *Marketing* o *Utility*, llamada `brochure_maita`, idioma `es`, con:
   - Encabezado: **Documento**.
   - Cuerpo, por ejemplo: `Hola {{1}}, gracias por tu interés en Maita. Te enviamos el brochure con los sitios de 5.000 m² frente a Playa Las Mostazas. ¿Qué día te acomoda visitarnos?`
5. En Vercel: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, y si cambias el nombre o idioma de la plantilla, `WHATSAPP_TEMPLATE` y `WHATSAPP_TEMPLATE_LANG`.

Con eso, en el CRM aparece el botón "Enviar brochure (API)". Meta cobra por estos mensajes.
Alternativas con el mismo código adaptado: Twilio, 360dialog o Wati (todas usan la misma plantilla aprobada de Meta).

## Medición de campañas
Los UTM (`utm_source`, `utm_campaign`, `utm_content`…) y `fbclid` que manda el formulario se guardan en cada lead y se ven en el CRM.

## Calificación (puntaje 0–100)
Los puntos de cada respuesta están en `PTS` y `BONO` de `api/_proyecto.js`. Caliente ≥ 70 · Tibio 45–69 · Frío < 45. Es una propuesta, por validar.

## Análisis de marketing (pestaña del CRM)

La pestaña **Análisis de marketing** (roles con permiso de reportes) junta tres cosas:

- **CRM**: embudo lead → contactado → visita agendada → visitó → reserva → vendido, calidad de los leads (cómo pagarían, cuándo comprarían) y leads por anuncio/conjunto/campaña de Meta (usa `utm_content` = nombre del anuncio y `utm_term` = conjunto). Funciona siempre, sin configurar nada.
- **Anuncios (Meta / Google Ads)**: gasto, impresiones, alcance, clics, leads según la plataforma → CTR, CPC, costo por lead, por visita y por reserva.
- **Sitio web (GA4)** y **Comportamiento (Clarity)**.

Los datos se guardan en `db.marketing` (`api/_marketing.js`). Cargar dos veces el mismo día y anuncio reemplaza la fila; si una fila es un total de varios días (`fecha` → `fecha_fin`) se prorratea al filtrar por período.

### Formas de cargar datos

1. **CSV o a mano**, desde Análisis de marketing › Datos y conexiones. Reconoce las columnas de la exportación del Administrador de anuncios de Meta (español o inglés), de GA4 (Adquisición de tráfico) y una plantilla descargable.
2. **Desde otra máquina** (Adspirer, Make, Zapier, Apps Script): `POST /api/hook?a=mkt` con cabecera `x-api-key: INGEST_KEY` y cuerpo
   `{"tipo":"ads"|"web"|"clarity","fuente":"adspirer","reemplazar":true,"rows":[{"fecha":"2026-11-30","anuncio":"Rincón escondido","gasto":15000,"impresiones":12000,"clics_enlace":180,"leads":6}]}`.
3. **Conectores directos** (se descargan solos cada día a las 9:00 con el cron, y con el botón «Actualizar ahora»). Se activan al agregar las variables en Vercel:

| Conector | Variables | Qué trae |
|---|---|---|
| Meta Marketing API | `META_ADS_TOKEN`, `META_AD_ACCOUNT_ID` | Insights por anuncio y por día, últimos 30 días |
| GA4 Data API | `GA4_PROPERTY_ID`, `GA4_SA_JSON` | Sesiones, usuarios, eventos clave por fuente/medio/campaña y día, últimos 30 días. **Tiempo real** (usuarios activos en los últimos 30 min, páginas, dispositivos, eventos) en la pestaña Sitio web, se refresca cada minuto |
| Clarity Data Export | `CLARITY_TOKEN` | Sesiones, scroll, tiempo activo, % clics de rabia / muertos / vuelta rápida del último día |

### Pasos para crear las credenciales

**GA4 (con tiempo real)**
1. En console.cloud.google.com crea o elige un proyecto y activa la **Google Analytics Data API**.
2. IAM y administración › Cuentas de servicio › crear cuenta › Claves › Agregar clave › **JSON** (se descarga un .json).
3. Google Analytics › Administrar › Gestión de acceso a la propiedad › agrega el email de la cuenta de servicio (`…@….iam.gserviceaccount.com`) con rol **Lector**.
4. Vercel › proyecto maita-crm › Settings › Environment Variables: `GA4_PROPERTY_ID` = el número de la propiedad y `GA4_SA_JSON` = el contenido completo del .json. Volver a publicar.

**Meta Ads**
1. business.facebook.com › Configuración del negocio › Usuarios › **Usuarios del sistema** › agregar (rol administrador) y asignarle la cuenta publicitaria.
2. **Generar token** con la app de la inmobiliaria y los permisos `ads_read` y `read_insights` (sin vencimiento).
3. Vercel: `META_ADS_TOKEN` = el token, `META_AD_ACCOUNT_ID` = número de la cuenta publicitaria (act_XXXX).

**Clarity**
1. clarity.microsoft.com › proyecto del sitio › Settings › **Data Export** › Generate new API token.
2. Vercel: `CLARITY_TOKEN` = el token. (La API de Clarity entrega solo el último día y 10 consultas diarias: el CRM consulta una vez al día.)
