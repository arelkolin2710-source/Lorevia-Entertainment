// POST /api/pay-webhook  (alamat ini juga dikirim sebagai callback_url saat membuat QRIS; bisa juga ditempel di Portal Janspayment > Default Callback URL)
// Verifikasi: X-Signature = sha256=HMAC-SHA256(timestamp + "." + rawBody, JANS_WEBHOOK_SECRET). Lalu dicek ulang ke /gateway/payment/check (status paid) sebelum langganan diaktifkan.
const crypto = require('crypto');
const { getDoc, setDoc } = require('./_fb');
const DAY = 86400000;
const raw = req => new Promise((ok, no) => { if (typeof req.body === 'string') return ok(req.body); if (Buffer.isBuffer(req.body)) return ok(req.body.toString('utf8')); const c = []; req.on('data', d => c.push(d)); req.on('end', () => ok(Buffer.concat(c).toString('utf8'))); req.on('error', no); });
const eq = (a, b) => { a = Buffer.from(String(a)); b = Buffer.from(String(b)); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const hmac = (k, m) => 'sha256=' + crypto.createHmac('sha256', k).update(m).digest('hex');
function verify(h, body, secret) {
  const ts = h['x-webhook-timestamp'] || '';
  if (h['x-signature'] && ts && eq(h['x-signature'], hmac(secret, ts + '.' + body))) return Math.abs(Date.now() / 1000 - Number(ts)) < 900;
  if (h['x-signature-simple'] && eq(h['x-signature-simple'], hmac(secret, body))) return true;
  return false;
}
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json');
  try {
    const secret = process.env.JANS_WEBHOOK_SECRET || 'whsec_27b47be47601625c8d3364b05a9b4d2c959e7c159ac1d939', key = process.env.JANS_API_KEY || 'js_b3cf0d70ba2bfc8de6dce7e608abf081dfb248d556941da3';   // variabel Vercel diutamakan; nilai ini hanya cadangan if (!secret || !key) return res.status(503).end(JSON.stringify({ error: 'JANS_WEBHOOK_SECRET / JANS_API_KEY kosong' }));
    const body = await raw(req);
    if (!verify(req.headers, body, secret)) return res.status(403).end(JSON.stringify({ error: 'signature' }));
    const n = JSON.parse(body || '{}'), e = n.data || n.payment || n;
    const prov = String(e.payment_id || n.payment_id || e.id || '');
    let orderId = String(e.ref || n.ref || '');
    if (!prov && !orderId) return res.status(400).end(JSON.stringify({ error: 'payment_id' }));
    if (!orderId) { const m = await getDoc('verseOrders', 'ref_' + prov); if (m) orderId = m.order; }
    const ord = orderId && await getDoc('verseOrders', orderId);
    if (!ord) return res.status(404).end(JSON.stringify({ error: 'order' }));
    if (ord.status === 'paid') return res.status(200).end('{}');
    if (prov && ord.ref && ord.ref !== prov) return res.status(400).end(JSON.stringify({ error: 'ref' }));
    // konfirmasi ulang langsung ke Janspayment (kebal dari webhook palsu / data lama)
    const base = String(process.env.JANS_BASE_URL || 'https://janspayment.com').replace(/\/+$/, '');
    const chk = p => fetch(base + p, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key }, body: JSON.stringify({ payment_id: ord.ref || prov }) });
    let cr = await chk('/gateway/payment/check'); if (cr.status === 404) cr = await chk('/gateaway/payment/check');
    const c = await cr.json().catch(() => ({})), cd = c.data || c;
    if (!(cd.paid === true || (cd.payment && cd.payment.status === 'paid'))) { if ((cd.cancelled || cd.expired) && ord.status === 'pending') { ord.status = 'expired'; await setDoc('verseOrders', orderId, ord); } return res.status(200).end('{}'); }
    if (cd.payment && Number(cd.payment.amount) && Number(cd.payment.amount) < ord.amount) return res.status(400).end(JSON.stringify({ error: 'amount' }));
    const id = ord.uid + '_' + ord.artistId, old = await getDoc('verseSubs', id), now = Date.now(), from = old && old.end > now ? old.end : now;
    const doc = { uid: ord.uid, artistId: ord.artistId, groupId: old ? old.groupId || '' : '', name: old ? old.name : ord.name, amount: ord.amount, n: (old ? old.n || 0 : 0) + 1, first: old ? old.first || now : now, end: from + 30 * DAY, ts: now, last: ord.order };
    if (old && old.av) doc.av = old.av;
    await setDoc('verseSubs', id, doc);
    ord.status = 'paid'; ord.paidAt = now; await setDoc('verseOrders', orderId, ord);
    res.status(200).end('{}');
  } catch (err) { res.status(500).end(JSON.stringify({ error: String(err.message || err).slice(0, 200) })); }
};
module.exports.config = { api: { bodyParser: false } };
