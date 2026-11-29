// GET /api/config: the Supabase URL and PUBLISHABLE key for the browser (both are public by design).
// Lets the deployed site run without VITE_-prefixed variables. Refuses to serve a secret key.
export default function handler(_req: any, res: any) {
  const e = process.env;
  const url = (e.SUPABASE_URL ?? e.VITE_SUPABASE_URL ?? '').trim().replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
  const key = (e.SUPABASE_PUBLISHABLE_KEY ?? e.SUPABASE_ANON_KEY ?? e.VITE_SUPABASE_ANON_KEY ?? '').trim();
  if (key.startsWith('sb_secret_')) { res.status(500).json({ error: 'Use the Supabase publishable key, not the secret key.' }); return; }
  res.setHeader('cache-control', 'no-store');
  res.status(200).json({ url, key });
}
