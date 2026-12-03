import { describe, expect, it } from 'vitest';
import {
  DEFAULT_INTERSTITIAL, DEFAULT_REWARDED, addActive, canOfferRewarded, decideInterstitial, initialPolicyState, recordInterstitial,
  recordRewarded, type AdPolicyState, type InterstitialContext,
} from '../src/services/ads/AdPolicy';
import { Attempt } from '../src/services/ads/AdService';
import { MockAdService } from '../src/services/ads/MockAdService';
import { Sim } from '../src/sim/sim';
import { acceptContract, assignVehicle, claimSponsorBonus } from '../src/sim/contracts';
import { SIM_DT } from '../src/config/balance';

const base = (over: Partial<InterstitialContext> = {}): InterstitialContext => ({
  opportunity: 'day_summary_closed', tutorialActive: false, hasNoAds: false, canRequestAds: true, adReady: true, playerBusy: false,
  nowMs: 10_000_000, ...over,
});
const active = (sec: number, st = initialPolicyState()): AdPolicyState => {
  let s = st;
  for (let i = 0; i < sec; i++) s = addActive(s, 1);
  return s;
};

describe('geçiş reklamı sıklık politikası', () => {
  it('ilk 10 dakikalık aktif oynayışta gösterilmez', () => {
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, active(599), base())).toMatchObject({ show: false, reason: 'early_session' });
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, active(600), base()).show).toBe(true);
  });

  it('öğretici, reklamsız hak, meşgul oyuncu, rıza ve hazır olmama engeller', () => {
    const st = active(900);
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ tutorialActive: true }))).toMatchObject({ reason: 'tutorial' });
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ hasNoAds: true }))).toMatchObject({ reason: 'no_ads_entitlement' });
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ playerBusy: true }))).toMatchObject({ reason: 'player_busy' });
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ canRequestAds: false }))).toMatchObject({ reason: 'consent' });
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ adReady: false }))).toMatchObject({ reason: 'not_ready' });
  });

  it('iki reklam arasında en az 8 dakika aktif oynayış', () => {
    let st = recordInterstitial(active(700), 10_000_000);
    st = active(479, st);
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ nowMs: 20_000_000 }))).toMatchObject({ reason: 'gap' });
    st = active(1, st);
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ nowMs: 20_000_000 })).show).toBe(true);
  });

  it('kayan bir saatte en fazla 3 reklam', () => {
    let st = active(700);
    const t0 = 50_000_000;
    for (let i = 0; i < 3; i++) {
      st = recordInterstitial(st, t0 + i * 60_000);
      st = active(480, st);
    }
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ nowMs: t0 + 10 * 60_000 }))).toMatchObject({ reason: 'hourly_cap' });
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base({ nowMs: t0 + 61 * 60_000 })).show).toBe(true);
  });

  it('ödüllü reklamdan sonra 5 dakika geçiş reklamı yok', () => {
    let st = recordRewarded(active(900), 1);
    st = active(299, st);
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base())).toMatchObject({ reason: 'after_rewarded' });
    st = active(1, st);
    expect(decideInterstitial(DEFAULT_INTERSTITIAL, st, base()).show).toBe(true);
  });

  it('aktif süre sayacı tek seferde 1 saniyeden fazla artmaz (arka plan dönüşünde sıçrama yok)', () => {
    expect(addActive(initialPolicyState(), 3600).activeSeconds).toBe(1);
  });

  it('ödüllü reklam günlük sınırı', () => {
    let st = initialPolicyState();
    const now = new Date(2026, 9, 8, 12).getTime();
    for (let i = 0; i < DEFAULT_REWARDED.maxPerDay; i++) st = recordRewarded(st, now);
    expect(canOfferRewarded(DEFAULT_REWARDED, st, now)).toBe(false);
    expect(canOfferRewarded(DEFAULT_REWARDED, st, now + 24 * 3600_000)).toBe(true);
  });
});

describe('ödüllü reklam girişimi (yinelenen geri çağrılar)', () => {
  it('Attempt yalnızca bir kez sonuçlanır; kapanıştan sonra gelen ödül sayılmaz', async () => {
    const a = new Attempt('x');
    a.markEarned();
    a.markEarned();
    expect(a.finish()).toBe(true);
    expect(a.finish()).toBe(false);
    expect(await a.promise).toEqual({ status: 'earned', rewardId: 'x' });
    const b = new Attempt('y');
    b.finish();
    b.markEarned();
    expect(await b.promise).toEqual({ status: 'dismissed' });
  });

  function presenter(outcome: 'completed' | 'closed_early') {
    return { present: async () => outcome };
  }

  it('sahte reklam: tamamlandı / erken kapatıldı / reklam yok / gösterilemedi', async () => {
    const ads = new MockAdService();
    await ads.init(true);
    ads.presenter = presenter('completed');
    const r1 = await ads.showRewarded('sponsor_bonus');
    expect(r1.status).toBe('earned');
    ads.presenter = presenter('closed_early');
    expect((await ads.showRewarded('sponsor_bonus')).status).toBe('dismissed');
    ads.setScenario('no_fill');
    expect(ads.isRewardedReady()).toBe(false);
    expect((await ads.showRewarded('sponsor_bonus')).status).toBe('unavailable');
    ads.setScenario('fail_show');
    expect((await ads.showRewarded('sponsor_bonus')).status).toBe('failed');
  });

  it('rıza yoksa reklam hazır sayılmaz', async () => {
    const ads = new MockAdService();
    ads.presenter = presenter('completed');
    await ads.init(false);
    expect(ads.isRewardedReady()).toBe(false);
  });

  it('yinelenen ödül olayı tek ödül üretir (uçtan uca, simülasyonla)', async () => {
    const sim = Sim.newGame();
    const c = sim.state.contracts.find((x) => x.product === 'raw_food')!;
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, sim.state.vehicles[0].id);
    for (let i = 0; i < 3000 && c.status !== 'completed'; i++) sim.step(SIM_DT);
    const ads = new MockAdService();
    await ads.init(true);
    ads.presenter = presenter('completed');
    ads.setScenario('duplicate_callback');
    let dupId = '';
    ads.onDuplicate = (id) => (dupId = id);
    const cash = sim.state.cash;
    const r = await ads.showRewarded('sponsor_bonus');
    expect(r.status).toBe('earned');
    if (r.status !== 'earned') return;
    expect(claimSponsorBonus(sim, c.id, r.rewardId).ok).toBe(true);
    // SDK aynı ödülü ikinci kez bildirse (veya uygulama dönüşünde tekrar işlense) bile:
    expect(claimSponsorBonus(sim, c.id, dupId).ok).toBe(false);
    expect(sim.state.cash - cash).toBe(sim.state.today.byCategory.sponsor);
  });
});
