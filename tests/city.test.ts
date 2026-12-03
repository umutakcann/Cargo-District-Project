import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { assignVehicle, generateContract } from '../src/sim/contracts';
import { deserialize, serialize } from '../src/sim/save';
import { tickVehicles } from '../src/sim/fleet';
import { MAP_SIZE, SIM_DT } from '../src/config/balance';
import { BUILDS, CITY, ROADS } from '../src/config/city';
import {
  applyRoad, applyRoadRemoval, buyParcel, cancelConstruction, checkPlacement, demolish, entranceFor, parcelInfo, placeBuilding,
  planRoad, planRoadRemoval, siteSupply, updateServices, cityDaily, type Rot,
} from '../src/sim/city';
import type { Building, Point } from '../src/sim/types';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Başlangıç parselinde batı yolundan ayrılan dikey bir yol hattı ve yanındaki konut yeri. */
function layout(sim: Sim) {
  const p = sim.map.parcels.find((x) => x.starter)!;
  const n = sim.map.size;
  let Y = -1;
  for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y * n + 6] === 'road') Y = y;
  const dir = Y + 6 <= p.y1 ? 1 : -1;
  const a: Point = { x: 6, y: Y }, b: Point = { x: 6, y: Y + dir * 6 };
  // konut yolun doğusunda, girişi batıya (yola) bakar
  const hy = Y + dir * 3 - (dir < 0 ? 1 : 0);
  return { parcel: p, Y, dir, a, b, house: { x: 7, y: Math.min(hy, hy + dir) } };
}

function idle(sim: Sim) {
  return sim.state.vehicles.find((v) => v.state === 'idle' && !v.contractId)!;
}

function buildHouse(sim: Sim) {
  const L = layout(sim);
  expect(applyRoad(sim, L.a, L.b, 'local').ok).toBe(true);
  const rot: Rot = 3;
  const chk = checkPlacement(sim, 'house', L.house.x, L.house.y, rot);
  expect(chk.reason).toBeNull();
  const r = placeBuilding(sim, 'house', L.house.x, L.house.y, rot);
  expect(r.ok).toBe(true);
  return { L, site: sim.building(r.id!)! };
}

describe('harita, arazi ve başlangıç', () => {
  it('72×72 harita, başlangıç parseli sahipli, depoda başlangıç malzemesi ve tesis var', () => {
    const sim = Sim.newGame();
    expect(sim.map.size).toBe(MAP_SIZE);
    expect(sim.state.land.owned.length).toBe(1);
    const main = sim.ownedDepots()[0];
    expect(main.stock.materials).toBe(CITY.starterMaterials);
    expect(sim.state.buildings.some((b) => b.kind === 'materials')).toBe(true);
    const L = layout(sim);
    expect(L.Y).toBeGreaterThanOrEqual(0); // başlangıç parselinde şehre bağlı yol var
    expect(sim.connected({ x: 6, y: L.Y })).toBe(true);
  });

  it('komşu parsel satın alınabilir; uzak parsel ve seviye kilidi açıkça reddedilir', () => {
    const sim = Sim.newGame();
    sim.state.cash = 100000;
    const st = sim.map.parcels.find((p) => p.starter)!;
    const nb = sim.map.parcels.find((p) => p.gx === st.gx && Math.abs(p.gy - st.gy) === 1)!;
    const info = parcelInfo(sim, nb.id);
    expect(info.can.ok).toBe(true);
    expect(info.usable).toBeGreaterThan(50);
    const cash = sim.state.cash;
    expect(buyParcel(sim, nb.id).ok).toBe(true);
    expect(sim.state.cash).toBe(cash - info.price);
    expect(buyParcel(sim, nb.id)).toMatchObject({ ok: false, reason: { k: 'r.parcelOwned' } });
    const far = sim.map.parcels.find((p) => p.unlockLevel >= 2)!;
    expect(parcelInfo(sim, far.id).can).toMatchObject({ ok: false, reason: { k: 'r.levelRequired' } });
  });
});

