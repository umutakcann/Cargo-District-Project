import type { Msg } from '../sim/types';
import { tr, type Dict } from './tr';
import { en } from './en';

export type Lang = 'tr' | 'en';
export type TKey = keyof typeof tr;
export type Params = Record<string, string | number | Msg>;

const dicts: Record<Lang, Dict> = { tr, en };
let lang: Lang = 'tr';

export function setLang(l: Lang) {
  lang = l;
  document.documentElement.lang = l;
}
export function getLang(): Lang {
  return lang;
}
export function detectLang(): Lang {
  const n = (navigator.language || 'tr').toLowerCase();
  return n.startsWith('tr') ? 'tr' : 'en';
}
export const locale = () => (lang === 'tr' ? 'tr-TR' : 'en-US');

// ------------------------------------------------------------------ biçimlendirme

/** Oyun içi para birimi (kurgusal $; 3.11'den beri her dilde — oyun global, eskiden ₺). Mağaza fiyatları bu fonksiyondan geçmez; mağazanın yerel fiyat metni gösterilir. */
export function money(n: number) {
  const r = Math.round(n);
  return `${r < 0 ? '−' : ''}$${Math.abs(r).toLocaleString(locale())}`;
}
export function signed(n: number) {
  const r = Math.round(n);
  return `${r >= 0 ? '+' : '−'}$${Math.abs(r).toLocaleString(locale())}`;
}
export function num(n: number, digits = 0) {
  return n.toLocaleString(locale(), { maximumFractionDigits: digits });
}
export function pct(n: number) {
  return `${lang === 'tr' ? '%' : ''}${Math.round(n * 100)}${lang === 'tr' ? '' : '%'}`;
}

function fmt(value: string | number | Msg, kind?: string): string {
  if (typeof value === 'object') return tm(value);
  if (typeof value === 'number') {
    if (kind === 'money') return money(value);
    if (kind === 'signed') return signed(value);
    if (kind === 'pct') return pct(value);
    return num(value, 1);
  }
  return value;
}

function interpolate(template: string, params?: Params) {
  if (!params) return template;
  return template.replace(/\{(\w+)(?::(\w+))?\}/g, (m, name: string, kind?: string) => (name in params ? fmt(params[name], kind) : m));
}

/** Statik anahtar (tip denetimli). */
export function t(key: TKey, params?: Params): string {
  const d = dicts[lang];
  return interpolate(d[key] ?? tr[key] ?? key, params);
}

/** Simülasyondan gelen dinamik mesaj. Bilinmeyen anahtar anahtarın kendisini gösterir (testlerde yakalanır). */
export function tm(m: Msg): string {
  const d = dicts[lang] as Record<string, string>;
  const template = d[m.k] ?? (tr as Record<string, string>)[m.k] ?? m.k;
  return interpolate(template, m.p);
}

export function hasKey(k: string) {
  return k in tr;
}

/** Sim-saniye cinsinden süreyi oyun saati/dakikası olarak yazar. */
export function duration(simSeconds: number) {
  const totalMin = Math.max(0, Math.round((simSeconds / 30) * 60));
  const h = Math.floor(totalMin / 60), m = totalMin % 60;
  if (h === 0) return t('time.min', { m });
  return m ? t('time.hmin', { h, m }) : t('time.h', { h });
}
export const hours = (h: number) => duration(h * 30);
export const km = (tiles: number) => `${num(tiles * 0.2, 1)} km`;
