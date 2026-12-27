import pg from 'pg';
import { randomBytes } from 'node:crypto';
import { hashClave, revisarClave } from './claves.js';

const url = () => process.env.DATABASE_URL || process.env.POSTGRES_URL;
let pool;
let lista;

export class ErrorVisible extends Error {
  constructor(estado, mensaje) {
    super(mensaje);
    this.estado = estado;
  }
}

function obtenerPool() {
  if (!url()) throw new ErrorVisible(503, 'Falta conectar la base de datos (DATABASE_URL) en Vercel.');
  if (!pool) {
    pool = new pg.Pool({ connectionString: url(), max: 4, idleTimeoutMillis: 10000 });
    pool.on('error', (e) => console.error('pool', e.message));
  }
  return pool;
}

const ESQUEMA = `
create table if not exists usuarios (
  id serial primary key,
  correo text not null unique,
  nombre text not null,
  clave text not null,
  rol text not null default 'ejecutivo',
  activo boolean not null default true,
  creado timestamptz not null default now()
);
create table if not exists contactos (
  id serial primary key,
  nombre text not null default '',
  fono text not null default '',
  fono_norm text not null default '',
  correo text not null default '',
  etapa text not null default 'nuevo',
  responsable_id int references usuarios(id) on delete set null,
  origen text not null default 'manual',
  campana text not null default '',
  anuncio text not null default '',
  interes text not null default '',
  cuando text not null default '',
  datos jsonb not null default '{}',
  consultas int not null default 1,
  proximo timestamptz,
  proximo_nota text not null default '',
  creado timestamptz not null default now(),
  ultima_consulta timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists contactos_fono on contactos (fono_norm) where fono_norm <> '';
create index if not exists contactos_correo on contactos (lower(correo)) where correo <> '';
create table if not exists actividades (
  id serial primary key,
  contacto_id int not null references contactos(id) on delete cascade,
  tipo text not null,
  texto text not null default '',
  datos jsonb not null default '{}',
  usuario_id int references usuarios(id) on delete set null,
  externo_id text unique,
  aviso text,
  creado timestamptz not null default now()
);
create index if not exists actividades_contacto on actividades (contacto_id, creado desc);
create index if not exists actividades_aviso on actividades (aviso) where aviso = 'pendiente';
create table if not exists ajustes (clave text primary key, valor jsonb not null);
create table if not exists intentos (llave text not null, momento timestamptz not null default now());
create index if not exists intentos_llave on intentos (llave, momento);
`;

async function preparar() {
  const c = await obtenerPool().connect();
  try {
    await c.query('begin');
    await c.query('select pg_advisory_xact_lock(7001)');
    await c.query(ESQUEMA);
    await c.query(`insert into ajustes values ('secreto', $1) on conflict do nothing`, [
      JSON.stringify(randomBytes(32).toString('hex')),
    ]);
    await prepararAdmin(c);
    await c.query('commit');
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

// La cuenta administradora sale de CRM_CORREO y CRM_CLAVE. Si alguien cambia
// CRM_CLAVE en Vercel, la clave de esa cuenta se repone: es la vía de rescate.
async function prepararAdmin(c) {
  const correo = (process.env.CRM_CORREO || '').trim().toLowerCase();
  const clave = process.env.CRM_CLAVE || '';
  if (!correo || clave.length < 8) return;
  const { rows } = await c.query(`select valor from ajustes where clave = 'admin_env'`);
  const previo = rows[0]?.valor;
  if (previo && previo.correo === correo && (await revisarClave(clave, previo.hash))) return;
  const hash = await hashClave(clave);
  await c.query(
    `insert into usuarios (correo, nombre, clave, rol) values ($1, $2, $3, 'admin')
     on conflict (correo) do update set clave = excluded.clave, rol = 'admin', activo = true`,
    [correo, correo.split('@')[0], hash],
  );
  await c.query(
    `insert into ajustes values ('admin_env', $1) on conflict (clave) do update set valor = excluded.valor`,
    [JSON.stringify({ correo, hash })],
  );
}

export async function asegurar() {
  lista ??= preparar().catch((e) => {
    lista = undefined;
    throw e;
  });
  return lista;
}

export async function q(texto, valores) {
  await asegurar();
  return (await obtenerPool().query(texto, valores)).rows;
}

export async function transaccion(fn) {
  await asegurar();
  const c = await obtenerPool().connect();
  try {
    await c.query('begin');
    const r = await fn(async (t, v) => (await c.query(t, v)).rows);
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function leerAjuste(clave, defecto = {}) {
  const [f] = await q('select valor from ajustes where clave = $1', [clave]);
  return f ? f.valor : defecto;
}

export async function guardarAjuste(clave, valor) {
  await q('insert into ajustes values ($1, $2) on conflict (clave) do update set valor = excluded.valor', [
    clave,
    JSON.stringify(valor),
  ]);
}

// Cuenta el intento y devuelve true si ya se pasó del máximo en la ventana.
export async function excedido(llave, maximo, minutos) {
  const [f] = await q(
    `with nuevo as (insert into intentos (llave) values ($1))
     select count(*)::int as n from intentos where llave = $1 and momento > now() - make_interval(mins => $2)`,
    [llave, minutos],
  );
  return f.n >= maximo;
}

export async function cerrar() {
  await pool?.end();
  pool = lista = undefined;
}