describe('yollar', () => {
  it('sahip olunan arazide yol çizilir; maliyet ödenir; kayıtta tutulur', () => {
    const sim = Sim.newGame();
    const L = layout(sim);
    const plan = planRoad(sim, L.a, L.b, 'local');
    expect(plan.ok).toBe(true);
    const fresh = plan.tiles.filter((t) => t.state === 'new').length;
    expect(fresh).toBe(6);
    const cash = sim.state.cash;
    expect(applyRoad(sim, L.a, L.b, 'local').ok).toBe(true);
    expect(sim.state.cash).toBe(cash - fresh * ROADS.local.costPerTile);
    expect(sim.state.roadEdits.length).toBe(6);
    expect(sim.connected(L.b)).toBe(true);
    const r = deserialize(serialize(sim));
    expect(r.ok && r.sim.map.tiles[L.b.y * MAP_SIZE + L.b.x]).toBe('road');
  });

  it('sahip olunmayan araziye yol çizilemez; ana yol seviye ister ve gerçekten hızlıdır', () => {
    const sim = Sim.newGame();
    const st = sim.map.parcels.find((p) => p.starter)!;
    const other = sim.map.parcels.find((p) => !p.starter && !sim.state.land.owned.includes(p.id))!;
    const bad = planRoad(sim, { x: other.x0 + 2, y: other.y0 + 2 }, { x: other.x0 + 5, y: other.y0 + 2 }, 'local');
    expect(bad.ok).toBe(false);
    expect(planRoad(sim, { x: 2, y: st.y0 + 1 }, { x: 4, y: st.y0 + 1 }, 'main').reason?.k).toBe('r.levelRequired');
    // ana yol: aynı hattın zaman maliyeti düşer
    const L = layout(sim);
    applyRoad(sim, L.a, L.b, 'local');
    const before = sim.routeCost(L.a, L.b);
    sim.state.progress.level = ROADS.main.unlockLevel;
    expect(applyRoad(sim, L.a, L.b, 'main').ok).toBe(true);
    const after = sim.routeCost(L.a, L.b);
    expect(sim.routeTiles(L.a, L.b)).toBe(6);
    expect(after).toBeCloseTo(before / ROADS.main.speed, 1);
  });

  it('araç ana yolda gerçekten daha hızlı ilerler (aynı hat, aynı araç)', () => {
    const timeOver = (kind: 'local' | 'main') => {
      const sim = Sim.newGame();
      sim.state.progress.level = ROADS.main.unlockLevel;
      const L = layout(sim);
      expect(applyRoad(sim, L.a, L.b, 'local').ok).toBe(true);
      if (kind === 'main') expect(applyRoad(sim, L.a, L.b, 'main').ok).toBe(true);
      const v = idle(sim);
      const path = sim.path(L.a, L.b)!;
      expect(path.length).toBe(7);
      v.path = path;
      v.pathIndex = 0;
      v.segProgress = 0;
      v.state = 'returning';
      v.targetBuildingId = v.homeDepotId;
      let steps = 0;
      while (v.pathIndex < path.length - 1 && steps < 10000) {
        tickVehicles(sim, SIM_DT);
        steps++;
      }
      return steps;
    };
    const local = timeOver('local');
    const main = timeOver('main');
    expect(main).toBeLessThan(local);
    expect(local / main).toBeGreaterThan(1.4);
  });

  it('üzerinde araç olan ve giriş olan yol silinemez; bağlantı kesilecekse uyarılır', () => {
    const sim = Sim.newGame();
    const { L, site } = buildHouse(sim);
    // giriş hücresi
    const ent = planRoadRemoval(sim, site.access, site.access);
    expect(ent.reason?.k).toBe('r.roadIsEntrance');
    // şehrin hazır yolu
    expect(planRoadRemoval(sim, L.a, L.a).reason?.k).toBe('r.cityRoad');
    // hattın ucu: kaldırılabilir; konut girişini koparacak kısım uyarı verir
    const tail = planRoadRemoval(sim, L.b, L.b);
    expect(tail.ok).toBe(true);
    const mid = { x: L.a.x, y: L.a.y + L.dir };
    const cut = planRoadRemoval(sim, mid, mid);
    expect(cut.ok).toBe(true);
    expect(cut.disconnects).toContain(site.id);
    // araç üzerindeyken engel
    const v = sim.state.vehicles[0];
    v.path = [{ ...L.b }];
    v.pathIndex = 0;
    v.pos = { x: L.b.x + 0.5, y: L.b.y + 0.5, heading: 0 };
    expect(planRoadRemoval(sim, L.b, L.b).reason?.k).toBe('r.roadHasVehicle');
  });

  it('yol silinince yoldaki araç kaybolmaz/ışınlanmaz; rota yoksa bekler, yol gelince devam eder', () => {
    const sim = Sim.newGame();
    const { L, site } = buildHouse(sim);
    const c = siteSupply(sim, site).contracts[0];
    const v = idle(sim);
    expect(assignVehicle(sim, c.id, v.id).ok).toBe(true);
    // araç yüklemeyi bitirip şantiyeye doğru yola çıkana kadar
    run(sim, 300, () => v.state === 'to_delivery' && v.segProgress > 0);
    expect(v.state).toBe('to_delivery');
    const pos = { ...v.pos };
    // hattın şantiye girişine yakın bir hücresini sil (giriş değil, üzerinde araç yok)
    const cutAt = { x: L.a.x, y: L.a.y + L.dir };
    const plan = planRoadRemoval(sim, cutAt, cutAt);
    expect(plan.ok).toBe(true);
    expect(applyRoadRemoval(sim, cutAt, cutAt).ok).toBe(true);
    expect(Math.hypot(v.pos.x - pos.x, v.pos.y - pos.y)).toBeLessThan(1.01);
    run(sim, 120);
    expect(v.state).toBe('no_route');
    expect(sim.state.vehicles).toContain(v);
    // yolu geri çiz: araç kaldığı görevden devam eder ve teslim eder
    expect(applyRoad(sim, cutAt, cutAt, 'local').ok).toBe(true);
    run(sim, 400, () => (site.construction?.delivered ?? BUILDS.house.materials) >= BUILDS.house.materials);
    expect(site.kind === 'house' || site.construction!.delivered === BUILDS.house.materials).toBe(true);
  });
});

