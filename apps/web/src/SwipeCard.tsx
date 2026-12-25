import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  SWIPE,
  SWIPE_DISTANCE,
  posterUrl,
  swipeDirection,
  titleSize,
  type Movie,
  type SwipeDirection,
} from '@stopscrolling/core';
import { Cross, Heart } from './Icons';
import { MovieMeta } from './MovieMeta';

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
  const start = useRef<{ x: number; y: number; time: number } | null>(null);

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
    start.current = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const release = () => {
    start.current = null;
    setDragging(false);
    setOffset(HOME);
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (!start.current) return;
    const direction = swipeDirection(offset.x, offset.y, e.timeStamp - start.current.time);
    if (direction) fling(direction);
    else release();
  };

  const sideways = Math.abs(offset.x) >= Math.abs(offset.y);
  const strength = (distance: number) => Math.max(0, Math.min(1, distance / SWIPE_DISTANCE));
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
            const from = start.current;
            // Down means nothing, so the card does not follow.
            if (from) setOffset({ x: e.clientX - from.x, y: Math.min(0, e.clientY - from.y) });
          }}
          onPointerUp={onPointerUp}
          onPointerCancel={() => start.current && release()}
        >
          {!movie.posterPath && <NoPoster />}
          <Stamp name="like" opacity={sideways ? strength(offset.x) : 0} />
          <Stamp name="skip" opacity={sideways ? 0 : strength(-offset.y)} />
          <Stamp name="dislike" opacity={sideways ? strength(-offset.x) : 0} />
          <div className="info">
            <h2 data-size={titleSize(movie.title)}>{movie.title}</h2>
            <MovieMeta movie={movie} />
            {movie.overview && <p>{movie.overview}</p>}
          </div>
        </div>
      </div>
      <div className="actions">
        <button className="round" aria-label={SWIPE.dislike} onClick={() => fling('dislike')}>
          <Cross size={28} />
        </button>
        <button className="pill" onClick={() => fling('skip')}>
          {SWIPE.skip}
        </button>
        <button className="round yes" aria-label={SWIPE.like} onClick={() => fling('like')}>
          <Heart size={30} />
        </button>
      </div>
    </>
  );
}

const Stamp = ({ name, opacity }: { name: SwipeDirection; opacity: number }) => (
  <span aria-hidden="true" className={`stamp ${name}`} style={{ opacity }}>
    {SWIPE[name]}
  </span>
);

/** A sign with no letters yet. */
export const NoPoster = () => <div className="no-poster" aria-hidden="true" />;
