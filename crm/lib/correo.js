import nodemailer from 'nodemailer';
import { leerAjuste, q } from './db.js';

export const CORREO_DEFECTO = {
  activo: false,
  destino: 'ventas@maita.cl',
  servidor: '',
  puerto: 465,
  usuario: '',
  clave: '',
};

const ORIGEN = { web: 'la página web', meta: 'una campaña de Meta', manual: 'ingreso manual', importado: 'un archivo' };

function transporte(a) {
  return nodemailer.createTransport({
    host: a.servidor,
    port: Number(a.puerto),
    secure: Number(a.puerto) === 465,
    requireTLS: Number(a.puerto) !== 465,
    auth: { user: a.usuario, pass: a.clave },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

export async function enviarPrueba(a) {
  await transporte(a).sendMail({
    from: { name: 'CRM Maita', address: a.usuario },
    to: a.destino,
    subject: 'Prueba de avisos del CRM de Maita',
    text: 'Si lees este correo, los avisos de contactos nuevos quedaron funcionando.',
  });
}

// Toma los avisos pendientes de a uno, para que dos procesos no manden el mismo.
export async function enviarPendientes(base) {
  const a = { ...CORREO_DEFECTO, ...(await leerAjuste('correo')) };
  if (!a.activo || !a.servidor) return 0;
  await q(
    `update actividades set aviso = 'pendiente' where aviso = 'enviando' and creado < now() - interval '10 minutes'
       and creado > now() - interval '1 day'`,
  );
  let enviados = 0;
  for (let i = 0; i < 20; i++) {
    const [p] = await q(
      `update actividades set aviso = 'enviando' where id = (
         select id from actividades where aviso = 'pendiente' and creado > now() - interval '2 days'
         order by id limit 1 for update skip locked) returning id, contacto_id, texto, datos`,
    );
    if (!p) break;
    const [c] = await q('select * from contactos where id = $1', [p.contacto_id]);
    try {
      await transporte(a).sendMail({
        from: { name: 'CRM Maita', address: a.usuario },
        to: a.destino,
        ...(c.correo ? { replyTo: c.correo } : {}),
        subject: `Nuevo contacto de Maita: ${c.nombre || c.correo || c.fono}`,
        text: [
          `Llegó por ${ORIGEN[p.datos.origen] || p.datos.origen}.`,
          '',
          `Nombre: ${c.nombre || '-'}`,
          `Teléfono: ${c.fono || '-'}`,
          `Correo: ${c.correo || '-'}`,
          p.texto ? `Consulta: ${p.texto}` : null,
          '',
          base ? `Ver la ficha: ${base}/#c${c.id}` : null,
        ]
          .filter((l) => typeof l === 'string')
          .join('\n'),
      });
      await q(`update actividades set aviso = 'enviado' where id = $1`, [p.id]);
      enviados++;
    } catch (e) {
      console.error('aviso', p.id, e.code || e.message);
      await q(`update actividades set aviso = 'pendiente' where id = $1`, [p.id]);
      break;
    }
  }
  return enviados;
}
