import type { Movie, SwipeDirection, TasteProfile } from '../types';
import type { TmdbClient } from '../tmdb/client';
import type { StorageRepository } from '../storage/types';
import { score, updateProfile } from '../taste/model';

// Popular TMDB genre ids: action, comedy, drama, horror, sci-fi, thriller, romance, animation, crime, adventure
export const ONBOARDING_GENRES = [28, 35, 18, 27, 878, 53, 10749, 16, 80, 12];

/** Fisher–Yates shuffle (returns a copy). `rng` is injectable for tests. */
export function shuffle<T>(arr: readonly T[], rng: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Pure: pick one movie per genre (round-robin) until `size`, no duplicates. */
export function buildDeck(byGenre: Movie[][], size = 10, exclude = new Set<number>()): Movie[] {
  const deck: Movie[] = [];
  const seen = new Set(exclude);
  for (let round = 0; deck.length < size && round < 20; round++) {
    let progressed = false;
    for (const list of byGenre) {
      if (deck.length >= size) break;
      const m = list.find((x) => !seen.has(x.id));
      if (m) {
        deck.push(m);
        seen.add(m.id);
        progressed = true;
      }
    }
    if (!progressed) break;
  }
  return deck;
}

/** Lists that loaded. Some may fail, but if all do it is an error, not an empty catalogue. */
async function settledLists(requests: Promise<Movie[]>[]): Promise<Movie[][]> {
  const results = await Promise.allSettled(requests);
  const lists = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
  if (!lists.length && results[0]?.status === 'rejected') throw results[0].reason;
  return lists;
}

/**
 * Varied on every call: random page (1–3) per genre, shuffled movies inside each genre,
 * shuffled genre order. Still one movie per genre so the profile covers different tastes.
 */
export async function onboardingDeck(
  api: TmdbClient,
  country: string,
  providerId: number,
  size = 10,
  rng: () => number = Math.random,
): Promise<Movie[]> {
  const lists = await settledLists(
    ONBOARDING_GENRES.map((g) =>
      api.discover(country, providerId, { genre: g, page: 1 + Math.floor(rng() * 3) }),
    ),
  );
  return shuffle(
    buildDeck(
      shuffle(
        lists.map((l) => shuffle(l, rng)),
        rng,
      ),
      size,
    ),
    rng,
  );
}

/** Pure: unseen candidates, best taste score first. */
export function rank<M extends Movie>(
  candidates: readonly M[],
  profile: TasteProfile,
  excluded: ReadonlySet<number> = new Set(),
): M[] {
  return candidates
    .filter((m) => !excluded.has(m.id))
    .map((movie) => ({ movie, score: score(profile, movie) }))
    .sort((a, b) => b.score - a.score)
    .map(({ movie }) => movie);
}

const PAGES_PER_BATCH = 3;
/** TMDB does not serve pages beyond this one. */
const LAST_PAGE = 500;
/** Enough unseen movies to choose from before looking further down the catalogue. */
const MIN_CANDIDATES = 20;
/** How many of the best candidates are compared by director, cast and keywords too. */
const FINALISTS = 8;

/** The best movie the user has not answered yet, or null at the end of the catalogue. */
export async function nextRecommendation(
  api: TmdbClient,
  store: StorageRepository,
  country: string,
  providerId: number,
): Promise<Movie | null> {
  const [profile, swipes, watched] = await Promise.all([
    store.getProfile(),
    store.getSwipes(),
    store.getWatched(),
  ]);
  const excluded = new Set<number>([...swipes.map((s) => s.movieId), ...watched]);
  const candidates = new Map<number, Movie>();
  for (let first = 1; first <= LAST_PAGE; first += PAGES_PER_BATCH) {
    const pages = Array.from({ length: PAGES_PER_BATCH }, (_, i) => first + i).filter(
      (page) => page <= LAST_PAGE,
    );
    let lists: Movie[][];
    try {
      lists = await settledLists(pages.map((page) => api.discover(country, providerId, { page })));
    } catch (error) {
      if (candidates.size) break; // recommend from what did load
      throw error;
    }
    for (const m of lists.flat()) if (!excluded.has(m.id)) candidates.set(m.id, m);
    if (candidates.size >= MIN_CANDIDATES || lists.some((l) => !l.length)) break;
  }
  const finalists = rank([...candidates.values()], profile).slice(0, FINALISTS);
  // Lists only bring genres, year and language; the profile also knows directors, cast and keywords.
  const detailed = await Promise.all(finalists.map((m) => api.details(m.id).catch(() => m)));
  return rank(detailed, profile)[0] ?? null;
}

/** Record a swipe: persists it and updates the taste profile. */
export async function recordSwipe(
  api: TmdbClient,
  store: StorageRepository,
  movie: Movie,
  direction: SwipeDirection,
) {
  if (direction === 'skip') {
    await store.addSwipe({ movieId: movie.id, direction });
    return;
  } // neutral: no taste update
  const details = await api.details(movie.id).catch(() => movie);
  await store.addSwipe({ movieId: movie.id, direction });
  await store.saveProfile(updateProfile(await store.getProfile(), details, direction));
}

/** How much passing on a recommendation counts, compared with a dislike. */
const PASS_STRENGTH = 0.5;

/** "Otra": not suggested again. It may only mean "not today", so it weighs less than a dislike. */
export async function recordPass(api: TmdbClient, store: StorageRepository, movie: Movie) {
  const details = await api.details(movie.id).catch(() => movie);
  await store.addSwipe({ movieId: movie.id, direction: 'skip' });
  await store.saveProfile(
    updateProfile(await store.getProfile(), details, 'dislike', PASS_STRENGTH),
  );
}

/** "Ya la vi": never suggest again. Neutral for taste. */
export async function markWatched(store: StorageRepository, movieId: number) {
  await store.addWatched(movieId);
}
