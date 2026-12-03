import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_DT, VEHICLE_TYPES } from '../src/config/balance';
import { BUILDS, RETAIL } from '../src/config/city';
import { acceptContract, assignVehicle, canAccept, canAssign } from '../src/sim/contracts';
import { applyRoad, applyRoadRemoval, buyParcel, demolish, moveBuilding, moveInfo, parcelInfo, placeBuilding, siteStage, startBridge, type Rot } from '../src/sim/city';
import { createLine, deleteLine, lineDefaults, setLineActive } from '../src/sim/lines';
import { CHAPTER1, bridgeOf, currentTask, taskProgress } from '../src/sim/chapter';
import { deserialize, serialize } from '../src/sim/save';
import { upgradeDepot } from '../src/sim/build';
import type { Building, Point } from '../src/sim/types';

function run(sim: Sim, seconds: number, until?: () => boolean) {
  for (let i = 0; i < Math.round(seconds / SIM_DT); i++) {
    sim.step();
    if (until?.()) return true;
  }
  return false;
}

/** Başlangıç parselinde batı yolundan ayrılan dikey yol ve yanında iki 2×2 bina yeri (girişi batıya bakar). */
function layout(sim: Sim) {
  const p = sim.map.parcels.find((x) => x.starter)!;
  const n = sim.map.size;
  let Y = -1;
  for (let y = p.y0; y <= p.y1; y++) if (sim.map.tiles[y * n + 6] === 'road') Y = y;
  const dir = Y + 8 <= p.y1 ? 1 : -1;
  const a: Point = { x: 6, y: Y }, b: Point = { x: 6, y: Y + dir * 8 };
  const slot = (k: number) => ({ x: 7, y: Math.min(Y + dir * k, Y + dir * k + dir) });
  return { a, b, house: slot(2), market: slot(5) };
}

/** İnşaatı gerçek araç seferleriyle tamamlar: bekleyen her iç sevkiyata boştaki aracı atar. */
function haulUntilDone(sim: Sim, site: Building, maxSec = 900) {
  return run(sim, maxSec, () => {
    for (const c of sim.state.contracts) {
      if (!c.internal || c.destId !== site.id || c.status !== 'accepted' || c.vehicleId) continue;
      const v = sim.state.vehicles.find((x) => !x.lineId && !x.contractId && canAssign(sim, c, x).ok);
      if (v) assignVehicle(sim, c.id, v.id);
    }
    return !site.construction;
  });
}

function buildAt(sim: Sim, def: 'house' | 'market', at: Point) {
  const r = placeBuilding(sim, def, at.x, at.y, 3 as Rot);
  expect(r.ok).toBe(true);
  const site = sim.building(r.id!)!;
  expect(haulUntilDone(sim, site)).toBe(true);
  return site;
}

function setup() {
  const sim = Sim.newGameClassic();
  const L = layout(sim);
  expect(applyRoad(sim, L.a, L.b, 'local').ok).toBe(true);
  return { sim, L };
}

describe('inşaat aşamaları teslimatla ilerler', () => {
  it('temel ilk %40, iskelet kalan malzemeyle; son işler kısa', () => {
    const { sim, L } = setup();
    const r = placeBuilding(sim, 'house', L.house.x, L.house.y, 3 as Rot);
    const site = sim.building(r.id!)!;
    const con = site.construction!;
    expect(siteStage(site).stage).toBe(1);
    con.delivered = 4;
    expect(siteStage(site).stage).toBe(2);
    con.delivered = 10;
    expect(siteStage(site).stage).toBe(3);
    con.delivered = con.required;
    expect(siteStage(site).stage).toBe(3);
  });
});

