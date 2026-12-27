// Necesita una base vacía: DATABASE_URL=postgres://... npm test
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';

process.env.CRM_CORREO = 'admin@prueba.cl';
process.env.CRM_CLAVE = 'clave-de-prueba';
const { servidor } = await import('./servidor.js');
const { cerrar, q, guardarAjuste } = await import('../lib/db.js');
const { interpretar, leerTabla } = await import('../public/importar.js');

let base;
let galleta = '';
const pedir = async (ruta, metodo = 'GET', cuerpo, cab = {}) => {
  const r = await fetch(`${base}/api/${ruta}`, { method: metodo, headers: { cookie: galleta, ...(cuerpo ? { 'content-type': 'application/json' } : {}), ...cab }, body: cuerpo && JSON.stringify(cuerpo) });
  return { estado: r.status, cab: r.headers, j: await r.json().catch(() => null) };
};
const lead = { nombre: 'Ana Pérez', fono: '+56 9 1234 5678', mail: 'Ana@Ejemplo.cl', interes: 'Agendar una visita', cuando: 'Sábado 9 de enero', pagina: '/v2', utm_source: 'ig', utm_campaign: 'verano', empresa: '' };

before(async () => {
  servidor.listen(0);
  await once(servidor, 'listening');
  base = `http://localhost:${servidor.address().port}`;
  await q('truncate contactos, actividades, intentos restart identity cascade');
  await q(`delete from usuarios where rol <> 'admin'`);
  await q(`delete from ajustes where clave like 'meta%' or clave = 'correo'`);
});
after(async () => { servidor.close(); servidor.closeAllConnections(); await cerrar(); });

test('sin sesión no se ve ni se cambia nada', async () => {
  for (const [r, m] of [['inicio', 'GET'], ['contactos/1', 'GET'], ['ajustes', 'GET'], ['contactos/1', 'PATCH'], ['contactos/1', 'DELETE'], ['importar', 'POST'], ['usuarios', 'POST'], ['sincronizar', 'POST']])
    assert.equal((await pedir(r, m, m === 'GET' ? undefined : {})).estado, 401, `${m} ${r}`);
});

test('el formulario guarda desde otro dominio, no duplica y descarta robots', async () => {
  const pre = await fetch(`${base}/api/lead`, { method: 'OPTIONS', headers: { origin: 'https://maita.cl' } });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('access-control-allow-origin'), '*');
  const r = await pedir('lead', 'POST', lead);
  assert.deepEqual([r.estado, r.j], [200, { ok: true }]);
  await pedir('lead', 'POST', { ...lead, nombre: 'Otro', mail: 'ana2@ejemplo.cl', fono: '912345678', interes: 'Recibir precios' });
  assert.deepEqual((await pedir('lead', 'POST', { ...lead, fono: '999999999', mail: 'robot@x.cl', empresa: 'x' })).j, { ok: true });
  assert.equal((await pedir('lead', 'POST', { nombre: 'Sin datos', fono: '12', mail: 'no' })).estado, 400);
  const cs = await q('select * from contactos');
  assert.equal(cs.length, 1);
  assert.deepEqual([cs[0].nombre, cs[0].correo, cs[0].consultas, cs[0].interes, cs[0].campana], ['Ana Pérez', 'ana@ejemplo.cl', 2, 'Recibir precios', 'verano']);
  assert.equal(cs[0].fono_norm, '56912345678');
});

test('envíos simultáneos de la misma persona quedan en una ficha', async () => {
  await Promise.all(Array.from({ length: 6 }, () => pedir('lead', 'POST', { ...lead, fono: '987654321', mail: 'par@ejemplo.cl' })));
  const [c] = await q(`select count(*)::int n, max(consultas) m from contactos where correo = 'par@ejemplo.cl'`);
  assert.deepEqual(c, { n: 1, m: 6 });
});

test('frena los envíos masivos', async () => {
  const r = await Promise.all(Array.from({ length: 25 }, () => pedir('lead', 'POST', lead, { 'x-real-ip': '9.9.9.9' })));
  assert.ok(r.some((x) => x.estado === 429));
});

test('entrar, etapas, notas y seguimiento', async () => {
  assert.equal((await pedir('entrar', 'POST', { correo: 'admin@prueba.cl', clave: 'mala' })).estado, 401);
  const e = await pedir('entrar', 'POST', { correo: 'ADMIN@prueba.cl', clave: 'clave-de-prueba' });
  assert.equal(e.estado, 200);
  assert.match(e.cab.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/);
  galleta = e.cab.get('set-cookie').split(';')[0];
  const c = await pedir('contactos/1', 'PATCH', { etapa: 'visita', proximo: '2027-01-09T15:00:00Z', proximo_nota: 'Confirmar' });
  assert.equal(c.j.etapa, 'visita');
  assert.match(c.j.actividades[0].texto, /Visita agendada/);
  assert.equal((await pedir('contactos/1', 'PATCH', { etapa: 'constructor' })).estado, 400);
  assert.equal((await pedir('contactos/1/notas', 'POST', { tipo: 'llamada', texto: 'Quiere ir el sábado' })).j.actividades[0].tipo, 'llamada');
  assert.equal((await pedir('contactos/1', 'PATCH', undefined, { 'content-type': 'text/plain' })).estado, 415);
});

