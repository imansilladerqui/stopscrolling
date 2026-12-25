import type { Movie, SwipeDirection } from '../types';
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
  const lists = await Promise.all(
    ONBOARDING_GENRES.map((g) =>
      api
        .discover(country, providerId, { genre: g, page: 1 + Math.floor(rng() * 3) })
        .then((l) => shuffle(l, rng))
        .catch(() => [] as Movie[]),
    ),
  );
  return shuffle(buildDeck(shuffle(lists, rng), size), rng);
}

/** Pure: best unseen candidate by taste score. */
export function pickBest(
  candidates: Movie[],
  profile: Record<string, number>,
  excluded: Set<number>,
): Movie | null {
  let best: Movie | null = null,
    bestScore = -Infinity;
  for (const m of candidates) {
    if (excluded.has(m.id)) continue;
    const s = score(profile, m);
    if (s > bestScore) {
      best = m;
      bestScore = s;
    }
  }
  return best;
}

/** Fetch candidates (several pages) and return the best not-yet-seen / not-watched movie. */
export async function nextRecommendation(
  api: TmdbClient,
  store: StorageRepository,
  country: string,
  providerId: number,
  pages = 3,
): Promise<Movie | null> {
  const [profile, swipes, watched] = await Promise.all([
    store.getProfile(),
    store.getSwipes(),
    store.getWatched(),
  ]);
  const excluded = new Set<number>([...swipes.map((s) => s.movieId), ...watched]);
  const lists = await Promise.all(
    Array.from({ length: pages }, (_, i) =>
      api.discover(country, providerId, { page: i + 1 }).catch(() => [] as Movie[]),
    ),
  );
  const best = pickBest(lists.flat(), profile, excluded);
  if (!best) return null;
  // enrich with credits/keywords for a more accurate final check
  return best;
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

/** "Ya la vi": never suggest again. Neutral for taste. */
export async function markWatched(store: StorageRepository, movieId: number) {
  await store.addWatched(movieId);
}
