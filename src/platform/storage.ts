import { Preferences } from '@capacitor/preferences';
import { isNative } from './platform';

/** Anahtar-değer deposu. Native'de Preferences (SharedPreferences / UserDefaults), webde localStorage. */
export interface KV {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** 3.2: anahtar listesi (dizin yeniden kurma, yuva silme) */
  keys?(): Promise<string[]>;
}

export class LocalStorageKV implements KV {
  /** 3.2: okuma hatası artık yutulmaz (önceden null dönüyordu → "kayıt yok" sanılıp yeni oyun eski kaydı siliyordu). */
  async get(key: string) {
    return localStorage.getItem(key);
  }
  async set(key: string, value: string) {
    localStorage.setItem(key, value); // hata çağırana iletilir
  }
  async keys() {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k) out.push(k); }
    return out;
  }
  async remove(key: string) {
    try {
      localStorage.removeItem(key);
    } catch {
      /* yok say */
    }
  }
}

/** iOS WKWebView localStorage'ı işletim sistemi tarafından temizlenebilir; native'de kalıcı depo kullanılır. */
export class PreferencesKV implements KV {
  async get(key: string) {
    return (await Preferences.get({ key })).value;
  }
  async set(key: string, value: string) {
    await Preferences.set({ key, value });
  }
  async remove(key: string) {
    await Preferences.remove({ key });
  }
  async keys() {
    return (await Preferences.keys()).keys;
  }
}

export class MemoryKV implements KV {
  data = new Map<string, string>();
  failWrites = false;
  /** test: okuma hatası */
  failReads = false;
  async get(key: string) {
    if (this.failReads) throw new Error('read failed');
    return this.data.get(key) ?? null;
  }
  async keys() {
    if (this.failReads) throw new Error('read failed');
    return [...this.data.keys()];
  }
  async set(key: string, value: string) {
    if (this.failWrites) throw new Error('write failed');
    this.data.set(key, value);
  }
  async remove(key: string) {
    this.data.delete(key);
  }
}

export const defaultKV: KV = isNative ? new PreferencesKV() : new LocalStorageKV();
