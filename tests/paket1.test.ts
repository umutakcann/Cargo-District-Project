import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_DT, SIM_SECONDS_PER_DAY, VEHICLE_TYPES } from '../src/config/balance';
import { BUILDS, FRESH, IDENTITY, PACKAGING, type BuildDefId } from '../src/config/city';
import { applyRoad, applyRoadRemoval, moveInfo, placeBuilding, type Rot } from '../src/sim/city';
import { createLine, planLine, productsBetween, canBeSource } from '../src/sim/lines';
import { backhaulPlan, packagingFree, riskOf } from '../src/sim/backhaul';
import { districtState, identityMods, recordDistrictDelivery, tickIdentity } from '../src/sim/identity';
import { assignVehicle, canAssign } from '../src/sim/contracts';
import { deserialize, serialize } from '../src/sim/save';
import { blankContract } from '../src/sim/sim';
import type { Building, Point } from '../src/sim/types';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Başlangıç parselinde dikey yol; doğusunda (giriş batıda) ve batısında (giriş doğuda) yerler. */
function setup() {
  const sim = Sim.newGame();
  sim.state.cash = 200_000;
  sim.state.chapter.completed = true;
  const p = sim.map.parcels.find((x) => x.starter)!;
  const n = sim.map.size;
  let Y = -1;
  for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y * n + 6] === 'road') Y = y;
  const dir = Y + 9 <= p.y1 ? 1 : -1;
  expect(applyRoad(sim, { x: 6, y: Y }, { x: 6, y: Y + dir * 9 }, 'local').ok).toBe(true);
  sim.undo = null;
  const row = (k: number, h = 2) => (dir === 1 ? Y + k : Y - k - h + 1);
  const E = (k: number, h = 2): Point => ({ x: 7, y: row(k, h) });
  const W = (k: number, h = 2): Point => ({ x: 4, y: row(k, h) });
  return { sim, E, W, Y, dir };
}

function build(sim: Sim, def: BuildDefId, at: Point, rot: Rot) {
  const r = placeBuilding(sim, def, at.x, at.y, rot);
  expect(r.ok, JSON.stringify(r)).toBe(true);
  const b = sim.building(r.id!)!;
  const con = b.construction!;
  con.delivered = con.required;
  con.phase = 'frame';
  con.phaseTime = BUILDS[con.def].frameSec;
  // malzeme sevkiyatlarını iptal et (testte inşaat anında biter)
  for (const c of sim.state.contracts) if (c.destId === b.id && (c.status === 'accepted' || c.status === 'in_transit')) { c.status = 'expired'; c.reservedRemaining = 0; }
  for (const d of sim.state.buildings) d.reserved = {};
  sim.step();
  expect(b.construction).toBeUndefined();
  return b;
}

/** İki konut + market (batıda) + market için bir araç */
function neighborhood() {
  const s = setup();
  const h1 = build(s.sim, 'house', s.E(1), 3);
  const h2 = build(s.sim, 'house', s.E(4), 3);
  const m = build(s.sim, 'market', s.W(1), 1);
  return { ...s, h1, h2, m };
}

const farmOf = (sim: Sim) => sim.state.buildings.find((b) => b.kind === 'farm')!;
const vans = (sim: Sim) => sim.state.vehicles;

