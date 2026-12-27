// Pruebas de lo propio de Maita: entrada del formulario web, Meta, importación, avisos y acceso. Personas inventadas.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

Object.assign(process.env, { CRM_PASSWORD: 'clave-de-prueba', CRM_SECRET: 'x'.repeat(40), NOTIFY_EMAIL: 'ventas@maita.cl', RESEND_API_KEY: 'prueba', META_VERIFY_TOKEN: 'verifica', META_PAGE_TOKEN: 'token', META_APP_SECRET: 'secreto', INGEST_KEY: 'ingreso' });
delete process.env.CRM_LOCAL_DB;
const { iniciar } = await import('./servidor.js');

// Nada sale a internet: Meta y Resend se simulan.
const real = globalThis.fetch, correos = []; let metaResponde = true;
const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = async (u, o) => {
  const url = String(u);
  if (url.startsWith('http://127.0.0.1')) return real(u, o);
  if (url.includes('api.resend.com')) { correos.push(JSON.parse(o.body)); return json({ id: 'x' }); }
  if (url.includes('graph.facebook.com')) return metaResponde ? json({
    campaign_name: 'maita septiembre', ad_name: 'Reel 1', platform: 'ig',
    field_data: [['nombre', 'Rosa'], ['apellido', 'Prueba'], ['email', 'rosa@example.com'], ['phone_number', '+56900000002'], ['¿qué_te_motiva_a_conocer_maita?', 'construir_una_casa_para_mi_familia'], ['¿ya_conocías_el_proyecto?', 'sí,_conozco_bastante'], ['¿cómo_planeas_financiar_tu_compra?', 'contado']].map(([name, v]) => ({ name, values: [v] })),
  }) : json({ error: { message: 'token vencido' } }, 400);
  throw new Error('sin internet en las pruebas');
};

