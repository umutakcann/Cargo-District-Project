import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { acceptContract, assignVehicle } from '../src/sim/contracts';
import { checksum, deserialize, serialize } from '../src/sim/save';
import { SAVE_VERSION } from '../src/sim/sim';
import { MemoryKV } from '../src/platform/storage';
import { SAVE_KEYS, SaveService } from '../src/services/SaveService';
import { CITY_OFFSET, SIM_DT, VEHICLE_TYPES } from '../src/config/balance';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

function midDelivery() {
  const sim = Sim.newGame();
  const c = sim.state.contracts.find((x) => x.product === 'processed_food')!;
  acceptContract(sim, c.id);
  assignVehicle(sim, c.id, sim.state.vehicles[0].id);
  run(sim, 200, () => sim.state.vehicles[0].state === 'to_delivery' && sim.state.vehicles[0].segProgress > 0.3);
  return { sim, c };
}

/** Bir v2 durumunu masaüstü web v1 biçimine çevirir (geçiş testi için). */
/** v3 durumunu v2 koordinat düzenine ve alanlarına geri çevirir (eski kayıt örneği üretmek için). */
function backToV2State(sim: Sim) {
  const s = JSON.parse(JSON.stringify(sim.state));
  const O = CITY_OFFSET;
  s.buildings = s.buildings.filter((b: { kind: string }) => b.kind !== 'materials');
  for (const b of s.buildings) { b.x -= O; b.y -= O; b.access.x -= O; b.access.y -= O; delete b.stock.materials; delete b.reserved.materials; }
  for (const v of s.vehicles) {
    v.pos.x -= O; v.pos.y -= O; v.prevPos.x -= O; v.prevPos.y -= O;
    v.path = v.path.map((p: { x: number; y: number }) => ({ x: p.x - O, y: p.y - O }));
  }
  delete s.land; delete s.roadEdits; delete s.buildTutorial;
  s.version = 2;
  return s;
}

function toV2(sim: Sim): string {
  const s = backToV2State(sim);
  const stateJson = JSON.stringify(s);
  return JSON.stringify({ version: 2, savedAt: '2026-10-09T10:00:00Z', checksum: checksum(stateJson), state: s });
}

function toV1(sim: Sim): string {
  const s = backToV2State(sim);
  const names: Record<string, string> = {
    'place.farm': 'Yeşilova Çiftliği', 'place.processor': 'Akdere Gıda İşleme', 'place.factory': 'Demirhan Fabrikası',
    'place.mall': 'Liman AVM', 'place.market1': 'Köşe Market', 'place.market2': 'Mahalle Market', 'place.depotMain': 'Merkez Depo',
  };
  s.buildings = s.buildings.filter((b: { kind: string }) => b.kind !== 'hotel').map((b: { name: { k: string } }) => ({ ...b, name: names[b.name.k] ?? 'Depo 2' }));
  s.vehicles = s.vehicles.map((v: { num: number; type: string; noRoute: unknown }) => {
    const { num, noRoute: _n, ...rest } = v;
    return { ...rest, name: `${v.type === 'van' ? 'Panelvan' : 'Orta kamyon'} ${num}`, noRouteReason: null };
  });
  s.contracts = s.contracts.map((c: Record<string, unknown>) => {
    const { kind: _k, early: _e, sponsorClaimed: _s, xpGained: _x, ...rest } = c;
    return rest;
  });
  delete s.progress;
  delete s.lastSummary;
  s.goals = { first_delivery: false, five_contracts: false, first_medium: false, second_depot: false, company_value: false };
  s.version = 1;
  return JSON.stringify({ version: 1, savedAt: '2026-10-08T10:00:00Z', state: s });
}

