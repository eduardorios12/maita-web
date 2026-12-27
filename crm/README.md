# CRM de Maita

El mismo CRM de Polcura, Changanal y los demás proyectos, con los datos y la marca de Maita. Todo lo propio del proyecto vive en `api/_proyecto.js` (sitios y precios, condiciones de pago, preguntas y puntaje, plantillas, manual del asistente).

## Qué hay
- `/crm`: leads, pauta del día, simulador, cotizaciones, reportes y asistente de ventas. Se instala en el teléfono.
- `/cotizacion?n=…&k=…`: cotización para el cliente.
- `/api/lead`: donde el formulario de maita.cl deja los contactos. Dirección completa: `https://<dirección del CRM>/api/lead`.
- Los datos se guardan en un Blob **privado** de Vercel, solo de Maita. Nada de clientes queda en este repositorio.

## Publicar en Vercel
Es un proyecto de Vercel aparte del sitio web. Se publica sin build (`dist/` más las funciones de `api/`).

1. Crear el proyecto con el nombre `maita-crm`.
2. Storage › Create › Blob, **privado**, región São Paulo, conectado al proyecto (crea `BLOB_READ_WRITE_TOKEN`).
3. Variables de entorno (Settings › Environment Variables). Después de cambiarlas hay que hacer Redeploy.

| Variable | Valor |
|---|---|
| `CRM_PASSWORD` | Obligatoria. Clave para crear el primer administrador |
| `CRM_SECRET` | Obligatoria. Texto largo al azar (firma las sesiones) |
| `NOTIFY_EMAIL` | `ventas@maita.cl`: recibe un correo por cada contacto |
| `RESEND_API_KEY` | Clave de resend.com, necesaria para que salgan los correos |
| `EMAIL_FROM` | Remitente, cuando maita.cl esté verificado en Resend. Sin esto Resend solo entrega al correo dueño de la cuenta: crearla con ventas@maita.cl |
| `META_VERIFY_TOKEN`, `META_PAGE_TOKEN`, `META_APP_SECRET` | Leads de Meta en el momento (webhook `/api/hook?a=meta`) |
| `ANTHROPIC_API_KEY` | Asistente con IA. Sin ella el resto funciona igual |
| `INGEST_KEY` | Solo para Zapier, Make u otros sistemas |
| `PUBLIC_URL` | Solo si el CRM usa un dominio propio |

4. Abrir `/crm` y crear el administrador con `CRM_PASSWORD`.

## Leads de Meta
Tres caminos, sirven juntos y no duplican:
- **Webhook**: llegan en el momento. Ver `docs/crm.md`.
- **Google Sheet**: Configuración › Integraciones › Planilla de Meta › Copiar script. Pasa los nuevos cada 10 minutos.
- **CSV**: Contactos › Importar CSV, con el archivo que baja el Administrador de anuncios.

## Formulario del sitio
`POST /api/lead` con JSON `{ nombre, fono, mail, interes, cuando, pagina, referencia, utm_*, fbclid }`. Responde `{"ok":true}` solo cuando el contacto quedó guardado.

## Diferencias con el CRM de Polcura
- Crédito directo solo aparece si se le ponen cuotas en Configuración › Condiciones de pago.
- El brochure es siempre el oficial en PDF.
- Los leads del webhook de Meta también avisan por correo, y si Meta no entrega los datos se vuelven a pedir.
- Botón «+ Sitio» en Sitios y precios.

## Pruebas
`npm test` (usa un archivo local, no toca datos reales). Para verlo en el computador: `npm run local` y abrir http://localhost:4100/crm (clave `maita-local`).

Más detalle: `docs/crm.md`, `docs/integraciones.md`, `docs/asistente-ventas.md`.