let s, cookie = '';
before(async () => { s = await iniciar(); });
after(() => { s.cerrar(); globalThis.fetch = real; });
const api = (a, d) => fetch(`${s.url}/api/crm?a=${a}`, { method: d ? 'POST' : 'GET', headers: { cookie, 'Content-Type': 'application/json' }, body: d && JSON.stringify(d) });
const web = d => fetch(s.url + '/api/lead', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://maita.cl' }, body: JSON.stringify(d) });
const boot = async () => (await api('boot')).json();
const lead = async mail => (await boot()).leads.find(l => l.email === mail);

test('sin clave no se ve nada', async () => {
  for (const a of ['boot', 'csv']) assert.equal((await api(a)).status, 401);
  assert.equal((await api('setup', { master: 'otra', nombre: 'X', email: 'x@example.com', password: '12345678' })).status, 401);
  const r = await api('setup', { master: 'clave-de-prueba', nombre: 'Admin', email: 'admin@example.com', password: 'contraseña1' });
  assert.equal(r.status, 200); cookie = r.headers.get('set-cookie').split(';')[0];
});

test('formulario web: guarda, califica, conserva la campaña y avisa a ventas', async () => {
  const r = await web({ nombre: 'Ana Prueba', fono: '+56 9 0000 0001', mail: 'ana@example.com', interes: 'Agendar una visita', cuando: 'Sábado 9 y domingo 10 de enero', pagina: 'https://maita.cl/', referencia: 'https://instagram.com/', utm_source: 'facebook', utm_campaign: 'verano', fbclid: 'abc', empresa: '' });
  assert.equal(r.headers.get('access-control-allow-origin'), '*');
  assert.equal((await r.json()).ok, true);
  const l = await lead('ana@example.com');
  assert.equal(l.telefono, '+56900000001'); assert.equal(l.canal, 'web');
  assert.equal(l.interes, 'visita'); assert.equal(l.visita, 'fin_de_semana'); assert.equal(l.temperatura, 'caliente');
  assert.match(l.mensaje, /9 y domingo 10 de enero/);
  assert.equal(l.origen.utm_campaign, 'verano'); assert.equal(l.origen.fbclid, 'abc'); assert.equal(l.campana, 'verano');
  assert.ok(l.tareas.length > 0, 'debe quedar una tarea de seguimiento');
  const c = correos.find(x => [].concat(x.to).includes('ventas@maita.cl')); assert.ok(c); assert.match(c.text, /Ana Prueba/);
});

test('formulario web: quien no quiere visitar no queda con fin de semana', async () => {
  await web({ nombre: 'Luis Prueba', fono: '900000003', mail: 'luis@example.com', interes: 'Recibir precios', cuando: 'Aún no lo sé' });
  const l = await lead('luis@example.com'); assert.equal(l.interes, 'precios'); assert.equal(l.visita, ''); assert.ok(!l.mensaje);
});

test('formulario web: repetido se suma, bot e incompleto no entran', async () => {
  await web({ nombre: 'Ana Prueba', fono: '56900000001', mail: 'ana@example.com', interes: 'Hablar con un ejecutivo' });
  await web({ nombre: 'Bot', fono: '911111111', mail: 'bot@example.com', empresa: 'spam' });
  const malo = await web({ nombre: 'Sin datos' }); assert.equal(malo.status, 400); assert.equal((await malo.json()).ok, false);
  const { leads } = await boot();
  assert.equal(leads.filter(l => l.email === 'ana@example.com').length, 1);
  assert.ok(!leads.some(l => l.email === 'bot@example.com'));
});

test('Meta: firma, datos, puntaje, aviso y sin duplicar', async () => {
  assert.equal(await (await fetch(s.url + '/api/hook?a=meta&hub.mode=subscribe&hub.verify_token=verifica&hub.challenge=77')).text(), '77');
  const cuerpo = JSON.stringify({ entry: [{ changes: [{ field: 'leadgen', value: { leadgen_id: '555', form_id: '1' } }] }] });
  const manda = firma => fetch(s.url + '/api/hook?a=meta', { method: 'POST', headers: { 'x-hub-signature-256': firma }, body: cuerpo });
  const firma = 'sha256=' + crypto.createHmac('sha256', 'secreto').update(cuerpo).digest('hex');
  assert.equal((await manda('sha256=mala')).status, 401);
  metaResponde = false; assert.equal((await manda(firma)).status, 500, 'Meta debe reintentar'); metaResponde = true;
  const n = correos.length;
  assert.equal((await manda(firma)).status, 200); assert.equal((await manda(firma)).status, 200);
  const l = await lead('rosa@example.com');
  assert.equal(l.nombre, 'Rosa Prueba'); assert.equal(l.uso, 'casa_familia'); assert.equal(l.conoce_sector, 'bastante'); assert.equal(l.pago, 'contado');
  assert.equal(l.temperatura, 'caliente'); assert.equal(l.campana, 'maita septiembre'); assert.ok(!l.reingresos);
  assert.equal(correos.slice(n).filter(c => /Rosa Prueba/.test(c.subject)).length, 1);
});

test('CSV de Meta: las respuestas suman puntaje', async () => {
  const r = await (await api('import', { canal: 'meta', rows: [{ nombre: 'Eva Prueba', telefono: '+56900000004', email: 'eva@example.com', campana: 'maita septiembre', respuestas: { '¿qué_te_motiva_a_conocer_maita?': 'invertir_en_un_terreno_con_alta_proyección', '¿ya_conocías_el_proyecto?': 'no,_recién_lo_estoy_descubriendo', '¿cómo_planeas_financiar_tu_compra?': 'combinación_de_ahorro_+_financiamiento' } }] })).json();
  assert.equal(r.nuevos, 1);
  const l = await lead('eva@example.com'); assert.deepEqual([l.uso, l.conoce_sector, l.pago], ['inversion', 'no_conoce', 'ahorro_financiamiento']); assert.equal(l.puntaje, 46);
});

test('inventario de Maita y cotización pública con su clave', async () => {
  const b = await boot(); assert.equal(b.config.sitios.length, 49); assert.equal(b.config.sitios.filter(x => x.estado === 'disponible').length, 23);
  const l = await lead('ana@example.com');
  const q = await (await api('quote_save', { lead_id: l.id, sitio_id: '44', cliente: { nombre: 'Ana', apellido: 'Prueba' }, cond: {} })).json();
  assert.ok(q.ok, JSON.stringify(q)); assert.match(q.quote.num, /^MAI-/);
  assert.deepEqual([q.quote.ejecutivo.nombre, q.quote.ejecutivo.wa], ['Vianca Hidalgo', '+56 9 4427 1917']);
  assert.equal((await fetch(`${s.url}/api/hook?a=cot&id=${q.quote.id}&k=mala`)).status, 404);
  assert.equal((await fetch(`${s.url}/api/hook?a=cot&id=${q.quote.id}&k=${q.quote.token}`)).status, 200);
});

test('brochure y código QR', async () => {
  const b = await fetch(s.url + '/api/brochure', { redirect: 'manual' }); assert.equal(b.headers.get('location'), '/brochure/Brochure-Maita.pdf');
  assert.match(await (await fetch(s.url + '/api/hook?a=qr')).text(), /<svg/);
});
