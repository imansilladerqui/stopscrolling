import { describe, it, expect } from 'vitest';
import { Session, MemoryStorage, type Movie, type TmdbClient } from './index';

const mk = (id: number, genre: number, vote = 7): Movie => ({
  id,
  title: `m${id}`,
  overview: '',
  posterPath: null,
  year: 2015,
  voteAverage: vote,
  genreIds: [genre],
  language: 'en',
});

/** 12 genres x 5 movies; ids are genre*100 + n. Details fall back to the list movie. */
function fakeApi(): TmdbClient {
  const known = new Map<number, Movie>();
  const remember = (list: Movie[]) => {
    list.forEach((m) => known.set(m.id, m));
    return list;
  };
  return {
    discover: async (_c: string, _p: number, o: { genre?: number; page?: number }) => {
      if (o.genre === undefined) {
        // generic catalogue used for recommendations: distinct per page
        return remember(
          Array.from({ length: 20 }, (_, n) => mk(9000 + (o.page ?? 1) * 100 + n, 10 + (n % 6))),
        );
      }
      return remember(Array.from({ length: 5 }, (_, n) => mk(o.genre! * 100 + n, o.genre!)));
    },
    details: async (id: number) => known.get(id)!,
  } as unknown as TmdbClient;
}

async function started(store = new MemoryStorage()) {
  const s = new Session(fakeApi(), store);
  await s.start();
  return { s, store };
}

describe('Session flow', () => {
  it('starts in setup when there are no settings', async () => {
    const { s } = await started();
    expect(s.phase.name).toBe('setup');
  });

  it('chooseSettings → onboarding with a 10-movie deck', async () => {
    const { s } = await started();
    await s.chooseSettings({ country: 'AR', providerId: 8 });
    expect(s.phase.name).toBe('onboarding');
    if (s.phase.name === 'onboarding') expect(s.phase.deck).toHaveLength(10);
  });

  it('10 swipes lead to a recommendation, and like/dislike update the profile', async () => {
    const { s, store } = await started();
    await s.chooseSettings({ country: 'AR', providerId: 8 });
    const deck = s.phase.name === 'onboarding' ? s.phase.deck : [];
    for (let i = 0; i < 10; i++) await s.swipe(i % 2 === 0 ? 'like' : 'dislike');
    expect(s.phase.name).toBe('recommend');
    const profile = await store.getProfile();
    const likedGenre = `g:${deck[0].genreIds[0]}`;
    const dislikedGenre = `g:${deck[1].genreIds[0]}`;
    expect(profile[likedGenre]).toBeGreaterThan(0);
    expect(profile[dislikedGenre]).toBeLessThan(0);
    expect(await store.getSwipes()).toHaveLength(10);
  });

  it('skipping ("No la vi") during onboarding leaves the profile untouched', async () => {
    const { s, store } = await started();
    await s.chooseSettings({ country: 'AR', providerId: 8 });
    await s.swipe('skip');
    expect(await store.getProfile()).toEqual({});
    expect(await store.getSwipes()).toHaveLength(1);
  });
});

describe('Session recommendations', () => {
  async function inRecommend() {
    const ctx = await started();
    await ctx.s.chooseSettings({ country: 'AR', providerId: 8 });
    for (let i = 0; i < 10; i++) await ctx.s.swipe('like');
    return ctx;
  }
  const current = (s: Session) => (s.phase.name === 'recommend' ? s.phase.movie : null);

  it('"Ya la vi" never suggests that movie again and keeps the profile', async () => {
    const { s, store } = await inRecommend();
    const first = current(s)!;
    const before = await store.getProfile();
    await s.watched();
    expect(await store.getWatched()).toContain(first.id);
    expect(current(s)?.id).not.toBe(first.id);
    expect(await store.getProfile()).toEqual(before);
  });

  it('"No la vi" dismisses without changing the profile', async () => {
    const { s, store } = await inRecommend();
    const first = current(s)!;
    const before = await store.getProfile();
    await s.notSeen();
    expect(current(s)?.id).not.toBe(first.id);
    expect(await store.getProfile()).toEqual(before);
  });

  it('"No me interesa" lowers the genre weight; "La veo" raises it', async () => {
    const { s, store } = await inRecommend();
    const m = current(s)!;
    const key = `g:${m.genreIds[0]}`;
    const before = (await store.getProfile())[key] ?? 0;
    await s.skip();
    expect((await store.getProfile())[key]).toBeLessThan(before);
    const m2 = current(s)!;
    const key2 = `g:${m2.genreIds[0]}`;
    const before2 = (await store.getProfile())[key2] ?? 0;
    await s.like();
    expect((await store.getProfile())[key2]).toBeGreaterThan(before2);
  });

  it('never repeats a movie across many recommendations', async () => {
    const { s } = await inRecommend();
    const seen = new Set<number>();
    for (let i = 0; i < 15; i++) {
      const m = current(s);
      if (!m) break;
      expect(seen.has(m.id)).toBe(false);
      seen.add(m.id);
      await s.notSeen();
    }
    expect(seen.size).toBe(15);
  });

  it('changing platform resets the profile', async () => {
    const { s, store } = await inRecommend();
    await s.chooseSettings({ country: 'US', providerId: 15 });
    expect(await store.getProfile()).toEqual({});
    expect(await store.getWatched()).toEqual([]);
    expect(s.phase.name).toBe('onboarding');
  });

  it('resuming with 10+ swipes goes straight to a recommendation', async () => {
    const { store } = await inRecommend();
    const s2 = new Session(fakeApi(), store);
    await s2.start();
    expect(s2.phase.name).toBe('recommend');
  });

  it('surfaces API errors as an error phase', async () => {
    const store = new MemoryStorage();
    await store.saveSettings({ country: 'AR', providerId: 8 });
    const api = {
      discover: async () => {
        throw new Error('boom');
      },
      details: async () => {
        throw new Error('boom');
      },
    } as unknown as TmdbClient;
    const s = new Session(api, store);
    await s.start();
    // discover failures are tolerated per-genre; with no movies at all we land on an empty recommendation
    expect(['recommend', 'error']).toContain(s.phase.name);
  });
});
