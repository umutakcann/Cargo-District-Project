import { AdMob, AdmobConsentStatus } from '@capacitor-community/admob';
import { APP_CONFIG } from '../config/app.config';
import { isDesktopApp, isNative, platform } from '../platform/platform';

/**
 * Üç ayrı kavram, ayrı ele alınır:
 * 1) Reklam rızası (Google UMP): AB/BK/İsviçre vb. bölgelerde reklam istemeden önce gereken onay formu.
 * 2) iOS App Tracking Transparency (ATT): yalnızca uygulamalar arası izleme (IDFA) yapılacaksa gerekir.
 *    Varsayılan yapılandırmada istenmez ve IDFA kullanılmaz.
 * 3) Gizlilik bilgilendirmesi: gizlilik politikası ve ayarlardaki açıklamalar.
 * Analitik izni ayrıca tutulur (bkz. AnalyticsService).
 */
export interface ConsentState {
  canRequestAds: boolean;
  privacyOptionsRequired: boolean; // Ayarlarda "Reklam gizlilik seçenekleri" gösterilmeli mi
  status: 'not_required' | 'obtained' | 'required' | 'unknown' | 'web_mock';
  att: 'not_applicable' | 'authorized' | 'denied' | 'notDetermined' | 'restricted';
  error: string | null;
}

export class ConsentService {
  state: ConsentState = { canRequestAds: false, privacyOptionsRequired: false, status: 'unknown', att: 'not_applicable', error: null };

  async init(): Promise<ConsentState> {
    if (isDesktopApp) {
      this.state = { canRequestAds: false, privacyOptionsRequired: false, status: 'not_required', att: 'not_applicable', error: null };
      return this.state;
    }
    if (!isNative) {
      this.state = { canRequestAds: true, privacyOptionsRequired: false, status: 'web_mock', att: 'not_applicable', error: null };
      return this.state;
    }
    try {
      let info = await AdMob.requestConsentInfo({ tagForUnderAgeOfConsent: false });
      if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) info = await AdMob.showConsentForm();
      this.state = {
        canRequestAds: info.canRequestAds,
        privacyOptionsRequired: String(info.privacyOptionsRequirementStatus) === 'REQUIRED',
        status: info.status === AdmobConsentStatus.NOT_REQUIRED ? 'not_required' : info.status === AdmobConsentStatus.OBTAINED ? 'obtained' : info.status === AdmobConsentStatus.REQUIRED ? 'required' : 'unknown',
        att: 'not_applicable',
        error: null,
      };
    } catch (e) {
      // rıza bilgisi alınamazsa (çevrimdışı) reklam istenmez; oyun normal çalışır
      this.state = { ...this.state, canRequestAds: false, error: e instanceof Error ? e.message : 'consent_error' };
    }
    if (platform === 'ios' && APP_CONFIG.ads.requestTrackingAuthorization && this.state.canRequestAds) {
      try {
        const cur = await AdMob.trackingAuthorizationStatus();
        if (cur.status === 'notDetermined') await AdMob.requestTrackingAuthorization();
        this.state.att = (await AdMob.trackingAuthorizationStatus()).status;
      } catch {
        /* ATT isteği başarısız: izleme yapılmaz */
      }
    }
    return this.state;
  }

  /** Ayarlardan reklam gizlilik seçeneklerini yeniden açar (UMP gerektiriyorsa). */
  async showPrivacyOptions(): Promise<ConsentState> {
    if (!isNative) return this.state;
    try {
      await AdMob.showPrivacyOptionsForm();
      const info = await AdMob.requestConsentInfo();
      this.state = {
        ...this.state,
        canRequestAds: info.canRequestAds,
        privacyOptionsRequired: String(info.privacyOptionsRequirementStatus) === 'REQUIRED',
        status: info.status === AdmobConsentStatus.NOT_REQUIRED ? 'not_required' : info.status === AdmobConsentStatus.OBTAINED ? 'obtained' : info.status === AdmobConsentStatus.REQUIRED ? 'required' : 'unknown',
        error: null,
      };
    } catch (e) {
      this.state = { ...this.state, error: e instanceof Error ? e.message : 'consent_error' };
    }
    return this.state;
  }
}
