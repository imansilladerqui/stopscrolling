import { describe, it, expect, vi } from 'vitest';
import {
  buildDeck,
  rank,
  updateProfile,
  score,
  MemoryStorage,
  KVStorage,
  markWatched,
  parseMovie,
  recordSwipe,
  TmdbClient,
  pickTopPlatforms,
  watchLink,
  shuffle,
  onboardingDeck,
  TOP_PLATFORMS,
  detectCountry,
} from './index';
import type { Movie } from './types';

const mk = (id: number, genreIds: number[], voteAverage = 7): Movie => ({
  id,
  title: `m${id}`,
  overview: '',
  posterPath: null,
  year: 2010,
  voteAverage,
  genreIds,
  language: 'en',
});

const kv = () => {
  const mem = new Map<string, string>();
  return {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  };
};

describe('taste', () => {
  it('like raises affine genres, dislike lowers them', () => {
    let p = updateProfile({}, mk(1, [28]), 'like');
    expect(score(p, mk(2, [28]))).toBeGreaterThan(score(p, mk(3, [35])));
    p = updateProfile({}, mk(1, [27]), 'dislike');
    expect(score(p, mk(2, [27]))).toBeLessThan(score(p, mk(3, [35])));
  });
  it('rank honours exclusions (watched never returns)', () => {
    const p = updateProfile({}, mk(1, [28]), 'like');
    const cands = [mk(2, [28]), mk(3, [35])];
    expect(rank(cands, p)[0].id).toBe(2);
    expect(rank(cands, p, new Set([2]))[0].id).toBe(3);
    expect(rank(cands, p, new Set([2, 3]))).toEqual([]);
  });
});

describe('deck', () => {
  it('builds 10 unique movies round-robin', () => {
    const lists = Array.from({ length: 10 }, (_, g) => [mk(g * 10 + 1, [g]), mk(g * 10 + 2, [g])]);
    lists[1].unshift(lists[0][0]); // duplicate across genres
    const d = buildDeck(lists, 10);
    expect(d).toHaveLength(10);
    expect(new Set(d.map((m) => m.id)).size).toBe(10);
  });
});

describe('storage', () => {
  it('watched persists and is deduped (KVStorage)', async () => {
    const s = new KVStorage(kv());
    await markWatched(s, 5);
    await markWatched(s, 5);
    expect(await s.getWatched()).toEqual([5]);
  });
  it.each([
    ['memory', () => new MemoryStorage()],
    ['key-value', () => new KVStorage(kv())],
  ])('%s: resetting the taste keeps the watched movies', async (_, create) => {
    const s = create();
    await s.addWatched(1);
    await s.addSwipe({ movieId: 2, direction: 'like' });
    await s.saveProfile({ 'g:28': 1 });
    await s.resetTaste();
    expect(await s.getWatched()).toEqual([1]);
    expect(await s.getSwipes()).toEqual([]);
    expect(await s.getProfile()).toEqual({});
  });
});

describe('tmdb parse', () => {
  it('parses movie', () => {
    const m = parseMovie({
      id: 1,
      title: 'X',
      release_date: '1999-03-01',
      genre_ids: [1],
      vote_average: 8,
    });
    expect(m.year).toBe(1999);
    expect(m.genreIds).toEqual([1]);
  });
});

describe('platforms', () => {
  it('keeps only curated platforms present in the region, in ranking order', () => {
    const res = [
      { provider_id: 119, logo_path: '/a' },
      { provider_id: 8, logo_path: '/n' },
      { provider_id: 999 },
      { provider_id: 2303 },
    ];
    expect(pickTopPlatforms(res).map((p) => p.name)).toEqual([
      'Netflix',
      'Amazon Prime Video',
      'Paramount+',
    ]);
    expect(TOP_PLATFORMS).toHaveLength(9);
  });
});

describe('detectCountry', () => {
  it('uses locale region, then time zone, then fallback', () => {
    expect(detectCountry(['es-AR', 'en'], undefined)).toBe('AR');
    expect(detectCountry(['en', 'es'], 'America/Bogota')).toBe('CO');
    expect(detectCountry(['es'], 'Mars/Base')).toBe('US');
    expect(detectCountry(['es-AR'], undefined, ['US'], 'US')).toBe('US');
  });
});

