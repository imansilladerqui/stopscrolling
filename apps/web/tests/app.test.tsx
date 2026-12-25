// @vitest-environment jsdom
import './setup-dom';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ERRORS,
  LANDING,
  MemoryStorage,
  RECOMMEND,
  SETUP,
  type Movie,
  type TmdbClient,
} from '@stopscrolling/core';
import { App } from '../src/App';

const movie = (id: number, over: Partial<Movie> = {}): Movie => ({
  id,
  title: `Película ${id}`,
  overview: 'Sinopsis',
  posterPath: `/${id}.jpg`,
  year: 2020,
  voteAverage: 7,
  genreIds: [28],
  language: 'es',
  ...over,
});
const NETFLIX = { id: 8, name: 'Netflix', logoPath: '/n.png' };
const SETTINGS = { country: 'ES', providerId: 8 };

const fakeApi = (over: Partial<Record<keyof TmdbClient, unknown>> = {}) =>
  ({
    countries: async () => [
      { code: 'AR', name: 'Argentina' },
      { code: 'ES', name: 'España' },
    ],
    providers: async () => [NETFLIX, { id: 337, name: 'Disney+', logoPath: null }],
    discover: async (_c: string, _p: number, o: { genre?: number; page?: number }) => {
      if (o.genre) return [movie(o.genre * 100)];
      return o.page === 1 ? [movie(1), movie(2, { posterPath: null, year: null })] : [];
    },
    details: async (id: number) => movie(id, id === 2 ? { posterPath: null, year: null } : {}),
    ...over,
  }) as unknown as TmdbClient;

/** Someone who has already answered `count` movies. */
const visitor = async (count: number) => {
  const store = new MemoryStorage();
  await store.saveSettings(SETTINGS);
  for (let i = 0; i < count; i++) await store.addSwipe({ movieId: 90_000 + i, direction: 'skip' });
  return store;
};
const open = async (swipes?: number, api = fakeApi()) => {
  const store = swipes === undefined ? new MemoryStorage() : await visitor(swipes);
  const view = render(<App api={api} store={store} />);
  await screen.findByRole('heading', { level: 1 });
  return { store, ...view };
};
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const card = () => document.querySelector<HTMLElement>('.card')!;
const cardTitle = () => screen.getByRole('heading', { level: 2 }).textContent;

beforeEach(() => {
  Element.prototype.setPointerCapture = vi.fn(); // not in jsdom with synthetic pointers
  vi.stubGlobal('matchMedia', () => ({ matches: true })); // reduced motion: cards leave at once
});

