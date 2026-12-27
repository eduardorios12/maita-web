import { waitUntil } from '@vercel/functions';
import { ErrorVisible, asegurar, excedido, guardarAjuste, leerAjuste, q, transaccion } from '../lib/db.js';
import { crearSesion, hashClave, idDeSesion, revisarClave, sesionValida } from '../lib/claves.js';
import { ETAPAS, correoValido, ingresar, limpio, normalizarFono } from '../lib/contactos.js';
import { CORREO_DEFECTO, enviarPendientes, enviarPrueba } from '../lib/correo.js';
import { probar, sincronizar } from '../lib/meta.js';

const MAX_CUERPO = 2_000_000;
// Página de Facebook «Maita», para no tener que buscar el número al conectar.
const PAGINA_MAITA = '671545026048823';
const TIPOS_NOTA = ['nota', 'llamada', 'whatsapp', 'correo', 'visita'];

async function leerCuerpo(req) {
  let b = req.body;
  if (b === undefined) {
    const partes = [];
    let n = 0;
    for await (const p of req) {
      n += p.length;
      if (n > MAX_CUERPO) throw new ErrorVisible(413, 'Demasiados datos de una vez.');
      partes.push(p);
    }
    b = Buffer.concat(partes).toString('utf8');
  }
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b !== 'string') return b && typeof b === 'object' ? b : {};
  if (!b) return {};
  if ((req.headers['content-type'] || '').includes('x-www-form-urlencoded')) return Object.fromEntries(new URLSearchParams(b));
  try {
    const j = JSON.parse(b);
    return j && typeof j === 'object' ? j : {};
  } catch {
    throw new ErrorVisible(400, 'El pedido no se pudo leer.');
  }
}

const ipDe = (req) => String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
const galleta = (req) => /(?:^|;\s*)crm=([^;]+)/.exec(req.headers.cookie || '')?.[1];
const ponerGalleta = (res, v, dias) =>
  res.setHeader('Set-Cookie', `crm=${v}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${dias * 86400}`);
const baseDe = (req) => (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : `http://${req.headers.host}`);

async function usuarioActual(req) {
  const t = galleta(req);
  const id = idDeSesion(t);
  if (!id) return null;
  const [u] = await q('select * from usuarios where id = $1 and activo', [id]);
  return u && sesionValida(t, u, await leerAjuste('secreto')) ? u : null;
}

const publico = (u) => ({ id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, activo: u.activo });
const enSegundoPlano = (p) => waitUntil(p.catch((e) => console.error('segundo plano', e.message)));

function entero(v) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw new ErrorVisible(400, 'Identificador no válido.');
  return n;
}

// ---------- rutas públicas ----------

async function recibirLead(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '86400');
    return res.writeHead(204).end();
  }
  if (req.method !== 'POST') throw new ErrorVisible(405, 'Usa POST.');
  const b = await leerCuerpo(req);
  // Campo trampa: una persona no lo ve. Al robot se le responde igual que si hubiera funcionado.
  if (limpio(b.empresa)) return { ok: true };
  if (await excedido(`lead:${ipDe(req)}`, 20, 10)) throw new ErrorVisible(429, 'Demasiados envíos seguidos. Prueba en unos minutos.');
  const nombre = limpio(b.nombre, 120);
  const fono = limpio(b.fono, 40);
  const correo = limpio(b.mail || b.correo, 160);
  if (nombre.length < 2) throw new ErrorVisible(400, 'Falta el nombre.');
  if (!normalizarFono(fono) && !correoValido(correo)) throw new ErrorVisible(400, 'Falta un teléfono o un correo válido.');
  const utm = Object.fromEntries(
    ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'fbclid', 'pagina', 'referencia'].map((k) => [k, b[k]]),
  );
  await ingresar(
    {
      nombre,
      fono,
      correo: correoValido(correo) ? correo : '',
      interes: b.interes,
      cuando: b.cuando,
      origen: 'web',
      campana: b.utm_campaign,
      anuncio: b.utm_content,
      datos: utm,
    },
    { avisar: true },
  );
  enSegundoPlano(enviarPendientes(baseDe(req)));
  return { ok: true };
}

