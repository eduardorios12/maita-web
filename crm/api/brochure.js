// GET /api/brochure: entrega el brochure oficial de Maita (PROYECTO.brochurePdf).
//   ?id=<lead>&k=<firma>  es el link que va en WhatsApp y correos: entrega el mismo PDF y deja anotado en el registro quién lo abrió.
// La matriz original también arma un brochure personal con textos y fotos de su proyecto; Maita usa solo el oficial.
import { qp } from './_lib.js';
import { PROYECTO } from './_proyecto.js';

export default function handler(req, res) {
  const id = String(qp(req, 'id') || '').replace(/[^a-z0-9-]/gi, '').slice(0, 40);
  console.log('BROCHURE', id ? 'crm ' + id : 'web', 'oficial');
  res.statusCode = 302; res.setHeader('Location', PROYECTO.brochurePdf); res.setHeader('Cache-Control', 'no-store'); res.end();
}
