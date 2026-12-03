import { APP_CONFIG } from '../config/app.config';
import { BUILD_PROFILE, IS_PROD } from '../config/buildProfile';
import { CrashReporter } from './CrashReporter';
import { HttpAnalyticsSink } from './HttpAnalyticsSink';
declare const __APP_VERSION__: string;
import { isDesktopApp, isNative, platform } from '../platform/platform';
import { defaultKV, type KV } from '../platform/storage';
import { AdMobAdService } from './ads/AdMobAdService';
import { NoAdService, type AdService } from './ads/AdService';
import { MockAdService } from './ads/MockAdService';
import { AnalyticsService } from './AnalyticsService';
import { ConsentService } from './ConsentService';
import { EntitlementService } from './EntitlementService';
import { DesktopEditionService, MockPurchaseService, UnavailablePurchaseService } from './purchases/MockPurchaseService';
import type { PurchaseService } from './purchases/PurchaseService';
import { RevenueCatPurchaseService } from './purchases/RevenueCatPurchaseService';
import { SaveService } from './SaveService';
import { SlotStore } from './SlotStore';
import { SettingsService } from './SettingsService';

export interface Services {
  kv: KV;
  save: SaveService;
  /** 3.2 çok yuvalı kayıt (oyun bunu kullanır; SaveService içe aktarma doğrulaması ve eski kayıt okuması için kalır) */
  slots: SlotStore;
  settings: SettingsService;
  ads: AdService;
  purchases: PurchaseService;
  entitlements: EntitlementService;
  consent: ConsentService;
  analytics: AnalyticsService;
  crash: CrashReporter;
}

/**
 * Platforma göre servis seçimi. Tarayıcıda sahte (mock) reklam ve mağaza kullanılır ve
 * arayüzde açıkça öyle etiketlenir; Android/iOS'ta gerçek SDK'lar yüklenir.
 */
export function createServices(kv: KV = defaultKV): Services {
  let purchases: PurchaseService;
  if (isDesktopApp) purchases = new DesktopEditionService();
  // prod profilinde test mağazası derlemeye bağlanmaz: tarayıcıda bile 'mağaza kullanılamıyor' gösterilir
  else if (!isNative) purchases = IS_PROD ? new UnavailablePurchaseService() : new MockPurchaseService(kv);
  else {
    const key = platform === 'ios' ? APP_CONFIG.purchases.revenueCatPublicKey.ios : APP_CONFIG.purchases.revenueCatPublicKey.android;
    purchases = key ? new RevenueCatPurchaseService() : new UnavailablePurchaseService();
  }
  // prod: gerçek birim kimliği yoksa test reklamına DÜŞMEZ; reklam kapalı kalır (release:check bunu derlemeden önce yakalar)
  const prodUnitsMissing = IS_PROD && (APP_CONFIG.ads.useTestAds || !(platform === 'ios' ? APP_CONFIG.ads.productionUnits.ios.rewarded : APP_CONFIG.ads.productionUnits.android.rewarded));
  // isteğe bağlı uzak analitik: yalnızca uç nokta tanımlıysa ve oyuncu izin verdiyse (AnalyticsService kuralı)
  const analytics = new AnalyticsService();
  const endpoint = import.meta.env.VITE_ANALYTICS_ENDPOINT as string | undefined;
  if (endpoint && /^https:\/\//.test(endpoint)) analytics.addSink(new HttpAnalyticsSink(endpoint, { version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0', platform: isDesktopApp ? 'desktop' : platform }));
  const ads: AdService = isDesktopApp || prodUnitsMissing ? new NoAdService() : isNative ? new AdMobAdService() : IS_PROD ? new NoAdService() : new MockAdService();
  return {
    kv,
    save: new SaveService(kv),
    slots: new SlotStore(kv),
    settings: new SettingsService(kv),
    ads,
    purchases,
    entitlements: new EntitlementService(kv, purchases),
    consent: new ConsentService(),
    analytics,
    crash: new CrashReporter(import.meta.env.VITE_CRASH_DSN as string | undefined, { version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0', profile: BUILD_PROFILE, platform: isDesktopApp ? 'desktop' : platform, lang: typeof navigator !== 'undefined' ? navigator.language.slice(0, 2) : 'xx' }),
  };
}
