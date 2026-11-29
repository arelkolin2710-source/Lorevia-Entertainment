// POST /api/pay-create  {idToken, artistId} -> membuat tagihan QRIS dinamis di KASKUY QRIS Gateway.
// Langganan diaktifkan OTOMATIS oleh /api/pay-webhook (dipanggil Kaskuy) atau /api/pay-check (dicek tiap beberapa detik oleh aplikasi).
// Variabel Vercel (opsional, nilai cadangan sudah tertanam): KASKUY_API_KEY, KASKUY_BASE_URL
const { getDoc, setDoc, verifyIdToken } = require('./_fb');
const PRICE = 10000;
const KEY = () => process.env.KASKUY_API_KEY || 'qris_live_1de47a401c7a133901dace97c47883f8d132b853';
const BASE = () => String(process.env.KASKUY_BASE_URL || 'https://qris.kaskuy.com/api/v1').replace(/\/+$/, '');
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end(JSON.stringify({ error: 'POST saja' }));
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const artistId = String(b.artistId || '').slice(0, 80); if (!artistId) throw new Error('artistId kosong');
    const u = await verifyIdToken(String(b.idToken || ''));
    if (u.email && await getDoc('verseStaff', u.email)) return res.status(403).end(JSON.stringify({ error: 'staff', message: 'Akun artis/grup tidak bisa berlangganan. Chat hanya untuk penggemar.' }));
    const order = ('LV' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)).toUpperCase();
    const r = await fetch(BASE() + '/payments', {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json', authorization: 'Bearer ' + KEY(), 'idempotency-key': order },
      body: JSON.stringify({ invoice: order, amount: PRICE, description: 'Langganan chat & call 30 hari - Lorevia Verse', expires_in: 900 })
    });
    const txt = await r.text(); let j = {}; try { j = JSON.parse(txt); } catch (e) {}
    const d = j.data || {};
    if (j.success === false || !d.payment_id || !d.qr_string) throw new Error('Kaskuy: ' + ((j.error && (j.error.message || j.error.code)) || j.message || ('HTTP ' + r.status + ' ' + txt.slice(0, 140))));
    await setDoc('verseOrders', order, { order, uid: u.uid, name: u.name.slice(0, 60), artistId, amount: PRICE, status: 'pending', ts: Date.now(), ref: String(d.payment_id) });
    await setDoc('verseOrders', 'ref_' + d.payment_id, { order, ref: String(d.payment_id) });
    const exp = Date.parse(d.expires_at) || (Date.now() + 14 * 60000);
    res.status(200).end(JSON.stringify({ order, qr: String(d.qr_string), amount: Number(d.total_amount) || PRICE, expires: exp }));
  } catch (e) { res.status(500).end(JSON.stringify({ error: 'fail', message: String(e.message || e).slice(0, 200) })); }
};
