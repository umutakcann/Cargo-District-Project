import { startHouseUpgrade, upgradeStatus, onUpgradeUnload } from '../src/sim/upgrade';
import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_DT, SIM_SECONDS_PER_DAY } from '../src/config/balance';
import { BUILDS, CITY, FIRE, FUN, HOUSING, UNDO, type BuildDefId } from '../src/config/city';
import {
  applyRoad, applyRoadRemoval, buyParcel, checkPlacement, placeBuilding, planRoad, suggestPlacement, suggestRoadStart, undoInfo, undoLast, type Rot,
} from '../src/sim/city';
import { cityDaily, houseCap, previewCoverage, repairHouse, tickFires, updateServices } from '../src/sim/services';
import { CHAPTER2, currentTask, taskProgress, tickChapter } from '../src/sim/chapter';
import { createLine } from '../src/sim/lines';
import { assignVehicle, canAssign } from '../src/sim/contracts';
import { deserialize, serialize } from '../src/sim/save';
import type { Building, Point } from '../src/sim/types';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Başlangıç parselinde dikey yol; doğusunda (giriş batıda) ve batısında (giriş doğuda) 2 hücrelik yerler. */
function setup() {
  const sim = Sim.newGame();
  sim.state.cash = 100_000;
  const p = sim.map.parcels.find((x) => x.starter)!;
  const n = sim.map.size;
  let Y = -1;
  for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y * n + 6] === 'road') Y = y;
  const dir = Y + 9 <= p.y1 ? 1 : -1;
  const a: Point = { x: 6, y: Y }, b: Point = { x: 6, y: Y + dir * 9 };
  expect(applyRoad(sim, a, b, 'local').ok).toBe(true);
  sim.undo = null;
  const row = (k: number, h = 2) => (dir === 1 ? Y + k : Y - k - h + 1);
  const E = (k: number, h = 2) => ({ x: 7, y: row(k, h) });
  const W = (k: number, h = 2) => ({ x: 4, y: row(k, h) });
  return { sim, a, b, E, W, Y, dir };
}

/** İnşaatı anında bitirir (yalnızca hizmet kurallarını ölçen testlerde) */
function complete(sim: Sim, id: string) {
  const b = sim.building(id)!;
  const con = b.construction!;
  con.delivered = con.required;
  con.phase = 'frame';
  con.phaseTime = BUILDS[con.def].frameSec;
  sim.step();
  expect(b.construction).toBeUndefined();
  return b;
}

function build(sim: Sim, def: BuildDefId, at: Point, rot: Rot) {
  const r = placeBuilding(sim, def, at.x, at.y, rot);
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return complete(sim, r.id!);
}

const openBridge = (sim: Sim) => { sim.state.bridge = 'done'; };
const why = (c: { ok: boolean }) => ('reason' in c ? (c as { reason: { k: string } | null }).reason?.k : null);

