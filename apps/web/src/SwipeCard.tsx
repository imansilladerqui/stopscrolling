import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { posterUrl, type Movie, type SwipeDirection } from '@stopscrolling/core';

const THRESHOLD = 110;
const EXIT_MS = 220;
const KEYS: Record<string, SwipeDirection> = {
  ArrowRight: 'like',
  ArrowLeft: 'dislike',
  ArrowUp: 'skip',
};
const EXIT: Record<SwipeDirection, { x: number; y: number }> = {
  like: { x: 700, y: 0 },
  dislike: { x: -700, y: 0 },
  skip: { x: 0, y: -900 },
};
const HOME = { x: 0, y: 0 };

const background = (movie: Movie) => {
  const url = posterUrl(movie.posterPath);
  return url ? { backgroundImage: `url(${url})` } : undefined;
};

interface Props {
  movie: Movie;
  /** Shown behind, so its poster is ready when this card leaves. */
  next?: Movie;
  onSwipe: (d: SwipeDirection) => void;
}

export function SwipeCard({ movie, next, onSwipe }: Props) {
  const [shown, setShown] = useState(movie.id);
  const [offset, setOffset] = useState(HOME);
  const [dragging, setDragging] = useState(false);
  const [leaving, setLeaving] = useState<SwipeDirection | null>(null);
  const start = useRef<number | null>(null);

  // A new movie starts centred. The card that left stays away until then.
  if (shown !== movie.id) {
    setShown(movie.id);
    setOffset(HOME);
    setDragging(false);
    setLeaving(null);
  }

  const fling = (d: SwipeDirection) => {
    if (leaving) return;
    start.current = null;
    setDragging(false);
    setLeaving(d);
    setOffset(EXIT[d]);
  };

  const answer = useRef(onSwipe);
  useEffect(() => {
    answer.current = onSwipe;
  });
  useEffect(() => {
    if (!leaving) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => answer.current(leaving), still ? 0 : EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const direction = KEYS[e.key];
      // Alt+Left is "back" in the browser, and a held key is not a new answer.
      if (!direction || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      fling(direction);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (leaving || !e.isPrimary || e.button !== 0) return;
    start.current = e.clientX;
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const release = () => {
    start.current = null;
    setDragging(false);
    setOffset(HOME);
  };
  const onPointerUp = () => {
    if (start.current === null) return;
    if (Math.abs(offset.x) > THRESHOLD) fling(offset.x > 0 ? 'like' : 'dislike');
    else release();
  };

  const strength = (x: number) => Math.max(0, Math.min(1, x / THRESHOLD));
  return (
    <>
      <div className="stack">
        <div className="next" style={next && background(next)} />
        <div
          key={movie.id}
          className={`card${dragging ? ' dragging' : ''}`}
          style={{
            ...background(movie),
            transform: `translate(${offset.x}px, ${offset.y}px) rotate(${offset.x / 22}deg)`,
          }}
          onPointerDown={onPointerDown}
          onPointerMove={(e) => {
            if (start.current !== null) setOffset({ x: e.clientX - start.current, y: 0 });
          }}
          onPointerUp={onPointerUp}
          onPointerCancel={() => start.current !== null && release()}
        >
          {!movie.posterPath && <NoPoster />}
          <span aria-hidden="true" className="badge like" style={{ opacity: strength(offset.x) }}>
            ME GUSTA
          </span>
          <span
            aria-hidden="true"
            className="badge skip"
            style={{ opacity: leaving === 'skip' ? 1 : 0 }}
          >
            NO LA VI
          </span>
          <span aria-hidden="true" className="badge nope" style={{ opacity: strength(-offset.x) }}>
            NO ME GUSTA
          </span>
          <div className="info">
            <h2>{movie.title}</h2>
            <div className="meta">
              {movie.year && <span>{movie.year}</span>}
              <span>★ {movie.voteAverage.toFixed(1)}</span>
            </div>
            <p>{movie.overview}</p>
          </div>
        </div>
      </div>
      <div className="actions">
        <button className="round no" aria-label="No me gusta" onClick={() => fling('dislike')}>
          ✕
        </button>
        <button className="pill" onClick={() => fling('skip')}>
          <span aria-hidden="true">🙈</span> No la vi
        </button>
        <button className="round yes" aria-label="Me gusta" onClick={() => fling('like')}>
          ♥
        </button>
      </div>
    </>
  );
}

export const NoPoster = () => (
  <div className="no-poster" aria-hidden="true">
    🎬
  </div>
);
