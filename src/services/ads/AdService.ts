export type RewardPlacement = 'sponsor_bonus' | 'refresh_offers' | 'offline_double';

export type RewardedResult =
  | { status: 'earned'; rewardId: string }
  | { status: 'dismissed' } // oyuncu ödül koşulu tamamlanmadan kapattı
  | { status: 'failed'; error: string } // gösterilemedi
  | { status: 'unavailable' }; // hazır reklam yok

export interface AdService {
  readonly kind: 'admob' | 'mock' | 'none';
  /** Rıza sonucu reklam istenebilir mi bilgisiyle başlatılır. */
  init(canRequestAds: boolean): Promise<void>;
  /** Rıza değişti (ör. Ayarlar'daki gizlilik seçenekleri): reklam istenebilirlik güncellenir. */
  setCanRequestAds(canRequestAds: boolean): Promise<void>;
  isRewardedReady(): boolean;
  isInterstitialReady(): boolean;
  /** Ödül, yalnızca SDK'nın ödül sinyalinden sonra ve tek seferlik bir rewardId ile döner. */
  showRewarded(placement: RewardPlacement): Promise<RewardedResult>;
  showInterstitial(): Promise<{ shown: boolean }>;
  onReadyChange(cb: () => void): void;
}

let seq = 0;
/** Her gösterim denemesi için benzersiz ödül kimliği. Simülasyon aynı kimliği ikinci kez kabul etmez. */
export function newRewardId(placement: RewardPlacement) {
  seq++;
  return `${placement}:${Date.now().toString(36)}:${seq}:${Math.random().toString(36).slice(2, 8)}`;
}

/** Bir gösterim girişiminin tek kez sonuçlanmasını garanti eder (yinelenen SDK geri çağrılarına karşı). */
export class Attempt {
  earned = false;
  private done = false;
  private resolveFn!: (r: RewardedResult) => void;
  readonly promise: Promise<RewardedResult>;
  constructor(readonly rewardId: string) {
    this.promise = new Promise((res) => (this.resolveFn = res));
  }
  markEarned() {
    if (!this.done) this.earned = true;
  }
  finish(fallback: RewardedResult = { status: 'dismissed' }) {
    if (this.done) return false;
    this.done = true;
    this.resolveFn(this.earned ? { status: 'earned', rewardId: this.rewardId } : fallback);
    return true;
  }
  get finished() {
    return this.done;
  }
}

/** Reklamsız hedefler (PC sürümü): hiçbir reklam hazır değildir. */
export class NoAdService implements AdService {
  readonly kind = 'none' as const;
  async init() {}
  async setCanRequestAds() {}
  isRewardedReady() { return false; }
  isInterstitialReady() { return false; }
  async showRewarded(): Promise<RewardedResult> { return { status: 'unavailable' }; }
  async showInterstitial() { return { shown: false }; }
  onReadyChange() {}
}
