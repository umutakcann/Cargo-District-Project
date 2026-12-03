// 3.11 her nesne ayrı ve dokunulabilir: oyuncunun şehrin kendi dekorunda yaptığı görünüm düzenlemeleri.
// Yalnız görüntüdür (simülasyon, yol ve bina yerleşimi etkilenmez). Unity'de CityEdits ile aynı biçim ve anahtarlar:
// "d:<map.decor sırası>" dekor, "g:<kare>" zeytinlik ağacı (yalnız Unity'de çizilir).
import type { Sim } from './sim';

export const CITY_EDIT_STYLES = 6;
export interface CityEdits { removed: string[]; style: Record<string, number> }

const KEY = /^[dg]:\d{1,6}$/;

export function cityEdits(sim: Sim): CityEdits {
  const s = sim.state as typeof sim.state & { cityEdits?: CityEdits };
  if (!s.cityEdits) s.cityEdits = { removed: [], style: {} };
  return s.cityEdits;
}

export function styleOf(e: CityEdits | undefined, key: string) { return e?.style[key] ?? 0; }
export function isEdited(e: CityEdits | undefined, key: string) { return !!e && (e.removed.includes(key) || styleOf(e, key) !== 0); }

export function restyle(sim: Sim, key: string): number {
  if (!KEY.test(key)) return 0;
  const e = cityEdits(sim);
  const s = (styleOf(e, key) + 1) % CITY_EDIT_STYLES;
  if (s === 0) delete e.style[key]; else e.style[key] = s;
  return s;
}
export function removeObject(sim: Sim, key: string) { if (!KEY.test(key)) return; const e = cityEdits(sim); if (!e.removed.includes(key)) e.removed.push(key); }
export function restoreObject(sim: Sim, key: string) { const e = cityEdits(sim); e.removed = e.removed.filter((k) => k !== key); delete e.style[key]; }

export function sanitizeCityEdits(x: unknown): CityEdits | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const r = x as Partial<CityEdits>;
  const removed = Array.isArray(r.removed) ? [...new Set(r.removed.filter((k): k is string => typeof k === 'string' && KEY.test(k)))].slice(0, 20000) : [];
  const style: Record<string, number> = {};
  if (r.style && typeof r.style === 'object') for (const [k, v] of Object.entries(r.style)) if (KEY.test(k) && Number.isInteger(v) && (v as number) > 0 && (v as number) < CITY_EDIT_STYLES) style[k] = v as number;
  if (!removed.length && !Object.keys(style).length) return undefined;
  return { removed, style };
}