async function entrar(req, res) {
  const b = await leerCuerpo(req);
  const correo = limpio(b.correo, 160).toLowerCase();
  if ((await excedido(`ip:${ipDe(req)}`, 15, 15)) || (await excedido(`cta:${correo}`, 15, 15)))
    throw new ErrorVisible(429, 'Demasiados intentos. Espera 15 minutos.');
  const [u] = await q('select * from usuarios where correo = $1 and activo', [correo]);
  const relleno = '00:' + '00'.repeat(32);
  if (!(await revisarClave(b.clave || '', u?.clave || relleno)) || !u) {
    const [n] = await q('select count(*)::int as n from usuarios');
    if (!n.n) throw new ErrorVisible(503, 'Falta definir CRM_CORREO y CRM_CLAVE (mínimo 8 caracteres) en Vercel.');
    throw new ErrorVisible(401, 'Correo o clave incorrectos.');
  }
  await q('delete from intentos where llave = any($1)', [[`ip:${ipDe(req)}`, `cta:${correo}`]]);
  ponerGalleta(res, crearSesion(u, await leerAjuste('secreto')), 14);
  return { usuario: publico(u) };
}

async function cron(req) {
  await q(`delete from intentos where momento < now() - interval '1 day'`);
  let meta;
  try {
    meta = await sincronizar();
  } catch (e) {
    console.error('meta', e.message);
  }
  await enviarPendientes(baseDe(req));
  return { ok: true, meta: Boolean(meta?.conectado) };
}

// ---------- rutas con sesión ----------

const LISTA = `select id, nombre, fono, fono_norm, correo, etapa, responsable_id, origen, campana, anuncio, interes, cuando,
  consultas, proximo, proximo_nota, creado, ultima_consulta, actualizado from contactos`;

async function verContacto(id) {
  const [c] = await q('select * from contactos where id = $1', [id]);
  if (!c) throw new ErrorVisible(404, 'Ese contacto ya no existe.');
  c.actividades = await q(
    `select a.id, a.tipo, a.texto, a.datos, a.creado, u.nombre as usuario
     from actividades a left join usuarios u on u.id = a.usuario_id
     where contacto_id = $1 order by a.creado desc, a.id desc limit 300`,
    [id],
  );
  return c;
}

async function editarContacto(id, b, u) {
  await transaccion(async (t) => {
    const [c] = await t('select * from contactos where id = $1 for update', [id]);
    if (!c) throw new ErrorVisible(404, 'Ese contacto ya no existe.');
    const nuevo = { ...c };
    const registro = [];
    if ('nombre' in b) nuevo.nombre = limpio(b.nombre, 120);
    if ('fono' in b) {
      nuevo.fono = limpio(b.fono, 40);
      nuevo.fono_norm = normalizarFono(nuevo.fono);
    }
    if ('correo' in b) {
      nuevo.correo = limpio(b.correo, 160).toLowerCase();
      if (nuevo.correo && !correoValido(nuevo.correo)) throw new ErrorVisible(400, 'Ese correo no es válido.');
    }
    if ('etapa' in b && b.etapa !== c.etapa) {
      if (!Object.hasOwn(ETAPAS, b.etapa)) throw new ErrorVisible(400, 'Etapa no válida.');
      nuevo.etapa = b.etapa;
      registro.push(['etapa', `${ETAPAS[c.etapa]} → ${ETAPAS[b.etapa]}`]);
    }
    if ('responsable_id' in b) {
      const r = b.responsable_id ? entero(b.responsable_id) : null;
      if (r !== c.responsable_id) {
        const [n] = r ? await t('select nombre from usuarios where id = $1 and activo', [r]) : [{ nombre: 'nadie' }];
        if (!n) throw new ErrorVisible(400, 'Ese usuario no existe.');
        nuevo.responsable_id = r;
        registro.push(['etapa', `Asignado a ${n.nombre}`]);
      }
    }
    if ('proximo' in b) {
      if (b.proximo && Number.isNaN(Date.parse(b.proximo))) throw new ErrorVisible(400, 'Fecha no válida.');
      nuevo.proximo = b.proximo ? new Date(b.proximo) : null;
      nuevo.proximo_nota = b.proximo ? limpio(b.proximo_nota, 300) : '';
    }
    await t(
      `update contactos set nombre=$2, fono=$3, fono_norm=$4, correo=$5, etapa=$6, responsable_id=$7, proximo=$8,
         proximo_nota=$9, actualizado=now() where id=$1`,
      [id, nuevo.nombre, nuevo.fono, nuevo.fono_norm, nuevo.correo, nuevo.etapa, nuevo.responsable_id, nuevo.proximo, nuevo.proximo_nota],
    );
    for (const [tipo, texto] of registro)
      await t('insert into actividades (contacto_id, tipo, texto, usuario_id) values ($1,$2,$3,$4)', [id, tipo, texto, u.id]);
  });
  return verContacto(id);
}

