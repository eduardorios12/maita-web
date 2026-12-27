# CRM de Maita

Recibe los contactos del formulario de la web y de los formularios de Meta, y permite hacerles seguimiento.
Vive en su propio proyecto de Vercel, separado de la página, para que siga igual cuando la web cambie de hosting.

- `api/index.js`: todas las rutas. `POST /api/lead` es pública (la usa la web); lo demás pide sesión.
- `lib/`: base de datos, claves, ingreso de contactos, avisos por correo y conexión con Meta.
- `public/`: la pantalla del CRM. `importar.js` lee los CSV de Meta y SharpSpring.
- `vercel.json`: cada 5 minutos `/api/cron` trae contactos de Meta y reintenta avisos pendientes.

## Variables en Vercel

| Variable | Para qué |
| --- | --- |
| `DATABASE_URL` | Base Postgres. La pone sola la integración Neon. |
| `CRM_CORREO` | Correo de la cuenta administradora. |
| `CRM_CLAVE` | Su clave, mínimo 8 caracteres. Cambiarla y volver a publicar repone la clave si se olvida. |

El token de Meta y la casilla que manda avisos se configuran dentro del CRM, en Ajustes. Nada de eso va en el código.

## Probar en local

    npm install
    DATABASE_URL=postgres://... npm test        # usa una base vacía: las pruebas borran contactos
    DATABASE_URL=postgres://... CRM_CORREO=a@b.cl CRM_CLAVE=12345678 npm run dev