test('una sesión alterada no sirve', async () => {
  const buena = galleta;
  galleta = galleta.replace(/^crm=\d+/, 'crm=2');
  assert.equal((await pedir('inicio')).estado, 401);
  galleta = buena;
  assert.equal((await pedir('inicio')).estado, 200);
});

test('un ejecutivo no administra, y al desactivarlo pierde el acceso', async () => {
  const a = await pedir('usuarios', 'POST', { nombre: 'Bianca', correo: 'b@prueba.cl', clave: 'otra-clave-1', rol: 'ejecutivo' });
  assert.ok(!JSON.stringify(a.j).includes('"clave":"'));
  const id = a.j.usuarios.at(-1).id;
  const admin = galleta;
  const e = await pedir('entrar', 'POST', { correo: 'b@prueba.cl', clave: 'otra-clave-1' });
  const suya = e.cab.get('set-cookie').split(';')[0];
  galleta = suya;
  assert.equal((await pedir('inicio')).estado, 200);
  for (const [r, m] of [['ajustes', 'GET'], ['contactos/1', 'DELETE'], ['usuarios', 'POST'], ['importar', 'POST'], ['ajustes/meta', 'POST']])
    assert.equal((await pedir(r, m, m === 'GET' ? undefined : {})).estado, 403, r);
  galleta = admin;
  await pedir(`usuarios/${id}`, 'PATCH', { activo: false });
  galleta = suya;
  assert.equal((await pedir('inicio')).estado, 401);
  galleta = admin;
});

test('Meta: trae los formularios una sola vez y sigue las páginas', async () => {
  const pedidos = [];
  const lead = (n) => ({ id: `90${n}`, created_time: '2026-12-20T12:00:00+0000', campaign_name: 'maita septiembre', ad_name: 'video 1', platform: 'ig', field_data: [{ name: 'nombre', values: [`Persona ${n}`] }, { name: 'apellido', values: ['Meta'] }, { name: 'phone_number', values: [`+5697000000${n}`] }, { name: '¿ya_conocías_el_proyecto?', values: ['muy_poco'] }] });
  const meta = createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    pedidos.push([u.pathname, req.headers.authorization, u.search]);
    const r = u.pathname === '/12345' ? { name: 'Maita', access_token: 'tp' }
      : u.pathname === '/12345/leadgen_forms' ? { data: [{ id: '7', name: 'Maita sept' }, { id: '8', name: 'Arenas' }] }
      : u.searchParams.get('after') ? { data: [lead(2)] } : { data: [lead(1)], paging: { next: 'x', cursors: { after: 'c1' } } };
    res.end(JSON.stringify(r));
  }).listen(0);
  await once(meta, 'listening');
  process.env.META_GRAPH = `http://localhost:${meta.address().port}`;
  const a = await pedir('ajustes/meta', 'POST', { pagina: '12345', token: 'secreto-meta', filtro: 'maita' });
  assert.equal(a.j.meta.nombre, 'Maita');
  assert.ok(!JSON.stringify(a.j).includes('secreto-meta'));
  assert.deepEqual((await pedir('sincronizar', 'POST', {})).j, { conectado: true, nuevos: 2, formularios: 1 });
  assert.equal((await pedir('sincronizar', 'POST', {})).j.enCurso, true);
  await q(`delete from ajustes where clave = 'meta_turno'`);
  assert.equal((await pedir('sincronizar', 'POST', {})).j.nuevos, 0);
  assert.ok(!pedidos.some(([p]) => p.startsWith('/8')));
  assert.ok(pedidos.every(([, , s]) => !s.includes('secreto')));
  const [c] = await q(`select * from contactos where fono_norm = '56970000001'`);
  assert.deepEqual([c.nombre, c.origen, c.campana, c.datos['¿ya conocías el proyecto?']], ['Persona 1 Meta', 'meta', 'maita septiembre', 'muy poco']);
  meta.close();
});

test('importa el archivo de Meta sin repetir lo que ya entró por conexión', async () => {
  const t = 'id\tcreated_time\tad_name\tcampaign_name\tform_id\tform_name\tplatform\tnombre\tapellido\temail\tphone_number\n' +
    'l:901\t2026-12-20T09:00:00-03:00\tv\t"maita septiembre"\tf:7\t"Maita sept"\tig\tPersona 1\tMeta\t\tp:+56970000001\n' +
    'l:905\t2026-12-21T09:00:00-03:00\tv\t"maita septiembre"\tf:7\t"Maita sept"\tfb\tEva\t"de la ""O"""\teva@x.cl\tp:+56970000005\n';
  const filas = interpretar(leerTabla(t));
  assert.equal(filas[1].nombre, 'Eva de la "O"');
  assert.deepEqual((await pedir('importar', 'POST', { filas: [...filas, { nombre: 'x' }] })).j, { nuevo: 1, sumado: 0, repetido: 1, omitido: 1 });
  assert.equal((await q(`select count(*)::int n from actividades where aviso = 'pendiente' and texto like '%septiembre%'`))[0].n, 0);
});

test('el cron es público pero no entrega datos', async () => {
  const g = galleta;
  galleta = '';
  await guardarAjuste('meta', {});
  assert.deepEqual((await pedir('cron')).j, { ok: true, meta: false });
  galleta = g;
});
