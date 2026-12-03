import { describe, expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { SIM_DT } from '../src/config/balance';
import { BUILDS, HOUSING, type BuildDefId } from '../src/config/city';
import { applyRoad, placeBuilding, demolishInfo, moveInfo, demolish, type Rot } from '../src/sim/city';
import { updateServices } from '../src/sim/services';
import { startHouseUpgrade, cancelHouseUpgrade, cancelUpgradeInfo, onUpgradeUnload, upgradeSupply, upgradeStage } from '../src/sim/upgrade';
import { deserialize, serialize } from '../src/sim/save';
import { buildingActions } from '../src/game/actions';
import type { Point } from '../src/sim/types';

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


/** Market + park + okul: konut "Yükseltilebilir" olur (kendiliğinden yükselmez). */
function readyHouse() {
  const s = setup();
  const { sim, E, W } = s;
  openBridge(sim);
  const h = build(sim, 'house', E(1), 3);
  const m = build(sim, 'market', W(5), 1);
  build(sim, 'park', E(3), 3);
  build(sim, 'school', W(1, 3), 1);
  const feed = () => { m.stock.processed_food = 80; m.service = 1; };
  feed();
  updateServices(sim);
  for (let i = 0; i < HOUSING.upgradeSec + 3 && !h.dev?.ready; i++) { feed(); updateServices(sim, 1); }
  expect(h.dev?.ready).toBe(true);
  expect(h.level).toBe(1);
  const d = sim.ownedDepots()[0];
  d.stock.materials = 60;
  return { ...s, h, m, feed };
}

describe('v2.0 oyuncu onaylı konut yükseltmesi', () => {
  it('hazır konut menüde vurgulu; onay öncesi para kesilmez, onayda bir kez kesilir ve sevkiyat planlanır', () => {
    const { sim, h } = readyHouse();
    const cash = sim.state.cash;
    const up = buildingActions(sim, h).find((a) => a.id === 'upgrade')!;
    expect(up.reason).toBeNull();
    expect(up.highlight).toBe(true);
    expect(sim.state.cash).toBe(cash);
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    expect(sim.state.cash).toBe(cash - HOUSING.upgrade[2].cost);
    expect(startHouseUpgrade(sim, h.id).ok).toBe(false);
    expect(sim.state.cash).toBe(cash - HOUSING.upgrade[2].cost);
    const sup = upgradeSupply(sim, h);
    expect(sup.inbound).toBe(HOUSING.upgrade[2].materials);
    expect(sim.ownedDepots()[0].reserved.materials).toBe(HOUSING.upgrade[2].materials);
    // menü artık yükselt yerine malzeme taşıma gösterir; taşıma/kaldırma süren yükseltmede nedenle pasif
    const acts = buildingActions(sim, h);
    expect(acts.map((a) => a.id)).toContain('haul');
    expect(acts.find((a) => a.id === 'move')!.reason?.k).toBe('r.moveUpgrading');
    expect(demolishInfo(sim, h).reason?.k).toBe('r.demolishUpgrading');
    expect(moveInfo(sim, h).ok).toBe(false);
  });

  it('yükseltme sürerken sakinler kalmaz kaybolmaz, kapasite eski kademede; aşamalar simülasyondan türer', () => {
    const { sim, h, feed } = readyHouse();
    h.residents = 12;
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    expect(upgradeStage(h).stage).toBe(1);
    onUpgradeUnload(sim, h, 4);
    expect(upgradeStage(h).stage).toBe(3);
    for (let i = 0; i < 5; i++) { feed(); updateServices(sim, 1); }
    expect(h.residents).toBeGreaterThanOrEqual(12 - 0.001);
    expect(h.residents).toBeLessThanOrEqual(HOUSING.capacity[1]);
    onUpgradeUnload(sim, h, 100); // fazlası sayılmaz
    expect(h.upgrade!.delivered).toBe(h.upgrade!.required);
    expect(h.upgrade!.phase).toBe('work');
    expect(h.stock.materials ?? 0).toBe(0);
    run(sim, HOUSING.upgrade[2].workSec + 2, () => h.level === 2);
    expect(h.level).toBe(2);
    expect(h.upgrade).toBeUndefined();
    // planlanmış ama taşınmamış sevkiyat kapanır, depo rezervi serbest kalır
    expect(sim.ownedDepots()[0].reserved.materials ?? 0).toBe(0);
  });

  it('kaydet/yükle yükseltme durumunu, ödenen bedeli ve teslim edilen malzemeyi korur (çift ödeme yok)', () => {
    const { sim, h } = readyHouse();
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    onUpgradeUnload(sim, h, 3);
    const cash = sim.state.cash;
    const r = deserialize(serialize(sim));
    if (!r.ok) throw new Error('yüklenemedi');
    const sim2 = r.sim;
    const h2 = sim2.building(h.id)!;
    expect(h2.upgrade).toEqual(h.upgrade);
    expect(sim2.state.cash).toBe(cash);
    expect(upgradeSupply(sim2, h2).inbound).toBe(upgradeSupply(sim, h).inbound);
    expect(startHouseUpgrade(sim2, h.id).ok).toBe(false);
    expect(sim2.state.cash).toBe(cash);
  });

  it('iptal: yarı bedel iade, teslim edilen malzeme depoya döner, rezervler serbest; iş aşamasında iptal yok', () => {
    const { sim, h } = readyHouse();
    const d = sim.ownedDepots()[0];
    const cash0 = sim.state.cash;
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    d.stock.materials! -= 3; // taşındı gibi: depodan çıktı
    d.reserved.materials! -= 3;
    for (const c of sim.state.contracts) if (c.internal && c.destId === h.id) c.reservedRemaining -= 3;
    onUpgradeUnload(sim, h, 3);
    const info = cancelUpgradeInfo(sim, h);
    expect(info.ok).toBe(true);
    expect(info.returned).toBe(3);
    const mats = d.stock.materials!;
    expect(cancelHouseUpgrade(sim, h.id).ok).toBe(true);
    expect(h.upgrade).toBeUndefined();
    expect(h.level).toBe(1);
    expect(d.stock.materials).toBe(mats + 3);
    expect(d.reserved.materials ?? 0).toBe(0);
    expect(sim.state.cash).toBe(cash0 - HOUSING.upgrade[2].cost + Math.round(HOUSING.upgrade[2].cost * HOUSING.upgradeRefund));
    // iş aşamasında iptal edilemez
    h.dev = { up: HOUSING.upgradeSec, down: 0, ready: true };
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    onUpgradeUnload(sim, h, h.upgrade!.required);
    expect(cancelUpgradeInfo(sim, h).ok).toBe(false);
  });

  it('yıkım: aktif teslimat yokken iade ile kaldırılır', () => {
    const { sim, m } = readyHouse();
    expect(demolishInfo(sim, m).ok).toBe(true);
    const cash = sim.state.cash;
    const r = demolish(sim, m.id);
    expect(r.ok).toBe(true);
    expect(sim.building(m.id)).toBeUndefined();
    expect(sim.state.cash).toBe(cash + Math.round(BUILDS.market.cost * BUILDS.market.refundRatio));
  });

  it('v7 kaydı: konut kademesi ve otomatik yükseltme ilerlemesi korunur, konut kendiliğinden yükselmez (geçiş kuralı)', () => {
    const { sim, h } = readyHouse();
    const file = JSON.parse(serialize(sim));
    const raw = file.state;
    delete raw.layout;
    const hb = raw.buildings.find((b: { id: string }) => b.id === h.id);
    hb.level = 2;
    hb.dev = { up: 50, down: 0 };
    delete hb.upgrade;
    const r = deserialize(JSON.stringify({ version: 7, savedAt: '', state: raw }));
    if (!r.ok) throw new Error(String(r.error));
    expect(r.migratedFrom).toBe(7);
    expect(r.sim.state.layout).toBe(1);
    const h2 = r.sim.building(h.id)!;
    expect(h2.level).toBe(2);
    expect(h2.dev!.up).toBe(50);
    expect(h2.upgrade).toBeUndefined();
  });
});

import { CityNews, NEWS } from '../src/game/cityNews';
import { siteActivity } from '../src/sim/city';

describe('v2.0 şehir haberleri', () => {
  const env = (over: Partial<Parameters<CityNews['tick']>[2]> = {}) => ({ onScreen: () => true, max: 2, blocked: false, selected: null, hour: 10, ...over });

  it('gerçek durum simülasyondan: kat tamamlanınca "Yeni kat" balonu; aynı kaynak bekleme süresinde tekrar etmez', () => {
    const { sim, h } = readyHouse();
    const news = new CityNews(3);
    news.tick(sim, 0.6, env()); // ilk tarama: anlık görüntü
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    onUpgradeUnload(sim, h, h.upgrade!.required);
    run(sim, HOUSING.upgrade[2].workSec + 2, () => h.level === 2);
    news.tick(sim, 0.6, env());
    const b = news.bubbles.find((x) => x.src === h.id && x.kind === 'need');
    expect(b?.text.k).toBe('news.floorDone');
    expect(b?.tone).toBe('done');
    // aynı kaynaktan bekleme süresi dolmadan yeni balon yok
    expect(news.offer(h, 'need', 'info', { k: 'news.marketRefilled' }, env())).toBe(false);
  });

  it('sınırlar: telefonda en fazla 2 balon; kamera dışı ve inşa önizlemesi sırasında üretilmez; seçili binada gizli', () => {
    const { sim, h, m } = readyHouse();
    const news = new CityNews(5);
    const others = sim.state.buildings.filter((b) => b.builtBy && b.id !== h.id && b.id !== m.id);
    expect(news.offer(h, 'need', 'info', { k: 'a' }, env({ onScreen: () => false }))).toBe(false);
    expect(news.offer(h, 'need', 'info', { k: 'a' }, env())).toBe(true);
    expect(news.offer(m, 'mood', 'info', { k: 'b' }, env())).toBe(true);
    // üçüncü: atmosfer olarak yer yok
    const third = others.find((b) => Math.hypot(b.x - h.x, b.y - h.y) >= NEWS.minGap && Math.hypot(b.x - m.x, b.y - m.y) >= NEWS.minGap);
    if (third) expect(news.offer(third, 'mood', 'info', { k: 'c' }, env())).toBe(false);
    expect(news.bubbles.length).toBeLessThanOrEqual(2);
    expect(news.visible({ blocked: true, selected: null })).toEqual([]);
    expect(news.visible({ blocked: false, selected: h.id }).some((b) => b.src === h.id)).toBe(false);
  });

  it('aynı metin tekrar sınırı ve süre dolunca balon kalkar; atmosfer balonu "mood" türündedir', () => {
    const { sim, h, m } = readyHouse();
    const news = new CityNews(7);
    expect(news.offer(h, 'mood', 'info', { k: 'news.mood.nicer' }, env())).toBe(true);
    expect(news.bubbles[0].kind).toBe('mood');
    // aynı metin başka kaynaktan hemen tekrar etmez
    expect(news.offer(m, 'mood', 'info', { k: 'news.mood.nicer' }, env())).toBe(false);
    for (let i = 0; i < 20; i++) news.tick(sim, 0.5, env({ onScreen: () => false }));
    expect(news.bubbles.length).toBe(0);
  });

  it('malzeme beklenirken (araç yok) "malzeme bekliyoruz"; yalnızca simülasyon durumundan', () => {
    const { sim, h } = readyHouse();
    const news = new CityNews(9);
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    // bir araç yola çıkmış gibi: çalışıyor
    const c = sim.state.contracts.find((x) => x.internal && x.destId === h.id && x.status === 'accepted')!;
    c.vehicleId = 'v-test';
    news.tick(sim, 0.6, env());
    onUpgradeUnload(sim, h, 3);
    c.vehicleId = null; // araç gitti, kalan malzeme bekleniyor
    news.tick(sim, 0.6, env());
    const b = news.bubbles.find((x) => x.src === h.id);
    expect(b?.text.k, JSON.stringify({ bubbles: news.bubbles, act: siteActivity(sim, h), u: h.upgrade })).toBe('news.waitingMaterials');
  });
});

describe('v2.0 yükseltme ve satın alınmış görünüm', () => {
  it('konuta uygulanmış Akdeniz görünümü yükseltme boyunca ve kaydet/yükle sonrası korunur (hak kayda yazılmaz)', () => {
    const { sim, h } = readyHouse();
    sim.state.looks.buildings[h.id] = 'med';
    expect(startHouseUpgrade(sim, h.id).ok).toBe(true);
    onUpgradeUnload(sim, h, h.upgrade!.required);
    run(sim, HOUSING.upgrade[2].workSec + 2, () => h.level === 2);
    expect(h.level).toBe(2);
    expect(sim.state.looks.buildings[h.id]).toBe('med');
    const r = deserialize(serialize(sim));
    if (!r.ok) throw new Error('yüklenemedi');
    expect(r.sim.state.looks.buildings[h.id]).toBe('med');
    expect(JSON.stringify(r.sim.state)).not.toMatch(/entitle|owned_products|purchased/i);
  });
});

import { familyAt } from '../src/render/families';
describe('v2.0 mimari aileler', () => {
  it('üç aile oyuncu arsalarına deterministik dağılır (kayıtta tutulmaz, yüklemede değişmez)', () => {
    const sim = Sim.newGame();
    const m = sim.map;
    const fam = (p: (typeof m.parcels)[number]) => familyAt(m, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2);
    const starter = m.parcels.find((p) => p.starter)!;
    expect(fam(starter)).toBe('coast');
    expect(m.parcels.filter((p) => p.x0 >= m.eastX).every((p) => fam(p) === 'canal')).toBe(true);
    const kinds = new Set(m.parcels.map(fam));
    expect([...kinds].sort()).toEqual(['canal', 'coast', 'garden']);
    const again = Sim.newGame().map;
    expect(m.parcels.map(fam)).toEqual(again.parcels.map((p) => familyAt(again, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2)));
  });
});