describe('v1.7 inşa araçları', () => {
  it('yol önizlemesi ağa bağlanıp bağlanmadığını söyler; para onaydan önce kesilmez', () => {
    const { sim, a, Y, dir } = setup();
    const cash = sim.state.cash;
    // bağlı: mevcut yoldan doğuya
    const ok = planRoad(sim, { x: a.x, y: Y + dir * 3 }, { x: a.x + 4, y: Y + dir * 3 }, 'local');
    expect(ok.ok).toBe(true);
    expect(ok.connects).toBe(true);
    // bağlantısız: yola değmeyen kısa parça (parsel içinde)
    const loose = planRoad(sim, { x: 1, y: Y + dir * 6 }, { x: 3, y: Y + dir * 6 }, 'local');
    expect(loose.ok).toBe(true);
    expect(loose.connects).toBe(false);
    expect(sim.state.cash).toBe(cash);
  });

  it('yol yükseltme aracı yalnızca mevcut yolda çalışır ve farkı öder', () => {
    const { sim, a, b } = setup();
    sim.state.progress.level = 3;
    const up = planRoad(sim, a, b, 'main', false, true);
    expect(up.ok).toBe(true);
    expect(up.tiles.every((t) => t.state === 'upgrade' || t.state === 'existing')).toBe(true);
    expect(up.cost).toBe(up.tiles.filter((t) => t.state === 'upgrade').length * 80);
    const bad = planRoad(sim, { x: a.x + 1, y: a.y + 2 }, { x: a.x + 3, y: a.y + 2 }, 'main', false, true);
    expect(bad.ok).toBe(false);
    expect(bad.reason?.k).toBe('r.upgradeOnlyRoad');
  });

  it('son yol çizimi tam iadeyle geri alınır; günlük hesap da düzelir', () => {
    const { sim, a, Y, dir } = setup();
    const cash = sim.state.cash, exp = sim.state.today.expense;
    const edits = JSON.stringify(sim.state.roadEdits);
    expect(applyRoad(sim, { x: a.x, y: Y + dir * 3 }, { x: a.x + 4, y: Y + dir * 3 }, 'local').ok).toBe(true);
    expect(sim.state.cash).toBeLessThan(cash);
    expect(undoInfo(sim).ok).toBe(true);
    expect(undoLast(sim).ok).toBe(true);
    expect(sim.state.cash).toBe(cash);
    expect(sim.state.today.expense).toBe(exp);
    expect(JSON.stringify(sim.state.roadEdits)).toBe(edits);
    expect(why(undoInfo(sim))).toBe('r.undoNothing');
  });

  it('görev ödülü kazandıran işlem ve süresi geçen işlem geri alınamaz', () => {
    const sim = Sim.newGame();
    const p = sim.map.parcels.find((x) => x.starter)!;
    const n = sim.map.size;
    let Y = -1;
    for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y * n + 6] === 'road') Y = y;
    expect(applyRoad(sim, { x: 6, y: Y }, { x: 6, y: Y + 3 }, 'local').ok).toBe(true);
    run(sim, 2); // ilk yol görevi ödülü
    expect(sim.state.chapter.claimed).toContain('road');
    expect(why(undoInfo(sim))).toBe('r.undoReward');
    const s2 = setup();
    expect(applyRoad(s2.sim, { x: 6, y: s2.Y + s2.dir * 2 }, { x: 9, y: s2.Y + s2.dir * 2 }, 'local').ok).toBe(true);
    s2.sim.state.time += UNDO.windowSec + 1;
    expect(why(undoInfo(s2.sim))).toBe('r.undoExpired');
  });

  it('inşaat malzeme gelmeden geri alınır (rezervasyon serbest kalır); malzeme gelince geri alınamaz', () => {
    const { sim, E } = setup();
    const main = sim.ownedDepots()[0];
    const cash = sim.state.cash;
    const r = placeBuilding(sim, 'house', E(1).x, E(1).y, 3);
    expect(r.ok).toBe(true);
    expect(main.reserved.materials ?? 0).toBeGreaterThan(0);
    expect(undoLast(sim).ok).toBe(true);
    expect(sim.building(r.id!)).toBeUndefined();
    expect(sim.state.cash).toBe(cash);
    expect(main.reserved.materials ?? 0).toBe(0);
    const r2 = placeBuilding(sim, 'house', E(1).x, E(1).y, 3);
    sim.building(r2.id!)!.construction!.delivered = 4;
    expect(why(undoInfo(sim))).toBe('r.undoMaterials');
  });

  it('yol kaldırma geri alınınca iade geri ödenir; arazi alımı boşken geri alınır', () => {
    const { sim, a, Y, dir } = setup();
    expect(applyRoad(sim, { x: a.x, y: Y + dir * 3 }, { x: a.x + 4, y: Y + dir * 3 }, 'local').ok).toBe(true);
    sim.undo = null;
    const cash = sim.state.cash;
    expect(applyRoadRemoval(sim, { x: a.x + 2, y: Y + dir * 3 }, { x: a.x + 4, y: Y + dir * 3 }).ok).toBe(true);
    expect(sim.state.cash).toBeGreaterThan(cash);
    expect(undoLast(sim).ok).toBe(true);
    expect(sim.state.cash).toBe(cash);
    expect(sim.map.tiles[(Y + dir * 3) * sim.map.size + a.x + 4]).toBe('road');
    sim.state.progress.level = 3;
    const p = sim.map.parcels.find((x) => parcelInfoOk(sim, x.id));
    if (p) {
      const c2 = sim.state.cash;
      expect(buyParcel(sim, p.id).ok).toBe(true);
      expect(undoLast(sim).ok).toBe(true);
      expect(sim.state.cash).toBe(c2);
      expect(sim.state.land.owned).not.toContain(p.id);
    }
  });

  it('görevin "Göster" önerisi kurallara uyan bir yer bulur (para kesmez)', () => {
    const { sim } = setup();
    const cash = sim.state.cash;
    const spot = suggestPlacement(sim, 'house');
    expect(spot).not.toBeNull();
    expect(checkPlacement(sim, 'house', spot!.x, spot!.y, spot!.rot).ok).toBe(true);
    expect(suggestRoadStart(sim)).not.toBeNull();
    expect(sim.state.cash).toBe(cash);
  });
});

