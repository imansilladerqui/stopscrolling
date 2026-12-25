// Lives outside api/: Vercel would publish a file in there as a function.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TmdbClient } from '@stopscrolling/core';
import handler, { buildTmdbUrl } from '../api/tmdb';

const call = async (query: Record<string, string | string[]>, method = 'GET') => {
  const out = { status: 0, body: undefined as unknown, headers: {} as Record<string, string> };
  const res = {
    status: (code: number) => ((out.status = code), res),
    setHeader: (name: string, value: string) => void (out.headers[name] = value),
    json: (body: unknown) => void (out.body = body),
  };
  await handler({ method, query }, res);
  return out;
};
const upstream = vi.fn();

beforeEach(() => {
  vi.stubEnv('TMDB_KEY', 'v3-secret');
  vi.stubGlobal('fetch', upstream);
  upstream.mockReset().mockImplementation(async () => Response.json({ results: [] }));
});

describe('buildTmdbUrl', () => {
  it('allows only the endpoints the app uses', () => {
    expect(buildTmdbUrl('/discover/movie', { page: '2' })).toBe(
      'https://api.themoviedb.org/3/discover/movie?page=2',
    );
    for (const path of ['/account', '/movie/123/../../account', '/movie/abc', '', undefined])
      expect(buildTmdbUrl(path, {})).toBeNull();
  });

  it.each([
    ['an unknown parameter', { cachebuster: '1' }],
    ['credentials', { api_key: 'evil' }],
    ['a value the app never sends', { sort_by: 'revenue.desc' }],
    ['a page out of range', { page: '1000' }],
    ['a repeated parameter', { page: ['1', '2'] }],
    ['an inherited name', { constructor: 'x' }],
  ])('rejects %s', (_, query) => {
    expect(buildTmdbUrl('/discover/movie', query)).toBeNull();
  });
});

describe('proxy', () => {
  it('accepts every request the client makes', async () => {
    const client = new TmdbClient({ proxyUrl: '/api/tmdb' }, (async (url: string) => {
      const { status, body } = await call(
        Object.fromEntries(new URLSearchParams(url.split('?')[1])),
      );
      return Response.json(body, { status });
    }) as typeof fetch);
    upstream.mockImplementation(async (url: string) =>
      Response.json(url.includes('countries') ? [] : { id: 1, results: [] }),
    );
    await client.countries();
    await client.providers('ES');
    await client.discover('ES', 8, { genre: 28, page: 3 });
    await client.details(550);
    expect(upstream).toHaveBeenCalledTimes(4);
  });

  it('adds the key on the server and lets the CDN cache the answer', async () => {
    const { status, headers } = await call({ path: '/movie/550' });
    expect(status).toBe(200);
    expect(headers['Cache-Control']).toContain('s-maxage=3600');
    expect(upstream.mock.calls[0][0]).toContain('api_key=v3-secret');
  });

  it('sends a v4 token in the header, never in the URL', async () => {
    vi.stubEnv('TMDB_KEY', 'eyJ.token');
    await call({ path: '/movie/550' });
    const [url, init] = upstream.mock.calls[0];
    expect(url).not.toContain('eyJ');
    expect(init.headers.Authorization).toBe('Bearer eyJ.token');
  });

  it.each([
    [405, 'another method', { path: '/movie/1' }, 'POST'],
    [400, 'a request that is not allowed', { path: '/account' }, 'GET'],
  ])('answers %i to %s without calling TMDB', async (code, _, query, method) => {
    expect((await call(query, method)).status).toBe(code);
    expect(upstream).not.toHaveBeenCalled();
  });

  it('says when the key is missing', async () => {
    vi.stubEnv('TMDB_KEY', '');
    expect((await call({ path: '/movie/1' })).status).toBe(500);
  });

  it('does not cache errors, and hides their details', async () => {
    upstream.mockImplementation(async () =>
      Response.json({ status_message: 'Invalid key v3-secret' }, { status: 401 }),
    );
    const failed = await call({ path: '/movie/1' });
    expect(failed.status).toBe(401);
    upstream.mockRejectedValue(new Error('timeout at ?api_key=v3-secret'));
    const down = await call({ path: '/movie/1' });
    expect(down.status).toBe(502);
    expect(JSON.stringify([failed, down])).not.toContain('secret');
    expect({ ...failed.headers, ...down.headers }).toEqual({});
  });
});
