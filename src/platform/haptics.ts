import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { isNative } from './platform';

export type HapticKind = 'light' | 'medium' | 'success' | 'warning' | 'error';

/** İsteğe bağlı titreşim. Yalnızca anlamlı olaylarda kullanılır (teslimat, satın alma, hata). */
export function haptic(kind: HapticKind, enabled: boolean) {
  if (!enabled) return;
  try {
    if (isNative) {
      if (kind === 'light') void Haptics.impact({ style: ImpactStyle.Light });
      else if (kind === 'medium') void Haptics.impact({ style: ImpactStyle.Medium });
      else void Haptics.notification({ type: kind === 'success' ? NotificationType.Success : kind === 'warning' ? NotificationType.Warning : NotificationType.Error });
    } else if ('vibrate' in navigator) {
      navigator.vibrate(kind === 'light' ? 8 : kind === 'medium' ? 15 : 25);
    }
  } catch {
    /* titreşim desteklenmiyor */
  }
}
