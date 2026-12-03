import { Attempt, newRewardId, type AdService, type RewardPlacement, type RewardedResult } from './AdService';

/**
 * TARAYICI DEMOSU İÇİN SAHTE REKLAM SERVİSİ.
 * Gerçek reklam ağına bağlanmaz, gelir üretmez. Arayüzde açıkça "test reklamı (simülasyon)" olarak gösterilir.
 * Geliştirici senaryoları: reklam yok, yüklenemedi, erken kapatma, yinelenen geri çağrı.
 */
export type MockAdScenario = 'normal' | 'no_fill' | 'fail_show' | 'duplicate_callback';

export interface MockAdPresenter {
  /** Tam ekran sahte reklamı gösterir; oyuncu sayaç bitince "ödülü al" ya da erken "kapat" der. */
  present(kind: 'rewarded' | 'interstitial', seconds: number): Promise<'completed' | 'closed_early'>;
}

export class MockAdService implements AdService {
  readonly kind = 'mock' as const;
  scenario: MockAdScenario = 'normal';
  presenter: MockAdPresenter | null = null;
  private listeners: (() => void)[] = [];
  private canRequest = false;
  /** Yinelenen geri çağrı senaryosunda testlerin ödül olaylarını sayabilmesi için. */
  onDuplicate: ((rewardId: string) => void) | null = null;

  async init(canRequestAds: boolean) {
    await this.setCanRequestAds(canRequestAds);
  }
  async setCanRequestAds(canRequestAds: boolean) {
    this.canRequest = canRequestAds;
    this.listeners.forEach((f) => f());
  }
  isRewardedReady() {
    return this.canRequest && this.scenario !== 'no_fill' && !!this.presenter;
  }
  isInterstitialReady() {
    return this.isRewardedReady();
  }
  onReadyChange(cb: () => void) {
    this.listeners.push(cb);
  }
  setScenario(s: MockAdScenario) {
    this.scenario = s;
    this.listeners.forEach((f) => f());
  }

  async showRewarded(placement: RewardPlacement): Promise<RewardedResult> {
    if (!this.isRewardedReady()) return { status: 'unavailable' };
    if (this.scenario === 'fail_show') return { status: 'failed', error: 'mock_fail_show' };
    const attempt = new Attempt(newRewardId(placement));
    const outcome = await this.presenter!.present('rewarded', 5);
    if (outcome === 'completed') {
      attempt.markEarned();
      if (this.scenario === 'duplicate_callback') {
        attempt.markEarned(); // aynı olay ikinci kez gelir: Attempt bunu yok sayar
        this.onDuplicate?.(attempt.rewardId);
      }
    }
    attempt.finish();
    if (this.scenario === 'duplicate_callback') attempt.finish(); // ikinci kapanış etkisiz
    return attempt.promise;
  }

  async showInterstitial() {
    if (!this.isInterstitialReady() || this.scenario === 'fail_show') return { shown: false };
    await this.presenter!.present('interstitial', 3);
    return { shown: true };
  }
}