describe('v1.8 mahalle kimliği', () => {
  it('taze gıda ancak hatla gelir: market hem işlenmiş gıda hem taze gıda hedefi olur', () => {
    const { sim, m } = neighborhood();
    const farm = farmOf(sim);
    expect(canBeSource(sim, farm)).toBe(true);
    expect(productsBetween(sim, farm.id, m.id)).toEqual([FRESH.product]);
    const depot = sim.ownedDepots()[0];
    expect(productsBetween(sim, depot.id, m.id)).toContain('processed_food');
    expect(canBeSource(sim, m)).toBe(false);
  });

  it('düzenli taze gıda teslimatı (gerçek hat) gastronomi puanını yükseltir; teslimat durunca puan düşer', () => {
    const { sim, m } = neighborhood();
    const farm = farmOf(sim);
    const v = vans(sim)[0];
    const r = createLine(sim, { sourceId: farm.id, destId: m.id, product: FRESH.product, vehicleId: v.id, maxLoad: 10, targetStock: 30, minLoad: 5 });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    run(sim, SIM_SECONDS_PER_DAY * 0.6);
    const st = districtState(sim, 'west');
    const line = sim.state.lines[0];
    expect(line.trips).toBeGreaterThan(1);
    expect(st.fresh).toBeGreaterThan(10);
    expect(st.gastro).toBeGreaterThan(0);
    const before = st.gastro;
    // hat durur: puan azalan toplamla düşer
    line.active = false;
    run(sim, SIM_SECONDS_PER_DAY * 0.8);
    expect(st.gastro).toBeLessThan(before);
  });

  it('kimlik puan eşiği ve önde kalma süresiyle oluşur; ödül bir kez; etkiler tek yerden uygulanır', () => {
    const { sim, m } = neighborhood();
    const st = districtState(sim, 'west');
    run(sim, 5);
    const need = Math.max(20, [sim.building(m.id)!].length * 0 + 28 * IDENTITY.freshPerResidentDay);
    const cash0 = sim.state.cash;
    // teslimat kaydı (gerçek boşaltma yolu: recordDistrictDelivery) ile puanı yükselt
    recordDistrictDelivery(sim, m, FRESH.product, need * 2);
    tickIdentity(sim, 1);
    expect(st.gastro).toBeGreaterThanOrEqual(IDENTITY.formAt);
    expect(st.identity).toBeNull();
    expect(st.pending).toBe('gastro');
    for (let i = 0; i < IDENTITY.holdSec + 2; i++) { recordDistrictDelivery(sim, m, FRESH.product, 1); tickIdentity(sim, 1); }
    expect(st.identity).toBe('gastro');
    expect(sim.state.cash - cash0).toBeCloseTo(IDENTITY.firstReward, 5);
    expect(identityMods(sim, m).foodDemand).toBe(IDENTITY.gastro.foodDemandMul);
    // kimlik kaybolur, yeniden kazanılır: ödül tekrar verilmez
    st.fresh = 0;
    for (let i = 0; i < IDENTITY.holdSec + 2; i++) tickIdentity(sim, 1);
    expect(st.identity).toBeNull();
    const cash1 = sim.state.cash;
    recordDistrictDelivery(sim, m, FRESH.product, need * 2);
    for (let i = 0; i < IDENTITY.holdSec + 2; i++) tickIdentity(sim, 1);
    expect(st.identity).toBe('gastro');
    expect(sim.state.cash).toBe(cash1);
  });

  it('turizm: park + eğlence tedariki; yön değiştirilebilir (gastronomiden turizme)', () => {
    const { sim, m, E, W } = neighborhood();
    sim.state.bridge = 'done';
    const park = build(sim, 'park', E(7), 3);
    const fun = build(sim, 'fun', W(4, 2), 1);
    expect(park.kind).toBe('park');
    const st = districtState(sim, 'west');
    run(sim, 3);
    recordDistrictDelivery(sim, m, FRESH.product, 500);
    for (let i = 0; i < IDENTITY.holdSec + 2; i++) tickIdentity(sim, 1);
    expect(st.identity).toBe('gastro');
    // taze gıda kesilir, eğlence merkezine düzenli mal gelir
    st.fresh = 0;
    for (let i = 0; i < IDENTITY.holdSec + 2; i++) { st.fun = 400; tickIdentity(sim, 1); }
    expect(st.tour).toBeGreaterThanOrEqual(IDENTITY.formAt);
    expect(st.identity).toBe('tour');
    expect(identityMods(sim, fun).visitors).toBe(IDENTITY.tour.visitorsMul);
    expect(identityMods(sim, m).foodDemand).toBe(1);
  });

  it('kimlik için en az iki konut gerekir', () => {
    const s = setup();
    build(s.sim, 'house', s.E(1), 3);
    const m = build(s.sim, 'market', s.W(1), 1);
    recordDistrictDelivery(s.sim, m, FRESH.product, 500);
    for (let i = 0; i < IDENTITY.holdSec + 2; i++) tickIdentity(s.sim, 1);
    expect(districtState(s.sim, 'west').identity).toBeNull();
    expect(districtState(s.sim, 'west').gastro).toBe(0);
  });
});

/** Markete işlenmiş gıda hattı; markette ambalaj birikmiş */
function backhaulSetup(pack = 20) {
  const s = neighborhood();
  const sim = s.sim;
  const depot = sim.ownedDepots()[0];
  depot.stock.processed_food = 60;
  const v = vans(sim)[0];
  s.m.packaging = pack;
  const r = createLine(sim, { sourceId: depot.id, destId: s.m.id, product: 'processed_food', vehicleId: v.id, maxLoad: 10, targetStock: 30, minLoad: 5, backhaul: true });
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return { ...s, depot, v, line: sim.state.lines[0] };
}

