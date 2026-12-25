import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  RECOMMEND,
  SETUP,
  SWIPE,
  Session,
  posterUrl,
  titleSize,
  watchLink,
  type StorageRepository,
  type TmdbClient,
} from '@stopscrolling/core';
import { Logo, Play } from './Icons';
import { MovieMeta } from './MovieMeta';
import { Setup } from './Setup';
import { Sign } from './Sign';
import { NoPoster, SwipeCard } from './SwipeCard';
import { useInstallPrompt } from './useInstallPrompt';

export function App({ api, store }: { api: TmdbClient; store: StorageRepository }) {
  const [session] = useState(() => new Session(api, store));
  const phase = useSyncExternalStore(
    (cb) => session.subscribe(cb),
    () => session.phase,
  );
  useEffect(() => {
    void session.start();
  }, [session]);
  const install = useInstallPrompt();

  // Each screen replaces the last one, and the focused button goes with it: move the focus to
  // the new title, so that keyboards and screen readers carry on from there. Not on opening.
  const title = useRef<HTMLHeadingElement>(null);
  const opened = useRef(false);
  useEffect(() => {
    if (phase.name === 'loading') return;
    if (opened.current) title.current?.focus();
    opened.current = true;
  }, [phase.name]);

  const movie = phase.name === 'onboarding' ? phase.deck[phase.index] : null;
  return (
    <div className="app">
      <header>
        <div className="logo">
          <Logo /> Stop Scrolling
        </div>
        <div className="header-actions">
          {install && (
            <button className="chip-btn install" onClick={install}>
              Instalar app
            </button>
          )}
          {phase.name === 'recommend' && (
            <button className="chip-btn" onClick={() => session.changeSettings()}>
              {RECOMMEND.change}
            </button>
          )}
        </div>
      </header>
      <main>
        {phase.name === 'loading' && (
          <div className="center" role="status">
            <div className="spinner" />
            <p className="muted">Buscando películas…</p>
          </div>
        )}
        {phase.name === 'error' && (
          <div className="center" role="alert">
            <h1 ref={title} tabIndex={-1}>
              Algo salió mal
            </h1>
            <p className="muted">{phase.message}</p>
            <button className="primary" onClick={() => session.start()}>
              {SETUP.retry}
            </button>
          </div>
        )}
        {phase.name === 'setup' && <Setup session={session} api={api} titleRef={title} />}
        {phase.name === 'onboarding' && movie && (
          <div className="view onb">
            <aside className="onb-side">
              <div className="onb-title">
                <h1 ref={title} tabIndex={-1}>
                  {SWIPE.title}
                </h1>
                <p className="count" aria-hidden="true">
                  {phase.index + 1} de {phase.deck.length}
                </p>
              </div>
              <p className="sr-only" role="status">
                {phase.index + 1} de {phase.deck.length}: {movie.title}
              </p>
              <div className="dots" aria-hidden="true">
                {phase.deck.map((m, i) => (
                  <b key={m.id} className={i < phase.index ? 'done' : ''} />
                ))}
              </div>
              <p className="hint">{SWIPE.hint}</p>
              <ul className="legend">
                <li>
                  <kbd>→</kbd>
                  <span>
                    <strong>Me gusta</strong> suma a tu perfil
                  </span>
                </li>
                <li>
                  <kbd>←</kbd>
                  <span>
                    <strong>No me gusta</strong> resta de tu perfil
                  </span>
                </li>
                <li>
                  <kbd>↑</kbd>
                  <span>
                    <strong>No la vi</strong> no cuenta para tus gustos
                  </span>
                </li>
              </ul>
            </aside>
            <div className="onb-card">
              <SwipeCard
                movie={movie}
                next={phase.deck[phase.index + 1]}
                onSwipe={(d) => session.swipe(d)}
              />
            </div>
          </div>
        )}
        {phase.name === 'recommend' &&
          (phase.movie ? (
            <div className="view rec">
              <Sign size={titleSize(phase.movie.title)}>
                <p>{RECOMMEND.lead}</p>
                <h1 ref={title} tabIndex={-1}>
                  {phase.movie.title}
                </h1>
              </Sign>
              <div className="hero">
                {phase.movie.posterPath ? (
                  <img src={posterUrl(phase.movie.posterPath, 'w780')!} alt="" />
                ) : (
                  <NoPoster />
                )}
              </div>
              <div className="rec-text">
                <MovieMeta movie={phase.movie} />
                {phase.movie.overview && <p>{phase.movie.overview}</p>}
              </div>
              <div className="rec-actions">
                <p className="chosen" role="status">
                  {phase.chosen && RECOMMEND.chosen}
                </p>
                {session.settings && (
                  <WatchLink
                    {...watchLink(
                      phase.movie,
                      session.settings.providerId,
                      session.settings.country,
                    )}
                    onOpen={() => session.watch()}
                  />
                )}
                <div className="duo">
                  <button className="ghost" onClick={() => session.watched()}>
                    {RECOMMEND.watched}
                  </button>
                  <button className="ghost" onClick={() => session.another()}>
                    {RECOMMEND.another}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="center">
              <h1 ref={title} tabIndex={-1}>
                Listo
              </h1>
              <p className="muted">{RECOMMEND.end}</p>
            </div>
          ))}
      </main>
      <footer>Datos de TMDB · Disponibilidad por JustWatch</footer>
    </div>
  );
}

const WatchLink = ({ label, url, onOpen }: { label: string; url: string; onOpen: () => void }) => (
  <a className="primary" href={url} target="_blank" rel="noopener noreferrer" onClick={onOpen}>
    <Play size={18} /> {label}
    <span className="sr-only"> (se abre en otra pestaña)</span>
  </a>
);
