const { createClient } = require('@vercel/kv');

const LB_KEY = 'crumple:leaderboard';
const LB_LIST_KEY = 'crumple:leaderboard:list';
const MAX_ENTRIES_RETURNED = 100;
const MAX_SCORE = 20000;

function getKv() {
  const url =
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.STORAGE_KV_REST_API_URL ||
    process.env.STORAGE_UPSTASH_REDIS_REST_URL ||
    process.env.REDIS_URL ||
    process.env.STORAGE_URL;
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.STORAGE_KV_REST_API_TOKEN ||
    process.env.STORAGE_UPSTASH_REDIS_REST_TOKEN ||
    process.env.REDIS_TOKEN ||
    process.env.STORAGE_TOKEN;

  if (!url || !token) {
    const err = new Error(
      'Redis not configured. Link Upstash Redis to this project and redeploy. Missing URL/TOKEN env vars.'
    );
    err.code = 'NO_KV';
    throw err;
  }

  return createClient({ url, token });
}

function parseBody(req) {
  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body || '{}');
    } catch (e) {
      body = {};
    }
  }
  if (!body || typeof body !== 'object') body = {};
  return body;
}

async function loadEntries(kv) {
  // Prefer list key (simple get/set JSON array)
  try {
    const raw = await kv.get(LB_LIST_KEY);
    if (raw) {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {}

  // Fallback: hash form used by older version
  try {
    const all = await kv.hgetall(LB_KEY);
    if (all && typeof all === 'object') {
      return Object.values(all)
        .map((v) => {
          try {
            return typeof v === 'string' ? JSON.parse(v) : v;
          } catch (e) {
            return null;
          }
        })
        .filter(Boolean);
    }
  } catch (e) {}

  return [];
}

async function saveEntries(kv, entries) {
  // keep only top 200 by score to avoid unbounded growth
  entries.sort((a, b) => b.score - a.score);
  const trimmed = entries.slice(0, 200);
  await kv.set(LB_LIST_KEY, JSON.stringify(trimmed));
  return trimmed;
}

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  let kv;
  try {
    kv = getKv();
  } catch (err) {
    res.status(500).json({
      error: err.message || 'Database not configured',
      code: 'NO_KV',
    });
    return;
  }

  if (req.method === 'GET') {
    try {
      const entries = await loadEntries(kv);
      entries.sort((a, b) => b.score - a.score);
      res.status(200).json(entries.slice(0, MAX_ENTRIES_RETURNED));
    } catch (err) {
      res.status(500).json({
        error: 'Failed to load leaderboard',
        detail: String(err && err.message ? err.message : err),
      });
    }
    return;
  }

  if (req.method === 'POST') {
    try {
      const body = parseBody(req);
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

      const entry = {
        id: id,
        wallet: wallet,
        score: Math.round(score),
        ts: Date.now(),
      };

      const entries = await loadEntries(kv);
      entries.push(entry);
      await saveEntries(kv, entries);

      res.status(200).json({ ok: true, entry: entry });
    } catch (err) {
      res.status(500).json({
        error: 'Failed to save score',
        detail: String(err && err.message ? err.message : err),
      });
    }
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
};