describe('skip ("No la vi")', () => {
  it('excludes the movie from future picks without touching the profile', async () => {
    const store = new MemoryStorage();
    await store.saveProfile({ 'g:28': 2 });
    const api = new TmdbClient('x', (async () => {
      throw new Error('no network');
    }) as any);
    await recordSwipe(api, store, mk(7, [28]), 'skip');
    expect(await store.getProfile()).toEqual({ 'g:28': 2 });
    expect((await store.getSwipes()).map((s) => s.movieId)).toEqual([7]);
  });
});

describe('onboarding variety', () => {
  const fakeApi = (pages: Record<number, Movie[]>) =>
    ({
      discover: async (_c: string, _p: number, o: any) =>
        pages[o.page].map((m) => ({ ...m, genreIds: [o.genre] })),
    }) as any;
  it('shuffle keeps all items', () => {
    expect(shuffle([1, 2, 3, 4, 5]).sort()).toEqual([1, 2, 3, 4, 5]);
  });
  it('different random draws give different decks, each with 10 unique movies', async () => {
    const pages: Record<number, Movie[]> = {};
    for (const p of [1, 2, 3])
      pages[p] = Array.from({ length: 20 }, (_, i) => mk(p * 1000 + i, [0]));
    const seq = (seed: number) => {
      let x = seed;
      return () => (x = (x * 16807) % 2147483647) / 2147483647;
    };
    const a = await onboardingDeck(fakeApi(pages), 'AR', 8, 10, seq(1));
    const b = await onboardingDeck(fakeApi(pages), 'AR', 8, 10, seq(2));
    expect(new Set(a.map((m) => m.id)).size).toBe(10);
    expect(a.map((m) => m.id)).not.toEqual(b.map((m) => m.id));
  });
});

describe('watchLink', () => {
  it('uses the platform search with the title, or TMDB watch page as fallback', () => {
    expect(watchLink({ id: 5, title: 'Cadena perpetua' }, 8, 'AR')).toEqual({
      label: 'Ver en Netflix',
      url: 'https://www.netflix.com/search?q=Cadena%20perpetua',
    });
    expect(watchLink({ id: 5, title: 'X' }, 1899, 'AR').url).toBe(
      'https://www.themoviedb.org/movie/5/watch?locale=AR',
    );
  });
});

describe('parsing a movie with its details', () => {
  it('keeps the directors, the main cast and the keywords', async () => {
    const f = (async () =>
      Response.json({
        id: 5,
        original_title: 'Original',
        genres: [{ id: 28 }],
        credits: {
          crew: [
            { id: 1, job: 'Director' },
            { id: 2, job: 'Producer' },
          ],
          cast: [{ id: 3 }, { id: 4 }, { id: 5 }, { id: 6 }],
        },
        keywords: { keywords: [{ id: 7 }] },
      })) as typeof fetch;
    expect(await new TmdbClient('k', f).details(5)).toMatchObject({
      title: 'Original',
      year: null,
      genreIds: [28],
      directors: [1],
      cast: [3, 4, 5],
      keywords: [7],
    });
  });
});

describe('countries and platforms', () => {
  const client = (body: unknown) =>
    new TmdbClient('k', (async () => Response.json(body)) as typeof fetch);
  it('sorts the countries by name, in English if there is no other', async () => {
    const list = [
      { iso_3166_1: 'ES', native_name: 'España', english_name: 'Spain' },
      { iso_3166_1: 'AR', native_name: '', english_name: 'Argentina' },
    ];
    expect(await client(list).countries()).toEqual([
      { code: 'AR', name: 'Argentina' },
      { code: 'ES', name: 'España' },
    ]);
  });
  it('lists the known platforms of a country', async () => {
    const results = [{ provider_id: 8, logo_path: null }, { provider_id: 99999 }];
    expect(await client({ results }).providers('ES')).toEqual([
      { id: 8, name: 'Netflix', logoPath: null },
    ]);
  });
});

describe('taste model details', () => {
  it('director and keywords weigh into the score', () => {
    const base: any = { ...mk(1, [28]), directors: [9], cast: [], keywords: [5] };
    const p = updateProfile({}, base, 'like');
    expect(p['d:9']).toBeGreaterThan(p['k:5']);
    const sameDirector: any = { ...mk(2, [35]), directors: [9], cast: [], keywords: [] };
    const other: any = { ...mk(3, [35]), directors: [1], cast: [], keywords: [] };
    expect(score(p, sameDirector)).toBeGreaterThan(score(p, other));
  });
  it('like then dislike cancels out', () => {
    const m = mk(1, [28]);
    const p = updateProfile(updateProfile({}, m, 'like'), m, 'dislike');
    expect(Object.values(p).every((v) => v === 0)).toBe(true);
  });
  it('higher rated movies win ties', () => {
    expect(score({}, mk(1, [28], 9))).toBeGreaterThan(score({}, mk(2, [28], 5)));
  });
});

