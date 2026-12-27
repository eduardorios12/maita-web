import { ErrorVisible, guardarAjuste, leerAjuste, q } from './db.js';
import { ingresar } from './contactos.js';

const GRAPH = () => process.env.META_GRAPH || 'https://graph.facebook.com/v26.0';
const CAMPOS_BASE = 'id,created_time,ad_id,form_id,field_data';
const CAMPOS = `${CAMPOS_BASE},ad_name,campaign_name,platform,is_organic`;

async function pedir(ruta, params, token) {
  const u = new URL(`${GRAPH()}/${ruta}`);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  const r = await fetch(u, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) {
    const e = new ErrorVisible(502, `Meta respondió: ${j.error?.message || `error ${r.status}`}`);
    e.codigo = j.error?.code;
    throw e;
  }
  return j;
}

async function todas(ruta, params, token, maximo = 50) {
  const filas = [];
  let after = '';
  for (let i = 0; i < maximo; i++) {
    const j = await pedir(ruta, { ...params, limit: '100', after }, token);
    filas.push(...(j.data || []));
    after = j.paging?.next ? j.paging.cursors?.after : '';
    if (!after) break;
  }
  return filas;
}

// Los formularios instantáneos cambian los nombres de sus campos según el idioma.
export function leerCampos(campos) {
  const r = { nombre: '', apellido: '', correo: '', fono: '', datos: {} };
  for (const [clave, valor] of campos) {
    const k = clave.toLowerCase().trim();
    if (['full_name', 'nombre_completo', 'nombre completo'].includes(k)) r.completo = valor;
    else if (['first_name', 'nombre'].includes(k)) r.nombre = valor;
    else if (['last_name', 'apellido', 'apellidos'].includes(k)) r.apellido = valor;
    else if (['email', 'correo', 'correo_electrónico'].includes(k)) r.correo = valor;
    else if (['phone_number', 'phone', 'teléfono', 'número_de_teléfono'].includes(k)) r.fono = valor;
    else if (valor) r.datos[k.replace(/_/g, ' ')] = String(valor).replace(/_/g, ' ');
  }
  return { ...r, nombre: r.completo || `${r.nombre} ${r.apellido}`.trim() };
}

export async function probar({ pagina, token }) {
  const p = await pedir(pagina, { fields: 'name,access_token' }, token);
  const formularios = await todas(`${pagina}/leadgen_forms`, { fields: 'id,name,status' }, p.access_token || token);
  return { nombre: p.name, formularios: formularios.map((f) => f.name) };
}

export async function sincronizar({ forzar = false } = {}) {
  const a = await leerAjuste('meta');
  if (!a.token || !a.pagina) return { conectado: false };
  // Un solo proceso a la vez, y no más de una pasada cada tres minutos.
  const [turno] = await q(
    `insert into ajustes values ('meta_turno', to_jsonb(now()))
     on conflict (clave) do update set valor = excluded.valor
     where (ajustes.valor #>> '{}')::timestamptz < now() - make_interval(secs => $1) returning clave`,
    [forzar ? 20 : 180],
  );
  if (!turno) return { conectado: true, enCurso: true };
  const estado = await leerAjuste('meta_estado');
  const inicio = Date.now();
  const desde = Math.floor((estado.hasta ? estado.hasta - 864e5 : inicio - 90 * 864e5) / 1000);
  try {
    const p = await pedir(a.pagina, { fields: 'access_token' }, a.token);
    const token = p.access_token || a.token;
    const formularios = (await todas(`${a.pagina}/leadgen_forms`, { fields: 'id,name' }, token)).filter(
      (f) => !a.filtro || f.name.toLowerCase().includes(a.filtro.toLowerCase()),
    );
    let nuevos = 0;
    for (const f of formularios) {
      const params = {
        fields: CAMPOS,
        filtering: JSON.stringify([{ field: 'time_created', operator: 'GREATER_THAN', value: desde }]),
      };
      let leads;
      try {
        leads = await todas(`${f.id}/leads`, params, token);
      } catch (e) {
        if (e.codigo !== 100) throw e;
        leads = await todas(`${f.id}/leads`, { ...params, fields: CAMPOS_BASE }, token);
      }
      for (const l of leads) {
        const c = leerCampos((l.field_data || []).map((d) => [d.name, (d.values || []).join(', ')]));
        const r = await ingresar(
          {
            ...c,
            origen: 'meta',
            campana: l.campaign_name || (l.is_organic ? 'Orgánico' : ''),
            anuncio: l.ad_name,
            datos: { ...c.datos, formulario: f.name, plataforma: l.platform },
            creado: l.created_time,
            externo: `meta:${l.id}`,
          },
          { avisar: inicio - Date.parse(l.created_time) < 864e5 },
        );
        if (r.estado !== 'repetido') nuevos++;
      }
    }
    await guardarAjuste('meta_estado', { hasta: inicio, ultima: inicio, nuevos, formularios: formularios.length });
    return { conectado: true, nuevos, formularios: formularios.length };
  } catch (e) {
    await guardarAjuste('meta_estado', { ...estado, ultima: inicio, error: e.message });
    throw e;
  }
}