describe('kayıt bütünlüğü', () => {
  it('sağlama özeti bozulmayı yakalar', () => {
    const { sim } = midDelivery();
    const json = serialize(sim);
    expect(deserialize(json).ok).toBe(true);
    const tampered = json.replace(/"cash":([0-9.]+)/, '"cash":999999');
    const r = deserialize(tampered);
    expect(r).toMatchObject({ ok: false, error: 'checksum' });
    expect(checksum('a')).not.toBe(checksum('b'));
  });

  it('yarım yazılmış dosya okunamaz olarak işaretlenir', () => {
    const { sim } = midDelivery();
    const json = serialize(sim);
    expect(deserialize(json.slice(0, json.length / 2))).toMatchObject({ ok: false, error: 'parse' });
  });

  it('gelecek sürüm kaydı reddedilir', () => {
    const { sim } = midDelivery();
    const json = serialize(sim).replace(`"version":${SAVE_VERSION}`, '"version":99');
    expect(deserialize(json)).toMatchObject({ ok: false, error: 'version' });
  });
});

describe('SaveService: yedek ve kurtarma', () => {
  it('her yazımda önceki geçerli kayıt yedeğe taşınır', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    const { sim } = midDelivery();
    expect(await svc.save(sim)).toBe(true);
    const first = kv.data.get(SAVE_KEYS.main)!;
    run(sim, 10);
    expect(await svc.save(sim)).toBe(true);
    expect(kv.data.get(SAVE_KEYS.backup)).toBe(first);
    expect(kv.data.get(SAVE_KEYS.main)).not.toBe(first);
  });

  it('ana kayıt bozuksa yedekten yüklenir', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    const { sim } = midDelivery();
    await svc.save(sim);
    await svc.save(sim);
    kv.data.set(SAVE_KEYS.main, kv.data.get(SAVE_KEYS.main)!.slice(0, 500)); // yarım yazım
    const r = await svc.load();
    expect(r && r.ok && r.source).toBe('backup');
  });

  it('bozuk ana kayıt yedeğin üzerine yazılmaz', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    const { sim } = midDelivery();
    await svc.save(sim);
    const good = kv.data.get(SAVE_KEYS.main)!;
    kv.data.set(SAVE_KEYS.main, '{bozuk');
    await svc.save(sim); // mevcut ana kayıt geçersiz → yedeğe kopyalanmaz
    expect(kv.data.get(SAVE_KEYS.backup)).not.toBe('{bozuk');
    expect(deserialize(kv.data.get(SAVE_KEYS.main)!).ok).toBe(true);
    expect(good).toBeTruthy();
  });

  it('yazma hatası raporlanır ve önceki kayıt korunur', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    const { sim } = midDelivery();
    await svc.save(sim);
    const before = kv.data.get(SAVE_KEYS.main);
    kv.failWrites = true;
    expect(await svc.save(sim)).toBe(false);
    expect(svc.lastError).toBeTruthy();
    expect(kv.data.get(SAVE_KEYS.main)).toBe(before);
  });

  it('eşzamanlı kayıtlar sıraya alınır, son durum kazanır', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    const { sim } = midDelivery();
    const p1 = svc.save(sim);
    sim.state.cash = 12345;
    const p2 = svc.save(sim);
    await Promise.all([p1, p2]);
    const r = deserialize(kv.data.get(SAVE_KEYS.main)!);
    expect(r.ok && r.sim.state.cash).toBe(12345);
  });

  it('hiç kayıt yokken null; yalnızca bozuk kayıt varken anlaşılır hata döner', async () => {
    const kv = new MemoryKV();
    const svc = new SaveService(kv);
    expect(await svc.load()).toBeNull();
    kv.data.set(SAVE_KEYS.main, '{x');
    const r = await svc.load();
    expect(r).toMatchObject({ ok: false, error: 'parse' });
  });
});

