export interface Movie {
  id: number;
  title: string;
  overview: string;
  posterPath: string | null;
  year: number | null;
  voteAverage: number;
  genreIds: number[];
  language: string;
}

/** Movie plus extra features used for taste modelling. */
export interface MovieDetails extends Movie {
  directors: number[];
  cast: number[];
  keywords: number[];
}

export interface Provider {
  id: number;
  name: string;
  logoPath: string | null;
}
export interface Country {
  code: string;
  name: string;
}

export interface Settings {
  country: string;
  providerId: number;
}
/** 'skip' = dismissed without an opinion: never shown again, but doesn't affect taste. */
export type SwipeDirection = 'like' | 'dislike' | 'skip';
export interface Swipe {
  movieId: number;
  direction: SwipeDirection;
}
/** feature key (e.g. "g:28", "d:525") -> weight */
export type TasteProfile = Record<string, number>;
