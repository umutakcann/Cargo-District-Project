/**
 * Analitik olayları. Kişisel veri toplanmaz: olay adı + sayısal/kısa kategorik parametreler.
 *
 * Varsayılan durumda hiçbir uzak sağlayıcı bağlı değildir; olaylar yalnızca cihazdaki
 * bellek içi tamponda tutulur (geliştirici ekranında görünür, cihaz dışına çıkmaz).
 * Uzak bir sağlayıcı (ör. Firebase) eklenirse `AnalyticsSink` olarak bağlanır ve yalnızca
 * oyuncu ayarlardan izin verdiyse olay alır.
 */
import { PlaytestSession } from './PlaytestSession';

export type AnalyticsEvent =
  | 'tutorial_started'
  | 'house_level'
  | 'fire_event'
  | 'chapter_completed'
  | 'tutorial_completed'
  | 'first_contract_accepted'
  | 'first_delivery_completed'
  | 'vehicle_purchased'
  | 'depot_built'
  | 'construction_started'
  | 'first_road_built'
  | 'chapter_task'
  | 'line_created'
  | 'district_identity'
  | 'construction_completed'
  | 'contract_failed'
  | 'rewarded_ad_offered'
  | 'rewarded_ad_completed'
  | 'interstitial_shown'
  | 'purchase_started'
  | 'purchase_completed'
  | 'purchase_failed'
  | 'level_up'
  | 'goal_completed'
  | 'business_grew'
  | 'day_end'
  | 'store_preview'
  | 'collection_applied'
  | 'freeplay_tier'
  | 'save_error'
  | 'ad_failed'
  | 'purchase_pending'
  | 'purchase_restored'
  | 'first_building_placed'
  // 3.6 ekonomi (yalnız cihazdaki tampon; REMOTE_EVENTS'e eklenmedi)
  | 'offline_offered'
  | 'daily_started'
  | 'daily_finished'
  | 'daily_shared'
  | 'photo_mode'
  | 'order_claimed'
  | 'loan_taken'
  | 'loan_rescue';

export type Params = Record<string, string | number | boolean>;

export interface AnalyticsSink {
  name: string;
  /** true ise oyuncu izni gerektirir (cihaz dışına veri gönderen tüm sağlayıcılar). */
  remote: boolean;
  send(event: AnalyticsEvent, params: Params): void;
}

export interface LoggedEvent {
  event: AnalyticsEvent;
  params: Params;
  at: number;
}

export class AnalyticsService {
  playtest = new PlaytestSession();
  startPlaytestVisit() { this.playtest = new PlaytestSession(); }
  private sinks: AnalyticsSink[] = [];
  readonly buffer: LoggedEvent[] = [];
  consent: 'unset' | 'granted' | 'denied' = 'unset';

  addSink(s: AnalyticsSink) {
    this.sinks.push(s);
  }
  get hasRemoteSink() {
    return this.sinks.some((s) => s.remote);
  }

  track(event: AnalyticsEvent, params: Params = {}) {
    const clean = sanitize(params);
    this.buffer.push({ event, params: clean, at: Date.now() });
    if (this.buffer.length > 200) this.buffer.shift();
    for (const s of this.sinks) {
      if (s.remote && this.consent !== 'granted') continue;
      try {
        s.send(event, clean);
      } catch {
        /* sağlayıcı hatası oyunu etkilemez */
      }
    }
  }
}

export function sanitize(p: Params): Params {
  const out: Params = {};
  for (const [k, v] of Object.entries(p).slice(0, 12)) {
    if (typeof v === 'number') out[k] = Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
    else if (typeof v === 'boolean') out[k] = v;
    else out[k] = String(v).slice(0, 40);
  }
  return out;
}
