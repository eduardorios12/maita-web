import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derivar = promisify(scrypt);

export async function hashClave(clave) {
  const sal = randomBytes(16);
  const h = await derivar(clave, sal, 32);
  return `${sal.toString('hex')}:${h.toString('hex')}`;
}

export async function revisarClave(clave, guardada) {
  const [sal, h] = String(guardada).split(':');
  if (!sal || !h) return false;
  const esperado = Buffer.from(h, 'hex');
  return timingSafeEqual(await derivar(String(clave), Buffer.from(sal, 'hex'), 32), esperado);
}

const firma = (texto, secreto) => createHmac('sha256', secreto).update(texto).digest('base64url');

// La firma incluye la clave guardada: al cambiarla se cierran las sesiones abiertas.
export function crearSesion(usuario, secreto, dias = 14) {
  const cuerpo = `${usuario.id}.${Date.now() + dias * 864e5}`;
  return `${cuerpo}.${firma(cuerpo + usuario.clave, secreto)}`;
}

export function idDeSesion(token) {
  const [id, vence] = String(token || '').split('.');
  return Number(vence) > Date.now() && Number.isInteger(Number(id)) ? Number(id) : null;
}

export function sesionValida(token, usuario, secreto) {
  const [id, vence, f] = String(token).split('.');
  const buena = Buffer.from(firma(`${id}.${vence}${usuario.clave}`, secreto));
  const dada = Buffer.from(f || '');
  return buena.length === dada.length && timingSafeEqual(buena, dada);
}
