import type { Movie, Settings, SwipeDirection } from '../types';
import type { TmdbClient } from '../tmdb/client';
import type { StorageRepository } from '../storage/types';
import { markWatched, nextRecommendation, onboardingDeck, recordSwipe } from './recommend';

export const DECK_SIZE = 10;

export type Phase =
  | { name: 'loading' }
  | { name: 'setup' }
  | { name: 'onboarding'; deck: Movie[]; index: number }
  | { name: 'recommend'; movie: Movie | null }
  | { name: 'error'; message: string };

/** UI-agnostic flow controller shared by web and mobile. */
export class Session {
  phase: Phase = { name: 'loading' };
  settings: Settings | null = null;
  private listeners = new Set<() => void>();
  constructor(
    private api: TmdbClient,
    private store: StorageRepository,
  ) {}

  subscribe(fn: () => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }
  private set(p: Phase) {
    this.phase = p;
    this.listeners.forEach((l) => l());
  }
  private async guard(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (e) {
      this.set({ name: 'error', message: e instanceof Error ? e.message : 'Error' });
    }
  }

  start() {
    return this.guard(async () => {
      this.settings = await this.store.getSettings();
      if (!this.settings) return this.set({ name: 'setup' });
      const swipes = await this.store.getSwipes();
      if (swipes.length >= DECK_SIZE) return this.loadRecommendation();
      return this.beginOnboarding();
    });
  }

  chooseSettings(s: Settings) {
    return this.guard(async () => {
      this.settings = s;
      await this.store.saveSettings(s);
      await this.store.reset(); // different catalogue: restart profiling
      await this.beginOnboarding();
    });
  }

  private async beginOnboarding() {
    this.set({ name: 'loading' });
    const s = this.settings!;
    const swiped = new Set((await this.store.getSwipes()).map((x) => x.movieId));
    const deck = (await onboardingDeck(this.api, s.country, s.providerId, DECK_SIZE + swiped.size))
      .filter((m) => !swiped.has(m.id))
      .slice(0, DECK_SIZE - swiped.size);
    if (!deck.length) return this.loadRecommendation();
    this.set({ name: 'onboarding', deck, index: 0 });
  }

  swipe(direction: SwipeDirection) {
    return this.guard(async () => {
      const p = this.phase;
      if (p.name !== 'onboarding') return;
      const movie = p.deck[p.index];
      await recordSwipe(this.api, this.store, movie, direction);
      if (p.index + 1 >= p.deck.length) return this.loadRecommendation();
      this.set({ ...p, index: p.index + 1 });
    });
  }

  private async loadRecommendation() {
    this.set({ name: 'loading' });
    const s = this.settings!;
    this.set({
      name: 'recommend',
      movie: await nextRecommendation(this.api, this.store, s.country, s.providerId),
    });
  }

  /** "Ya la vi": never suggested again. */
  watched() {
    return this.guard(async () => {
      if (this.phase.name !== 'recommend' || !this.phase.movie) return;
      await markWatched(this.store, this.phase.movie.id);
      await this.loadRecommendation();
    });
  }

  /** "No la vi": dismiss without an opinion. Never suggested again, taste profile untouched. */
  notSeen() {
    return this.guard(async () => {
      if (this.phase.name !== 'recommend' || !this.phase.movie) return;
      await recordSwipe(this.api, this.store, this.phase.movie, 'skip');
      await this.loadRecommendation();
    });
  }

  /** "No me interesa": counts as a dislike and keeps refining. */
  skip() {
    return this.guard(async () => {
      if (this.phase.name !== 'recommend' || !this.phase.movie) return;
      await recordSwipe(this.api, this.store, this.phase.movie, 'dislike');
      await this.loadRecommendation();
    });
  }

  /** Liked the recommendation: reinforce taste and show the next. */
  like() {
    return this.guard(async () => {
      if (this.phase.name !== 'recommend' || !this.phase.movie) return;
      await recordSwipe(this.api, this.store, this.phase.movie, 'like');
      await this.loadRecommendation();
    });
  }

  changeSettings() {
    this.set({ name: 'setup' });
  }
}
