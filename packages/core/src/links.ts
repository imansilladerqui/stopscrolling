import { TOP_PLATFORMS } from './tmdb/client';

/** Search URL per platform (`{q}` = URL-encoded title). Platforms without a verified pattern are omitted. */
const SEARCH_URL: Record<string, string> = {
  Netflix: 'https://www.netflix.com/search?q={q}',
  'Amazon Prime Video': 'https://www.primevideo.com/search/?phrase={q}',
  'Apple TV+': 'https://tv.apple.com/search?term={q}',
  'Paramount+': 'https://www.paramountplus.com/search/?q={q}',
  Hulu: 'https://www.hulu.com/search?q={q}',
};

export const platformName = (providerId: number): string | null =>
  TOP_PLATFORMS.find((t) => t.ids.includes(providerId))?.name ?? null;

/** TMDB's "where to watch" page for a movie in a country (links to the exact title on each service). */
export const tmdbWatchUrl = (movieId: number, country: string) =>
  `https://www.themoviedb.org/movie/${movieId}/watch?locale=${encodeURIComponent(country)}`;

/** Best link to watch `movie` on the user's platform. */
export function watchLink(
  movie: { id: number; title: string },
  providerId: number,
  country: string,
): { label: string; url: string } {
  const name = platformName(providerId);
  const tpl = name ? SEARCH_URL[name] : undefined;
  if (name && tpl)
    return { label: `Ver en ${name}`, url: tpl.replace('{q}', encodeURIComponent(movie.title)) };
  return { label: name ? `Ver en ${name}` : 'Dónde verla', url: tmdbWatchUrl(movie.id, country) };
}
