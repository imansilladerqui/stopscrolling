import type { Settings, Swipe, TasteProfile } from '../types';

/**
 * Persistence boundary. Local adapters today (AsyncStorage / localStorage);
 * an HTTP adapter will replace them when the backend exists.
 */
export interface StorageRepository {
  getSettings(): Promise<Settings | null>;
  saveSettings(s: Settings): Promise<void>;
  getProfile(): Promise<TasteProfile>;
  saveProfile(p: TasteProfile): Promise<void>;
  getSwipes(): Promise<Swipe[]>;
  addSwipe(s: Swipe): Promise<void>;
  getWatched(): Promise<number[]>;
  addWatched(movieId: number): Promise<void>;
  /** Forgets the swipes and the taste profile. Watched movies stay: they are never suggested again. */
  resetTaste(): Promise<void>;
}
