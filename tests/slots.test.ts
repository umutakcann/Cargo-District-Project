import { describe, it, expect } from 'vitest';
import { MemoryKV } from '../src/platform/storage';
import { SlotStore, SLOT_INDEX, slotKey, BACKUP_SPACING_MS, SlotWriteError, MAX_SLOTS } from '../src/services/SlotStore';
import { SAVE_KEYS, SaveService } from '../src/services/SaveService';
import { Sim } from '../src/sim/sim';
import { serialize } from '../src/sim/save';
import { acceptContract, assignVehicle } from '../src/sim/contracts';
import { SIM_DT } from '../src/config/balance';

const mk = () => { const kv = new MemoryKV(); const s = new SlotStore(kv); let t = 1_000_000; s.now = () => t; return { kv, s, tick: (ms: number) => (t += ms) }; };
const city = (seed: number, cash: number) => { const sim = Sim.newGame(seed); sim.state.cash = cash; return sim; };

describe('3.2 yuvalı kayıt', () => {
  it('boş depo: empty; okunamayan depo: unreadable (yeni oyun gerekçesi değil)', async () => {
    const { kv, s } = mk();
    expect((await s.list()).status).toBe('empty');
    await s.save(city(1, 5000), s.newMeta('A'), 'manual');
    kv.failReads = true;
    const r = await s.list();
    expect(r.status).toBe('unreadable');
    kv.failReads = false;
    expect((await s.list()).status).toBe('ok');
  });

  it('iki şehir birbirine karışmaz; yeni şehir eski yuvaya dokunmaz; silme yalnız kendi yuvasını siler', async () => {
    const { kv, s } = mk();
    const a = await s.save(city(1, 111111), s.newMeta('A'), 'manual');
    const b = await s.save(city(2, 222222), s.newMeta('B'), 'manual');
    const c = await s.save(city(3, 333333), s.newMeta('C'), 'manual');
    const la = await s.load(a.id), lb = await s.load(b.id);
    expect(la.ok && la.sim.state.cash).toBe(111111);
    expect(lb.ok && lb.sim.state.cash).toBe(222222);
    const before = new Map([...kv.data].filter(([k]) => k.includes(a.id) || k.includes(c.id)));
    await s.remove(b.id);
    expect((await s.list()).slots.map((x) => x.name).sort()).toEqual(['A', 'C']);
    for (const [k, v] of before) expect(kv.data.get(k)).toBe(v);
    expect([...kv.data.keys()].some((k) => k.includes(b.id))).toBe(false);
  });

  it('meta: ad, şema, sürüm, zamanlar, oyun süresi, nüfus ve seviye gerçek veriden', async () => {
    const { s } = mk();
    const sim = city(1, 9000);
    const m = await s.save(sim, { ...s.newMeta('Kıyı'), playMs: 123000 }, 'auto');
    expect(m).toMatchObject({ name: 'Kıyı', playMs: 123000, population: sim.population(), level: sim.state.progress.level, day: sim.state.day, kind: 'auto' });
    expect(m.schema).toBeGreaterThan(0);
    expect(m.savedAt).toMatch(/T/);
  });

  it('yedek döngüsü: .1 her zaman önceki kayıt; .2/.3 aralıklı; bozuk güncel kayıtta yedekten açılır', async () => {
    const { kv, s, tick } = mk();
    const meta = s.newMeta('A');
    const sim = city(1, 100);
    await s.save(sim, meta, 'auto');
    for (const cash of [200, 300, 400]) { tick(BACKUP_SPACING_MS); sim.state.cash = cash; await s.save(sim, meta, 'auto'); }
    const cashOf = (k: 0 | 1 | 2 | 3) => JSON.parse(kv.data.get(slotKey(meta.id, k))!).state.cash;
    expect([cashOf(0), cashOf(1), cashOf(2), cashOf(3)]).toEqual([400, 300, 200, 100]);
    kv.data.set(slotKey(meta.id, 0), kv.data.get(slotKey(meta.id, 0))!.slice(0, 200)); // yarım yazım
    const r = await s.load(meta.id);
    expect(r.ok && r.source).toBe(1);
    expect(r.ok && r.sim.state.cash).toBe(300);
    expect(kv.data.get(slotKey(meta.id, 0))!.length).toBe(200); // bozuk kayıt sessizce silinmedi
  });

  it('yazım başarısız (kota): eski sağlam kayıt yerinde, hata türü quota', async () => {
    const { kv, s } = mk();
    const meta = s.newMeta('A');
    await s.save(city(1, 100), meta, 'auto');
    const good = kv.data.get(slotKey(meta.id, 0));
    const orig = kv.set.bind(kv);
    kv.set = async (k, v) => { if (k.endsWith('.tmp')) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } return orig(k, v); };
    await expect(s.save(city(1, 999), meta, 'auto')).rejects.toMatchObject({ kind: 'quota' });
    expect(kv.data.get(slotKey(meta.id, 0))).toBe(good);
    const r = await s.load(meta.id);
    expect(r.ok && r.sim.state.cash).toBe(100);
  });

  it('eş zamanlı kayıtlar sıraya girer (son yazılan kazanır, ara durum yok)', async () => {
    const { s } = mk();
    const meta = s.newMeta('A');
    await Promise.all([1, 2, 3, 4, 5].map((k) => s.save(city(1, k * 1000), meta, 'auto')));
    const r = await s.load(meta.id);
    expect(r.ok && r.sim.state.cash).toBe(5000);
  });

  it('eski tek yuvalı kayıt (main + arşiv) iki yuvaya dönüşür; eski anahtarlar silinmez', async () => {
    const { kv, s } = mk();
    const old = new SaveService(kv);
    await old.save(city(1, 111111));
    await old.archiveForNewGame();
    await old.save(city(2, 222222));
    const keysBefore = new Map(kv.data);
    const r = await s.list();
    expect(r.status).toBe('ok');
    expect(r.slots.map((x) => x.name).sort()).toEqual(['Önceki şehir', 'Şehrim']);
    const cash = await Promise.all(r.slots.map(async (m) => { const l = await s.load(m.id); return l.ok ? l.sim.state.cash : null; }));
    expect(cash.sort()).toEqual([111111, 222222]);
    for (const [k, v] of keysBefore) expect(kv.data.get(k)).toBe(v);
    // ikinci açılışta tekrar dönüştürülmez
    expect((await s.list()).slots.length).toBe(2);
  });

  it('eski kayıt sürümü (v1 düz biçim) yuvaya dönüştürülür, özgün metin saklanır', async () => {
    const { kv, s } = mk();
    const sim = city(1, 4321);
    const cur = JSON.parse(serialize(sim));
    const v1 = JSON.stringify({ version: 1, savedAt: cur.savedAt, state: cur.state }); // sağlama özetsiz eski biçim
    kv.data.set(SAVE_KEYS.legacy, v1);
    const r = await s.list();
    expect(r.status).toBe('ok');
    const id = r.slots[0].id;
    const l = await s.load(id);
    expect(l.ok && l.sim.state.cash).toBe(4321);
    expect([...kv.data.keys()].some((k) => k.startsWith(`cd.slot.${id}.orig.v1`))).toBe(true);
  });

  it('dizin bozulursa kayıt anahtarlarından yeniden kurulur', async () => {
    const { kv, s } = mk();
    await s.save(city(1, 7), s.newMeta('A'), 'manual');
    kv.data.set(SLOT_INDEX, '{bozuk');
    const r = await s.list();
    expect(r.status).toBe('ok');
    expect(r.slots.length).toBe(1);
  });

  it('dışa aktar → içe aktar: aynı şehir yeni yuvada; hatalı dosya mevcut kayıtları etkilemez', async () => {
    const { kv, s } = mk();
    const a = await s.save(city(1, 55555), { ...s.newMeta('Liman'), playMs: 9000 }, 'manual');
    const text = (await s.exportText(a.id))!;
    const snapshot = new Map(kv.data);
    for (const bad of ['', '{', '{"format":"x"}', 'x'.repeat(6 * 1024 * 1024)]) expect(SlotStore.parseImport(bad).ok).toBe(false);
    expect(new Map(kv.data)).toEqual(snapshot);
    const p = SlotStore.parseImport(text);
    expect(p.ok && p.name).toBe('Liman');
    expect(p.ok && p.playMs).toBe(9000);
  });

  it('yedeği geri yükle: seçilen yedek güncel olur, eski güncel kayıt kaybolmaz', async () => {
    const { s, tick } = mk();
    const meta = s.newMeta('A'); const sim = city(1, 1);
    await s.save(sim, meta, 'auto'); tick(BACKUP_SPACING_MS); sim.state.cash = 2; await s.save(sim, meta, 'auto');
    expect((await s.backups(meta.id)).map((b) => b.index)).toEqual([1]);
    await s.restoreBackup(meta.id, 1);
    const l = await s.load(meta.id); expect(l.ok && l.sim.state.cash).toBe(1);
    await s.restoreBackup(meta.id, 1);
    const l2 = await s.load(meta.id); expect(l2.ok && l2.sim.state.cash).toBe(2);
  });

  it('kopya ve yeniden adlandırma; yuva sınırı', async () => {
    const { s } = mk();
    const a = await s.save(city(1, 10), s.newMeta('A'), 'manual');
    const c = await s.duplicate(a.id, 'A kopya');
    expect(c && c.id !== a.id).toBe(true);
    expect(await s.rename(a.id, '  Yeni   ad ')).toBe(true);
    expect((await s.list()).slots.map((x) => x.name).sort()).toEqual(['A kopya', 'Yeni ad']);
    for (let i = 0; i < MAX_SLOTS - 2; i++) await s.save(city(1, i), s.newMeta(`X${i}`), 'manual');
    await expect(s.save(city(1, 1), s.newMeta('fazla'), 'manual')).rejects.toBeInstanceOf(SlotWriteError);
  });

  it('aktif sevkiyat sırasında kaydet/yükle: yük, para ve ödül çoğalmaz', async () => {
    const { s } = mk();
    const sim = Sim.newGameClassic();
    const c = sim.state.contracts.find((x) => x.product === 'processed_food')!;
    acceptContract(sim, c.id);
    assignVehicle(sim, c.id, sim.state.vehicles[0].id);
    for (let i = 0; i < Math.round(200 / SIM_DT); i++) { sim.step(); if (sim.state.vehicles[0].state === 'to_delivery' && sim.state.vehicles[0].segProgress > 0.3) break; }
    expect(sim.state.vehicles[0].state).toBe('to_delivery'); // yük araçta, teslimat yolda
    const meta = await s.save(sim, s.newMeta('A'), 'auto');
    const l = await s.load(meta.id);
    if (!l.ok) throw new Error('load');
    for (let i = 0; i < Math.round(400 / SIM_DT); i++) { sim.step(); l.sim.step(); }
    expect(l.sim.state.cash).toBeCloseTo(sim.state.cash, 6);
    expect(JSON.stringify(l.sim.state.contracts)).toBe(JSON.stringify(sim.state.contracts));
    expect(l.sim.state.progress.totalDeliveries).toBe(sim.state.progress.totalDeliveries);
  });

  it('3.1 kaybı yeniden üretilemez: geçici okuma hatası + Yeni Şehir eski şehri silmez; art arda yeni şehirler hiçbirini ezmez', async () => {
    const { kv, s } = mk();
    const a = await s.save(city(1, 777777), s.newMeta('A'), 'manual');
    kv.failReads = true;
    expect((await s.list()).status).toBe('unreadable');
    await expect(s.save(city(2, 1), s.newMeta('Yeni'), 'auto')).rejects.toBeInstanceOf(SlotWriteError); // dizin okunamadan yazılmaz
    kv.failReads = false;
    for (let i = 0; i < 3; i++) await s.save(city(3 + i, 1000 + i), s.newMeta(`Yeni ${i}`), 'auto');
    const la = await s.load(a.id);
    expect(la.ok && la.sim.state.cash).toBe(777777);
    expect((await s.list()).slots.length).toBe(4);
  });
});
