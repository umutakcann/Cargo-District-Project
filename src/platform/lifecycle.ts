import { App } from '@capacitor/app';
import { isNative } from './platform';

export interface LifecycleHandlers {
  /** Uygulama arka plana gitti / ekran kilitlendi: kaydet, durdur. */
  onBackground: () => void;
  /** Uygulama öne geldi. */
  onForeground: () => void;
  /** Android geri tuşu. true dönerse olay tüketildi; false ise uygulama simge durumuna küçültülür. */
  onBack: () => boolean;
}

/**
 * Yaşam döngüsü. Kapanış olayına güvenilmez: işletim sistemi arka plandaki uygulamayı
 * uyarı vermeden sonlandırabilir; bu yüzden kayıt arka plana geçişte ve periyodik yapılır.
 */
export function bindLifecycle(h: LifecycleHandlers): () => void {
  let hidden = document.visibilityState === 'hidden';
  const vis = () => {
    const nowHidden = document.visibilityState === 'hidden';
    if (nowHidden === hidden) return;
    hidden = nowHidden;
    if (hidden) h.onBackground();
    else h.onForeground();
  };
  const pagehide = () => {
    if (!hidden) {
      hidden = true;
      h.onBackground();
    }
  };
  // Geri/ileri önbelleğinden (bfcache) dönüşte visibilitychange gelmeyebilir: döngü durmuş kalmasın
  const pageshow = (e: PageTransitionEvent) => {
    if (hidden && document.visibilityState === 'visible') {
      hidden = false;
      h.onForeground();
    } else if (e.persisted && !hidden) h.onForeground();
  };
  document.addEventListener('visibilitychange', vis);
  window.addEventListener('pagehide', pagehide);
  window.addEventListener('pageshow', pageshow);
  const handles: Promise<{ remove: () => Promise<void> }>[] = [];
  if (isNative) {
    handles.push(App.addListener('pause', () => { if (!hidden) { hidden = true; h.onBackground(); } }));
    handles.push(App.addListener('resume', () => { if (hidden) { hidden = false; h.onForeground(); } }));
    handles.push(App.addListener('backButton', () => {
      if (!h.onBack()) void App.minimizeApp();
    }));
  }
  return () => {
    document.removeEventListener('visibilitychange', vis);
    window.removeEventListener('pagehide', pagehide);
    window.removeEventListener('pageshow', pageshow);
    handles.forEach((p) => p.then((x) => x.remove()));
  };
}
