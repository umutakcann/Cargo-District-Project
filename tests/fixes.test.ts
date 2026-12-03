import { describe, expect, it, vi } from 'vitest';
import { Sim } from '../src/sim/sim';
import { estimate } from '../src/sim/contracts';
import { LOADING, SIM_SECONDS_PER_GAME_HOUR, VEHICLE_TYPES } from '../src/config/balance';
import { MemoryKV } from '../src/platform/storage';
import { SAVE_KEYS, SaveService } from '../src/services/SaveService';
import { MockAdService } from '../src/services/ads/MockAdService';

describe('teslimat tahmini', () => {
  it('kısmi son sefer: yükleme süresi miktara göre, her sefer tam kapasite sayılmaz', () => {
    const sim = Sim.newGame();
    const c = sim.state.contracts.find((x) => x.status === 'open')!;
    const cap = VEHICLE_TYPES.van.capacity;
    c.quantity = cap + 2; // 2 sefer, ikincisi kısmi
    const e = estimate(sim, c, 'van');
    expect(e.trips).toBe(2);
    const src = sim.building(c.sourceId)!;
    const dst = sim.building(c.destId)!;
    const rate = (b: typeof src) => (b.kind === 'depot' ? 2.5 : LOADING.businessRate);
    const handling = 2 * LOADING.baseTime + c.quantity / rate(src) + 2 * LOADING.baseTime + c.quantity / rate(dst);
    // seyahat süresinden bağımsız olarak, yükleme payı tam kapasite varsayımından küçük olmalı
    const naive = 2 * 2 * (LOADING.baseTime + cap / LOADING.businessRate);
    expect(handling).toBeLessThan(naive);
    expect(e.hours * SIM_SECONDS_PER_GAME_HOUR).toBeGreaterThan(handling);
  });

  it('depoda rampa sırası varsa süre aralık olarak verilir; yoksa kesin', () => {
    const sim = Sim.newGameClassic();
    const depot = sim.ownedDepots()[0];
    const c = sim.state.contracts.find((x) => x.status === 'open')!;
    const free = estimate(sim, c, 'van');
    expect(free.uncertain).toBe(false);
    expect(free.hoursMax).toBe(free.hours);
    // kaynak depo olsun, tek rampada iki rakip araç çalışsın
    c.sourceId = depot.id;
    const [v1, v2] = sim.state.vehicles;
    const other = sim.state.contracts.find((x) => x.id !== c.id)!;
    other.sourceId = depot.id;
    v1.contractId = other.id;
    v2.contractId = other.id;
    const busy = estimate(sim, c, 'van');
    expect(busy.uncertain).toBe(true);
    expect(busy.hoursMax).toBeGreaterThan(busy.hours);
  });
});

describe('yeni oyun: eski kayıt ayrı arşivde korunur', () => {
  it('yeni oyunun ardışık otomatik kayıtları eski oyunu ezmez ve geri dönülebilir', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    const old = Sim.newGame();
    old.state.cash = 123456;
    await svc.save(old);
    await svc.save(old);
    const oldJson = kv.data.get(SAVE_KEYS.main)!;

    await svc.archiveForNewGame();
    expect(kv.data.get(SAVE_KEYS.archive)).toBe(oldJson);
    expect(kv.data.has(SAVE_KEYS.main)).toBe(false);
    expect(kv.data.has(SAVE_KEYS.backup)).toBe(false);

    const fresh = Sim.newGame();
    for (let i = 0; i < 4; i++) {
      fresh.step();
      await svc.save(fresh);
    }
    expect(kv.data.get(SAVE_KEYS.archive)).toBe(oldJson); // dönen yedek arşive dokunmaz
    const loaded = await svc.load();
    expect(loaded && loaded.ok && loaded.sim.state.cash).toBe(fresh.state.cash);

    expect((await svc.archiveInfo()).exists).toBe(true);
    expect(await svc.restoreArchive()).toBe(true);
    const back = await svc.load();
    expect(back && back.ok && back.sim.state.cash).toBe(123456);
    // yeni oyun da kaybolmadı: artık arşivde
    const arch = await svc.archiveInfo();
    expect(arch.exists).toBe(true);
  });

  it('arşiv yazılamazsa ana kayıt silinmez', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    await svc.save(Sim.newGame());
    const main = kv.data.get(SAVE_KEYS.main);
    kv.failWrites = true;
    await expect(svc.archiveForNewGame()).rejects.toThrow();
    expect(kv.data.get(SAVE_KEYS.main)).toBe(main);
  });
});

describe('reklam rızası değişimi', () => {
  it('rıza geri çekilince reklam hazır görünmez; verilince tekrar hazır olur', async () => {
    const ads = new MockAdService();
    ads.presenter = { present: async () => 'completed' };
    const changed = vi.fn();
    ads.onReadyChange(changed);
    await ads.init(true);
    expect(ads.isRewardedReady()).toBe(true);
    await ads.setCanRequestAds(false);
    expect(ads.isRewardedReady()).toBe(false);
    expect((await ads.showRewarded('sponsor_bonus')).status).toBe('unavailable');
    await ads.setCanRequestAds(true);
    expect(ads.isRewardedReady()).toBe(true);
    expect(changed).toHaveBeenCalledTimes(3);
  });
});