async function anotar(id, b, u) {
  if (!TIPOS_NOTA.includes(b.tipo)) throw new ErrorVisible(400, 'Tipo de nota no válido.');
  const texto = String(b.texto || '').trim().slice(0, 4000);
  if (!texto) throw new ErrorVisible(400, 'Escribe la nota.');
  const [c] = await q('update contactos set actualizado = now() where id = $1 returning id', [id]);
  if (!c) throw new ErrorVisible(404, 'Ese contacto ya no existe.');
  await q('insert into actividades (contacto_id, tipo, texto, usuario_id) values ($1,$2,$3,$4)', [id, b.tipo, texto, u.id]);
  return verContacto(id);
}

async function verAjustes(req) {
  const correo = { ...CORREO_DEFECTO, ...(await leerAjuste('correo')) };
  const meta = await leerAjuste('meta');
  return {
    direccion: `${baseDe(req)}/api/lead`,
    correo: { ...correo, clave: undefined, tieneClave: Boolean(correo.clave) },
    meta: { pagina: meta.pagina || PAGINA_MAITA, filtro: meta.filtro || '', nombre: meta.nombre || '', tieneToken: Boolean(meta.token) },
    metaEstado: await leerAjuste('meta_estado'),
    usuarios: (await q('select * from usuarios order by id')).map(publico),
  };
}

async function guardarCorreo(b) {
  const previo = await leerAjuste('correo');
  const a = {
    activo: Boolean(b.activo),
    destino: limpio(b.destino, 160),
    servidor: limpio(b.servidor, 200),
    puerto: [465, 587].includes(Number(b.puerto)) ? Number(b.puerto) : 465,
    usuario: limpio(b.usuario, 160),
    clave: b.clave ? String(b.clave) : previo.clave || '',
  };
  if (!correoValido(a.destino)) throw new ErrorVisible(400, 'El correo que recibe los avisos no es válido.');
  if (a.activo) {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(a.servidor)) throw new ErrorVisible(400, 'Escribe el servidor de salida, por ejemplo mail.maita.cl.');
    try {
      await enviarPrueba(a);
    } catch (e) {
      throw new ErrorVisible(400, `No se pudo mandar la prueba (${e.responseCode || e.code || 'error'}). Revisa servidor, correo y clave.`);
    }
  }
  await guardarAjuste('correo', a);
}

async function guardarMeta(b) {
  const previo = await leerAjuste('meta');
  if (b.desconectar) return void (await guardarAjuste('meta', {}));
  const a = { pagina: limpio(b.pagina, 40), filtro: limpio(b.filtro, 80), token: limpio(b.token, 1000) || previo.token || '' };
  if (!/^\d{5,}$/.test(a.pagina)) throw new ErrorVisible(400, 'El identificador de la página son solo números.');
  if (!a.token) throw new ErrorVisible(400, 'Falta el token de acceso.');
  a.nombre = (await probar(a)).nombre;
  await guardarAjuste('meta', a);
  await guardarAjuste('meta_estado', {});
}

async function crearUsuario(b) {
  const correo = limpio(b.correo, 160).toLowerCase();
  const nombre = limpio(b.nombre, 80);
  if (!nombre || !correoValido(correo)) throw new ErrorVisible(400, 'Escribe nombre y un correo válido.');
  if (String(b.clave || '').length < 8) throw new ErrorVisible(400, 'La clave necesita al menos 8 caracteres.');
  const r = await q(
    'insert into usuarios (correo, nombre, clave, rol) values ($1,$2,$3,$4) on conflict do nothing returning id',
    [correo, nombre, await hashClave(b.clave), b.rol === 'admin' ? 'admin' : 'ejecutivo'],
  );
  if (!r.length) throw new ErrorVisible(409, 'Ya hay un usuario con ese correo.');
}

async function editarUsuario(id, b, u) {
  if ('activo' in b && id === u.id) throw new ErrorVisible(400, 'No puedes desactivar tu propia cuenta.');
  if (b.clave && String(b.clave).length < 8) throw new ErrorVisible(400, 'La clave necesita al menos 8 caracteres.');
  if (b.clave) await q('update usuarios set clave = $2 where id = $1', [id, await hashClave(b.clave)]);
  if ('activo' in b) await q('update usuarios set activo = $2 where id = $1', [id, Boolean(b.activo)]);
  if (limpio(b.nombre)) await q('update usuarios set nombre = $2 where id = $1', [id, limpio(b.nombre, 80)]);
}

async function importar(b, u) {
  if (!Array.isArray(b.filas) || b.filas.length > 200) throw new ErrorVisible(400, 'Archivo no válido.');
  const cuenta = { nuevo: 0, sumado: 0, repetido: 0, omitido: 0 };
  for (const f of b.filas) {
    if (!f || typeof f !== 'object' || (!normalizarFono(f.fono) && !correoValido(limpio(f.correo)))) {
      cuenta.omitido++;
      continue;
    }
    const origen = ['meta', 'importado'].includes(f.origen) ? f.origen : 'importado';
    cuenta[(await ingresar({ ...f, origen }, { usuarioId: u.id })).estado]++;
  }
  return cuenta;
}

