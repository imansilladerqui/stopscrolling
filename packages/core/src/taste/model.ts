import type { Movie, MovieDetails, SwipeDirection, TasteProfile } from '../types';

export const WEIGHTS = {
  genre: 1.0,
  director: 1.5,
  keyword: 0.5,
  actor: 0.5,
  decade: 0.3,
  language: 0.2,
};

/** Features of a movie as [key, weight] pairs. Works with partial data (Movie only has genres). */
export function features(m: Movie | MovieDetails): Array<[string, number]> {
  const out: Array<[string, number]> = m.genreIds.map((g) => [`g:${g}`, WEIGHTS.genre]);
  const d = m as Partial<MovieDetails>;
  d.directors?.forEach((x) => out.push([`d:${x}`, WEIGHTS.director]));
  d.keywords?.forEach((x) => out.push([`k:${x}`, WEIGHTS.keyword]));
  d.cast?.forEach((x) => out.push([`a:${x}`, WEIGHTS.actor]));
  if (m.year) out.push([`y:${Math.floor(m.year / 10) * 10}`, WEIGHTS.decade]);
  if (m.language) out.push([`l:${m.language}`, WEIGHTS.language]);
  return out;
}

export function updateProfile(
  profile: TasteProfile,
  m: Movie | MovieDetails,
  dir: SwipeDirection,
  strength = 1,
): TasteProfile {
  const sign = dir === 'like' ? strength : -strength;
  const next = { ...profile };
  for (const [k, w] of features(m)) next[k] = (next[k] ?? 0) + sign * w;
  return next;
}

/** Dot product with the profile, normalised by feature count so rich metadata doesn't dominate. */
export function score(profile: TasteProfile, m: Movie | MovieDetails): number {
  const f = features(m);
  if (!f.length) return 0;
  const dot = f.reduce((s, [k, w]) => s + (profile[k] ?? 0) * w, 0);
  return dot / Math.sqrt(f.length) + m.voteAverage * 0.1;
}