function parcelInfoOk(sim: Sim, id: number) {
  // basit: başlangıca komşu, sahip olunmayan ve köşe olmayan parsel
  const st = sim.map.parcels.find((x) => x.starter)!;
  const p = sim.map.parcels.find((x) => x.id === id)!;
  return !sim.state.land.owned.includes(id) && !p.corner && Math.abs(p.gx - st.gx) + Math.abs(p.gy - st.gy) === 1;
}

describe('v1.7 şehir hizmetleri ve konut gelişimi', () => {
  it('hizmetler köprüden önce kilitli; birinci kademe konut hizmetsiz çalışır', () => {
    const { sim, E } = setup();
    expect(checkPlacement(sim, 'park', E(3).x, E(3).y, 3).reason?.k).toBe('r.unlockBridge');
    const h = build(sim, 'house', E(1), 3);
    run(sim, 30);
    expect(h.level).toBe(1);
    expect(h.residents).toBeGreaterThan(0);
  });

  it('market + park + okul ile konut 2. kademeye geçer, kapasitesi artar; hizmet kaybolursa telafi süresinden sonra geriler', () => {
    const { sim, E, W } = setup();
    openBridge(sim);
    const h = build(sim, 'house', E(1), 3);
    const m = build(sim, 'market', W(5), 1);
    m.stock.processed_food = 80;
    m.service = 1;
    updateServices(sim);
    expect(h.svc?.market).toBe(m.id);
    expect(h.svc?.park).toBeNull();
    // yerleştirme önizlemesi kapsanan konutu gösterir
    const pp = checkPlacement(sim, 'park', E(3).x, E(3).y, 3);
    expect(pp.ok).toBe(true);
    expect(previewCoverage(sim, 'park', pp)!.houses).toContain(h.id);
    const park = build(sim, 'park', E(3), 3);
    const school = build(sim, 'school', W(1, 3), 1);
    m.stock.processed_food = 80;
    m.service = 1;
    updateServices(sim);
    expect(h.svc?.park).toBe(park.id);
    expect(h.svc?.school).toBe(school.id);
    // v2.0: koşullar süre boyunca sağlanınca konut kendiliğinden YÜKSELMEZ, "Yükseltilebilir" olur; oyuncu başlatır
    run(sim, HOUSING.upgradeSec + 3, () => !!h.dev?.ready);
    expect(h.level).toBe(1);
    expect(upgradeStatus(sim, h).ok).toBe(true);
    const cash = sim.state.cash;
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    expect(sim.state.cash).toBe(cash - HOUSING.upgrade[2].cost);
    expect(startHouseUpgrade(sim, h.id).ok).toBe(false); // çift ödeme yok
    onUpgradeUnload(sim, h, h.upgrade!.required); // malzeme teslimi (araç boşaltması yerine doğrudan)
    run(sim, HOUSING.upgrade[2].workSec + 2, () => h.level === 2);
    expect(h.level).toBe(2);
    expect(houseCap(h)).toBe(HOUSING.capacity[2]);
    // park yıkılırsa: geri sayım başlar, süre dolunca bir kademe geriler
    sim.state.buildings = sim.state.buildings.filter((b) => b.id !== park.id);
    sim.invalidateRoutes();
    for (let i = 0; i < 5; i++) { m.stock.processed_food = 80; m.service = 1; updateServices(sim, 1); }
    expect(h.level).toBe(2);
    expect(h.dev!.down).toBeGreaterThan(0);
    for (let i = 0; i < HOUSING.downgradeSec; i++) { m.stock.processed_food = 80; m.service = 1; updateServices(sim, 1); }
    expect(h.level).toBe(1);
  });

  it('okul kapasitesi dolunca konut "dolu" olarak işaretlenir (neden gelişmiyor sorusunun cevabı)', () => {
    const { sim, E, W } = setup();
    openBridge(sim);
    const hs = [build(sim, 'house', E(1), 3), build(sim, 'house', E(3), 3), build(sim, 'house', E(5), 3), build(sim, 'house', W(5), 1)];
    build(sim, 'school', W(1, 3), 1);
    // kapasiteyi test için düşür: 2 konutluk
    const cap = BUILDS.school.service!.capacity!;
    BUILDS.school.service!.capacity = HOUSING.capacity[1] * 2;
    try {
      updateServices(sim);
      const st = hs.map((h) => h.svc?.school);
      expect(st.filter((x) => x === 'full').length).toBe(2);
      expect(st.filter((x) => x && x !== 'full').length).toBe(2);
    } finally {
      BUILDS.school.service!.capacity = cap;
    }
  });

  it('yangın seyrek ve telafi edilebilir: itfaiye kapsamında söner, kapsam dışında hasar bırakır ve onarılır', () => {
    const { sim, E, W } = setup();
    openBridge(sim);
    const hs = [build(sim, 'house', E(1), 3), build(sim, 'house', E(3), 3), build(sim, 'house', E(5), 3)];
    for (const h of hs) h.residents = 10;
    // bekleme süresi dolmadan yangın çıkmaz
    sim.state.lastFireAt = sim.state.time;
    for (let i = 0; i < 300; i++) tickFires(sim, 1);
    expect(hs.some((h) => h.fire)).toBe(false);
    // kapsam dışı yangın → hasar → onarım (oyun içi para)
    hs[0].fire = { phase: 'burning', t: 0, covered: false };
    for (let i = 0; i < FIRE.burnSec + 1; i++) tickFires(sim, 1);
    expect(hs[0].fire?.phase).toBe('damaged');
    expect(houseCap(hs[0])).toBe(Math.floor(HOUSING.capacity[1] / 2));
    const cash = sim.state.cash;
    expect(repairHouse(sim, hs[0].id).ok).toBe(true);
    expect(sim.state.cash).toBe(cash - FIRE.repairCost);
    expect(hs[0].fire).toBeUndefined();
    // itfaiye kapsamında söner
    sim.state.progress.level = 3;
    build(sim, 'fire', W(1), 1);
    hs[1].fire = { phase: 'burning', t: 0, covered: false };
    for (let i = 0; i < FIRE.extinguishSec + 1; i++) tickFires(sim, 1);
    expect(hs[1].fire).toBeUndefined();
  });

  it('eğlence merkezi düzenli tedarikle bilet geliri üretir; ürün yoksa gelir yok', () => {
    const { sim, E, W } = setup();
    openBridge(sim);
    const h = build(sim, 'house', E(1), 3);
    h.residents = 14;
    const fun = build(sim, 'fun', W(1, 3), 1);
    run(sim, 60);
    expect(sim.state.today.byCategory.fun_tickets ?? 0).toBe(0);
    expect(fun.service ?? 0).toBeLessThan(0.1);
    // dağıtım hattı: fabrikadan tüketim malı
    const factory = sim.state.buildings.find((b) => b.kind === 'factory')!;
    const v = sim.state.vehicles[0];
    const r = createLine(sim, { sourceId: factory.id, destId: fun.id, product: FUN.product, vehicleId: v.id, maxLoad: 10, targetStock: 40, minLoad: 5 });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    expect(run(sim, 600, () => (sim.state.lines[0].trips ?? 0) >= 1)).toBe(true);
    run(sim, 60);
    expect(sim.state.today.byCategory.fun_tickets ?? 0).toBeGreaterThan(0);
    expect(fun.sales!.revenue).toBeGreaterThan(0);
  });

  it('hizmet binaları günlük işletme gideri öder; vergi memnuniyetle artar', () => {
    const { sim, E, W } = setup();
    openBridge(sim);
    const h = build(sim, 'house', E(1), 3);
    h.residents = 14;
    build(sim, 'park', E(3), 3);
    updateServices(sim);
    h.residents = 14;
    const before = sim.state.cash;
    cityDaily(sim);
    const delta = sim.state.cash - before;
    const tax = Math.round(14 * CITY.taxPerResidentPerDay * (h.supplied ? 1 : CITY.noMarketTaxMul) * (0.8 + (0.4 * h.sat!) / 100));
    expect(delta).toBe(tax - BUILDS.park.service!.upkeep);
    void W;
  });
});