const soloAdmin = (u) => {
  if (u.rol !== 'admin') throw new ErrorVisible(403, 'Esto lo puede hacer solo un administrador.');
};

async function rutear(req, res) {
  const ruta = new URL(req.url, 'http://x').pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  if (ruta === 'lead') return recibirLead(req, res);
  if (ruta === 'cron') return cron(req);
  const escribe = req.method !== 'GET';
  // Con SameSite=Strict más JSON obligatorio, otro sitio no puede escribir a nombre de quien tiene sesión.
  if (escribe && !(req.headers['content-type'] || '').includes('application/json')) throw new ErrorVisible(415, 'Formato no permitido.');
  if (ruta === 'entrar' && escribe) return entrar(req, res);
  if (ruta === 'salir' && escribe) return ponerGalleta(res, '', 0), { ok: true };

  const u = await usuarioActual(req);
  if (!u) throw new ErrorVisible(401, 'Inicia sesión.');
  const b = escribe ? await leerCuerpo(req) : {};
  const [seccion, idTexto, accion] = ruta.split('/');
  const clave = `${req.method} ${seccion}${idTexto ? '/:id' : ''}${accion ? `/${accion}` : ''}`;

  switch (clave) {
    case 'GET inicio':
      return {
        usuario: publico(u),
        etapas: ETAPAS,
        usuarios: (await q('select * from usuarios order by nombre')).map(publico),
        contactos: await q(`${LISTA} order by ultima_consulta desc limit 5000`),
      };
    case 'POST contactos': {
      if (!limpio(b.nombre)) throw new ErrorVisible(400, 'Falta el nombre.');
      if (!normalizarFono(b.fono) && !correoValido(limpio(b.correo))) throw new ErrorVisible(400, 'Falta un teléfono o un correo válido.');
      const r = await ingresar({ nombre: b.nombre, fono: b.fono, correo: b.correo, interes: b.interes, origen: 'manual' }, { usuarioId: u.id });
      return { ...(await verContacto(r.id)), estado: r.estado };
    }
    case 'GET contactos/:id':
      return verContacto(entero(idTexto));
    case 'PATCH contactos/:id':
      return editarContacto(entero(idTexto), b, u);
    case 'DELETE contactos/:id':
      soloAdmin(u);
      await q('delete from contactos where id = $1', [entero(idTexto)]);
      return { ok: true };
    case 'POST contactos/:id/notas':
      return anotar(entero(idTexto), b, u);
    case 'POST clave': {
      if (!(await revisarClave(b.actual || '', u.clave))) throw new ErrorVisible(400, 'La clave actual no es correcta.');
      await editarUsuario(u.id, { clave: b.nueva || '-' }, u);
      const [n] = await q('select * from usuarios where id = $1', [u.id]);
      ponerGalleta(res, crearSesion(n, await leerAjuste('secreto')), 14);
      return { ok: true };
    }
    case 'POST sincronizar':
      return sincronizar({ forzar: true });
    case 'GET ajustes':
      soloAdmin(u);
      return verAjustes(req);
    case 'POST ajustes/:id':
      soloAdmin(u);
      if (idTexto === 'correo') await guardarCorreo(b);
      else if (idTexto === 'meta') await guardarMeta(b);
      else break;
      return verAjustes(req);
    case 'POST usuarios':
      soloAdmin(u);
      await crearUsuario(b);
      return verAjustes(req);
    case 'PATCH usuarios/:id':
      soloAdmin(u);
      await editarUsuario(entero(idTexto), b, u);
      return verAjustes(req);
    case 'POST importar':
      soloAdmin(u);
      return importar(b, u);
  }
  throw new ErrorVisible(404, 'No existe.');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  let estado = 200;
  let cuerpo;
  try {
    await asegurar().catch((e) => {
      if (e instanceof ErrorVisible) throw e;
      console.error('base de datos', e.message);
      throw new ErrorVisible(503, 'La base de datos no responde.');
    });
    cuerpo = await rutear(req, res);
  } catch (e) {
    if (!(e instanceof ErrorVisible)) console.error(e);
    estado = e instanceof ErrorVisible ? e.estado : 500;
    cuerpo = { ok: false, error: e instanceof ErrorVisible ? e.message : 'Algo falló. Prueba de nuevo.' };
    // La web necesita leer el error del formulario aunque la base esté caída.
    if (req.url.startsWith('/api/lead')) res.setHeader('Access-Control-Allow-Origin', '*');
  }
  if (res.headersSent) return;
  res.writeHead(estado, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(cuerpo ?? { ok: true }));
}
