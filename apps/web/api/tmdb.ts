/**
 * Vercel serverless proxy for TMDB. Keeps the API key on the server (env var TMDB_KEY, no public prefix).
 * Usage from the client: GET /api/tmdb?path=/discover/movie&with_genres=28 ...
 */
declare const process: { env: Record<string, string | undefined> };

interface Req {
  method?: string;
  query: Record<string, string | string[] | undefined>;
}
interface Res {
  status(code: number): Res;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
}

const BASE = 'https://api.themoviedb.org/3';

/** Only the endpoints the app needs: this must not become an open proxy. */
const ALLOWED: RegExp[] = [
  /^\/configuration\/countries$/,
  /^\/watch\/providers\/movie$/,
  /^\/discover\/movie$/,
  /^\/movie\/\d+$/,
];

/** Pure: builds the upstream URL (without credentials) or returns null if the path isn't allowed. */
export function buildTmdbUrl(
  path: unknown,
  query: Record<string, string | string[] | undefined>,
): string | null {
  if (typeof path !== 'string' || !ALLOWED.some((r) => r.test(path))) return null;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (k === 'path' || k === 'api_key') continue; // never let the client pass its own credentials
    const val = Array.isArray(v) ? v[0] : v;
    if (val !== undefined) qs.set(k, val);
  }
  return `${BASE}${path}?${qs}`;
}

export default async function handler(req: Req, res: Res) {
  if (req.method && req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.TMDB_KEY;
  if (!key) return res.status(500).json({ error: 'TMDB_KEY is not configured on the server' });

  const url = buildTmdbUrl(req.query.path, req.query);
  if (!url) return res.status(400).json({ error: 'Path not allowed' });

  const bearer = key.startsWith('eyJ'); // v4 token vs v3 key
  const upstream = await fetch(bearer ? url : `${url}&api_key=${encodeURIComponent(key)}`, {
    headers: bearer ? { Authorization: `Bearer ${key}` } : undefined,
  });
  const body = await upstream.json().catch(() => ({}));
  // catalogue data changes slowly: let Vercel's CDN cache it
  if (upstream.ok)
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  return res.status(upstream.status).json(body);
}