describe('v1.7 Bölüm 2 · Nehir Mahallesi', () => {
  it('köprü açılınca başlar; önceden yapılan doğru işlemler tanınır; tamamlanınca Nehir Meydanı açılır', () => {
    const { sim, E, W } = setup();
    expect(currentTask(sim)?.chapter).toBe('ch1');
    // Bölüm 1'i tamamlanmış say
    sim.state.chapter.claimed = ['road', 'houseSite', 'haul', 'houseDone', 'needMarket', 'market', 'line', 'capacity', 'bridgeSupply', 'bridgeDone'];
    sim.state.chapter.completed = true;
    expect(currentTask(sim)).toBeNull();
    openBridge(sim);
    expect(currentTask(sim)?.id).toBe('rLand');
    // depo kararı önceden yapılmış (ana depo genişletilmiş): görev sırası gelmeden tanınır
    const main = sim.ownedDepots()[0];
    main.capacityLevel = 1;
    main.dockLevel = 1;
    tickChapter(sim);
    expect(sim.state.chapter2.claimed).toContain('rDepot');
    expect(sim.state.chapter2.flags).toContain('depotExpand');
    expect(taskProgress(sim, 'rLand').done).toBe(false);
    // tümünü tamamlanmış say → meydan açılır, ödül tek sefer
    const plaza = sim.state.buildings.find((b) => b.kind === 'plaza')!;
    expect(plaza.open).toBe(false);
    sim.state.chapter2.claimed = CHAPTER2.map((t) => t.id);
    const cash = sim.state.cash;
    tickChapter(sim);
    expect(sim.state.chapter2.completed).toBe(true);
    expect(plaza.open).toBe(true);
    expect(sim.state.cash).toBeGreaterThan(cash);
    const c2 = sim.state.cash;
    tickChapter(sim);
    expect(sim.state.cash).toBe(c2);
    void E; void W;
  });
});

