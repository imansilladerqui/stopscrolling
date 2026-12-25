import type { Movie } from '@stopscrolling/core';
import { Star } from './Icons';

/** Year and rating. A movie nobody has rated has no rating, not a zero. */
export const MovieMeta = ({ movie }: { movie: Movie }) => (
  <div className="meta">
    {movie.year && <span>{movie.year}</span>}
    {movie.voteAverage > 0 && (
      <span>
        <Star size={14} />
        <span className="sr-only">Puntaje:</span> {movie.voteAverage.toFixed(1)}
      </span>
    )}
  </div>
);
