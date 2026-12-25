import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useInstallPrompt } from './useInstallPrompt';
import {
  KVStorage,
  Session,
  TmdbClient,
  LANDING,
  detectCountryFromRuntime,
  posterUrl,
  watchLink,
  type Country,
  type Provider,
} from '@stopscrolling/core';
import { SwipeCard } from './SwipeCard';

// Local dev may use VITE_TMDB_KEY directly; in production the key lives on the server behind /api/tmdb.
const devKey = import.meta.env.VITE_TMDB_KEY as string | undefined;
const api = new TmdbClient(devKey ? devKey : { proxyUrl: '/api/tmdb' });
const store = new KVStorage({
  getItem: (k) => localStorage.getItem(k),
  setItem: (k, v) => localStorage.setItem(k, v),
  removeItem: (k) => localStorage.removeItem(k),
});

export function App() {
  const session = useMemo(() => new Session(api, store), []);
  const phase = useSyncExternalStore(
    (cb) => session.subscribe(cb),
    () => session.phase,
  );
  useEffect(() => {
    void session.start();
  }, [session]);

  const install = useInstallPrompt();

  const Header = (
    <header>
      <div className="logo">
        <i>🎬</i>Stop Scrolling
      </div>
      <div className="header-actions">
        {install && (
          <button className="chip-btn install" onClick={install}>
            ⬇ Instalar app
          </button>
        )}
        {phase.name === 'recommend' && (
          <button className="chip-btn" onClick={() => session.changeSettings()}>
            Cambiar plataforma
          </button>
        )}
      </div>
    </header>
  );

  return (
    <div className="app">
      {Header}
      {phase.name === 'loading' && (
        <div className="center">
          <div className="spinner" />
          <p className="muted">Buscando películas…</p>
        </div>
      )}
      {phase.name === 'error' && (
        <div className="center">
          <p className="muted">{phase.message}</p>
          <button className="primary" onClick={() => session.start()}>
            Reintentar
          </button>
        </div>
      )}
      {phase.name === 'setup' && <Setup session={session} />}
      {phase.name === 'onboarding' && (
        <div className="view onb">
          <aside className="onb-side">
            <span className="tag">Paso 2 de 3 · Tus gustos</span>
            <h2>¿Te gusta?</h2>
            <p className="sub">
              Película {phase.index + 1} de {phase.deck.length}. Respondé con los botones,
              deslizando la tarjeta o con el teclado.
            </p>
            <div className="dots">
              {phase.deck.map((_, i) => (
                <b key={i} className={i < phase.index ? 'done' : ''} />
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
              key={phase.deck[phase.index].id}
              movie={phase.deck[phase.index]}
              onSwipe={(d) => session.swipe(d)}
            />
          </div>
        </div>
      )}
      {phase.name === 'recommend' &&
        (phase.movie ? (
          <div className="view rec">
            <div className="hero">
              <img src={posterUrl(phase.movie.posterPath, 'w780') ?? ''} alt={phase.movie.title} />
              <div className="shade" />
            </div>
            <div className="rec-body">
              <span className="tag">✨ Elegida para vos</span>
              <h3 className="rec-title">{phase.movie.title}</h3>
              <div className="meta muted">
                {phase.movie.year && <span>{phase.movie.year}</span>}
                <span>★ {phase.movie.voteAverage.toFixed(1)}</span>
              </div>
              <p className="muted overview">{phase.movie.overview}</p>
              <div className="rec-actions">
                {session.settings &&
                  (() => {
                    const l = watchLink(
                      phase.movie!,
                      session.settings!.providerId,
                      session.settings!.country,
                    );
                    return (
                      <a
                        className="watch-link"
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        ▶ {l.label}
                      </a>
                    );
                  })()}
                <button className="primary" onClick={() => session.like()}>
                  ♥ La veo
                </button>
                <div className="duo">
                  <button className="ghost" onClick={() => session.watched()}>
                    👁 Ya la vi
                  </button>
                  <button className="ghost" onClick={() => session.notSeen()}>
                    🙈 No la vi
                  </button>
                </div>
                <button className="ghost" onClick={() => session.skip()}>
                  👎 No me interesa
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="center">
            <h2>Listo 🎉</h2>
            <p className="muted">No hay más películas para recomendarte en esta plataforma.</p>
          </div>
        ))}
      <footer>Datos de TMDB · Disponibilidad por JustWatch</footer>
    </div>
  );
}

function Setup({ session }: { session: Session }) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [country, setCountry] = useState(session.settings?.country ?? detectCountryFromRuntime());
  const [provider, setProvider] = useState<number | null>(session.settings?.providerId ?? null);

  useEffect(() => {
    api
      .countries()
      .then((list) => {
        setCountries(list);
        // first visit: refine the guess against countries TMDB actually supports
        if (!session.settings) setCountry(detectCountryFromRuntime(list.map((c) => c.code)));
      })
      .catch(() => {});
  }, [session]);
  useEffect(() => {
    api
      .providers(country)
      .then(setProviders)
      .catch(() => setProviders([]));
  }, [country]);

  return (
    <div className="view setup">
      <section className="landing">
        <h2>{LANDING.title}</h2>
        <p className="sub">{LANDING.subtitle}</p>
        <ol className="steps">
          {LANDING.steps.map((st, i) => (
            <li key={i}>
              <span className="step-ico">{st.icon}</span>
              <div>
                <strong>
                  {i + 1}. {st.title}
                </strong>
                <p>{st.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <div className="panel">
        <div>
          <label className="label" htmlFor="country">
            País
          </label>
          <select
            id="country"
            value={country}
            onChange={(e) => {
              setCountry(e.target.value);
              setProvider(null);
            }}
          >
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <span className="label">Plataforma</span>
          <div className="platforms">
            {providers.map((p) => (
              <button
                key={p.id}
                className={`platform${provider === p.id ? ' on' : ''}`}
                onClick={() => setProvider(p.id)}
              >
                {p.logoPath && <img src={posterUrl(p.logoPath, 'w92') ?? ''} alt="" />}
                <span>{p.name}</span>
              </button>
            ))}
          </div>
        </div>
        <button
          className="primary"
          disabled={!provider}
          onClick={() => session.chooseSettings({ country, providerId: provider! })}
        >
          Empezar
        </button>
      </div>
    </div>
  );
}