describe('v1.7 kayıt (v5)', () => {
  it('konut kademesi, yangın, hizmetler ve Bölüm 2 kayıttan aynen döner', () => {
    const { sim, E, W } = setup();
    openBridge(sim);
    const h = build(sim, 'house', E(1), 3);
    h.level = 2;
    h.fire = { phase: 'damaged', t: 0, covered: false };
    build(sim, 'park', E(3), 3);
    sim.state.chapter2.claimed.push('rLand');
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const h2 = r.sim.building(h.id)!;
    expect(h2.level).toBe(2);
    expect(h2.fire?.phase).toBe('damaged');
    expect(r.sim.state.buildings.some((b) => b.kind === 'park')).toBe(true);
    expect(r.sim.state.chapter2.claimed).toEqual(['rLand']);
    void W;
  });

  it('v4 kaydı v5\'e geçer: konutlar 1. kademe, Bölüm 2 durumu ve meydan alanı eklenir, para değişmez', () => {
    const { sim, E } = setup();
    const h = build(sim, 'house', E(1), 3);
    const raw = JSON.parse(serialize(sim));
    const st = raw.state;
    delete st.chapter2;
    delete st.lastFireAt;
    st.buildings = st.buildings.filter((b: Building) => b.kind !== 'plaza');
    for (const b of st.buildings) { delete b.level; delete b.dev; delete b.svc; delete b.sat; }
    st.version = 4;
    const { checksum } = awaitChecksum();
    const json = `{"version":4,"savedAt":"x","checksum":"${checksum(JSON.stringify(st))}","state":${JSON.stringify(st)}}`;
    const r = deserialize(json);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(4);
    expect(r.sim.building(h.id)!.level).toBe(1);
    expect(r.sim.state.chapter2).toEqual({ id: 'ch2', claimed: [], flags: [], completed: false });
    expect(r.sim.state.buildings.some((b) => b.kind === 'plaza')).toBe(true);
    expect(r.sim.state.cash).toBe(sim.state.cash);
  });

  it('günlük döngü ve bölüm görevleri birlikte deterministik ilerler (iki aynı simülasyon aynı sonuç)', () => {
    const mk = () => { const s = setup(); openBridge(s.sim); build(s.sim, 'house', s.E(1), 3); build(s.sim, 'house', s.E(3), 3); build(s.sim, 'house', s.E(5), 3); return s.sim; };
    const a = mk(), b = mk();
    run(a, SIM_SECONDS_PER_DAY * 3);
    run(b, SIM_SECONDS_PER_DAY * 3);
    expect(a.state.cash).toBe(b.state.cash);
    expect(a.state.lastFireAt).toBe(b.state.lastFireAt);
  });
});

import { checksum as _checksum } from '../src/sim/save';
function awaitChecksum() { return { checksum: _checksum }; }
void assignVehicle; void canAssign;