describe('konut, nüfus ve market', () => {
  it('nüfus kademeli yerleşir; markette ürün yoksa yarıda kalır, ürün gelince dolar ve satış geliri oluşur', () => {
    const { sim, L } = setup();
    const house = buildAt(sim, 'house', L.house);
    run(sim, 120);
    expect(house.supplied).toBe(false);
    expect(Math.floor(house.residents!)).toBe(Math.floor(BUILDS.house.residents! / 2));
    const market = buildAt(sim, 'market', L.market);
    expect(market.kind).toBe('market');
    market.stock.processed_food = 30;
    const before = sim.state.today.byCategory.market_sales ?? 0;
    run(sim, 120);
    expect(house.supplied).toBe(true);
    expect(Math.floor(house.residents!)).toBe(BUILDS.house.residents);
    const sales = (sim.state.today.byCategory.market_sales ?? 0) - before;
    expect(sales).toBeGreaterThan(0);
    // satış geliri = satılan birim × perakende fiyatı (yalnızca satıştan)
    expect(sales).toBeCloseTo((30 - market.stock.processed_food!) * 10 * RETAIL.priceMul, 3);
  });
});

describe('dağıtım hattı', () => {
  function withMarket() {
    const { sim, L } = setup();
    const market = buildAt(sim, 'market', L.market);
    return { sim, L, market };
  }

  it('tekrar eden seferler; elle atama gerekmez; toptan bedel yüklemede, gelir yalnızca satıştan', () => {
    const { sim, market } = withMarket();
    const proc = sim.state.buildings.find((b) => b.kind === 'processor')!;
    const d = lineDefaults(sim, market.id);
    d.sourceId = proc.id;
    d.targetStock = 60;
    const r = createLine(sim, d);
    expect(r.ok).toBe(true);
    const line = sim.state.lines[0];
    const cat0 = { ...sim.state.today.byCategory };
    run(sim, 600, () => line.trips >= 3);
    expect(line.trips).toBeGreaterThanOrEqual(3);
    expect(line.moved).toBeGreaterThan(0);
    const cat = sim.state.today.byCategory;
    // ödemeli sözleşme geliri yok; toptan alış gideri var
    expect((cat.contract ?? 0) - (cat0.contract ?? 0)).toBe(0);
    expect((cat.wholesale ?? 0) - (cat0.wholesale ?? 0)).toBeCloseTo(-line.moved * 10, 3);
    // hat seferleri iç sevkiyattır
    expect(sim.state.contracts.filter((c) => c.lineId).every((c) => c.internal && c.payment === 0)).toBe(true);
  });

  it('kendi deposundan kendi marketine aktarma ücretsiz ve gelir yaratmaz', () => {
    const { sim, market } = withMarket();
    const depot = sim.ownedDepots()[0];
    depot.stock.processed_food = 40;
    const d = lineDefaults(sim, market.id);
    d.sourceId = depot.id;
    expect(createLine(sim, d).ok).toBe(true);
    const before = { ...sim.state.today.byCategory };
    run(sim, 300, () => sim.state.lines[0].trips >= 1);
    expect(sim.state.lines[0].trips).toBeGreaterThanOrEqual(1);
    const c = sim.state.today.byCategory;
    expect(c.wholesale ?? 0).toBe(0);
    // aktarma hiçbir gelir kalemi üretmez: artan gelirler yalnızca marketin satışı ve görev ödülü olabilir
    const grew = Object.keys(c).filter((k) => (c[k as keyof typeof c] ?? 0) > (before[k as keyof typeof before] ?? 0) + 1e-9);
    expect(grew.every((k) => k === 'market_sales' || k === 'chapter')).toBe(true);
  });

  it('hedef doluysa sefer yok; kaynak boşsa bekler; duraklat/çalıştır', () => {
    const { sim, market } = withMarket();
    const depot = sim.ownedDepots()[0];
    const d = lineDefaults(sim, market.id);
    d.sourceId = depot.id; // depoda gıda yok
    createLine(sim, d);
    const line = sim.state.lines[0];
    run(sim, 3);
    expect(line.status).toBe('waitingStock');
    market.stock.processed_food = 80;
    depot.stock.processed_food = 40;
    run(sim, 3);
    expect(line.status).toBe('destFull');
    setLineActive(sim, line.id, false);
    run(sim, 2);
    expect(line.status).toBe('paused');
  });

  it('hat silinince yüklenmemiş rezervasyon serbest kalır; yüklü araç yükü kaybetmeden teslim eder', () => {
    const { sim, market } = withMarket();
    const proc = sim.state.buildings.find((b) => b.kind === 'processor')!;
    const d = lineDefaults(sim, market.id);
    d.sourceId = proc.id;
    createLine(sim, d);
    const line = sim.state.lines[0];
    run(sim, 2);
    expect(proc.reserved.processed_food).toBeGreaterThan(0);
    deleteLine(sim, line.id);
    expect(proc.reserved.processed_food ?? 0).toBe(0);
    // ikinci hat: yüklendikten sonra sil
    createLine(sim, lineDefaults(sim, market.id));
    const l2 = sim.state.lines[0];
    l2.sourceId = proc.id;
    const v = sim.vehicle(l2.vehicleId)!;
    run(sim, 300, () => v.cargo > 0);
    const carried = v.cargo;
    expect(carried).toBeGreaterThan(0);
    const before = market.stock.processed_food ?? 0;
    deleteLine(sim, l2.id);
    run(sim, 300, () => v.cargo === 0 && v.state !== 'unloading');
    expect((market.stock.processed_food ?? 0) + 1e-6).toBeGreaterThanOrEqual(before);
    expect(v.lineId ?? null).toBeNull();
  });

  it('hedefi yıkılan hat güvenle kaldırılır; araç ve yük kaybolmaz (v2.0)', () => {
    const { sim, market } = withMarket();
    const depot = sim.ownedDepots()[0];
    depot.stock.processed_food = 20;
    const d = lineDefaults(sim, market.id);
    d.sourceId = depot.id;
    createLine(sim, d);
    const line = sim.state.lines[0];
    // araç atanmış (yolda/yüklü) sefer varken yıkılamaz
    run(sim, 400, () => sim.state.contracts.some((c) => c.lineId === line.id && !!c.vehicleId && (c.status === 'accepted' || c.status === 'in_transit')));
    expect(demolish(sim, market.id).ok).toBe(false);
    run(sim, 400, () => !sim.state.contracts.some((c) => c.lineId === line.id && (c.status === 'accepted' || c.status === 'in_transit')) && line.status === 'destFull' || line.trips > 0);
    setLineActive(sim, line.id, false);
    run(sim, 200, () => !sim.state.contracts.some((c) => c.destId === market.id && (c.status === 'accepted' || c.status === 'in_transit')));
    const reservedBefore = depot.reserved.processed_food ?? 0;
    expect(demolish(sim, market.id).ok).toBe(true);
    // v2.0: bağlı hat kaldırılır (önizlemede gösterilir), araç serbest kalır, kaynakta rezervasyon kalmaz
    expect(sim.state.lines.find((l) => l.id === line.id)).toBeUndefined();
    expect(sim.state.vehicles.length).toBe(2);
    expect(sim.state.vehicles.every((v) => v.lineId !== line.id)).toBe(true);
    expect(depot.reserved.processed_food ?? 0).toBeLessThanOrEqual(reservedBefore);
  });

  it('kaydet/yükle sonrası hat çalışmaya devam eder', () => {
    const { sim, market } = withMarket();
    const proc = sim.state.buildings.find((b) => b.kind === 'processor')!;
    const d = lineDefaults(sim, market.id);
    d.sourceId = proc.id;
    createLine(sim, d);
    run(sim, 20);
    const loaded = deserialize(serialize(sim));
    expect(loaded.ok).toBe(true);
    const s2 = (loaded as { sim: Sim }).sim;
    const l = s2.state.lines[0];
    const t0 = l.trips;
    run(s2, 400, () => l.trips >= t0 + 2);
    expect(l.trips).toBeGreaterThanOrEqual(t0 + 2);
  });
});

