// Lee los archivos que ya se usan hoy: el CSV de clientes potenciales de Meta
// (UTF-16 con tabulaciones) y el de SharpSpring (separado por punto y coma).

export function decodificar(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(b);
  } catch {
    return new TextDecoder('windows-1252').decode(b);
  }
}

export function leerTabla(texto) {
  const t = texto.replace(/^\ufeff/, '');
  const primera = t.slice(0, (t + '\n').indexOf('\n'));
  const sep = ['\t', ';', ','].map((s) => [primera.split(s).length, s]).sort((a, b) => b[0] - a[0])[0][1];
  const filas = [];
  let fila = [];
  let celda = '';
  let dentro = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) {
      if (c !== '"') celda += c;
      else if (t[i + 1] === '"') celda += t[++i];
      else dentro = false;
    } else if (c === '"' && celda === '') dentro = true;
    else if (c === sep) fila.push(celda), (celda = '');
    else if (c === '\n') fila.push(celda.replace(/\r$/, '')), filas.push(fila), (fila = []), (celda = '');
    else celda += c;
  }
  if (celda || fila.length) fila.push(celda.replace(/\r$/, '')), filas.push(fila);
  const [cab, ...resto] = filas.filter((f) => f.some((x) => x.trim()));
  if (!cab) return [];
  return resto.map((f) => Object.fromEntries(cab.map((h, i) => [h.trim().toLowerCase(), (f[i] || '').trim()])));
}

const CAMPOS = {
  completo: ['full_name', 'nombre completo', 'nombre_completo', 'full name', 'name'],
  nombre: ['first_name', 'first name', 'nombre'],
  apellido: ['last_name', 'last name', 'apellido', 'apellidos'],
  correo: ['email', 'correo', 'mail', 'e-mail', 'correo electrónico'],
  fono: ['phone_number', 'mobile phone', 'phone number', 'phone', 'teléfono', 'telefono', 'fono', 'celular'],
  campana: ['campaign_name', 'campaign name', 'campaña'],
  anuncio: ['ad_name', 'ad group name', 'anuncio'],
  fecha: ['created_time', 'lead create date', 'fecha'],
  id: ['id', 'sharpspring id'],
};
const OCULTOS = /^(ad_id|adset_id|adset_name|campaign_id|campaign id|form_id|is_organic|phone_number_verified|lead_status|is |has |opt-in|number of|hard bounced|owner id|external crm id|lead score|email engagement|gdpr)/;

export function interpretar(filas) {
  const usados = new Set(Object.values(CAMPOS).flat());
  return filas.map((f) => {
    const v = (k) => CAMPOS[k].map((n) => f[n]).find(Boolean) || '';
    const esMeta = 'form_id' in f || 'form_name' in f;
    const id = v('id').replace(/^l:/, '');
    // SharpSpring exporta «2026-12-20 14:03:22» sin zona; el navegador la toma como hora local.
    const fecha = new Date(v('fecha').replace(/^(\d{4}-\d\d-\d\d) (\d\d:\d\d)/, '$1T$2'));
    const datos = {};
    for (const [k, x] of Object.entries(f))
      if (x && !usados.has(k) && !OCULTOS.test(k)) datos[k === 'form_name' ? 'formulario' : k === 'platform' ? 'plataforma' : k.replace(/_/g, ' ')] = x.replace(/_/g, ' ');
    return {
      nombre: v('completo') || `${v('nombre')} ${v('apellido')}`.trim(),
      correo: v('correo'),
      fono: v('fono').replace(/^p:/, ''),
      campana: v('campana'),
      anuncio: v('anuncio'),
      creado: Number.isNaN(+fecha) ? undefined : fecha.toISOString(),
      origen: esMeta ? 'meta' : 'importado',
      externo: id ? (esMeta ? `meta:${id}` : 'sharpspring id' in f ? `ss:${id}` : undefined) : undefined,
      grupo: [f.form_name && `Formulario «${f.form_name}»`, v('campana') && `campaña «${v('campana')}»`].filter(Boolean).join(', ') || 'Sin campaña',
      datos,
    };
  });
}
