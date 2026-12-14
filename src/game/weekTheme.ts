import type { ProductId } from '../config/balance';
import { weekOf } from './dailyRoute';

/**
 * CANLI-1 (3.37.0) haftalık tema: takvim haftasına (pazartesi–pazar) bağlı, herkes için aynı.
 * Temanın ürünü olan yeni sözleşme tekliflerinin ödemesi ×mul. Süresi dolan ödül yok (FOMO yok):
 * tema yalnızca teklif fiyatını değiştirir, kaçırılan bir şey sonradan kazanılamaz hale gelmez.
 * Kayda yazılmaz: oyun katmanı her girişte ve oyun akarken simülasyona verir (Sim.weekBoost).
 * Günün Rotası'nda tema kapalıdır (puanlar aynı kuralla karşılaştırılsın).
 */
export interface WeekTheme { id: 'harvest' | 'kitchen' | 'market'; product: ProductId; mul: number }

export const WEEK_THEMES: readonly WeekTheme[] = [
  { id: 'harvest', product: 'raw_food', mul: 1.2 },
  { id: 'kitchen', product: 'processed_food', mul: 1.2 },
  { id: 'market', product: 'goods', mul: 1.2 },
];

/** Tarih anahtarının (YYYY-MM-DD) haftasındaki tema. */
export function weekTheme(key: string): WeekTheme {
  const w = Math.floor(weekOf(key) / 7);
  return WEEK_THEMES[((w % WEEK_THEMES.length) + WEEK_THEMES.length) % WEEK_THEMES.length];
}

/** Temanın bittiği gün (pazar) anahtarı ve kalan gün sayısı (bugün dahil). */
export function weekThemeDaysLeft(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  const n = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
  return 7 - (n - weekOf(key));
}