describe('paket 1: şehir içi yol, market ve açılış siparişi', () => {
  it('şehir içindeki boş alana yol çizilebilir; şehirde bina yalnızca arsaya kurulur', () => {
    const sim = Sim.newGame();
    const n = sim.map.size, c = sim.map.city;
    let spot: Point | null = null;
    for (let y = c.y0 + 1; y < c.y1 && !spot; y++)
      for (let x = c.x0 + 1; x < c.x1 - 3 && !spot; x++) {
        const ok = [0, 1, 2, 3].every((k) => { const i = y * n + x + k; return sim.map.tiles[i] === 'grass' && !sim.map.blocked[i] && !sim.state.buildings.some((b) => x + k >= b.x && x + k < b.x + b.w && y >= b.y && y < b.y + b.h); });
        if (ok) spot = { x, y };
      }
    expect(spot).not.toBeNull();
    const plan = planRoad(sim, spot!, { x: spot!.x + 3, y: spot!.y }, 'local');
    expect(plan.ok).toBe(true);
    expect(checkPlacement(sim, 'house', spot!.x, spot!.y, 0).reason?.k).toBe('r.cityLotOnly');
  });

  it('market Seviye 1’de açık; oyuncunun marketi dış sözleşme almaz (dağıtım hattıyla beslenir)', () => {
    const sim = Sim.newGame();
    expect(BUILDS.market.unlockLevel).toBe(1);
    const L = layout(sim);
    expect(applyRoad(sim, L.a, L.b, 'local').ok).toBe(true);
    const r = placeBuilding(sim, 'market', L.house.x, L.house.y, 3 as Rot);
    expect(r.ok).toBe(true);
    const site = sim.building(r.id!)!;
    site.construction!.delivered = site.construction!.required;
    site.construction!.phase = 'frame';
    site.construction!.phaseTime = 999;
    run(sim, 2);
    expect(site.kind).toBe('market');
    for (let i = 0; i < 200; i++) generateContract(sim);
    expect(sim.state.contracts.some((c) => c.destId === site.id && !c.internal)).toBe(false);
  });
});