describe('buildDeck edge cases', () => {
  it('returns fewer than size when the catalogue is small, with no duplicates', () => {
    const d = buildDeck([[mk(1, [1])], [mk(1, [1]), mk(2, [2])]], 10);
    expect(d.map((m) => m.id).sort()).toEqual([1, 2]);
  });
  it('respects the exclude set', () => {
    expect(buildDeck([[mk(1, [1]), mk(2, [1])]], 5, new Set([1])).map((m) => m.id)).toEqual([2]);
  });
});

describe('KVStorage robustness', () => {
  const mkKv = () => {
    const m = new Map<string, string>();
    return {
      m,
      kv: {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => void m.set(k, v),
        removeItem: (k: string) => void m.delete(k),
      },
    };
  };
  it('falls back to defaults on corrupted JSON', async () => {
    const { m, kv } = mkKv();
    m.set('ss:profile', '{not json');
    m.set('ss:swipes', 'nope');
    const s = new KVStorage(kv);
    expect(await s.getProfile()).toEqual({});
    expect(await s.getSwipes()).toEqual([]);
  });
  it('persists settings and swipes, and reset keeps settings', async () => {
    const { kv } = mkKv();
    const s = new KVStorage(kv);
    await s.saveSettings({ country: 'AR', providerId: 8 });
    await s.addSwipe({ movieId: 1, direction: 'like' });
    expect(await s.getSwipes()).toHaveLength(1);
    await s.resetTaste();
    expect(await s.getSwipes()).toEqual([]);
    expect(await s.getSettings()).toEqual({ country: 'AR', providerId: 8 });
  });
});

describe('tmdb client', () => {
  it('sends a Bearer header for v4 tokens and api_key for v3 keys', async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const f = (async (url: string, init?: RequestInit) => {
      calls.push({ url, init });
      return { ok: true, json: async () => [] };
    }) as any;
    await new TmdbClient('eyJabc.def.ghi', f).countries();
    await new TmdbClient('plainkey', f).countries();
    expect((calls[0].init!.headers as any).Authorization).toBe('Bearer eyJabc.def.ghi');
    expect(calls[0].url).not.toContain('api_key');
    expect(calls[1].url).toContain('api_key=plainkey');
  });
  it('throws on non-OK responses', async () => {
    const f = (async () => ({ ok: false, status: 401, json: async () => ({}) })) as any;
    await expect(new TmdbClient('k', f).countries()).rejects.toThrow('TMDB 401');
  });
  it('gives up on a connection that never answers', async () => {
    vi.useFakeTimers();
    const f = ((_: string, init: RequestInit) =>
      new Promise((_, reject) =>
        init.signal!.addEventListener('abort', () => reject(new Error('aborted'))),
      )) as any;
    const answer = expect(new TmdbClient('k', f).countries()).rejects.toThrow('aborted');
    await vi.advanceTimersByTimeAsync(10_000);
    await answer;
    vi.useRealTimers();
  });
  it('discover builds provider/region/genre query', async () => {
    let url = '';
    const f = (async (u: string) => {
      url = u;
      return { ok: true, json: async () => ({ results: [] }) };
    }) as any;
    await new TmdbClient('k', f).discover('AR', 8, { genre: 28, page: 2 });
    expect(url).toContain('with_watch_providers=8');
    expect(url).toContain('watch_region=AR');
    expect(url).toContain('with_genres=28');
    expect(url).toContain('page=2');
  });
});

describe('TmdbClient proxy mode', () => {
  it('calls the proxy with path + params and sends no credentials', async () => {
    let url = '';
    let init: RequestInit | undefined;
    const f = (async (u: string, i?: RequestInit) => {
      url = u;
      init = i;
      return { ok: true, json: async () => ({ results: [] }) };
    }) as any;
    await new TmdbClient({ proxyUrl: '/api/tmdb' }, f).discover('AR', 8, { genre: 28 });
    expect(url.startsWith('/api/tmdb?')).toBe(true);
    expect(url).toContain('path=%2Fdiscover%2Fmovie');
    expect(url).toContain('with_genres=28');
    expect(url).not.toContain('api_key');
    expect(init?.headers).toBeUndefined();
  });
});
