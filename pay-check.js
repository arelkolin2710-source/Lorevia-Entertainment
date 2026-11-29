// POST /api/pay-check  {idToken, order} -> aplikasi menanyakan status tagihan miliknya; bila Kaskuy menjawab PAID, langganan langsung diaktifkan.
// Dipakai sebagai cadangan kalau webhook terlambat/tidak terkirim.
const { getDoc, verifyIdToken } = require('./_fb');
const { settle } = require('./pay-webhook');
module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end(JSON.stringify({ error: 'POST saja' }));
  try {
    const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const u = await verifyIdToken(String(b.idToken || '')), order = String(b.order || '').slice(0, 60);
    const ord = order && await getDoc('verseOrders', order);
    if (!ord || ord.uid !== u.uid) return res.status(404).end(JSON.stringify({ error: 'order' }));
    const o = await settle(order);
    res.status(200).end(JSON.stringify({ paid: !!o.paid, status: o.status || (o.paid ? 'PAID' : 'PENDING') }));
  } catch (e) { res.status(500).end(JSON.stringify({ error: String(e.message || e).slice(0, 200) })); }
};