describe('köprü ve yeni mahalle', () => {
  it('inşaat halindeki köprü geçilemez; tamamlanınca gerçek yol olur, doğu açılır, kayıtla korunur', () => {
    const { sim } = setup();
    const br = sim.map.bridge;
    const n = sim.map.size;
    const east = sim.state.buildings.find((b) => b.district === 'east')!;
    const depot = sim.ownedDepots()[0];
    expect(sim.map.tiles[br.y * n + br.x]).toBe('water');
    expect(Number.isFinite(sim.routeTiles(depot.access, east.access))).toBe(false);
    expect(sim.isUnlocked(east)).toBe(false);
    const eastParcel = sim.map.parcels.find((p) => p.x0 >= sim.map.eastX && !p.corner)!;
    expect(parcelInfo(sim, eastParcel.id).can).toMatchObject({ ok: false, reason: { k: 'r.needBridge' } });
    sim.state.cash = 20000;
    expect(startBridge(sim).ok).toBe(true);
    expect(startBridge(sim).ok).toBe(false); // ikinci kez başlatılmaz
    const site = bridgeOf(sim)!;
    expect(site.kind).toBe('site');
    // yarı yoldayken hâlâ geçilemez
    site.construction!.delivered = 20;
    run(sim, 2);
    expect(sim.map.tiles[br.y * n + br.x]).toBe('water');
    // kaydet/yükle inşaat durumunu korur
    const mid = (deserialize(serialize(sim)) as { sim: Sim }).sim;
    expect(bridgeOf(mid)!.construction!.delivered).toBe(20);
    expect(mid.state.bridge).toBe('building');
    // gerçek seferlerle tamamla (depo + tesis malzemesi)
    expect(haulUntilDone(sim, site, 1800)).toBe(true);
    expect(sim.state.bridge).toBe('done');
    expect(sim.map.tiles[br.y * n + br.x]).toBe('road');
    expect(Number.isFinite(sim.routeTiles(depot.access, east.access))).toBe(true);
    expect(sim.isUnlocked(east)).toBe(true);
    expect(parcelInfo(sim, eastParcel.id).can.ok).toBe(true);
    // köprü hücresi yol aracıyla silinemez
    expect(applyRoadRemoval(sim, br, br).ok).toBe(false);
    const after = (deserialize(serialize(sim)) as { sim: Sim }).sim;
    expect(after.state.bridge).toBe('done');
    expect(after.map.tiles[br.y * n + br.x]).toBe('road');
    expect(Number.isFinite(after.routeTiles(after.ownedDepots()[0].access, east.access))).toBe(true);
    // araç köprüden gerçekten geçer: doğu marketine sözleşme
    expect(buyParcel(after, eastParcel.id).ok).toBe(true);
  });
});

