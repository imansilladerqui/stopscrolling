import { describe, it, expect } from 'vitest';
import {
  ERRORS,
  MemoryStorage,
  Session,
  nextRecommendation,
  type Movie,
  type TmdbClient,
} from './index';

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

/** A catalogue with an end: 20 movies per page, ids are page*100 + n. Can lose the connection. */
function catalogue({
  pages,
  directors = {},
}: {
  pages: number;
  directors?: Record<number, number>;
}) {
  const state: { offline: boolean; failing: (path: string) => boolean } = {
    offline: false,
    failing: () => false,
  };
  const check = (path: string) => {
    if (state.offline || state.failing(path)) throw new TypeError('Failed to fetch');
  };
  const api = {
    discover: async (_c: string, _p: number, o: { genre?: number; page?: number }) => {
      const page = o.page ?? 1;
      check(`page ${page}`);
      if (o.genre) return Array.from({ length: 5 }, (_, n) => mk(o.genre! * 10000 + n, o.genre!));
      return page > pages ? [] : Array.from({ length: 20 }, (_, n) => mk(page * 100 + n, 28));
    },
    details: async (id: number) => {
      check('details');
      return {
        ...mk(id, 28),
        directors: directors[id] ? [directors[id]] : [],
        cast: [],
        keywords: [],
      };
    },
  } as unknown as TmdbClient;
  return { api, state };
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

  it('"Otra" never suggests it again, and weighs half as much as a dislike', async () => {
    const { s, store } = await inRecommend();
    const first = current(s)!;
    const key = `g:${first.genreIds[0]}`;
    const before = (await store.getProfile())[key];
    await s.another();
    expect(current(s)?.id).not.toBe(first.id);
    expect((await store.getProfile())[key]).toBe(before - 0.5);
    expect((await store.getSwipes()).at(-1)).toEqual({ movieId: first.id, direction: 'skip' });
  });

  it('leaving to watch it counts as one like and keeps the movie on screen', async () => {
    const { s, store } = await inRecommend();
    const movie = current(s)!;
    const key = `g:${movie.genreIds[0]}`;
    const before = (await store.getProfile())[key];
    await s.watch();
    await s.watch();
    expect(s.phase).toEqual({ name: 'recommend', movie, chosen: true });
    expect((await store.getProfile())[key]).toBe(before + 1);
    expect(await store.getSwipes()).toHaveLength(11);

    await s.another(); // changing your mind does not undo it
    expect(current(s)?.id).not.toBe(movie.id);
    expect(await store.getSwipes()).toHaveLength(11);
    expect((await store.getProfile())[key]).toBe(before + 1);
  });

  it('does nothing when there is no recommendation on screen', async () => {
    const { s, store } = await started();
    await s.watch();
    await s.another();
    await s.watched();
    expect(s.phase.name).toBe('setup');
    expect(await store.getSwipes()).toEqual([]);
  });

  it('never repeats a movie across many recommendations', async () => {
    const { s } = await inRecommend();
    const seen = new Set<number>();
    for (let i = 0; i < 15; i++) {
      const m = current(s);
      if (!m) break;
      expect(seen.has(m.id)).toBe(false);
      seen.add(m.id);
      await s.another();
    }
    expect(seen.size).toBe(15);
  });

  it('changing platform resets the profile but keeps the watched movies', async () => {
    const { s, store } = await inRecommend();
    const seen = current(s)!.id;
    await s.watched();
    await s.chooseSettings({ country: 'US', providerId: 15 });
    expect(await store.getProfile()).toEqual({});
    expect(await store.getWatched()).toEqual([seen]);
    expect(s.phase.name).toBe('onboarding');
  });

  it('resuming with 10+ swipes goes straight to a recommendation', async () => {
    const { store } = await inRecommend();
    const s2 = new Session(fakeApi(), store);
    await s2.start();
    expect(s2.phase.name).toBe('recommend');
  });

  it('shows an error, not an empty catalogue, when the connection fails', async () => {
    const { api, state } = catalogue({ pages: 5 });
    const store = new MemoryStorage();
    const s = new Session(api, store);
    state.offline = true;
    await s.chooseSettings({ country: 'AR', providerId: 8 });
    expect(s.phase).toEqual({ name: 'error', message: ERRORS.load });

    state.offline = false;
    await s.start();
    expect(s.phase.name).toBe('onboarding');
    for (let i = 0; i < 10; i++) await s.swipe('skip');
    state.offline = true;
    await s.watched();
    expect(s.phase.name).toBe('error');
    state.offline = false;
    await s.start();
    expect(current(s)).not.toBeNull();
  });

  it('counts a movie once when it is answered twice in a row', async () => {
    const { s, store } = await started();
    await s.chooseSettings({ country: 'AR', providerId: 8 });
    await Promise.all([s.swipe('like'), s.swipe('like'), s.swipe('dislike')]);
    expect(await store.getSwipes()).toHaveLength(1);
    expect(s.phase).toMatchObject({ name: 'onboarding', index: 1 });
    await s.swipe('like');
    expect(await store.getSwipes()).toHaveLength(2);
  });

  it('goes through the whole catalogue before saying there is nothing left', async () => {
    const { api } = catalogue({ pages: 7 });
    const s = new Session(api, new MemoryStorage());
    await s.chooseSettings({ country: 'AR', providerId: 8 });
    for (let i = 0; i < 10; i++) await s.swipe('skip');
    let count = 0;
    while (current(s)) {
      count++;
      await s.watched();
    }
    expect(count).toBe(140);
    expect(s.phase).toEqual({ name: 'recommend', movie: null });
  });

  it('goes back from the settings without losing anything', async () => {
    const { s, store } = await inRecommend();
    const movie = current(s);
    const swipes = await store.getSwipes();
    expect(s.canCancelSettings).toBe(false);
    s.changeSettings();
    expect(s.canCancelSettings).toBe(true);
    s.cancelSettings();
    expect(current(s)).toEqual(movie);

    s.changeSettings();
    await s.chooseSettings({ ...s.settings! }); // same choice
    expect(current(s)).toEqual(movie);
    expect(await store.getSwipes()).toEqual(swipes);
  });

  it('has nowhere to go back to on the first visit', async () => {
    const { s } = await started();
    expect(s.canCancelSettings).toBe(false);
    s.cancelSettings();
    expect(s.phase.name).toBe('setup');
  });
});

describe('ranking', () => {
  it('prefers a movie by a director the user likes over a similar one', async () => {
    const { api } = catalogue({ pages: 1, directors: { 105: 77 } });
    const store = new MemoryStorage();
    expect((await nextRecommendation(api, store, 'AR', 8))?.id).toBe(100);
    await store.saveProfile({ 'd:77': 3 });
    expect((await nextRecommendation(api, store, 'AR', 8))?.id).toBe(105);
  });

  it('still recommends when the details or some pages fail', async () => {
    const { api, state } = catalogue({ pages: 5 });
    state.failing = (path) => path === 'details' || path === 'page 2';
    expect(await nextRecommendation(api, new MemoryStorage(), 'AR', 8)).not.toBeNull();
  });
});