describe('choosing a platform', () => {
  it('needs a platform, and says which one is chosen', async () => {
    const { store } = await open();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(LANDING.title);
    const netflix = await screen.findByRole('button', { name: 'Netflix' });
    expect(
      within(screen.getByRole('group', { name: 'Plataforma' })).getAllByRole('button'),
    ).toHaveLength(2);
    expect(netflix).toHaveAttribute('aria-pressed', 'false');
    expect(button('Empezar')).toBeDisabled();
    await userEvent.click(netflix);
    expect(netflix).toHaveAttribute('aria-pressed', 'true');
    await userEvent.selectOptions(screen.getByLabelText('País'), 'AR');
    expect(button('Empezar')).toBeDisabled(); // another country, other platforms

    await userEvent.click(await screen.findByRole('button', { name: 'Netflix' }));
    await userEvent.click(button('Empezar'));
    expect(await screen.findByRole('heading', { level: 1, name: '¿Te gusta?' })).toHaveFocus();
    expect(await store.getSettings()).toEqual({ country: 'AR', providerId: 8 });
  });

  it.each(['countries', 'providers'] as const)(
    'explains it when %s fail, and retries',
    async (what) => {
      const request = vi.fn(fakeApi()[what] as () => Promise<never>);
      request.mockRejectedValue(new Error('offline'));
      await open(undefined, fakeApi({ [what]: request }));
      expect(await screen.findByRole('alert')).toHaveTextContent(ERRORS.setup);
      request.mockImplementation(fakeApi()[what] as () => Promise<never>);
      await userEvent.click(button(SETUP.retry));
      expect(await screen.findByRole('button', { name: 'Netflix' })).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    },
  );

  it('says when a country has no platforms', async () => {
    await open(undefined, fakeApi({ providers: async () => [] }));
    expect(await screen.findByText(SETUP.noProviders)).toBeInTheDocument();
  });

  it('ignores a late answer for a country the user has left', async () => {
    const answers: Record<string, (list: unknown[]) => void> = {};
    const providers = (country: string) => new Promise((done) => (answers[country] = done));
    vi.stubGlobal('navigator', { ...navigator, languages: ['es-ES'] });
    await open(undefined, fakeApi({ providers }));
    await screen.findByRole('option', { name: 'Argentina' });
    fireEvent.change(screen.getByLabelText('País'), { target: { value: 'AR' } });
    await act(async () => answers.AR([NETFLIX]));
    await act(async () => answers.ES([{ id: 1, name: 'Tarde', logoPath: null }]));
    expect(button('Netflix')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tarde' })).not.toBeInTheDocument();
  });
});

describe('answering the 10 movies', () => {
  it.each([
    ['Me gusta', 'ArrowRight', 'like'],
    ['No me gusta', 'ArrowLeft', 'dislike'],
    ['No la vi', 'ArrowUp', 'skip'],
  ])('%s: with the button and with the keyboard', async (name, key, direction) => {
    const { store } = await open(0);
    await userEvent.click(button(name));
    await screen.findByText('2 de 10');
    fireEvent.keyDown(window, { key });
    await screen.findByText('3 de 10');
    expect((await store.getSwipes()).map((s) => s.direction)).toEqual([direction, direction]);
  });

  it('counts one answer when a key is pressed several times', async () => {
    const { store } = await open(0);
    for (let i = 0; i < 3; i++) fireEvent.keyDown(window, { key: 'ArrowRight' });
    await screen.findByText('2 de 10');
    expect(await store.getSwipes()).toHaveLength(1);
  });

  it('leaves browser shortcuts and held keys alone', async () => {
    const { store } = await open(0);
    fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
    fireEvent.keyDown(window, { key: 'ArrowRight', metaKey: true });
    fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true });
    fireEvent.keyDown(window, { key: 'a' });
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(await store.getSwipes()).toEqual([]);
    expect(screen.getByText('1 de 10')).toBeInTheDocument();
  });

  const drag = (to: number, end: 'pointerUp' | 'pointerCancel' = 'pointerUp', up = 0) => {
    fireEvent.pointerDown(card(), { clientX: 200, clientY: 400, button: 0, isPrimary: true });
    fireEvent.pointerMove(card(), { clientX: 200 + to, clientY: 400 - up });
    fireEvent[end](card());
  };

  it.each([
    [150, 0, 'like'],
    [-150, 0, 'dislike'],
    [0, 150, 'skip'],
  ])('dragging the card %i px across and %i up is a %s', async (to, up, direction) => {
    const { store } = await open(0);
    drag(to, 'pointerUp', up);
    await screen.findByText('2 de 10');
    expect((await store.getSwipes())[0].direction).toBe(direction);
  });

  it('puts the card back after a short or interrupted drag', async () => {
    const { store } = await open(0);
    drag(30);
    drag(0, 'pointerUp', -200); // down
    expect(card().style.transform).toContain('translate(0px');
    drag(300, 'pointerCancel');
    expect(card().style.transform).toContain('translate(0px');
    fireEvent.pointerMove(card(), { clientX: 900 }); // not pressed
    expect(card().style.transform).toContain('translate(0px');
    expect(await store.getSwipes()).toEqual([]);
  });

  it('keeps the answered card away until the next movie is ready', async () => {
    let finish = () => {};
    const details = () => new Promise((done) => (finish = () => done(movie(1))));
    await open(0, fakeApi({ details }));
    const [first, position] = [cardTitle(), () => card().style.transform];
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await act(() => new Promise((r) => setTimeout(r, 30)));
    expect(cardTitle()).toBe(first);
    expect(position()).toContain('translate(700px');
    drag(-300); // the card is gone: nothing to drag
    expect(position()).toContain('translate(700px');
    await act(async () => finish());
    await waitFor(() => expect(cardTitle()).not.toBe(first));
    expect(position()).toContain('translate(0px');
  });

  it('shows the next poster behind, and keeps the keyboard focus on the button', async () => {
    await open(0);
    const behind = document.querySelector<HTMLElement>('.next')!.style.backgroundImage;
    expect(behind).toContain('image.tmdb.org');
    await userEvent.click(button('Me gusta'));
    await screen.findByText('2 de 10');
    expect(card().style.backgroundImage).toBe(behind);
    expect(button('Me gusta')).toHaveFocus();
  });

  it('waits for the card to leave when motion is allowed', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const { store } = await open(0);
    await userEvent.click(button('Me gusta'));
    expect(await store.getSwipes()).toEqual([]);
    await screen.findByText('2 de 10');
  });
});

