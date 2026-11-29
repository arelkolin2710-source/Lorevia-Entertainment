// POST /api/pay-webhook  (URL ini ditempel di Portal Kaskuy sebagai Webhook URL)
// Keamanan: isi webhook TIDAK dipercaya begitu saja. Server selalu menanyakan ulang ke Kaskuy (GET /payments/{id}, memakai API key rahasia);
// langganan hanya aktif bila Kaskuy sendiri menjawab status PAID dan invoice/nominal cocok. Webhook palsu tidak bisa mengaktifkan apa pun.
const { getDoc, setDoc } = require('./_fb');
const DAY = 86400000;
const KEY = () => process.env.KASKUY_API_KEY || 'qris_live_1de47a401c7a133901dace97c47883f8d132b853';
const BASE = () => String(process.env.KASKUY_BASE_URL || 'https://qris.kaskuy.com/api/v1').replace(/\/+$/, '');
const raw = req => new Promise((ok, no) => { if (typeof req.body === 'string') return ok(req.body); if (Buffer.isBuffer(req.body)) return ok(req.body.toString('utf8')); if (req.body && typeof req.body === 'object') return ok(JSON.stringify(req.body)); const c = []; req.on('data', d => c.push(d)); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', no); });
async function settle(orderId) {
  const ord = orderId && await getDoc('verseOrders', orderId);
  if (!ord || !ord.ref) return { code: 404, error: 'order' };
  if (ord.status === 'paid') return { code: 200, paid: true };
  const r = await fetch(BASE() + '/payments/' + encodeURIComponent(ord.ref), { headers: { accept: 'application/json', authorization: 'Bearer ' + KEY() } });
  const j = await r.json().catch(() => ({})), p = j.data;
  if (!p) return { code: 502, error: 'Kaskuy: ' + ((j.error && (j.error.message || j.error.code)) || j.message || 'HTTP ' + r.status) };
  if (p.invoice && p.invoice !== orderId) return { code: 400, error: 'invoice' };
  const st = String(p.status || '').toUpperCase();
  if (st !== 'PAID') { if ((st === 'EXPIRED' || st === 'FAILED') && ord.status === 'pending') { ord.status = 'expired'; await setDoc('verseOrders', orderId, ord); } return { code: 200, paid: false, status: st }; }
  if (Number(p.amount) && Number(p.amount) < ord.amount) return { code: 400, error: 'amount' };
  const id = ord.uid + '_' + ord.artistId, old = await getDoc('verseSubs', id), now = Date.now(), from = old && old.end > now ? old.end : now;
  const doc = { uid: ord.uid, artistId: ord.artistId, groupId: old ? old.groupId || '' : '', name: old ? old.name : ord.name, amount: ord.amount, n: (old ? old.n || 0 : 0) + 1, first: old ? old.first || now : now, end: from + 30 * DAY, ts: now, last: ord.order };
  if (old && old.av) doc.av = old.av;
  await setDoc('verseSubs', id, doc);
  ord.status = 'paid'; ord.paidAt = now; await setDoc('verseOrders', orderId, ord);
  return { code: 200, paid: true };
}
const handler = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  try {
    const n = JSON.parse((await raw(req)) || '{}'), e = n.data || n.payment || n;
    const prov = String(e.payment_id || n.payment_id || e.id || '');
    let orderId = String(e.invoice || n.invoice || '');
    if (!orderId && prov) { const m = await getDoc('verseOrders', 'ref_' + prov); if (m) orderId = m.order; }
    if (!orderId) return res.status(400).end(JSON.stringify({ error: 'invoice/payment_id kosong' }));
    const o = await settle(orderId);
    res.status(o.code).end(JSON.stringify(o.error ? { error: o.error } : {}));
  } catch (err) { res.status(500).end(JSON.stringify({ error: String(err.message || err).slice(0, 200) })); }
};
module.exports = handler; module.exports.settle = settle;
