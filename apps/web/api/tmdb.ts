/**
 * Vercel serverless proxy for TMDB. Keeps the API key on the server (env var TMDB_KEY, no public prefix).
 * Usage from the client: GET /api/tmdb?path=/discover/movie&with_genres=28 ...
 */
declare const process: { env: Record<string, string | undefined> };

type Query = Record<string, string | string[] | undefined>;
interface Req {
  method?: string;
  query: Query;
}
interface Res {
  status(code: number): Res;
  setHeader(name: string, value: string): void;
  json(body: unknown): void;
}

const BASE = 'https://api.themoviedb.org/3';
const TIMEOUT_MS = 8_000;

const LANGUAGE = { language: /^es-ES$/ };
const REGION = /^[A-Z]{2}$/;

/**
 * Only the endpoints the app needs, with the parameters and values it sends. The CDN caches by
 * full URL: anything else is rejected, or a made-up parameter would skip the cache and spend our
 * TMDB quota.
 */
const ALLOWED: Array<{ path: RegExp; params: Record<string, RegExp> }> = [
  { path: /^\/configuration\/countries$/, params: LANGUAGE },
  { path: /^\/watch\/providers\/movie$/, params: { ...LANGUAGE, watch_region: REGION } },
  {
    path: /^\/discover\/movie$/,
    params: {
      ...LANGUAGE,
      watch_region: REGION,
      with_watch_providers: /^\d{1,5}$/,
      with_watch_monetization_types: /^flatrate$/,
      sort_by: /^popularity\.desc$/,
      'vote_count.gte': /^200$/,
      page: /^[1-9]\d{0,2}$/,
      with_genres: /^\d{1,5}$/,
    },
  },
  {
    path: /^\/movie\/\d{1,9}$/,
    params: { ...LANGUAGE, append_to_response: /^credits,keywords$/ },
  },
];

/** Pure: builds the upstream URL (without credentials) or returns null if the request isn't allowed. */
export function buildTmdbUrl(path: unknown, query: Query): string | null {
  if (typeof path !== 'string') return null;
  const endpoint = ALLOWED.find((e) => e.path.test(path));
  if (!endpoint) return null;
  const qs = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (name === 'path') continue;
    const pattern = Object.hasOwn(endpoint.params, name) ? endpoint.params[name] : undefined;
    if (typeof value !== 'string' || !pattern?.test(value)) return null;
    qs.set(name, value);
  }
  return `${BASE}${path}?${qs}`;
}

export default async function handler(req: Req, res: Res) {
  if (req.method && req.method !== 'GET')
    return res.status(405).json({ error: 'Method not allowed' });
  const key = process.env.TMDB_KEY;
  if (!key) return res.status(500).json({ error: 'TMDB_KEY is not configured on the server' });

  const url = buildTmdbUrl(req.query.path, req.query);
  if (!url) return res.status(400).json({ error: 'Request not allowed' });

  const bearer = key.startsWith('eyJ'); // v4 token vs v3 key
  try {
    const upstream = await fetch(bearer ? url : `${url}&api_key=${encodeURIComponent(key)}`, {
      headers: bearer ? { Authorization: `Bearer ${key}` } : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!upstream.ok) return res.status(upstream.status).json({ error: 'TMDB request failed' });
    const body = await upstream.json();
    // catalogue data changes slowly: let Vercel's CDN cache it
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(body);
  } catch {
    // Never log the error: its message can include the URL, which carries the key.
    return res.status(502).json({ error: 'TMDB did not answer' });
  }
}