describe('yerleştirme ve inşaat', () => {
  it('döndürme girişi doğru taşır ve giriş yola bakmalıdır', () => {
    expect(entranceFor(10, 10, 2, 2, 0)).toEqual({ x: 11, y: 12 });
    expect(entranceFor(10, 10, 2, 2, 1)).toEqual({ x: 12, y: 11 });
    expect(entranceFor(10, 10, 2, 2, 2)).toEqual({ x: 11, y: 9 });
    expect(entranceFor(10, 10, 2, 2, 3)).toEqual({ x: 9, y: 11 });
    const sim = Sim.newGame();
    const L = layout(sim);
    applyRoad(sim, L.a, L.b, 'local');
    expect(checkPlacement(sim, 'house', L.house.x, L.house.y, 1).reason?.k).toBe('r.entranceNoRoad');
    expect(checkPlacement(sim, 'house', L.house.x, L.house.y, 3).ok).toBe(true);
    // yolun üstüne / sahip olunmayan araziye / kalıcı dekora yerleştirilemez
    expect(checkPlacement(sim, 'house', L.a.x, L.a.y + L.dir, 0).ok).toBe(false);
    const other = sim.map.parcels.find((p) => !sim.state.land.owned.includes(p.id))!;
    expect(checkPlacement(sim, 'house', other.x0 + 3, other.y0 + 3, 0).reason?.k).toMatch(/notOwned|entranceNoRoad|blockedTile/);
  });

  it('malzeme araçla taşınır, iki kez sayılmaz, inşaat aşamaları ve tamamlanma tek sefer', () => {
    const sim = Sim.newGame();
    const main = sim.ownedDepots()[0];
    const { site } = buildHouse(sim);
    expect(site.kind).toBe('site');
    const sup = siteSupply(sim, site);
    expect(sup.contracts.length).toBe(1);
    const c = sup.contracts[0];
    expect(c.internal).toBe(true);
    expect(c.sourceId).toBe(main.id); // önce kendi deposu (ücretsiz)
    expect(main.reserved.materials).toBe(BUILDS.house.materials);
    const cash = sim.state.cash;
    const v = idle(sim);
    expect(assignVehicle(sim, c.id, v.id).ok).toBe(true);
    let completed = 0;
    let maxDelivered = 0;
    run(sim, 600, () => {
      maxDelivered = Math.max(maxDelivered, site.construction?.delivered ?? 0);
      completed += sim.drainEvents().game.filter((e) => e.type === 'construction_completed').length;
      return site.kind === 'house';
    });
    expect(site.kind).toBe('house');
    expect(completed).toBe(1);
    expect(maxDelivered).toBeLessThanOrEqual(BUILDS.house.materials);
    expect(main.stock.materials).toBe(CITY.starterMaterials - BUILDS.house.materials);
    // nüfus kademeli yerleşir
    expect(site.residents).toBe(0);
    run(sim, 30);
    expect(site.residents!).toBeGreaterThan(0);
    expect(site.residents!).toBeLessThanOrEqual(BUILDS.house.residents!);
    // iç sevkiyat gelir üretmez (yalnızca yakıt gideri)
    // (bölüm görevi ödülleri ayrı kalemdir ve hariç tutulur)
    expect(sim.state.cash - (sim.state.today.byCategory.chapter ?? 0)).toBeLessThanOrEqual(cash);
    expect(sim.state.today.byCategory.contract ?? 0).toBe(0);
    expect(c.payment).toBe(0);
  });

  it('kaydet/yükle devam eden inşaatı ve taşımayı korur; teslimat iki kez sayılmaz', () => {
    const sim = Sim.newGame();
    const { site } = buildHouse(sim);
    const c = siteSupply(sim, site).contracts[0];
    const v = idle(sim);
    assignVehicle(sim, c.id, v.id);
    run(sim, 300, () => v.state === 'unloading');
    const r = deserialize(serialize(sim));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s2 = r.sim;
    const site2 = s2.building(site.id)!;
    expect(site2.construction).toEqual(site.construction);
    run(s2, 600, () => site2.kind === 'house');
    expect(site2.kind).toBe('house');
    // aynı malzeme iki kez sayılmadı: depodaki toplam düşüş tam ihtiyaç kadar
    expect(s2.ownedDepots()[0].stock.materials).toBe(CITY.starterMaterials - BUILDS.house.materials);
  });

  it('bir yük aynı anda iki araca verilmez', () => {
    const sim = Sim.newGameClassic();
    const { site } = buildHouse(sim);
    const c = siteSupply(sim, site).contracts[0];
    const [v1, v2] = sim.state.vehicles;
    expect(assignVehicle(sim, c.id, v1.id).ok).toBe(true);
    expect(assignVehicle(sim, c.id, v2.id).ok).toBe(false);
  });

  it('iptal: araç yoldayken engellenir; değilse para kısmen, malzeme tamamen geri döner', () => {
    const sim = Sim.newGame();
    const main = sim.ownedDepots()[0];
    const { site } = buildHouse(sim);
    const c = siteSupply(sim, site).contracts[0];
    const v = idle(sim);
    assignVehicle(sim, c.id, v.id);
    expect(cancelConstruction(sim, site.id)).toMatchObject({ ok: false, reason: { k: 'r.siteVehicleEnRoute' } });
    run(sim, 600, () => c.status === 'completed');
    expect(c.status).toBe('completed');
    if (site.kind !== 'site') return; // malzeme tamamlandıysa ve bina bittiyse iptal yok
    const cash = sim.state.cash;
    const before = main.stock.materials ?? 0;
    const delivered = site.construction!.delivered;
    expect(cancelConstruction(sim, site.id).ok).toBe(true);
    expect(sim.state.cash).toBe(cash + Math.round(BUILDS.house.cost * BUILDS.house.refundRatio));
    expect(main.stock.materials).toBe(before + delivered);
    expect(sim.building(site.id)).toBeUndefined();
  });

  it('iptal (araç atanmadan): ayrılmış malzeme serbest kalır', () => {
    const sim = Sim.newGame();
    const main = sim.ownedDepots()[0];
    const { site } = buildHouse(sim);
    expect(main.reserved.materials).toBe(BUILDS.house.materials);
    expect(cancelConstruction(sim, site.id).ok).toBe(true);
    expect(main.reserved.materials).toBe(0);
    expect(main.stock.materials).toBe(CITY.starterMaterials);
  });

  it('yıkım: konut iade ile yıkılır; araçlı/stoklu depo ve şehir binaları yıkılamaz', () => {
    const sim = Sim.newGame();
    const { site } = buildHouse(sim);
    const c = siteSupply(sim, site).contracts[0];
    assignVehicle(sim, c.id, idle(sim).id);
    run(sim, 900, () => site.kind === 'house');
    expect(site.kind).toBe('house');
    const cash = sim.state.cash;
    expect(demolish(sim, site.id).ok).toBe(true);
    expect(sim.state.cash).toBe(cash + Math.round(BUILDS.house.cost * BUILDS.house.refundRatio));
    const main = sim.ownedDepots()[0];
    expect(demolish(sim, main.id).ok).toBe(false);
    const market = sim.state.buildings.find((b) => b.kind === 'market')!;
    expect(demolish(sim, market.id)).toMatchObject({ ok: false, reason: { k: 'r.cannotDemolish' } });
  });
});