describe('the recommendation', () => {
  it('moves the focus to the title and links to the platform', async () => {
    await open(9);
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    const title = await screen.findByRole('heading', { level: 1, name: 'Película 1' });
    expect(title).toHaveFocus();
    expect(screen.getByRole('link', { name: /Ver en Netflix/ })).toHaveAttribute(
      'href',
      'https://www.netflix.com/search?q=Pel%C3%ADcula%201',
    );
  });

  it('does not steal the focus when the page opens', async () => {
    await open(10);
    expect(document.body).toHaveFocus();
  });

  it.each([
    ['Otra', { movieId: 1, direction: 'skip' }, []],
    ['Ya la vi', undefined, [1]],
  ])('%s saves the answer and shows another until the end', async (name, swipe, watched) => {
    const { store } = await open(10);
    await userEvent.click(button(name));
    await screen.findByRole('heading', { name: 'Película 2' });
    expect((await store.getSwipes())[10]).toEqual(swipe);
    expect(await store.getWatched()).toEqual(watched);
    expect(document.querySelector('.hero img')).toBeNull(); // it has no poster
    await userEvent.click(button(name));
    expect(await screen.findByText(RECOMMEND.end)).toBeInTheDocument();
  });

  it('keeps the movie on screen when the user leaves to watch it', async () => {
    const { store } = await open(10);
    fireEvent.click(screen.getByRole('link', { name: /Ver en Netflix/ }));
    expect(await screen.findByText(RECOMMEND.chosen)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Película 1' })).toBeInTheDocument();
    expect((await store.getSwipes())[10]).toEqual({ movieId: 1, direction: 'like' });
  });

  it('does not show a rating of zero, or an empty synopsis', async () => {
    const plain = movie(1, { voteAverage: 0, overview: '' });
    await open(10, fakeApi({ discover: async () => [plain], details: async () => plain }));
    expect(document.querySelector('.meta')).toHaveTextContent(/^2020$/);
    expect(document.querySelector('.rec-text p')).toBeNull();
  });

  it('can go back from changing platform', async () => {
    const { store } = await open(10);
    await userEvent.click(button('Cambiar plataforma'));
    expect(screen.getByText(SETUP.restart)).toBeInTheDocument();
    await userEvent.click(button(SETUP.back));
    expect(screen.getByRole('heading', { name: 'Película 1' })).toBeInTheDocument();
    expect(await store.getSwipes()).toHaveLength(10);
  });

  it('shows a connection error with a way to retry', async () => {
    const discover = vi.fn(fakeApi().discover);
    discover.mockRejectedValue(new Error('offline'));
    await open(10, fakeApi({ discover }));
    expect(screen.getByRole('alert')).toHaveTextContent(ERRORS.load);
    discover.mockImplementation(fakeApi().discover);
    await userEvent.click(button(SETUP.retry));
    expect(await screen.findByRole('heading', { name: 'Película 1' })).toBeInTheDocument();
  });
});

describe('installing the app', () => {
  it('offers it only while the browser allows it', async () => {
    await open(10);
    expect(screen.queryByRole('button', { name: 'Instalar app' })).not.toBeInTheDocument();
    const prompt = vi.fn(async () => {});
    const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    });
    fireEvent(window, event);
    await userEvent.click(button('Instalar app'));
    expect(prompt).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Instalar app' })).not.toBeInTheDocument(),
    );
    fireEvent(window, event);
    expect(button('Instalar app')).toBeInTheDocument();
    fireEvent(window, new Event('appinstalled'));
    expect(screen.queryByRole('button', { name: 'Instalar app' })).not.toBeInTheDocument();
  });
});
