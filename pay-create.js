// POST /api/pay-create  {idToken, artistId} -> membuat tagihan QRIS di JANSPAYMENT; langganan diaktifkan OTOMATIS oleh /api/pay-webhook.
// Variabel Vercel: JANS_API_KEY (wajib), JANS_WEBHOOK_SECRET, opsional JANS_BASE_URL (default https://janspayment.com).
const { getDoc, setDoc, verifyIdToken } = require('./_fb');
const PRICE = 10000;
const BASE = () => String(process.env.JANS_BASE_URL || 'https://janspayment.com').replace(/\/+$/, '');
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end(JSON.stringify({ error: 'POST saja' }));
  const key = process.env.JANS_API_KEY || 'js_b3cf0d70ba2bfc8de6dce7e608abf081dfb248d556941da3';   // variabel Vercel diutamakan; kunci ini hanya cadangan
  if (!key) return res.status(503).end(JSON.stringify({ error: 'gateway', message: 'Pembayaran otomatis belum aktif (JANS_API_KEY belum diisi di Vercel).' }));
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const artistId = String(b.artistId || '').slice(0, 80); if (!artistId) throw new Error('artistId kosong');
    const u = await verifyIdToken(String(b.idToken || ''));
    if (u.email && await getDoc('verseStaff', u.email)) return res.status(403).end(JSON.stringify({ error: 'staff', message: 'Akun artis/grup tidak bisa berlangganan. Chat hanya untuk penggemar.' }));
    const order = ('LV' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).toUpperCase();
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const body = { amount: PRICE, ref: order, note: 'Langganan chat & call 30 hari - Lorevia Verse' };
    if (host) body.callback_url = 'https://' + host + '/api/pay-webhook';
    const call = p => fetch(BASE() + p, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key, 'idempotency-key': order }, body: JSON.stringify(body) });
    let r = await call('/gateway/qris/create');
    if (r.status === 404) r = await call('/gateaway/qris/create');   // cadangan: sebagian halaman Janspayment menulis 'gateaway'
    const txt = await r.text(); let j = {}; try { j = JSON.parse(txt); } catch (e) {}
    const d = j.data || {};
    if (j.success === false || !d.payment_id || !d.qr_string) throw new Error('Janspayment: ' + (j.message || j.error || ('HTTP ' + r.status + ' ' + txt.slice(0, 140))));
    await setDoc('verseOrders', order, { order, uid: u.uid, name: u.name.slice(0, 60), artistId, amount: PRICE, status: 'pending', ts: Date.now(), ref: String(d.payment_id) });
    await setDoc('verseOrders', 'ref_' + d.payment_id, { order, ref: String(d.payment_id) });
    const exp = Date.now() + 14 * 60000;   // QR berlaku ~15 menit; zona waktu expiry_time dari Janspayment tidak disebut, jadi dipakai hitungan sendiri
    res.status(200).end(JSON.stringify({ order, qr: String(d.qr_string), amount: Number(d.amount) || PRICE, expires: exp }));
  } catch (e) { res.status(500).end(JSON.stringify({ error: 'fail', message: String(e.message || e).slice(0, 200) })); }
};
