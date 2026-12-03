import { Capacitor } from '@capacitor/core';

export type PlatformId = 'android' | 'ios' | 'web';

/** Çalışma ortamı. Native servisler yalnızca 'android' / 'ios' iken yüklenir. */
export const platform: PlatformId = (() => {
  try {
    const p = Capacitor.getPlatform();
    return p === 'android' || p === 'ios' ? p : 'web';
  } catch {
    return 'web';
  }
})();
export const isNative = platform !== 'web';
/** PC (Electron) sürümü: reklam ve mağaza yoktur; tam sürüm olarak tüm hazır içerik açıktır. */
export const isDesktopApp = import.meta.env.VITE_TARGET === 'desktop';

/** Basit cihaz sınıfı tahmini: yalnızca varsayılan kalite profilini seçmek için. */
export function deviceTier(): 'low' | 'medium' | 'high' {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 4;
  const touch = matchMedia('(pointer: coarse)').matches;
  if (cores <= 4 || mem <= 3) return 'low';
  if (touch || isNative) return 'medium';
  return 'high';
}
