import type { StorageRepository } from './types';
import type { Settings, Swipe, TasteProfile } from '../types';

export class MemoryStorage implements StorageRepository {
  private settings: Settings | null = null;
  private profile: TasteProfile = {};
  private swipes: Swipe[] = [];
  private watched = new Set<number>();
  async getSettings() {
    return this.settings;
  }
  async saveSettings(s: Settings) {
    this.settings = s;
  }
  async getProfile() {
    return { ...this.profile };
  }
  async saveProfile(p: TasteProfile) {
    this.profile = { ...p };
  }
  async getSwipes() {
    return [...this.swipes];
  }
  async addSwipe(s: Swipe) {
    this.swipes.push(s);
  }
  async getWatched() {
    return [...this.watched];
  }
  async addWatched(id: number) {
    this.watched.add(id);
  }
  async reset() {
    this.profile = {};
    this.swipes = [];
    this.watched.clear();
  }
}

/** Generic key-value adapter (works for localStorage and AsyncStorage). */
export interface KV {
  getItem(k: string): Promise<string | null> | string | null;
  setItem(k: string, v: string): Promise<void> | void;
  removeItem(k: string): Promise<void> | void;
}

const K = {
  settings: 'ss:settings',
  profile: 'ss:profile',
  swipes: 'ss:swipes',
  watched: 'ss:watched',
};

export class KVStorage implements StorageRepository {
  constructor(private kv: KV) {}
  private async read<T>(key: string, fallback: T): Promise<T> {
    const raw = await this.kv.getItem(key);
    if (!raw) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  private async write(key: string, v: unknown) {
    await this.kv.setItem(key, JSON.stringify(v));
  }
  getSettings() {
    return this.read<Settings | null>(K.settings, null);
  }
  saveSettings(s: Settings) {
    return this.write(K.settings, s);
  }
  getProfile() {
    return this.read<TasteProfile>(K.profile, {});
  }
  saveProfile(p: TasteProfile) {
    return this.write(K.profile, p);
  }
  getSwipes() {
    return this.read<Swipe[]>(K.swipes, []);
  }
  async addSwipe(s: Swipe) {
    await this.write(K.swipes, [...(await this.getSwipes()), s]);
  }
  getWatched() {
    return this.read<number[]>(K.watched, []);
  }
  async addWatched(id: number) {
    const w = await this.getWatched();
    if (!w.includes(id)) await this.write(K.watched, [...w, id]);
  }
  async reset() {
    await Promise.all([K.profile, K.swipes, K.watched].map((k) => this.kv.removeItem(k)));
  }
}
