import type { Country, Movie, MovieDetails, Provider } from '../types';

const BASE = 'https://api.themoviedb.org/3';
const TIMEOUT_MS = 10_000;
export const IMAGE_BASE = 'https://image.tmdb.org/t/p';
export const posterUrl = (path: string | null, size = 'w500') =>
  path ? `${IMAGE_BASE}/${size}${path}` : null;

type Fetch = typeof fetch;

/**
 * The biggest VOD services, in ranking order. `ids` are TMDB provider ids
 * (the same service can have a different id per region, e.g. Prime Video 9 / 119).
 */
export const TOP_PLATFORMS: Array<{ name: string; ids: number[] }> = [
  { name: 'Netflix', ids: [8] },
  { name: 'Amazon Prime Video', ids: [9, 119] },
  { name: 'Disney+', ids: [337] },
  { name: 'HBO Max', ids: [1899] },
  { name: 'Apple TV+', ids: [350] },
  { name: 'Paramount+', ids: [531, 2303, 2616] },
  { name: 'Hulu', ids: [15] },
  { name: 'Peacock', ids: [386] },
  { name: 'SkyShowtime', ids: [1773] },
];

export function parseMovie(r: any): Movie {
  const year = r.release_date ? parseInt(String(r.release_date).slice(0, 4), 10) : NaN;
  return {
    id: r.id,
    title: r.title ?? r.original_title ?? '',
    overview: r.overview ?? '',
    posterPath: r.poster_path ?? null,
    year: Number.isFinite(year) ? year : null,
    voteAverage: r.vote_average ?? 0,
    genreIds: r.genre_ids ?? (r.genres ?? []).map((g: any) => g.id),
    language: r.original_language ?? '',
  };
}

export function parseDetails(r: any): MovieDetails {
  const crew: any[] = r.credits?.crew ?? [];
  const cast: any[] = r.credits?.cast ?? [];
  const kws: any[] = r.keywords?.keywords ?? [];
  return {
    ...parseMovie(r),
    directors: crew.filter((c) => c.job === 'Director').map((c) => c.id),
    cast: cast.slice(0, 3).map((c) => c.id),
    keywords: kws.slice(0, 10).map((k) => k.id),
  };
}

/** Pure: keep only the curated platforms that exist in the region, in ranking order. */
export function pickTopPlatforms(results: any[]): Provider[] {
  const out: Provider[] = [];
  for (const t of TOP_PLATFORMS) {
    const hit = t.ids.map((id) => results.find((p) => p.provider_id === id)).find(Boolean);
    if (hit) out.push({ id: hit.provider_id, name: t.name, logoPath: hit.logo_path ?? null });
  }
  return out;
}

/** Either a TMDB credential (v3 key / v4 token) used directly, or the URL of a server-side proxy that holds it. */
export type TmdbAuth = string | { proxyUrl: string };

export class TmdbClient {
  constructor(
    private auth: TmdbAuth,
    private fetchImpl: Fetch = (...a) => fetch(...a),
  ) {}

  private get(path: string, params: Record<string, string | number> = {}) {
    const str = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)]));
    if (typeof this.auth !== 'string') {
      // proxy mode: no credentials on the client
      const qs = new URLSearchParams({ path, language: 'es-ES', ...str });
      return this.request(`${this.auth.proxyUrl}?${qs}`, path);
    }
    // v4 read-access tokens are JWTs (Bearer header); v3 keys go in the query string.
    const bearer = this.auth.startsWith('eyJ');
    const qs = new URLSearchParams({
      ...(bearer ? {} : { api_key: this.auth }),
      language: 'es-ES',
      ...str,
    });
    return this.request(
      `${BASE}${path}?${qs}`,
      path,
      bearer ? { Authorization: `Bearer ${this.auth}` } : undefined,
    );
  }

  private async request(url: string, path: string, headers?: Record<string, string>): Promise<any> {
    // Without a limit, a stalled connection would leave the app loading forever.
    // (AbortSignal.timeout does not exist in React Native.)
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await this.fetchImpl(url, { headers, signal: controller.signal });
      if (!res.ok) throw new Error(`TMDB ${res.status} on ${path}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async countries(): Promise<Country[]> {
    const r: any[] = await this.get('/configuration/countries');
    return r
      .map((c) => ({ code: c.iso_3166_1, name: c.native_name || c.english_name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  async providers(country: string): Promise<Provider[]> {
    const r = await this.get('/watch/providers/movie', { watch_region: country });
    return pickTopPlatforms(r.results as any[]);
  }

  /** Movies streaming (flatrate) on a provider in a country. */
  async discover(
    country: string,
    providerId: number,
    opts: { page?: number; genre?: number } = {},
  ): Promise<Movie[]> {
    const r = await this.get('/discover/movie', {
      watch_region: country,
      with_watch_providers: providerId,
      with_watch_monetization_types: 'flatrate',
      sort_by: 'popularity.desc',
      'vote_count.gte': 200,
      page: opts.page ?? 1,
      ...(opts.genre ? { with_genres: opts.genre } : {}),
    });
    return (r.results as any[]).map(parseMovie);
  }

  async details(id: number): Promise<MovieDetails> {
    return parseDetails(await this.get(`/movie/${id}`, { append_to_response: 'credits,keywords' }));
  }
}
