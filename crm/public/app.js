import { decodificar, interpretar, leerTabla } from './importar.js';

const app = document.getElementById('app');
const ORIGENES = { web: 'Página web', meta: 'Campaña Meta', manual: 'Ingreso manual', importado: 'Importado' };
const NOTAS = { nota: 'Nota', llamada: 'Llamada', whatsapp: 'WhatsApp', correo: 'Correo', visita: 'Visita' };
const CERRADAS = ['venta', 'perdido'];
const S = { vista: 'hoy', usuario: null, contactos: [], etapas: {}, usuarios: [], f: { texto: '', etapa: '', origen: '', resp: '' } };

// ---------- utilidades ----------
function h(tag, props = {}, ...hijos) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && !['list', 'form', 'href'].includes(k)) e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...hijos.flat(3).filter((x) => x !== null && x !== undefined && x !== false));
  return e;
}
const fmt = (o) => new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', ...o });
const fHora = fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const fDia = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
const claveDia = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' });
const mismoDia = (a, b) => claveDia.format(new Date(a)) === claveDia.format(new Date(b));
function hace(d) {
  const m = Math.round((Date.now() - new Date(d)) / 6e4);
  if (m < 1) return 'recién';
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`;
  if (m < 14400) return `hace ${Math.floor(m / 1440)} d`;
  return fDia.format(new Date(d));
}
let reloj;
function avisar(t) {
  const a = document.getElementById('aviso');
  // Los diálogos modales tapan todo lo que no esté en la capa superior.
  a.popover = 'manual';
  if (a.matches(':popover-open')) a.hidePopover();
  a.textContent = t;
  a.showPopover();
  a.classList.add('v');
  clearTimeout(reloj);
  reloj = setTimeout(() => { a.classList.remove('v'); a.hidePopover(); }, 3800);
}
async function api(ruta, metodo = 'GET', cuerpo) {
  let r;
  try {
    r = await fetch(`/api/${ruta}`, { method: metodo, ...(metodo === 'GET' ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo || {}) }) });
  } catch {
    throw new Error('Sin conexión. Revisa internet y prueba de nuevo.');
  }
  const j = await r.json().catch(() => ({ error: 'El servidor no respondió bien.' }));
  if (r.status === 401 && ruta !== 'entrar') { S.usuario = null; document.querySelectorAll('dialog').forEach((d) => d.remove()); pintarEntrada(); }
  if (!r.ok) throw new Error(j.error || 'Algo falló.');
  return j;
}
const intentar = (fn) => async (ev) => {
  ev?.preventDefault?.();
  const b = ev?.submitter || (ev?.currentTarget?.tagName === 'BUTTON' ? ev.currentTarget : null);
  if (b) b.disabled = true;
  try { await fn(ev); } catch (e) { avisar(e.message); } finally { if (b) b.disabled = false; }
};
const campo = (texto, control) => h('label', { className: 'c' }, texto, control);
const opciones = (pares, valor) => pares.map(([v, t]) => h('option', { value: v, selected: String(v) === String(valor ?? '') }, t));
const nombreU = (id) => S.usuarios.find((u) => u.id === id)?.nombre || '';
const titulo = (c) => c.nombre || c.correo || c.fono || 'Sin nombre';
const etiqueta = (e) => h('span', { className: `et ${e}` }, S.etapas[e]);
const vencido = (c) => c.proximo && new Date(c.proximo) < Date.now();
const abiertos = () => S.contactos.filter((c) => !CERRADAS.includes(c.etapa));

// ---------- entrada ----------
function pintarEntrada() {
  const err = h('p', { className: 'error', role: 'alert' });
  const correo = h('input', { type: 'email', name: 'correo', autocomplete: 'username', required: true });
  const clave = h('input', { type: 'password', name: 'clave', autocomplete: 'current-password', required: true });
  app.replaceChildren(h('div', { className: 'entrada' }, h('div', {}, h('img', { src: '/logo.png', alt: 'Maita' }),
    h('form', { onsubmit: async (ev) => {
      ev.preventDefault();
      err.textContent = '';
      ev.submitter.disabled = true;
      try { await api('entrar', 'POST', { correo: correo.value, clave: clave.value }); await cargar(); }
      catch (e) { err.textContent = e.message; ev.submitter.disabled = false; }
    } }, h('h1', {}, 'Contactos de Maita'), campo('Correo', correo), campo('Clave', clave), err, h('button', { className: 'btn p' }, 'Entrar')))));
}

// ---------- marco ----------
async function cargar(silencioso) {
  const d = await api('inicio');
  Object.assign(S, d);
  if (!silencioso || !document.querySelector('main :focus')) pintar();
  if (!silencioso) abrirDesdeDireccion();
}
function pintar() {
  if (!S.usuario) return pintarEntrada();
  const x = document.querySelector('.embudo')?.scrollLeft;
  const vistas = { hoy: 'Hoy', embudo: 'Embudo', contactos: 'Contactos', resultados: 'Resultados', ...(S.usuario.rol === 'admin' ? { ajustes: 'Ajustes' } : {}) };
  app.replaceChildren(
    h('header', { className: 'barra' }, h('img', { src: '/logo.png', alt: 'Maita' }),
      h('nav', { 'aria-label': 'Secciones' }, Object.entries(vistas).map(([k, t]) => h('button', { 'aria-current': S.vista === k ? 'page' : null, onclick: () => { S.vista = k; pintar(); scrollTo(0, 0); } }, t))),
      h('button', { className: 'yo', onclick: abrirCuenta }, S.usuario.nombre)),
    h('main', {}, { hoy: verHoy, embudo: verEmbudo, contactos: verLista, resultados: verResultados, ajustes: verAjustes }[S.vista]()));
  if (x) document.querySelector('.embudo')?.scrollTo(x, 0);
}
const cabecera = (t, ...mas) => h('div', { className: 'cab' }, h('h1', {}, t), mas, h('button', { className: 'btn p', onclick: abrirNuevo }, 'Agregar contacto'));

// ---------- hoy ----------
function verHoy() {
  const ab = abiertos();
  const nuevos = ab.filter((c) => c.etapa === 'nuevo');
  const fin = (c) => mismoDia(c.proximo, Date.now()) || vencido(c);
  const tareas = ab.filter((c) => c.proximo && fin(c)).sort((a, b) => new Date(a.proximo) - new Date(b.proximo));
  const mes = S.contactos.filter((c) => Date.now() - new Date(c.creado) < 30 * 864e5);
  const fila = (c, der, tarde, detalle) => h('button', { className: 'fila', onclick: () => abrirFicha(c.id) }, h('b', {}, titulo(c)), h('small', { className: `der ${tarde ? 'tarde' : ''}` }, der), h('small', {}, detalle));
  return [
    cabecera('Hoy'),
    h('section', { className: 'cifras', 'aria-label': 'Resumen' },
      [[nuevos.length, 'sin contactar'], [tareas.length, 'seguimientos para hoy'], [mes.length, 'llegaron en 30 días'], [ab.filter((c) => c.etapa === 'visita').length, 'visitas agendadas']].map(([n, t]) => h('div', {}, h('b', {}, n), h('span', {}, t)))),
    h('div', { className: 'dos' },
      h('section', { className: 'panel' }, h('h2', {}, 'Por contactar', h('span', {}, nuevos.length)),
        nuevos.length ? nuevos.slice(0, 40).map((c) => fila(c, hace(c.ultima_consulta), Date.now() - new Date(c.ultima_consulta) > 864e5, [ORIGENES[c.origen], c.interes, c.campana].filter(Boolean).join(' · '))) : h('p', { className: 'vacio' }, 'Todos los contactos nuevos ya fueron atendidos.')),
      h('section', { className: 'panel' }, h('h2', {}, 'Seguimientos', h('span', {}, tareas.length)),
        tareas.length ? tareas.map((c) => fila(c, fHora.format(new Date(c.proximo)), vencido(c), [c.proximo_nota || S.etapas[c.etapa], nombreU(c.responsable_id)].filter(Boolean).join(' · '))) : h('p', { className: 'vacio' }, 'No hay seguimientos para hoy. Se programan desde la ficha de cada contacto.')))];
}

// ---------- embudo ----------
function verEmbudo() {
  return [cabecera('Embudo'), h('div', { className: 'embudo' }, Object.entries(S.etapas).filter(([k]) => k !== 'perdido').map(([k, t]) => {
    const cs = S.contactos.filter((c) => c.etapa === k);
    const col = h('section', { className: 'col', 'aria-label': t,
      ondragover: (e) => { e.preventDefault(); col.classList.add('sobre'); },
      ondragleave: () => col.classList.remove('sobre'),
      ondrop: intentar(async (e) => {
        col.classList.remove('sobre');
        const c = S.contactos.find((x) => x.id === Number(e.dataTransfer.getData('text/plain')));
        if (!c || c.etapa === k) return;
        actualizar(await api(`contactos/${c.id}`, 'PATCH', { etapa: k }));
      }) },
      h('h2', {}, t, h('span', {}, cs.length)),
      cs.slice(0, 60).map((c) => h('button', { className: 'tar', draggable: true, ondragstart: (e) => e.dataTransfer.setData('text/plain', c.id), onclick: () => abrirFicha(c.id) },
        h('b', {}, titulo(c)), h('small', {}, `${ORIGENES[c.origen]} · ${hace(c.ultima_consulta)}`), c.proximo && h('small', { className: vencido(c) ? 'tarde' : '' }, `Seguir: ${fHora.format(new Date(c.proximo))}`))),
      cs.length > 60 && h('p', { className: 'nota' }, `Y ${cs.length - 60} más en Contactos.`));
    return col;
  }))];
}

// ---------- contactos ----------
const plano = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function filtrados() {
  const { texto, etapa, origen, resp } = S.f;
  const t = plano(texto).trim();
  const d = t.replace(/\D/g, '');
  return S.contactos.filter((c) => (!etapa || c.etapa === etapa) && (!origen || c.origen === origen) && (!resp || (resp === '0' ? !c.responsable_id : c.responsable_id === Number(resp))) &&
    (!t || plano(`${c.nombre} ${c.correo} ${c.campana}`).includes(t) || (d.length > 3 && c.fono_norm.includes(d))));
}
function verLista() {
  const cuerpo = h('div', { className: 'panel tabla' });
  const refrescar = () => {
    const cs = filtrados();
    cuerpo.replaceChildren(cs.length ? h('table', { className: 'contactos' },
      h('thead', {}, h('tr', {}, ['Contacto', 'Etapa', 'Llegó', 'Origen', 'Responsable', 'Seguimiento'].map((t) => h('th', {}, t)))),
      h('tbody', {}, cs.slice(0, 300).map((c) => h('tr', { className: 'abre', onclick: () => abrirFicha(c.id) },
        h('td', {}, h('button', { className: 'nom' }, titulo(c)), h('div', { className: 'nota' }, [c.fono, c.correo].filter(Boolean).join(' · '))),
        h('td', {}, etiqueta(c.etapa)), h('td', {}, hace(c.ultima_consulta)),
        h('td', {}, ORIGENES[c.origen], c.campana && h('div', { className: 'nota' }, c.campana)),
        h('td', {}, nombreU(c.responsable_id) || '–'),
        h('td', { className: vencido(c) ? 'tarde' : '' }, c.proximo ? fHora.format(new Date(c.proximo)) : ''))))) : h('p', { className: 'vacio' }, S.contactos.length ? 'Ningún contacto calza con esa búsqueda.' : 'Aún no hay contactos. Aparecerán aquí apenas alguien llene el formulario de la web.'),
      ...(cs.length > 300 ? [h('p', { className: 'vacio' }, `Se muestran 300 de ${cs.length}. Usa el buscador para acotar.`)] : []));
  };
  const sel = (k, nombre, pares) => h('select', { 'aria-label': nombre, onchange: (e) => { S.f[k] = e.target.value; refrescar(); } }, opciones([['', nombre], ...pares], S.f[k]));
  refrescar();
  return [cabecera('Contactos', S.usuario.rol === 'admin' && h('button', { className: 'btn', onclick: descargar }, 'Descargar')),
    h('div', { className: 'filtros' },
      h('input', { type: 'search', placeholder: 'Buscar nombre, teléfono o correo', 'aria-label': 'Buscar', value: S.f.texto, oninput: (e) => { S.f.texto = e.target.value; refrescar(); } }),
      sel('etapa', 'Todas las etapas', Object.entries(S.etapas)), sel('origen', 'Todos los orígenes', Object.entries(ORIGENES)),
      sel('resp', 'Todos los responsables', [['0', 'Sin asignar'], ...S.usuarios.filter((u) => u.activo).map((u) => [u.id, u.nombre])])), cuerpo];
}
function descargar() {
  // Excel ejecuta celdas que parten con = + - @, y estos textos los escribe cualquiera desde la web.
  const cel = (v) => `"${String(v ?? '').replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"`;
  const filas = [['Nombre', 'Teléfono', 'Correo', 'Etapa', 'Responsable', 'Origen', 'Campaña', 'Anuncio', 'Interés', 'Fin de semana', 'Llegó', 'Seguimiento'],
    ...filtrados().map((c) => [c.nombre, c.fono_norm || c.fono, c.correo, S.etapas[c.etapa], nombreU(c.responsable_id), ORIGENES[c.origen], c.campana, c.anuncio, c.interes, c.cuando, fHora.format(new Date(c.creado)), c.proximo ? fHora.format(new Date(c.proximo)) : ''])];
  const a = h('a', { href: URL.createObjectURL(new Blob(['\ufeff' + filas.map((f) => f.map(cel).join(';')).join('\r\n')], { type: 'text/csv' })), download: 'contactos-maita.csv' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---------- resultados ----------
function verResultados() {
  const orden = Object.keys(S.etapas);
  const llego = (c, e) => c.etapa !== 'perdido' && orden.indexOf(c.etapa) >= orden.indexOf(e);
  const g = new Map();
  for (const c of S.contactos) {
    const k = [ORIGENES[c.origen], c.campana].filter(Boolean).join(' · ');
    (g.get(k) || g.set(k, []).get(k)).push(c);
  }
  const fila = (t, cs) => h('tr', {}, h('td', {}, t), [cs.length, cs.filter((c) => c.etapa === 'nuevo').length, cs.filter((c) => llego(c, 'visita')).length, cs.filter((c) => llego(c, 'visito')).length, cs.filter((c) => llego(c, 'reserva')).length, cs.filter((c) => c.etapa === 'perdido').length].map((n) => h('td', { className: 'n' }, n)));
  return [cabecera('Resultados'), S.contactos.length ? h('div', { className: 'panel', style: 'overflow-x:auto' }, h('table', {},
    h('thead', {}, h('tr', {}, h('th', {}, 'De dónde vienen'), ['Contactos', 'Sin contactar', 'Agendaron visita', 'Visitaron', 'Reservaron', 'Descartados'].map((t) => h('th', { className: 'n' }, t)))),
    h('tbody', {}, [...g].sort((a, b) => b[1].length - a[1].length).map(([t, cs]) => fila(t, cs)), fila(h('b', {}, 'Total'), S.contactos)))) : h('p', { className: 'nota' }, 'Cuando lleguen contactos, aquí se ve qué campaña trae visitas y reservas.'),
  h('p', { className: 'nota', style: 'margin-top:12px' }, 'Se cuenta según la etapa actual de cada contacto. Quien ya visitó también cuenta como visita agendada.')];
}

// ---------- ficha ----------
function dialogo(clase, ...hijos) {
  const d = h('dialog', { className: clase, onclose: () => d.remove(), onclick: (e) => e.target === d && d.close() }, hijos);
  document.body.append(d);
  d.showModal();
  return d;
}
function actualizar(c) {
  const i = S.contactos.findIndex((x) => x.id === c.id);
  if (i >= 0) S.contactos[i] = c; else S.contactos.unshift(c);
  pintar();
}
const paraInput = (d) => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const abrirFicha = async (id) => {
  let c;
  try { c = await api(`contactos/${id}`); } catch (e) { return avisar(e.message); }
  const d = dialogo('ficha');
  history.replaceState(null, '', `#c${id}`);
  d.addEventListener('close', () => history.replaceState(null, '', location.pathname));
  const mostrar = (n) => { c = n; d.replaceChildren(...contenido()); };
  const guardar = async (b, msj) => { const n = await api(`contactos/${id}`, 'PATCH', b); actualizar(n); mostrar(n); if (msj) avisar(msj); };
  function contenido() {
    const tipo = h('select', {}, opciones(Object.entries(NOTAS), 'nota'));
    const texto = h('textarea', { placeholder: 'Qué conversaron, qué quedó pendiente', required: true });
    const cuando = h('input', { type: 'datetime-local', value: c.proximo ? paraInput(c.proximo) : '' });
    const que = h('input', { value: c.proximo_nota, placeholder: 'Ej.: confirmar visita del sábado', maxLength: 300 });
    const datos = [['Teléfono', c.fono], ['Correo', c.correo], ['Interés', c.interes], ['Fin de semana', c.cuando], ['Origen', ORIGENES[c.origen]], ['Campaña', c.campana], ['Anuncio', c.anuncio], ['Primera vez', fHora.format(new Date(c.creado))], ['Consultas', c.consultas > 1 ? c.consultas : ''],
      ...Object.entries(c.datos).filter(([k]) => !/^(utm_|fbclid)/.test(k))].filter(([, v]) => v);
    return [
      h('div', { className: 'fc' }, h('div', {}, h('h2', {}, titulo(c)), etiqueta(c.etapa)), h('button', { className: 'x', 'aria-label': 'Cerrar', onclick: () => d.close() }, '×')),
      h('div', { className: 'sec' },
        h('div', { className: 'acc' },
          c.fono_norm && h('a', { className: 'btn p', href: `https://wa.me/${c.fono_norm}?text=${encodeURIComponent(`Hola ${c.nombre.split(' ')[0]}, te escribo de Maita, frente a Playa Las Mostazas.`)}`, target: '_blank', rel: 'noopener' }, 'WhatsApp'),
          c.fono_norm && h('a', { className: 'btn', href: `tel:+${c.fono_norm}` }, 'Llamar'),
          c.correo && h('a', { className: 'btn', href: `mailto:${encodeURIComponent(c.correo)}?subject=${encodeURIComponent('Maita, Playa Las Mostazas')}` }, 'Correo')),
        h('div', { className: 'par' },
          campo('Etapa', h('select', { onchange: intentar((e) => guardar({ etapa: e.target.value }, 'Etapa actualizada')) }, opciones(Object.entries(S.etapas), c.etapa))),
          campo('Responsable', h('select', { onchange: intentar((e) => guardar({ responsable_id: e.target.value || null }, 'Responsable actualizado')) }, opciones([['', 'Sin asignar'], ...S.usuarios.filter((u) => u.activo || u.id === c.responsable_id).map((u) => [u.id, u.nombre])], c.responsable_id))))),
      h('form', { className: 'sec', onsubmit: intentar(async () => { const n = await api(`contactos/${id}/notas`, 'POST', { tipo: tipo.value, texto: texto.value }); actualizar(n); mostrar(n); avisar('Quedó en el historial'); }) },
        h('h2', {}, 'Registrar lo conversado'), h('div', { className: 'par' }, campo('Tipo', tipo)), campo('Detalle', texto), h('div', { className: 'fin' }, h('button', { className: 'btn p' }, 'Guardar'))),
      h('form', { className: 'sec', onsubmit: intentar(() => guardar({ proximo: cuando.value ? new Date(cuando.value).toISOString() : null, proximo_nota: que.value }, cuando.value ? 'Seguimiento programado' : 'Sin seguimiento')) },
        h('h2', {}, 'Próximo seguimiento'), h('div', { className: 'par' }, campo('Cuándo', cuando), campo('Para qué', que)),
        h('div', { className: 'fin' }, c.proximo && h('button', { type: 'button', className: 'btn', onclick: intentar(() => guardar({ proximo: null }, 'Seguimiento listo')) }, 'Ya está hecho'), h('button', { className: 'btn' }, 'Programar'))),
      h('div', { className: 'sec' }, h('h2', {}, 'Datos'), h('dl', {}, datos.map(([k, v]) => [h('dt', {}, k[0].toUpperCase() + k.slice(1)), h('dd', {}, v)])),
        h('div', { className: 'fin' },
          S.usuario.rol === 'admin' && h('button', { className: 'btn r', onclick: () => confirmar(`¿Eliminar a ${titulo(c)}?`, 'Se borra la ficha con todo su historial. No se puede recuperar.', 'Eliminar', async () => { await api(`contactos/${id}`, 'DELETE'); S.contactos = S.contactos.filter((x) => x.id !== id); d.close(); pintar(); avisar('Contacto eliminado'); }) }, 'Eliminar'),
          h('button', { className: 'btn', onclick: () => editarDatos(c, guardar) }, 'Editar datos'))),
      h('div', { className: 'sec' }, h('h2', {}, 'Historial'), h('ul', { className: 'linea' }, c.actividades.map((a) => h('li', { className: a.tipo },
        h('p', {}, a.tipo === 'ingreso' ? h('b', {}, `Consulta por ${ORIGENES[a.datos.origen] || 'la web'}`) : a.tipo !== 'etapa' && h('b', {}, `${NOTAS[a.tipo] || ''}: `), a.tipo === 'ingreso' && a.texto ? `\n${a.texto}` : a.tipo === 'ingreso' ? '' : a.texto),
        h('small', {}, [fHora.format(new Date(a.creado)), a.usuario].filter(Boolean).join(' · ')))))),
    ];
  }
  mostrar(c);
};
function confirmar(t, detalle, boton, fn) {
  const d = dialogo('caja', h('form', { className: 'g', onsubmit: intentar(async () => { await fn(); d.close(); }) }, h('h2', {}, t), h('p', {}, detalle),
    h('div', { className: 'fin' }, h('button', { type: 'button', className: 'btn', onclick: () => d.close() }, 'Cancelar'), h('button', { className: 'btn r' }, boton))));
}
function formulario(t, campos, boton, fn) {
  const d = dialogo('caja', h('form', { className: 'g', onsubmit: intentar(async (e) => { await fn(Object.fromEntries(new FormData(e.target))); d.close(); }) }, h('h2', {}, t), campos,
    h('div', { className: 'fin' }, h('button', { type: 'button', className: 'btn', onclick: () => d.close() }, 'Cancelar'), h('button', { className: 'btn p' }, boton))));
  return d;
}
const editarDatos = (c, guardar) => formulario('Editar datos', [campo('Nombre', h('input', { name: 'nombre', value: c.nombre })), campo('Teléfono', h('input', { name: 'fono', type: 'tel', value: c.fono })), campo('Correo', h('input', { name: 'correo', type: 'email', value: c.correo }))], 'Guardar', (b) => guardar(b, 'Datos guardados'));
const abrirNuevo = () => formulario('Agregar contacto', [campo('Nombre', h('input', { name: 'nombre', required: true })), campo('Teléfono', h('input', { name: 'fono', type: 'tel', placeholder: '+56 9' })), campo('Correo', h('input', { name: 'correo', type: 'email' })), campo('Qué busca', h('input', { name: 'interes' }))], 'Agregar', async (b) => {
  const c = await api('contactos', 'POST', b);
  actualizar(c);
  avisar(c.estado === 'sumado' ? 'Ya existía: se sumó a su ficha' : 'Contacto agregado');
  abrirFicha(c.id);
});
const abrirCuenta = () => {
  const d = formulario('Tu cuenta', [h('p', { className: 'nota' }, S.usuario.correo), campo('Clave actual', h('input', { name: 'actual', type: 'password', autocomplete: 'current-password', required: true })), campo('Clave nueva', h('input', { name: 'nueva', type: 'password', autocomplete: 'new-password', minLength: 8, required: true }))], 'Cambiar clave', async (b) => { await api('clave', 'POST', b); avisar('Clave cambiada'); });
  d.querySelector('.fin').prepend(h('button', { type: 'button', className: 'btn', onclick: intentar(async () => { await api('salir', 'POST'); location.reload(); }) }, 'Cerrar sesión'));
};
function abrirDesdeDireccion() {
  const m = /^#c(\d+)$/.exec(location.hash);
  if (m && !document.querySelector('dialog')) abrirFicha(Number(m[1]));
}

