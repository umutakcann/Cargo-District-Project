import { isNative } from './platform';

/**
 * Kullanılabilir görünüm alanının tek doğruluk kaynağı.
 *
 * Neden: telefon tarayıcılarında ekran döndürüldükten hemen sonra `innerWidth/innerHeight`
 * bir süre eski değeri döndürebilir; araç çubukları açılıp kapanınca yükseklik değişir;
 * CSS `orientation` medya sorgusu ile JS ölçümü farklı anlarda güncellenebilir.
 * Bu yüzden yön, fiziksel ekrandan değil o an görünen alanın en/boy oranından hesaplanır ve
 * her olaydan sonra birkaç kez (hemen, 2 kare sonra, 250 ms ve 700 ms sonra) yeniden ölçülür.
 * Ekran yönü kilidi veya tam ekran hiçbir zaman beklenmez.
 */
export interface ViewportInfo {
  w: number;
  h: number;
  orientation: 'portrait' | 'landscape';
  /** Dokunmatik ve kısa kenarı telefon boyutunda: dikey yönlendirme önerisi yalnızca bunlarda */
  phone: boolean;
  /** Son ölçümün nedeni (teşhis paneli için) */
  reason: string;
  /** Kaç kez ölçüldü (teşhis) */
  count: number;
}

type Listener = (v: ViewportInfo) => void;

function coarse() {
  try {
    return matchMedia('(pointer: coarse)').matches;
  } catch {
    return false;
  }
}

export class ViewportMonitor {
  info: ViewportInfo = { w: 0, h: 0, orientation: 'landscape', phone: false, reason: 'init', count: 0 };
  private listeners = new Set<Listener>();
  private timers: number[] = [];
  private bound = false;
  private cleanup: (() => void)[] = [];

  measure(reason = 'measure'): ViewportInfo {
    const vv = window.visualViewport;
    // Yakınlaştırma kapalıyken visualViewport görünen alanı verir; yoksa innerWidth/Height
    let w = Math.round(vv && vv.scale <= 1.01 ? vv.width : window.innerWidth);
    let h = Math.round(vv && vv.scale <= 1.01 ? vv.height : window.innerHeight);
    if (!(w > 0) || !(h > 0)) {
      w = document.documentElement.clientWidth || window.innerWidth || 1;
      h = document.documentElement.clientHeight || window.innerHeight || 1;
    }
    const orientation = w >= h ? 'landscape' : 'portrait';
    const phone = !isNative && coarse() && Math.min(w, h) <= 600;
    const prev = this.info;
    const next: ViewportInfo = { w, h, orientation, phone, reason, count: prev.count + 1 };
    this.info = next;
    document.documentElement.style.setProperty('--app-h', `${h}px`);
    document.documentElement.style.setProperty('--app-w', `${w}px`);
    document.documentElement.dataset.orientation = orientation;
    if (prev.w !== w || prev.h !== h || prev.orientation !== orientation || prev.phone !== phone) {
      this.listeners.forEach((f) => f(next));
    }
    return next;
  }

  /** Olaydan sonra gecikmeli yeniden ölçümler (iOS döndürmede geç güncellenen boyutlar için). */
  private settle(reason: string) {
    this.measure(reason);
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    requestAnimationFrame(() => requestAnimationFrame(() => this.measure(`${reason}+2f`)));
    this.timers.push(window.setTimeout(() => this.measure(`${reason}+250ms`), 250));
    this.timers.push(window.setTimeout(() => this.measure(`${reason}+700ms`), 700));
  }

  subscribe(fn: Listener): () => void {
    this.bind();
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
      if (this.listeners.size === 0) this.unbind();
    };
  }

  private bind() {
    if (this.bound) return;
    this.bound = true;
    const on = (target: EventTarget | undefined | null, ev: string, reason: string) => {
      if (!target) return;
      const f = () => this.settle(reason);
      target.addEventListener(ev, f);
      this.cleanup.push(() => target.removeEventListener(ev, f));
    };
    on(window, 'resize', 'resize');
    on(window, 'orientationchange', 'orientationchange');
    on(window, 'pageshow', 'pageshow');
    on(window.visualViewport, 'resize', 'vv-resize');
    on(screen.orientation as unknown as EventTarget | undefined, 'change', 'screen-orientation');
    on(document, 'visibilitychange', 'visibility');
    this.measure('bind');
  }

  private unbind() {
    this.cleanup.forEach((f) => f());
    this.cleanup = [];
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    this.bound = false;
  }
}

export const viewport = new ViewportMonitor();
