import { useEffect, useState, type Ref } from 'react';
import {
  ERRORS,
  LANDING,
  SETUP,
  detectCountryFromRuntime,
  posterUrl,
  type Country,
  type Provider,
  type Session,
  type TmdbClient,
} from '@stopscrolling/core';

type Load<T> = { status: 'loading' | 'error' } | { status: 'ready'; items: T[] };

export function Setup({
  session,
  api,
  titleRef,
}: {
  session: Session;
  api: TmdbClient;
  titleRef: Ref<HTMLHeadingElement>;
}) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [providers, setProviders] = useState<Load<Provider>>({ status: 'loading' });
  const [country, setCountry] = useState(session.settings?.country ?? detectCountryFromRuntime());
  const [provider, setProvider] = useState<number | null>(session.settings?.providerId ?? null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api.countries().then(
      (list) => {
        if (!current) return;
        setCountries(list);
        // first visit: refine the guess against countries TMDB actually supports
        if (!session.settings) setCountry(detectCountryFromRuntime(list.map((c) => c.code)));
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [api, session, attempt]);

  useEffect(() => {
    // The answer for a country the user has already left must not be shown.
    let current = true;
    api.providers(country).then(
      (items) => current && setProviders({ status: 'ready', items }),
      () => current && setProviders({ status: 'error' }),
    );
    return () => {
      current = false;
    };
  }, [api, country, attempt]);

  const retry = () => {
    setFailed(false);
    setProviders({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  return (
    <div className="view setup">
      <section className="landing">
        <h1 ref={titleRef} tabIndex={-1}>
          {LANDING.title}
        </h1>
        <p className="sub">{LANDING.subtitle}</p>
        <ol className="steps">
          {LANDING.steps.map((st, i) => (
            <li key={st.title}>
              <span className="step-ico" aria-hidden="true">
                {st.icon}
              </span>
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
        {failed || providers.status === 'error' ? (
          <div className="notice" role="alert">
            <p>{ERRORS.setup}</p>
            <button className="ghost" onClick={retry}>
              {SETUP.retry}
            </button>
          </div>
        ) : (
          <>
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
                  setProviders({ status: 'loading' });
                }}
              >
                {countries.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div role="group" aria-labelledby="platform-label">
              <span className="label" id="platform-label">
                Plataforma
              </span>
              {providers.status === 'loading' && <p className="muted">{SETUP.loading}</p>}
              {providers.status === 'ready' && !providers.items.length && (
                <p className="muted" role="status">
                  {SETUP.noProviders}
                </p>
              )}
              {providers.status === 'ready' && (
                <div className="platforms">
                  {providers.items.map((p) => (
                    <button
                      key={p.id}
                      className={`platform${provider === p.id ? ' on' : ''}`}
                      aria-pressed={provider === p.id}
                      onClick={() => setProvider(p.id)}
                    >
                      {p.logoPath && <img src={posterUrl(p.logoPath, 'w92')!} alt="" />}
                      <span>{p.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
        {session.settings && <p className="muted">{SETUP.restart}</p>}
        <button
          className="primary"
          disabled={!provider || providers.status !== 'ready'}
          onClick={() => provider && session.chooseSettings({ country, providerId: provider })}
        >
          Empezar
        </button>
        {session.canCancelSettings && (
          <button className="ghost" onClick={() => session.cancelSettings()}>
            {SETUP.back}
          </button>
        )}
      </div>
    </div>
  );
}
