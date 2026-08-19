const { kv } = require('@vercel/kv');

const LB_KEY = 'crumple:leaderboard';
const MAX_ENTRIES_RETURNED = 100;
const MAX_SCORE = 20000; // generous ceiling for a 60s round with combo multipliers, blocks garbage/spam payloads

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    try {
      const all = await kv.hgetall(LB_KEY);
      const entries = all
        ? Object.values(all)
            .map((v) => {
              try { return JSON.parse(v); } catch (e) { return null; }
            })
            .filter(Boolean)
        : [];
      entries.sort((a, b) => b.score - a.score);
      res.status(200).json(entries.slice(0, MAX_ENTRIES_RETURNED));
    } catch (err) {
      res.status(500).json({ error: 'Failed to load leaderboard' });
    }
    return;
  }

  if (req.method === 'POST') {
    try {
      // Vercel may pass body as object or raw string depending on runtime
      let body = req.body;
      if (typeof body === 'string') {
        try { body = JSON.parse(body); } catch (e) { body = {}; }
      }
      body = body || {};
      const id = typeof body.id === 'string' ? body.id.trim() : '';
      const wallet = typeof body.wallet === 'string' ? body.wallet.trim() : '';
      const score = Number(body.score);

      if (!id || id.length > 40) {
        res.status(400).json({ error: 'Enter your Sikka.fun user ID.' });
        return;
      }
      if (!wallet || wallet.length < 6 || wallet.length > 100) {
        res.status(400).json({ error: 'Enter a valid public Sikka.fun wallet address.' });
        return;
      }
      if (!Number.isFinite(score) || score < 0 || score > MAX_SCORE) {
        res.status(400).json({ error: 'Invalid score.' });
        return;
      }

      const entryId = Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      const entry = {
        id: id,
        wallet: wallet,
        score: Math.round(score),
        ts: Date.now()
      };
      await kv.hset(LB_KEY, { [entryId]: JSON.stringify(entry) });
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: 'Failed to save score' });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
};
