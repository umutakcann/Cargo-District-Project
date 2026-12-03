import {
  AdMob, InterstitialAdPluginEvents, MaxAdContentRating, RewardAdPluginEvents, type AdOptions,
} from '@capacitor-community/admob';
import { APP_CONFIG } from '../../config/app.config';
import { platform } from '../../platform/platform';
import { Attempt, newRewardId, type AdService, type RewardPlacement, type RewardedResult } from './AdService';

/**
 * Android/iOS: Google Mobile Ads (AdMob) — @capacitor-community/admob üzerinden.
 * Geliştirmede yalnızca Google'ın test birimleri kullanılır (APP_CONFIG.ads.useTestAds).
 */
export class AdMobAdService implements AdService {
  readonly kind = 'admob' as const;
  private rewardedReady = false;
  private interstitialReady = false;
  private loadingRewarded = false;
  private loadingInterstitial = false;
  private current: Attempt | null = null;
  private interstitialDone: (() => void) | null = null;
  private listeners: (() => void)[] = [];
  private enabled = false;
  private retryMs = 15_000;

  private units() {
    const p = platform === 'ios' ? 'ios' : 'android';
    const c = APP_CONFIG.ads;
    return c.useTestAds ? c.testUnits[p] : c.productionUnits[p];
  }

  private notify() {
    this.listeners.forEach((f) => f());
  }
  onReadyChange(cb: () => void) {
    this.listeners.push(cb);
  }

  private sdkStarted: Promise<void> | null = null;

  async init(canRequestAds: boolean) {
    await this.setCanRequestAds(canRequestAds);
  }

  /**
   * Rıza durumu değişince çağrılır (ilk açılış veya Ayarlar → reklam gizlilik seçenekleri).
   * SDK yalnızca reklam istenebildiğinde başlatılır; izin geri çekilirse hazır reklamlar gösterilmez
   * ve yeni yükleme yapılmaz.
   */
  async setCanRequestAds(canRequestAds: boolean) {
    const u = this.units();
    this.enabled = canRequestAds && !!u.rewarded && !!u.interstitial;
    if (!this.enabled) {
      this.rewardedReady = false;
      this.interstitialReady = false;
      this.notify();
      return;
    }
    this.sdkStarted ??= this.startSdk();
    await this.sdkStarted;
    this.preloadRewarded();
    this.preloadInterstitial();
    this.notify();
  }

  private async startSdk() {
    await AdMob.initialize({
      initializeForTesting: APP_CONFIG.ads.useTestAds,
      tagForChildDirectedTreatment: APP_CONFIG.ads.tagForChildDirectedTreatment,
      maxAdContentRating: MaxAdContentRating.General,
    });
    await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => this.current?.markEarned());
    await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => {
      this.current?.finish();
      this.current = null;
      this.rewardedReady = false;
      this.preloadRewarded();
    });
    await AdMob.addListener(RewardAdPluginEvents.FailedToShow, (e) => {
      this.current?.finish({ status: 'failed', error: String(e?.message ?? 'show_failed') });
      this.current = null;
      this.rewardedReady = false;
      this.preloadRewarded();
    });
    await AdMob.addListener(RewardAdPluginEvents.FailedToLoad, () => {
      this.rewardedReady = false;
      this.loadingRewarded = false;
      this.notify();
      setTimeout(() => this.preloadRewarded(), this.retryMs);
    });
    await AdMob.addListener(InterstitialAdPluginEvents.Dismissed, () => {
      this.interstitialDone?.();
      this.interstitialDone = null;
      this.interstitialReady = false;
      this.preloadInterstitial();
    });
    await AdMob.addListener(InterstitialAdPluginEvents.FailedToShow, () => {
      this.interstitialDone?.();
      this.interstitialDone = null;
      this.interstitialReady = false;
      this.preloadInterstitial();
    });
    await AdMob.addListener(InterstitialAdPluginEvents.FailedToLoad, () => {
      this.interstitialReady = false;
      this.loadingInterstitial = false;
      setTimeout(() => this.preloadInterstitial(), this.retryMs * 2);
    });
  }

  private opts(id: string): AdOptions {
    return { adId: id, isTesting: APP_CONFIG.ads.useTestAds };
  }

  private async preloadRewarded() {
    const id = this.units().rewarded;
    if (!this.enabled || !id || this.loadingRewarded || this.rewardedReady) return;
    this.loadingRewarded = true;
    try {
      await AdMob.prepareRewardVideoAd(this.opts(id));
      this.rewardedReady = true;
    } catch {
      this.rewardedReady = false;
      setTimeout(() => this.preloadRewarded(), this.retryMs);
    } finally {
      this.loadingRewarded = false;
      this.notify();
    }
  }

  private async preloadInterstitial() {
    const id = this.units().interstitial;
    if (!this.enabled || !id || this.loadingInterstitial || this.interstitialReady) return;
    this.loadingInterstitial = true;
    try {
      await AdMob.prepareInterstitial(this.opts(id));
      this.interstitialReady = true;
    } catch {
      this.interstitialReady = false;
    } finally {
      this.loadingInterstitial = false;
    }
  }

  isRewardedReady() {
    return this.enabled && this.rewardedReady && !this.current;
  }
  isInterstitialReady() {
    return this.enabled && this.interstitialReady;
  }

  async showRewarded(placement: RewardPlacement): Promise<RewardedResult> {
    if (!this.isRewardedReady()) return { status: 'unavailable' };
    const attempt = new Attempt(newRewardId(placement));
    this.current = attempt;
    try {
      const item = await AdMob.showRewardVideoAd();
      // Bazı platformlarda ödül, gösterim sözünün sonucu olarak döner
      if (item && typeof item.amount === 'number' && item.amount > 0) attempt.markEarned();
    } catch (e) {
      attempt.finish({ status: 'failed', error: e instanceof Error ? e.message : 'show_failed' });
      this.current = null;
    }
    // Kapatma olayı gelmezse (uygulama arka plana atıldı vb.) güvenli zaman aşımı
    setTimeout(() => {
      if (!attempt.finished) {
        attempt.finish();
        if (this.current === attempt) this.current = null;
      }
    }, 120_000);
    return attempt.promise;
  }

  async showInterstitial() {
    if (!this.isInterstitialReady()) return { shown: false };
    const done = new Promise<void>((res) => (this.interstitialDone = res));
    try {
      await AdMob.showInterstitial();
    } catch {
      this.interstitialDone = null;
      return { shown: false };
    }
    await Promise.race([done, new Promise((r) => setTimeout(r, 90_000))]);
    return { shown: true };
  }
}
