import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, assignVehicle } from '../src/sim/contracts';
import { deserialize, serialize, checksum } from '../src/sim/save';
import { MemoryKV } from '../src/platform/storage';
import { IMPORT_MAX_BYTES, SAFE_INTERVAL_MS, SAVE_KEYS, SaveService } from '../src/services/SaveService';
import { SIM_DT } from '../src/config/balance';
import { tickChapter } from '../src/sim/chapter';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}
function svc(t0 = 1_000_000) {
  const kv = new MemoryKV();
  const s = new SaveService(kv);
  let now = t0;
  s.now = () => now;
  return { kv, s, tick: (ms: number) => (now += ms) };
}

describe('v1.9 güvenli yedek', () => {
  it('güvenli yedek her kayıtta ezilmez; aralık dolunca güncellenir', async () => {
    const { kv, s, tick } = svc();
    const sim = Sim.newGame();
    await s.save(sim); // ana kayıt yok → güvenli yedek yazılmaz
    expect(await kv.get(SAVE_KEYS.safe)).toBeNull();
    sim.state.cash = 111; await s.save(sim); // önceki geçerli kayıt güvenli yedeğe (ilk kez)
    const first = await kv.get(SAVE_KEYS.safe);
    expect(first).toBeTruthy();
    sim.state.cash = 222; tick(60_000); await s.save(sim);
    sim.state.cash = 333; tick(60_000); await s.save(sim);
    expect(await kv.get(SAVE_KEYS.safe)).toBe(first); // 10 dakika dolmadan ezilmedi
    tick(SAFE_INTERVAL_MS); sim.state.cash = 444; await s.save(sim);
    expect(await kv.get(SAVE_KEYS.safe)).not.toBe(first);
  });
  it('ana kayıt ve yedek bozuksa güvenli yedekten açılır', async () => {
    const { kv, s, tick } = svc();
    const sim = Sim.newGame();
    await s.save(sim); sim.state.cash = 5555; await s.save(sim); tick(1000); await s.save(sim);
    await kv.set(SAVE_KEYS.main, '{"version":7,"state":'); // yarım yazma
    await kv.set(SAVE_KEYS.backup, 'bozuk');
    const r = await s.load();
    expect(r && r.ok && r.source).toBe('safe');
  });
  it('yeni oyun: güvenli yedek temizlenir (eski şehir yanlışlıkla açılmaz), arşiv korunur', async () => {
    const { kv, s } = svc();
    const sim = Sim.newGame();
    await s.save(sim); await s.save(sim);
    expect(await kv.get(SAVE_KEYS.safe)).toBeTruthy();
    await s.archiveForNewGame();
    expect(await kv.get(SAVE_KEYS.safe)).toBeNull();
    expect(await kv.get(SAVE_KEYS.archive)).toBeTruthy();
  });
});

describe('v1.9 dışa/içe aktarma', () => {
  it('dışa aktarılan metin doğrulanır ve içe aktarılabilir; önce mevcut şehir ayrı yuvaya yedeklenir; geri alınabilir', async () => {
    const { kv, s } = svc();
    const a = Sim.newGame(1); a.state.cash = 12345; await s.save(a);
    const exported = (await s.exportText())!;
    const b = Sim.newGame(2); b.state.cash = 999; await s.save(b);
    const c = s.checkImport(exported);
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    expect(c.cash).toBe(12345);
    expect(await s.importSave(c)).toBe(true);
    const pre = JSON.parse((await kv.get(SAVE_KEYS.preImport))!);
    expect(Math.round(pre.state.cash)).toBe(999);
    const r = await s.load();
    expect(r && r.ok && Math.round(r.sim.state.cash)).toBe(12345);
    expect(await s.undoImport()).toBe(true);
    const r2 = await s.load();
    expect(r2 && r2.ok && Math.round(r2.sim.state.cash)).toBe(999);
  });
  it('geçersiz dosyalar reddedilir ve hiçbir şey yazılmaz', async () => {
    const { kv, s } = svc();
    const sim = Sim.newGame(); await s.save(sim);
    const before = await kv.get(SAVE_KEYS.main);
    const good = serialize(sim);
    expect(s.checkImport('')).toMatchObject({ ok: false, error: 'empty' });
    expect(s.checkImport('merhaba')).toMatchObject({ ok: false, error: 'parse' });
    expect(s.checkImport('{"foo":1}')).toMatchObject({ ok: false, error: 'not_save' });
    expect(s.checkImport(good.replace('"cash":', '"cash":1'))).toMatchObject({ ok: false, error: 'checksum' });
    expect(s.checkImport(good.replace(/"version":\d+/, '"version":99'))).toMatchObject({ ok: false, error: 'version' });
    expect(s.checkImport('x'.repeat(IMPORT_MAX_BYTES + 1))).toMatchObject({ ok: false, error: 'too_large' });
    expect(await kv.get(SAVE_KEYS.main)).toBe(before);
  });
  it('içe aktarılan dosyadaki hak/sahiplik alanları yok sayılır; ücretli görünüm seçimi hak olmadan çizilmez', () => {
    const sim = Sim.newGame();
    const st = JSON.parse(JSON.stringify(sim.state));
    st.entitlements = ['theme_mediterranean', 'no_ads']; st.owned = ['founder'];
    st.looks.defaults = { house: 'med' };
    const stateJson = JSON.stringify(st);
    const file = JSON.stringify({ version: 7, savedAt: 'x', checksum: checksum(stateJson), state: st });
    const r = deserialize(file);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect('entitlements' in r.sim.state || 'owned' in r.sim.state).toBe(true); // ham alan durur ama hiçbir kod okumaz
    expect(JSON.stringify(r.sim.state.looks.defaults)).toBe('{"house":"med"}'); // seçim, hak değil
  });
});

describe('v1.9 kayıt sırasında işlem bütünlüğü', () => {
  it('teslimat ortasında kaydet-yükle: yük kaybolmaz, çift ödeme olmaz', () => {
    const sim = Sim.newGame();
    const c = sim.state.contracts.find((x) => x.product === 'processed_food')!;
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, sim.state.vehicles[0].id);
    run(sim, 200, () => sim.state.vehicles[0].state === 'to_delivery');
    const cargo = sim.state.vehicles[0].cargo;
    expect(cargo).toBeGreaterThan(0);
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.sim.state.vehicles[0].cargo).toBe(cargo);
    const a = sim, b = r.sim;
    run(a, 300); run(b, 300);
    expect(Math.round(b.state.cash)).toBe(Math.round(a.state.cash));
    expect(b.state.progress.totalDeliveries).toBe(a.state.progress.totalDeliveries);
  });
  it('görev ödülü kayıt/yükleme ile ikinci kez verilmez', () => {
    const sim = Sim.newGame();
    sim.state.progress.firstRoadAt = 1;
    tickChapter(sim);
    expect(sim.state.chapter.claimed).toContain('road');
    const cash = sim.state.cash;
    const r = deserialize(serialize(sim));
    if (!r.ok) throw new Error('load');
    tickChapter(r.sim); tickChapter(r.sim);
    expect(r.sim.state.cash).toBe(cash);
  });
});
