import { useEffect, useRef, useState } from 'react';
import { posterUrl, type Movie, type SwipeDirection } from '@stopscrolling/core';

const THRESHOLD = 110;

export function SwipeCard({
  movie,
  onSwipe,
}: {
  movie: Movie;
  onSwipe: (d: SwipeDirection) => void;
}) {
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const start = useRef<number | null>(null);

  const fling = (d: SwipeDirection) => {
    setDragging(false);
    if (d === 'skip') setDy(-700);
    else setDx(d === 'like' ? 700 : -700);
    setTimeout(() => {
      setDx(0);
      setDy(0);
      onSwipe(d);
    }, 220);
  };
  const flingRef = useRef(fling);
  useEffect(() => {
    flingRef.current = fling;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') flingRef.current('like');
      else if (e.key === 'ArrowLeft') flingRef.current('dislike');
      else if (e.key === 'ArrowUp') {
        e.preventDefault();
        flingRef.current('skip');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  const up = () => {
    if (start.current === null) return;
    start.current = null;
    setDragging(false);
    if (dx > THRESHOLD) fling('like');
    else if (dx < -THRESHOLD) fling('dislike');
    else setDx(0);
  };

  return (
    <>
      <div className="stack">
        <div className="next" />
        <div
          className="card"
          style={{
            backgroundImage: `url(${posterUrl(movie.posterPath)})`,
            transform: `translate(${dx}px, ${dy}px) rotate(${dx / 22}deg)`,
            transition: dragging ? 'none' : 'transform .22s ease-out',
          }}
          onPointerDown={(e) => {
            start.current = e.clientX - dx;
            setDragging(true);
            (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (start.current !== null) setDx(e.clientX - start.current);
          }}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <span
            className="badge like"
            style={{ opacity: Math.max(0, Math.min(1, dx / THRESHOLD)) }}
          >
            ME GUSTA
          </span>
          <span className="badge skip" style={{ opacity: dy < 0 ? 1 : 0 }}>
            NO LA VI
          </span>
          <span
            className="badge nope"
            style={{ opacity: Math.max(0, Math.min(1, -dx / THRESHOLD)) }}
          >
            NO ME GUSTA
          </span>
          <div className="info">
            <strong>{movie.title}</strong>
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
        <button className="pill" aria-label="No la vi" onClick={() => fling('skip')}>
          🙈 No la vi
        </button>
        <button className="round yes" aria-label="Me gusta" onClick={() => fling('like')}>
          ♥
        </button>
      </div>
    </>
  );
}
