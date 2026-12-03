/**
 * Geçiş (interstitial) reklam sıklık politikası. Saf mantıktır: zaman ve durum
 * dışarıdan verilir, böylece testlerle doğrulanabilir.
 *
 * Bunlar test edilebilir ürün ayarlarıdır; kota değildir. Uygun doğal ara yoksa
 * reklam atlanır, sonraya biriktirilmez.
 */
export interface InterstitialConfig {
  enabled: boolean;
  minActiveBeforeFirst: number; // sn aktif oynayış (kurulum ömrü boyunca)
  minActiveGap: number; // iki geçiş reklamı arası sn aktif oynayış
  maxPerRollingHour: number;
  cooldownAfterRewarded: number; // ödüllü reklamdan sonra sn aktif oynayış
}

export const DEFAULT_INTERSTITIAL: InterstitialConfig = {
  enabled: true,
  minActiveBeforeFirst: 10 * 60,
  minActiveGap: 8 * 60,
  maxPerRollingHour: 3,
  cooldownAfterRewarded: 5 * 60,
};

export interface RewardedConfig {
  maxPerDay: number; // takvim günü başına toplam ödüllü reklam
}
export const DEFAULT_REWARDED: RewardedConfig = { maxPerDay: 12 };

/** Kalıcı politika durumu (kayıt dosyasından ayrı, cihazda tutulur). */
export interface AdPolicyState {
  activeSeconds: number;
  lastInterstitialActive: number | null;
  interstitialWallTimes: number[]; // ms
  lastRewardedActive: number | null;
  rewardedDay: string; // YYYY-MM-DD
  rewardedToday: number;
}

export const initialPolicyState = (): AdPolicyState => ({
  activeSeconds: 0,
  lastInterstitialActive: null,
  interstitialWallTimes: [],
  lastRewardedActive: null,
  rewardedDay: '',
  rewardedToday: 0,
});

/** Oyuncunun kapattığı doğal ara noktaları. Bunların dışında geçiş reklamı istenmez. */
export type InterstitialOpportunity = 'day_summary_closed' | 'goal_result_closed' | 'session_break';

export interface InterstitialContext {
  opportunity: InterstitialOpportunity;
  tutorialActive: boolean;
  hasNoAds: boolean;
  canRequestAds: boolean;
  adReady: boolean;
  /** Oyuncu şu an aktif bir işlem yapıyor mu (inşa modu, sözleşme paneli açık, araç atıyor). */
  playerBusy: boolean;
  nowMs: number;
}

export type Decision = { show: true } | { show: false; reason: string };

export function decideInterstitial(cfg: InterstitialConfig, st: AdPolicyState, ctx: InterstitialContext): Decision {
  if (!cfg.enabled) return { show: false, reason: 'disabled' };
  if (ctx.hasNoAds) return { show: false, reason: 'no_ads_entitlement' };
  if (ctx.tutorialActive) return { show: false, reason: 'tutorial' };
  if (ctx.playerBusy) return { show: false, reason: 'player_busy' };
  if (!ctx.canRequestAds) return { show: false, reason: 'consent' };
  if (st.activeSeconds < cfg.minActiveBeforeFirst) return { show: false, reason: 'early_session' };
  if (st.lastInterstitialActive !== null && st.activeSeconds - st.lastInterstitialActive < cfg.minActiveGap) return { show: false, reason: 'gap' };
  if (st.lastRewardedActive !== null && st.activeSeconds - st.lastRewardedActive < cfg.cooldownAfterRewarded) return { show: false, reason: 'after_rewarded' };
  const hourAgo = ctx.nowMs - 3600_000;
  if (st.interstitialWallTimes.filter((t) => t > hourAgo).length >= cfg.maxPerRollingHour) return { show: false, reason: 'hourly_cap' };
  if (!ctx.adReady) return { show: false, reason: 'not_ready' };
  return { show: true };
}

export function recordInterstitial(st: AdPolicyState, nowMs: number): AdPolicyState {
  const hourAgo = nowMs - 3600_000;
  return {
    ...st,
    lastInterstitialActive: st.activeSeconds,
    interstitialWallTimes: [...st.interstitialWallTimes.filter((t) => t > hourAgo), nowMs],
  };
}

function dayKey(nowMs: number) {
  const d = new Date(nowMs);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function canOfferRewarded(cfg: RewardedConfig, st: AdPolicyState, nowMs: number): boolean {
  const today = dayKey(nowMs);
  return st.rewardedDay !== today || st.rewardedToday < cfg.maxPerDay;
}

export function recordRewarded(st: AdPolicyState, nowMs: number): AdPolicyState {
  const today = dayKey(nowMs);
  return {
    ...st,
    lastRewardedActive: st.activeSeconds,
    rewardedDay: today,
    rewardedToday: st.rewardedDay === today ? st.rewardedToday + 1 : 1,
  };
}

/** Aktif oynayış: uygulama önde, reklam/menü yok, oyun çalışıyor veya oyuncu yakın zamanda etkileşti. */
export function addActive(st: AdPolicyState, seconds: number): AdPolicyState {
  return { ...st, activeSeconds: st.activeSeconds + Math.max(0, Math.min(seconds, 1)) };
}