describe('veri geçişi v1 → v2', () => {
  it('masaüstü web kaydı mobil sürüme aktarılır ve görev devam eder', async () => {
    const { sim, c } = midDelivery();
    const kv = new MemoryKV();
    kv.data.set(SAVE_KEYS.legacy, toV1(sim));
    const svc = new SaveService(kv);
    const r = await svc.load();
    expect(r && r.ok).toBe(true);
    if (!r || !r.ok) return;
    expect(r.source).toBe('legacy');
    expect(r.migratedFrom).toBe(1);
    const s2 = r.sim;
    expect(s2.state.buildings.find((b) => b.kind === 'hotel')).toBeDefined();
    expect(s2.state.buildings.find((b) => b.owned)!.name).toEqual({ k: 'place.depotMain' });
    expect(s2.state.vehicles[0].num).toBe(1);
    expect(s2.state.progress.level).toBeGreaterThanOrEqual(1);
    run(s2, 600, () => s2.contract(c.id)!.status === 'completed');
    expect(s2.contract(c.id)!.status).toBe('completed');
    expect(s2.contract(c.id)!.delivered).toBe(c.quantity);
  });
});

describe('yüklemede tutarlılık onarımı', () => {
  it('rezervasyonlar aktif sözleşmelerden yeniden hesaplanır, sınır dışı yük kırpılır', () => {
    const { sim, c } = midDelivery();
    const s = JSON.parse(JSON.stringify(sim.state));
    const src = s.buildings.find((b: { id: string }) => b.id === c.sourceId);
    src.reserved.processed_food = 999; // tutarsız rezervasyon
    s.vehicles[0].cargo = 500; // kapasite üstü
    const stateJson = JSON.stringify(s);
    const json = `{"version":2,"savedAt":"x","checksum":"${checksum(stateJson)}","state":${stateJson}}`;
    const r = deserialize(json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const b = r.sim.building(c.sourceId)!;
    const rc = r.sim.contract(c.id)!;
    expect(b.reserved.processed_food ?? 0).toBe(rc.reservedRemaining);
    expect(r.sim.state.vehicles[0].cargo).toBeLessThanOrEqual(VEHICLE_TYPES.van.capacity);
    expect(r.repairs.length).toBeGreaterThan(0);
  });

  it('sahipsiz görevdeki araç güvenle depoya döndürülür ve kilitlenmez', () => {
    const { sim, c } = midDelivery();
    const s = JSON.parse(JSON.stringify(sim.state));
    s.contracts = s.contracts.filter((x: { id: string }) => x.id !== c.id);
    const stateJson = JSON.stringify(s);
    const r = deserialize(`{"version":2,"savedAt":"x","checksum":"${checksum(stateJson)}","state":${stateJson}}`);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const v = r.sim.state.vehicles[0];
    expect(v.contractId).toBeNull();
    expect(v.state).toBe('returning');
    run(r.sim, 200, () => v.state === 'idle');
    expect(v.state).toBe('idle');
  });

  it('kaydet/yükle ödeme veya ürün çoğaltmaz', () => {
    const { sim, c } = midDelivery();
    const r = deserialize(serialize(sim));
    if (!r.ok) throw new Error('load');
    const a = sim, b = r.sim;
    run(a, 600, () => a.contract(c.id)!.status === 'completed');
    run(b, 600, () => b.contract(c.id)!.status === 'completed');
    expect(b.state.cash).toBeCloseTo(a.state.cash, 6);
    expect(b.contract(c.id)!.paid).toBe(true);
    expect(b.state.completedContracts).toBe(a.state.completedContracts);
  });
});

describe('veri geçişi v2 → v3 (harita genişlemesi)', () => {
  it('koordinatlar kaydırılır, yoldaki teslimat sürer, malzeme tesisi ve başlangıç arazisi eklenir', () => {
    const { sim, c } = midDelivery();
    const v0 = sim.state.vehicles[0];
    const r = deserialize(toV2(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(2);
    const s2 = r.sim;
    const v = s2.state.vehicles[0];
    expect(v.pos.x).toBeCloseTo(v0.pos.x, 5);
    expect(v.path[v.pathIndex]).toEqual(v0.path[v0.pathIndex]);
    expect(s2.state.buildings.some((b) => b.kind === 'materials')).toBe(true);
    expect(s2.state.land.owned.length).toBe(1);
    run(s2, 600, () => s2.contract(c.id)!.status === 'completed');
    expect(s2.contract(c.id)!.status).toBe('completed');
    expect(s2.contract(c.id)!.delivered).toBe(c.quantity);
  });
});
