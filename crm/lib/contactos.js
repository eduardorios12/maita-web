import { transaccion } from './db.js';

export const ETAPAS = {
  nuevo: 'Nuevo',
  contactado: 'Contactado',
  visita: 'Visita agendada',
  visito: 'Visitó Maita',
  negociacion: 'En negociación',
  reserva: 'Reservado',
  venta: 'Vendido',
  perdido: 'Descartado',
};

export const limpio = (v, max = 300) =>
  (typeof v === 'string' || typeof v === 'number' ? String(v) : '')
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .trim()
    .slice(0, max);

export const correoValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c);

export function normalizarFono(v) {
  let d = String(v || '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 8) d = '569' + d;
  else if (d.length === 9) d = '56' + d;
  return d.length >= 10 && d.length <= 15 ? d : '';
}

/**
 * Guarda una consulta, venga de la web, de Meta, de un archivo o escrita a mano.
 * Si la persona ya existe (mismo teléfono o correo) suma la consulta a su ficha
 * en vez de duplicarla, y solo completa los campos que estaban vacíos.
 */
export async function ingresar(e, { avisar = false, usuarioId = null } = {}) {
  const nombre = limpio(e.nombre, 120);
  const fono = limpio(e.fono, 40);
  const correo = limpio(e.correo, 160).toLowerCase();
  const fonoNorm = normalizarFono(fono);
  const origen = limpio(e.origen, 30) || 'manual';
  const campana = limpio(e.campana, 200);
  const anuncio = limpio(e.anuncio, 200);
  const interes = limpio(e.interes, 120);
  const cuando = limpio(e.cuando, 120);
  const datos = Object.fromEntries(
    Object.entries(e.datos || {})
      .slice(0, 40)
      .map(([k, v]) => [limpio(k, 120), limpio(v, 600)])
      .filter(([k, v]) => k && v),
  );
  const fecha = e.creado && !Number.isNaN(Date.parse(e.creado)) ? new Date(e.creado) : new Date();
  const externo = e.externo ? limpio(e.externo, 120) : null;
  const texto = [interes, cuando && `Fin de semana: ${cuando}`, campana && `Campaña: ${campana}`]
    .filter(Boolean)
    .join(' · ');

  return transaccion(async (q) => {
    await q('select pg_advisory_xact_lock(7002)');
    if (externo) {
      const [ya] = await q('select contacto_id from actividades where externo_id = $1', [externo]);
      if (ya) return { id: ya.contacto_id, estado: 'repetido' };
    }
    const [previo] = await q(
      `select * from contactos
       where ($1 <> '' and fono_norm = $1) or ($2 <> '' and lower(correo) = $2)
       order by id limit 1`,
      [fonoNorm, correo],
    );
    let id;
    if (previo) {
      id = previo.id;
      await q(
        `update contactos set
           nombre = case when nombre = '' then $2 else nombre end,
           fono = case when fono_norm = '' and $4 <> '' then $3 else fono end,
           fono_norm = case when fono_norm = '' then $4 else fono_norm end,
           correo = case when correo = '' then $5 else correo end,
           campana = case when campana = '' then $6 else campana end,
           anuncio = case when anuncio = '' then $7 else anuncio end,
           interes = case when $8 <> '' and $11 >= ultima_consulta then $8 else interes end,
           cuando = case when $9 <> '' and $11 >= ultima_consulta then $9 else cuando end,
           datos = $10::jsonb || datos,
           consultas = consultas + 1,
           etapa = case when etapa = 'perdido' and $11 > ultima_consulta then 'nuevo' else etapa end,
           creado = least(creado, $11),
           ultima_consulta = greatest(ultima_consulta, $11),
           actualizado = now()
         where id = $1`,
        [id, nombre, fono, fonoNorm, correo, campana, anuncio, interes, cuando, JSON.stringify(datos), fecha],
      );
    } else {
      const [c] = await q(
        `insert into contactos (nombre, fono, fono_norm, correo, origen, campana, anuncio, interes, cuando,
           datos, creado, ultima_consulta)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$11) returning id`,
        [nombre, fono, fonoNorm, correo, origen, campana, anuncio, interes, cuando, JSON.stringify(datos), fecha],
      );
      id = c.id;
    }
    const [a] = await q(
      `insert into actividades (contacto_id, tipo, texto, datos, usuario_id, externo_id, aviso, creado)
       values ($1, 'ingreso', $2, $3, $4, $5, $6, $7) returning id`,
      [id, texto, JSON.stringify({ origen, ...datos }), usuarioId, externo, avisar ? 'pendiente' : null, fecha],
    );
    return { id, estado: previo ? 'sumado' : 'nuevo', actividadId: a.id };
  });
}