// ---------- ajustes ----------
function verAjustes() {
  const caja = h('div', { className: 'aj' }, h('p', { className: 'nota' }, 'Cargando…'));
  const poner = (a) => caja.replaceChildren(...secciones(a));
  const mandar = (ruta, msj, metodo = 'POST') => async (b) => { poner(await api(ruta, metodo, b)); avisar(msj); };
  const datosDe = (e) => Object.fromEntries(new FormData(e.target));
  function secciones(a) {
    const dir = h('input', { value: a.direccion, readOnly: true, 'aria-label': 'Dirección del formulario' });
    const e = a.metaEstado;
    return [
      h('section', { className: 'panel' }, h('h2', {}, 'Usuarios'),
        a.usuarios.map((u) => h('div', { className: 'us' }, h('div', {}, h('b', {}, u.nombre), h('div', { className: 'nota' }, `${u.correo} · ${u.rol === 'admin' ? 'Administrador' : 'Ejecutivo'}${u.activo ? '' : ' · Desactivado'}`)),
          h('button', { className: 'btn', onclick: () => formulario(`Editar a ${u.nombre}`, [campo('Nombre', h('input', { name: 'nombre', value: u.nombre, required: true })), campo('Clave nueva (opcional)', h('input', { name: 'clave', type: 'password', autocomplete: 'new-password', minLength: 8 }))], 'Guardar', (b) => mandar(`usuarios/${u.id}`, 'Usuario guardado', 'PATCH')(b.clave ? b : { nombre: b.nombre })) }, 'Editar'),
          u.id !== S.usuario.id && h('button', { className: 'btn', onclick: intentar(() => mandar(`usuarios/${u.id}`, u.activo ? 'Usuario desactivado' : 'Usuario activado', 'PATCH')({ activo: !u.activo })) }, u.activo ? 'Desactivar' : 'Activar'))),
        h('div', {}, h('button', { className: 'btn p', onclick: () => formulario('Agregar usuario', [campo('Nombre', h('input', { name: 'nombre', required: true })), campo('Correo', h('input', { name: 'correo', type: 'email', required: true })), campo('Clave inicial', h('input', { name: 'clave', type: 'password', autocomplete: 'new-password', minLength: 8, required: true })), campo('Permiso', h('select', { name: 'rol' }, opciones([['ejecutivo', 'Ejecutivo: atiende contactos'], ['admin', 'Administrador: además ajusta y elimina']], 'ejecutivo')))], 'Agregar', mandar('usuarios', 'Usuario agregado')) }, 'Agregar usuario'))),
      h('section', { className: 'panel' }, h('h2', {}, 'Formulario de la web'), h('p', { className: 'nota' }, 'La página manda los contactos a esta dirección. Es la misma aunque la web cambie de hosting.'),
        h('div', { className: 'copia' }, dir, h('button', { className: 'btn', onclick: async () => { dir.select(); await navigator.clipboard.writeText(dir.value).then(() => avisar('Copiado'), () => {}); } }, 'Copiar'))),
      h('form', { className: 'panel', onsubmit: intentar((ev) => mandar('ajustes/meta', 'Meta quedó conectado')(datosDe(ev))) }, h('h2', {}, 'Campañas de Meta'),
        a.meta.tieneToken ? h('p', { className: 'bien' }, `Conectado a ${a.meta.nombre}`) : h('p', { className: 'nota' }, 'Al conectarlo, los formularios de Facebook e Instagram entran solos cada 5 minutos.'),
        e.error ? h('p', { className: 'error' }, e.error) : e.ultima && h('p', { className: 'nota' }, `Última revisión ${hace(e.ultima)}: ${e.formularios} formularios, ${e.nuevos} contactos nuevos.`),
        campo('Identificador de la página de Facebook', h('input', { name: 'pagina', inputMode: 'numeric', value: a.meta.pagina, required: true })),
        campo('Token de acceso', h('input', { name: 'token', type: 'password', autocomplete: 'off', placeholder: a.meta.tieneToken ? 'Guardado. Escribe solo para cambiarlo' : '', required: !a.meta.tieneToken })),
        campo('Solo formularios cuyo nombre contenga (opcional)', h('input', { name: 'filtro', value: a.meta.filtro })),
        h('details', {}, h('summary', {}, 'Cómo obtener el token'), h('ol', {}, ['En business.facebook.com, Configuración del negocio, Usuarios del sistema, crea uno con acceso a la página y a la cuenta publicitaria de Maita.', 'Presiona «Generar token», elige la app del negocio y marca sin vencimiento.', 'Activa los permisos leads_retrieval, pages_show_list, pages_read_engagement, pages_manage_ads y ads_management.', 'Copia el token aquí. No lo mandes por chat ni por correo.'].map((t) => h('li', {}, t)))),
        h('div', { className: 'fin' }, a.meta.tieneToken && h('button', { type: 'button', className: 'btn r', onclick: intentar(() => mandar('ajustes/meta', 'Meta desconectado')({ desconectar: true })) }, 'Desconectar'),
          a.meta.tieneToken && h('button', { type: 'button', className: 'btn', onclick: intentar(async () => { const r = await api('sincronizar', 'POST'); avisar(r.enCurso ? 'Ya se está revisando' : `${r.nuevos} contactos nuevos`); await cargar(); }) }, 'Traer ahora'), h('button', { className: 'btn p' }, a.meta.tieneToken ? 'Guardar' : 'Conectar'))),
      seccionImportar(),
      h('form', { className: 'panel', onsubmit: intentar((ev) => { const b = datosDe(ev); return mandar('ajustes/correo', b.activo ? 'Avisos activos. Revisa que llegó la prueba' : 'Guardado')({ ...b, activo: Boolean(b.activo) }); }) }, h('h2', {}, 'Avisos por correo'),
        h('p', { className: 'nota' }, 'Cada contacto nuevo de la web o de Meta manda un correo. Se envía desde una casilla tuya, con los datos de «servidor de salida» que entrega tu hosting.'),
        h('label', { className: 'ch' }, h('input', { type: 'checkbox', name: 'activo', checked: a.correo.activo }), 'Mandar avisos'),
        campo('Avisar a', h('input', { name: 'destino', type: 'email', value: a.correo.destino, required: true })),
        h('div', { className: 'par' }, campo('Servidor de salida', h('input', { name: 'servidor', value: a.correo.servidor, placeholder: 'mail.maita.cl' })), campo('Puerto', h('select', { name: 'puerto' }, opciones([[465, '465'], [587, '587']], a.correo.puerto))),
          campo('Correo que envía', h('input', { name: 'usuario', type: 'email', value: a.correo.usuario, placeholder: 'ventas@maita.cl' })), campo('Clave de ese correo', h('input', { name: 'clave', type: 'password', autocomplete: 'off', placeholder: a.correo.tieneClave ? 'Guardada' : '' }))),
        h('div', { className: 'fin' }, h('button', { className: 'btn p' }, 'Guardar y probar'))),
    ];
  }
  api('ajustes').then(poner, (e) => caja.replaceChildren(h('p', { className: 'error' }, e.message)));
  return [h('div', { className: 'cab' }, h('h1', {}, 'Ajustes')), caja];
}
function seccionImportar() {
  const zona = h('div', { className: 'g', style: 'display:grid;gap:12px' });
  const archivo = h('input', { type: 'file', accept: '.csv,.txt,.tsv', onchange: async () => {
    const f = archivo.files[0];
    if (!f) return;
    const filas = interpretar(leerTabla(decodificar(await f.arrayBuffer()))).filter((x) => x.fono || x.correo);
    if (!filas.length) return zona.replaceChildren(h('p', { className: 'error' }, 'No encontré contactos en ese archivo. Tiene que ser un CSV con nombre y teléfono o correo.'));
    const grupos = Object.entries(Object.groupBy(filas, (x) => x.grupo));
    const marcas = grupos.map(([g, xs]) => [h('input', { type: 'checkbox', checked: !/arenas|«18»/i.test(g) }), g, xs]);
    const boton = h('button', { className: 'btn p', onclick: intentar(async () => {
      const elegidas = marcas.flatMap(([m, , xs]) => (m.checked ? xs : [])).map(({ grupo, ...x }) => x);
      const t = { nuevo: 0, sumado: 0, repetido: 0, omitido: 0 };
      for (let i = 0; i < elegidas.length; i += 50) {
        boton.textContent = `Importando ${i} de ${elegidas.length}`;
        const r = await api('importar', 'POST', { filas: elegidas.slice(i, i + 50) });
        for (const k in t) t[k] += r[k];
      }
      zona.replaceChildren(h('p', { className: 'bien' }, `Listo: ${t.nuevo} contactos nuevos, ${t.sumado} sumados a fichas que ya existían, ${t.repetido} repetidos y ${t.omitido} sin teléfono ni correo.`));
      S.contactos = (await api('inicio')).contactos;
    }) }, 'Importar lo marcado');
    zona.replaceChildren(h('p', {}, `${filas.length} contactos en el archivo. Desmarca lo que no sea de Maita.`), ...marcas.map(([m, g, xs]) => h('label', { className: 'ch' }, m, `${g} (${xs.length})`)), h('div', { className: 'fin' }, boton));
  } });
  return h('section', { className: 'panel' }, h('h2', {}, 'Importar contactos'), h('p', { className: 'nota' }, 'Sirve el archivo de clientes potenciales que se baja de Meta y el que exporta SharpSpring. Si alguien ya está, no se duplica.'), campo('Archivo CSV', archivo), zona);
}

// ---------- inicio ----------
addEventListener('hashchange', abrirDesdeDireccion);
setInterval(() => { if (S.usuario && !document.hidden && !document.querySelector('dialog') && S.vista !== 'ajustes') cargar(true).catch(() => {}); }, 60000);
cargar().catch((e) => { if (S.usuario !== null || !app.firstChild) { pintarEntrada(); avisar(e.message); } });