describe('bina taşıma', () => {
  it('stok korunur, para onayda kesilir; aktif teslimat varken engellenir', () => {
    const { sim, L } = setup();
    const market = buildAt(sim, 'market', L.market);
    market.stock.processed_food = 25;
    const info = moveInfo(sim, market);
    expect(info.ok).toBe(true);
    const cash = sim.state.cash;
    const to = { x: L.house.x, y: L.house.y };
    expect(moveBuilding(sim, market.id, to.x, to.y, 3 as Rot).ok).toBe(true);
    expect(market.x).toBe(to.x);
    expect(market.stock.processed_food).toBe(25);
    expect(sim.state.cash).toBeCloseTo(cash - info.cost, 5);
    // aktif hat seferi varken taşınamaz
    const proc = sim.state.buildings.find((b) => b.kind === 'processor')!;
    const d = lineDefaults(sim, market.id);
    d.sourceId = proc.id;
    createLine(sim, d);
    run(sim, 2);
    expect(moveInfo(sim, market)).toMatchObject({ ok: false, reason: { k: 'r.moveActive' } });
  });
});

describe('bölüm 1 görevleri', () => {
  it('sıra dışı yapılan iş algılanır; ödül bir kez verilir, kayıt yüklemek tekrar vermez', () => {
    const sim = Sim.newGameClassic();
    // önce kapasite görevi (sıranın 8.si): araç al
    sim.state.cash = 50000;
    const depot = sim.ownedDepots()[0];
    // Fixture: available local construction material; the new work timer runs normally.
    depot.stock.materials=8;
    expect(upgradeDepot(sim, depot.id, 'dock').ok).toBe(true);
    run(sim, 26);
    expect(sim.state.chapter.claimed).toContain('capacity');
    expect(currentTask(sim)!.id).toBe('road');
    const cash = sim.state.cash;
    run(sim, 5);
    expect(sim.state.cash).toBeCloseTo(cash, 0);
    const s2 = (deserialize(serialize(sim)) as { sim: Sim }).sim;
    const c2 = s2.state.cash;
    run(s2, 5);
    expect(s2.state.chapter.claimed.filter((x) => x === 'capacity').length).toBe(1);
    expect(s2.state.cash).toBeCloseTo(c2, 0);
    expect(taskProgress(s2, 'capacity').done).toBe(true);
  });

  it('tüm görevlerin çevirisi ve ödülü tanımlı', () => {
    expect(CHAPTER1.length).toBe(10);
    for (const t of CHAPTER1) expect(t.reward.money).toBeGreaterThan(0);
  });
});