describe('şehir ekonomisi', () => {
  it('market erişimi şehir gelirini ve market talebini değiştirir', () => {
    const sim = Sim.newGame();
    const { site } = buildHouse(sim);
    // inşaatı doğrudan tamamla (bu test yalnızca hizmet hesabını ölçer)
    site.kind = 'house';
    site.construction = undefined;
    updateServices(sim);
    site.residents = 14;
    const served = site.supplied;
    const before = sim.state.cash;
    cityDaily(sim);
    const income = sim.state.cash - before;
    // v1.7: vergi = sakin × vergi × (market erişimi) × memnuniyet çarpanı (0,8 + 0,4 × memnuniyet/100)
    const satMul = 0.8 + (0.4 * (site.sat ?? 40)) / 100;
    const full = 14 * CITY.taxPerResidentPerDay * satMul;
    expect(income).toBe(Math.round(served ? full : full * CITY.noMarketTaxMul));
    if (served) {
      const m = sim.state.buildings.filter((b) => b.kind === 'market').find((x) => (x.demand ?? 0) > 0);
      expect(m).toBeTruthy();
    }
  });

  it('iç transfer para üretmez: hiçbir ödemeli sözleşme iki kendi deposu arasında değildir', () => {
    const sim = Sim.newGame();
    for (let i = 0; i < 400; i++) generateContract(sim);
    const own = new Set(sim.ownedDepots().map((b) => b.id));
    for (const c of sim.state.contracts) {
      if (own.has(c.sourceId) && own.has(c.destId)) expect(c.payment).toBe(0);
      if (c.internal) expect(c.payment).toBe(0);
    }
  });
});

export type { Building };
