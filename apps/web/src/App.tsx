import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  SETUP,
  Session,
  posterUrl,
  watchLink,
  type StorageRepository,
  type TmdbClient,
} from '@stopscrolling/core';
import { Setup } from './Setup';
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
          <i aria-hidden="true">🎬</i>Stop Scrolling
        </div>
        <div className="header-actions">
          {install && (
            <button className="chip-btn install" onClick={install}>
              <span aria-hidden="true">⬇</span> Instalar app
            </button>
          )}
          {phase.name === 'recommend' && (
            <button className="chip-btn" onClick={() => session.changeSettings()}>
              Cambiar plataforma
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
              <span className="tag">Paso 2 de 3 · Tus gustos</span>
              <h1 ref={title} tabIndex={-1}>
                ¿Te gusta?
              </h1>
              <p className="sub">
                Película {phase.index + 1} de {phase.deck.length}. Respondé con los botones,
                deslizando la tarjeta o con el teclado.
              </p>
              <p className="sr-only" role="status">
                {phase.index + 1} de {phase.deck.length}: {movie.title}
              </p>
              <div className="dots" aria-hidden="true">
                {phase.deck.map((m, i) => (
                  <b key={m.id} className={i < phase.index ? 'done' : ''} />
                ))}
              </div>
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
              <div className="hero">
                {phase.movie.posterPath ? (
                  <img src={posterUrl(phase.movie.posterPath, 'w780')!} alt="" />
                ) : (
                  <NoPoster />
                )}
                <div className="shade" />
              </div>
              <div className="rec-body">
                <span className="tag">
                  <span aria-hidden="true">✨</span> Elegida para vos
                </span>
                <h1 className="rec-title" ref={title} tabIndex={-1}>
                  {phase.movie.title}
                </h1>
                <div className="meta muted">
                  {phase.movie.year && <span>{phase.movie.year}</span>}
                  <span>★ {phase.movie.voteAverage.toFixed(1)}</span>
                </div>
                <p className="muted overview">{phase.movie.overview}</p>
                <div className="rec-actions">
                  {session.settings && (
                    <WatchLink
                      {...watchLink(
                        phase.movie,
                        session.settings.providerId,
                        session.settings.country,
                      )}
                    />
                  )}
                  <button className="primary" onClick={() => session.like()}>
                    <span aria-hidden="true">♥</span> La veo
                  </button>
                  <div className="duo">
                    <button className="ghost" onClick={() => session.watched()}>
                      <span aria-hidden="true">👁</span> Ya la vi
                    </button>
                    <button className="ghost" onClick={() => session.notSeen()}>
                      <span aria-hidden="true">🙈</span> No la vi
                    </button>
                  </div>
                  <button className="ghost" onClick={() => session.skip()}>
                    <span aria-hidden="true">👎</span> No me interesa
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="center">
              <h1 ref={title} tabIndex={-1}>
                Listo <span aria-hidden="true">🎉</span>
              </h1>
              <p className="muted">No hay más películas para recomendarte en esta plataforma.</p>
            </div>
          ))}
      </main>
      <footer>Datos de TMDB · Disponibilidad por JustWatch</footer>
    </div>
  );
}

const WatchLink = ({ label, url }: { label: string; url: string }) => (
  <a className="watch-link" href={url} target="_blank" rel="noopener noreferrer">
    <span aria-hidden="true">▶</span> {label}
    <span className="sr-only"> (se abre en otra pestaña)</span>
  </a>
);