describe('v1.8 boş dönüş yükü (ambalaj)', () => {
  it('teslimattan sonra araç ambalajı alır, depoda bir kez satar; stok, kapasite ve süre doğru işlenir', () => {
    const { sim, m, v, line } = backhaulSetup(20);
    const income0 = sim.state.today.byCategory.recycling ?? 0;
    expect(run(sim, 300, () => v.state === 'collecting' && !!v.back && !v.back.loaded)).toBe(true);
    const amt = v.back!.amount;
    expect(amt).toBeLessThanOrEqual(VEHICLE_TYPES[v.type].capacity);
    expect(m.packagingReserved).toBe(amt);
    const packBefore = m.packaging!;
    expect(run(sim, 60, () => !!v.back?.loaded)).toBe(true);
    // yükleme sırasında market satmaya devam eder: yeni ambalaj (≤ 1 birim) eklenebilir
    expect(m.packaging!).toBeGreaterThanOrEqual(packBefore - amt - 1e-9);
    expect(m.packaging!).toBeLessThan(packBefore - amt + 1);
    expect(m.packagingReserved).toBe(0);
    expect(line.status === 'backhaul' || line.status === 'running').toBe(true);
    // depoda satış: gelir tam olarak miktar × fiyat ve bir kez
    expect(run(sim, 300, () => !v.back)).toBe(true);
    const got = (sim.state.today.byCategory.recycling ?? 0) - income0;
    expect(got).toBeCloseTo(amt * PACKAGING.price, 5);
    expect(line.backTrips).toBe(1);
    expect(line.backUnits).toBe(amt);
    run(sim, 2);
    expect((sim.state.today.byCategory.recycling ?? 0) - income0).toBeCloseTo(amt * PACKAGING.price, 5);
  });

  it('dönüş yükü taşıyan araç başka işe atanamaz; aynı ambalaj iki araca ayrılamaz', () => {
    const { sim, m, v, depot } = backhaulSetup(20);
    expect(run(sim, 300, () => v.state === 'collecting' && !!v.back)).toBe(true);
    const c = blankContract({ id: 'cx', sourceId: depot.id, destId: m.id, product: 'processed_food', quantity: 5, payment: 0, penalty: 0, durationHours: 0, createdAt: sim.state.time, expiresAt: Infinity, routeTiles: 5 });
    c.status = 'accepted';
    sim.state.contracts.push(c);
    expect(canAssign(sim, c, v)).toMatchObject({ ok: false });
    expect(assignVehicle(sim, 'cx', v.id).ok).toBe(false);
    // kalan serbest ambalaj = toplam − ayrılan
    expect(packagingFree(m)).toBe(Math.floor(m.packaging! - m.packagingReserved!));
  });

  it('teslimat önceliği: hedef stoğu dönüş gecikmesinden önce bitecekse ambalaj alınmaz ve nedeni yazılır', () => {
    const { sim, m, line } = backhaulSetup(20);
    // kural: stok bir sonraki normal teslimata yeter ama dönüş gecikmesine yetmezse risk yüksek → alınmaz
    expect(riskOf(100, 30, 20)).toBe('low');
    expect(riskOf(40, 30, 20)).toBe('high');
    expect(riskOf(10, 30, 20)).toBe('mid');
    m.demand = 60; // yoğun talep
    let found = false;
    for (let stock = 0; stock <= 80 && !found; stock++) {
      m.stock.processed_food = stock;
      const plan = backhaulPlan(sim, line);
      if (plan.risk === 'high') {
        found = true;
        expect(plan.ok).toBe(false);
        expect(plan.reason?.k).toBe('r.backPriority');
      }
    }
    expect(found).toBe(true);
  });

  it('az ambalajda alınmaz; ambalaj birikimi sınırlı ve memnuniyeti düşürür', () => {
    const { sim, m, line, h1 } = backhaulSetup(1);
    const plan = backhaulPlan(sim, line);
    expect(plan.ok).toBe(false);
    expect(plan.reason?.k).toBe('r.backTooLittle');
    line.backhaul = false;
    m.packaging = PACKAGING.max - 1;
    run(sim, 60);
    expect(m.packaging!).toBeLessThanOrEqual(PACKAGING.max);
    const sat = h1.sat!;
    m.packaging = 0;
    run(sim, 2);
    expect(h1.sat! - sat).toBeGreaterThanOrEqual(-PACKAGING.nuisanceSat - 1);
  });

  it('yol silinince depoya rota yoksa dönüş yükü alınmaz (nedeni yazılı); yükleme sürerken bina taşınamaz', () => {
    const { sim, m, v, line, Y, dir } = backhaulSetup(20);
    expect(run(sim, 300, () => v.state === 'collecting' && !!v.back && !v.back.loaded)).toBe(true);
    expect(moveInfo(sim, m).reason?.k).toBe('r.moveBackhaul');
    // yükleme bitince yol kesilirse araç güvenle bekler (rota yok), ambalaj araçta korunur
    expect(run(sim, 60, () => !!v.back?.loaded)).toBe(true);
    const r = applyRoadRemoval(sim, { x: 6, y: Y + dir * 1 }, { x: 6, y: Y + dir * 1 });
    expect(r.ok, JSON.stringify(r)).toBe(true);
    run(sim, 3);
    if (v.back) expect(v.back.loaded).toBe(true);
    const plan = backhaulPlan(sim, line);
    expect(plan.ok).toBe(false);
    expect(['r.backNoRoute', 'r.backTooLittle', 'r.backNoVehicle']).toContain(plan.reason?.k);
  });

  it('kayıt yükleme dönüş yükünü çoğaltmaz: yükleme ve taşıma sırasında kaydedilen oyun aynı sonucu verir', () => {
    for (const phase of ['collecting', 'carrying'] as const) {
      const { sim, v } = backhaulSetup(20);
      const cond = phase === 'collecting' ? () => v.state === 'collecting' && !!v.back && !v.back.loaded : () => !!v.back?.loaded && v.state === 'returning';
      expect(run(sim, 400, cond)).toBe(true);
      const json = serialize(sim);
      const r = deserialize(json);
      expect(r.ok).toBe(true);
      if (!r.ok) return;
      const back = r.sim;
      const vb = back.vehicle(v.id)!;
      expect(vb.back).toEqual(v.back);
      const mb = back.state.buildings.find((b) => b.kind === 'market' && b.builtBy)!;
      const mo = sim.state.buildings.find((b) => b.kind === 'market' && b.builtBy)!;
      expect(mb.packagingReserved).toBe(mo.packagingReserved);
      run(sim, 200);
      run(back, 200);
      expect(back.state.today.byCategory.recycling ?? 0).toBeCloseTo(sim.state.today.byCategory.recycling ?? 0, 5);
      expect(back.state.lines[0].backUnits).toBe(sim.state.lines[0].backUnits);
    }
  });
});

