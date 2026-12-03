import type { AnalyticsEvent, AnalyticsSink, Params } from './AnalyticsService';

/**
 * v1.9 İsteğe bağlı uzak analitik: VITE_ANALYTICS_ENDPOINT tanımlıysa, yalnızca İZİN VERİLDİĞİNDE (AnalyticsService
 * remote sink kuralı) ve yalnızca izinli olay listesindeki olaylar, toplu olarak JSON POST edilir.
 * Gönderilen: olay adı, temizlenmiş kısa parametreler (AnalyticsService.sanitize), uygulama sürümü, platform, oturum
 * kimliği (açılışta rastgele), zaman. Kullanıcı/cihaz/reklam kimliği, kayıt ve ödeme bilgisi GÖNDERİLMEZ.
 */
export const REMOTE_EVENTS: AnalyticsEvent[] = [
  'tutorial_started', 'tutorial_completed', 'first_road_built', 'first_building_placed', 'first_delivery_completed',
  'chapter_completed', 'save_error', 'rewarded_ad_offered', 'rewarded_ad_completed', 'ad_failed', 'interstitial_shown',
  'purchase_started', 'purchase_completed', 'purchase_failed', 'purchase_pending', 'purchase_restored',
];

export class HttpAnalyticsSink implements AnalyticsSink {
  name = 'http';
  remote = true;
  private queue: { e: string; p: Params; t: number }[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  readonly session = Math.random().toString(16).slice(2, 14);
  constructor(private endpoint: string, private ctx: { version: string; platform: string }, private fetcher: typeof fetch | null = typeof fetch === 'function' ? fetch.bind(globalThis) : null) {}
  send(event: AnalyticsEvent, params: Params) {
    if (!REMOTE_EVENTS.includes(event) || !this.fetcher) return;
    this.queue.push({ e: event, p: params, t: Date.now() });
    if (this.queue.length >= 20) this.flush();
    else if (!this.timer) this.timer = setTimeout(() => this.flush(), 15_000);
  }
  flush() {
    if (this.timer) { clearTimeout(this.timer); this.timer = null; }
    if (!this.queue.length || !this.fetcher) return;
    const events = this.queue.splice(0, this.queue.length);
    void this.fetcher(this.endpoint, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ v: this.ctx.version, platform: this.ctx.platform, session: this.session, events }) }).catch(() => undefined);
  }
}