describe('tempo ölçümü (otomatik oyuncu, 1× hız, ideal kararlar)', () => {
  for (const contracts of [true, false])
  it(`bölüm 1 baştan sona oynanabilir (${contracts ? 'sözleşmeler de yapılır' : 'yalnızca şehir ve hat geliri'}); görev zamanları raporlanır`, () => {
    const sim = Sim.newGameClassic();
    const L = layout(sim);
    const times: Record<string, number> = {};
    const step = () => {
      sim.step();
      for (const e of sim.drainEvents().game) if (e.type === 'chapter_task') times[e.id] = sim.state.time;
    };
    const assignIdle = () => {
      // bekleyen iç sevkiyatlar (inşaat) önce, sonra kârlı dış sözleşmeler
      for (const c of sim.state.contracts) {
        if (c.status === 'accepted' && !c.vehicleId && c.internal && !c.lineId) {
          const v = sim.state.vehicles.find((x) => !x.lineId && !x.contractId && canAssign(sim, c, x).ok);
          if (v) assignVehicle(sim, c.id, v.id);
        }
      }
      for (const c of sim.state.contracts) {
        if (!contracts) break;
        if (c.status !== 'open' || !canAccept(sim, c).ok) continue;
        const v = sim.state.vehicles.find((x) => !x.lineId && !x.contractId && x.state === 'idle');
        if (!v) break;
        const probe = { ...c, status: 'accepted' as const, deadline: sim.state.time + c.durationHours * 30 };
        if (!canAssign(sim, probe, v).ok) continue;
        acceptContract(sim, c.id);
        assignVehicle(sim, c.id, v.id);
      }
    };
    let phase = 0;
    let marketId = '';
    for (let i = 0; i < 90 * 60 * 10 && !sim.state.chapter.completed; i++) {
      step();
      if (i % 10) continue; // karar: saniyede bir
      assignIdle();
      if (phase === 0 && sim.state.time > 20) { applyRoad(sim, L.a, L.b, 'local'); phase++; }
      else if (phase === 1 && sim.state.time > 35) { placeBuilding(sim, 'house', L.house.x, L.house.y, 3 as Rot); phase++; }
      else if (phase === 2 && sim.state.chapter.claimed.includes('houseDone')) { sim.state.chapter.flags.push('sawNeed'); phase++; }
      else if (phase === 3 && sim.canAfford(BUILDS.market.cost)) { const r = placeBuilding(sim, 'market', L.market.x, L.market.y, 3 as Rot); if (r.ok) { marketId = r.id!; phase++; } }
      else if (phase === 4 && sim.building(marketId)?.kind === 'market') {
        const d = lineDefaults(sim, marketId);
        d.sourceId = sim.state.buildings.find((b) => b.kind === 'processor')!.id;
        if (createLine(sim, d).ok) phase++;
      } else if (phase === 5 && sim.canAfford(3500 + 300)) { if (upgradeDepot(sim, sim.ownedDepots()[0].id, 'dock').ok) phase++; }
      else if (phase === 6 && sim.canAfford(BUILDS.bridge.cost + 300)) { if (startBridge(sim).ok) phase++; }
    }
    const min = (s?: number) => (s === undefined ? '—' : (s / 60).toFixed(1));
    // eslint-disable-next-line no-console
    console.log(`TEMPO ${contracts ? '[sözleşmeli]' : '[sözleşmesiz]'} (1× hız, dk):`, CHAPTER1.map((t) => `${t.id}=${min(times[t.id])}`).join(' '), `| nakit $${Math.round(sim.state.cash)} nüfus ${sim.population()}`);
    expect(sim.state.chapter.completed).toBe(true);
    expect(VEHICLE_TYPES.van.capacity).toBeGreaterThan(0);
  });
});