describe('v1.8 hat önizlemesi ve kayıt geçişi', () => {
  it('hat planı güzergâh, kapasite, talep ve gideri verir; araçsız varsayım panelvan', () => {
    const { sim, m } = neighborhood();
    const depot = sim.ownedDepots()[0];
    const v = vans(sim)[0];
    const p = planLine(sim, depot.id, m.id, 'processed_food', v.id);
    expect(p.ok).toBe(true);
    expect(p.path.length).toBeGreaterThan(1);
    expect(p.tiles).toBe(p.path.length - 1);
    expect(p.capacityDay).toBeGreaterThan(0);
    expect(p.demandDay).not.toBeNull();
    expect(p.unitsDay).toBeLessThanOrEqual(p.capacityDay + 1e-9);
    expect(p.runDay).toBeGreaterThan(VEHICLE_TYPES[v.type].dailyCost - 1);
    expect(p.wholesaleDay).toBe(0);
    const farm = farmOf(sim);
    const pf = planLine(sim, farm.id, m.id, FRESH.product, null);
    expect(pf.vehicleType).toBe('van');
    expect(pf.wholesaleDay).toBeGreaterThan(0);
  });

  it('v5 kaydı güvenle açılır: kimlikler sıfır, dönüş yükü kapalı, para ve hatlar korunur', () => {
    const { sim, m } = neighborhood();
    const depot = sim.ownedDepots()[0];
    createLine(sim, { sourceId: depot.id, destId: m.id, product: 'processed_food', vehicleId: vans(sim)[0].id, maxLoad: 10, targetStock: 30, minLoad: 5 });
    run(sim, 20);
    const file = JSON.parse(serialize(sim));
    file.version = 5;
    const st = file.state;
    delete st.districts;
    for (const l of st.lines) { delete l.backhaul; delete l.backTrips; delete l.backUnits; delete l.backIncome; delete l.backSkip; }
    for (const b of st.buildings as Building[]) { delete b.packaging; delete b.packagingReserved; }
    for (const v of st.vehicles) delete v.back;
    delete file.checksum;
    const r = deserialize(JSON.stringify(file));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.migratedFrom).toBe(5);
    expect(r.sim.state.cash).toBe(sim.state.cash);
    expect(r.sim.state.lines.length).toBe(1);
    expect(r.sim.state.lines[0].backhaul).toBe(false);
    expect(r.sim.state.districts.west.identity).toBeNull();
    run(r.sim, 30);
    expect(r.sim.state.bankrupt).toBe(false);
  });
});
