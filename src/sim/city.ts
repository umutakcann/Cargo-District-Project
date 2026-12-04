import { firstDepotPending, suggestFoundingDepot } from './founding';
import { dropParcelSnapshot, snapshotParcel } from './neighborhood';
import { activeFlight } from './logistics';
import { computeTraffic, congestionAt } from './traffic';
import { PRODUCTS } from '../config/balance';
import { BUILDS, CITY, FUN, LAND, MOVE, ROADS, STAGES, TRAFFIC, UNDO, type BuildDefId, type RoadKindId } from '../config/city';
import { blankContract, type Sim } from './sim';
import { createBuilding, applyRoadEdits } from './world';
import { fail, currentTile, type Check } from './contracts';
import { routeVehicle, createVehicle } from './fleet';
import { deleteLine, tickLines } from './lines';
import { tickIdentity } from './identity';
import { tickChapter } from './chapter';
import { tickFreePlay } from './freeplay';
import { planUpgradeSupply, tickUpgrades } from './upgrade';
import { buildLock, isService, previewCoverage, tickFires, updateServices } from './services';
export { updateServices, serviceOf, cityDaily } from './services';
import { msg, type Building, type Contract, type Msg, type Point } from './types';

/**
 * Şehir kurma (Aşama 1): arazi, yol, yerleştirme ve malzemeyle tamamlanan inşaat.
 *
 * Tutarlılık kuralları:
 * - İnşaat malzemesi yalnızca araçla gerçekten boşaltılınca sayılır (fleet.finishAction → onSiteUnload).
 * - İç sevkiyat (internal) ödeme/ceza/XP üretmez; tesisten alınan malzemenin bedeli yüklemede ödenir.
 * - Yol silme: üzerinde araç olan veya bir binanın girişi olan hücre silinemez; etkilenen araçlar yeniden yönlendirilir.
 */

// ------------------------------------------------------------------ geometri

export type Rot = 0 | 1 | 2 | 3;

export function footprint(def: BuildDefId, rot: Rot) {
  const d = BUILDS[def];
  return rot % 2 ? { w: d.h, h: d.w } : { w: d.w, h: d.h };
}

/** Giriş hücresi: ön cephenin ortasının bir dışı. 0: güney, 1: doğu, 2: kuzey, 3: batı. */
export function entranceFor(x: number, y: number, w: number, h: number, rot: Rot): Point {
  if (rot === 0) return { x: x + Math.floor(w / 2), y: y + h };
  if (rot === 1) return { x: x + w, y: y + Math.floor(h / 2) };
  if (rot === 2) return { x: x + Math.floor(w / 2), y: y - 1 };
  return { x: x - 1, y: y + Math.floor(h / 2) };
}

function coveredBy(sim: Sim, x: number, y: number, ignoreId?: string) {
  return sim.state.buildings.find((b) => b.id !== ignoreId && x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

/** Bir hücreye bina/yol yapılabilir mi (sahiplik dahil). Neden döner; uygunsa null. */
export function tileBlockReason(sim: Sim, x: number, y: number, forRoad = false, ignoreId?: string): string | null {
  const m = sim.map, n = m.size;
  if (x < 0 || y < 0 || x >= n || y >= n) return 'r.outOfBounds';
  const t = m.tiles[y * n + x];
  if (t === 'water') return 'r.water';
  if (t === 'road' && !forRoad) return 'r.onRoad';
  if (m.blocked[y * n + x]) return 'r.blockedTile';
  if (coveredBy(sim, x, y, ignoreId)) return 'r.overlap';
  if (sim.state.fields?.some(f => x >= f.x && x < f.x + 3 && y >= f.y && y < f.y + 3)) return 'r.onField';
  // şehir merkezi kamu arazisidir: boş hücrelere yol yapılabilir; bina yalnızca arsalara (lot) veya kendi arazine
  const c = m.city;
  const inCity = x >= c.x0 && x <= c.x1 && y >= c.y0 && y <= c.y1;
  if (sim.state.layout === 6 && !sim.ownsTile(x, y)) return 'r.notOwned';
  if (forRoad && inCity) return null;
  if (!sim.ownsTile(x, y) && t !== 'lot') return inCity ? 'r.cityLotOnly' : 'r.notOwned';
  return null;
}

// ------------------------------------------------------------------ yerleştirme

export interface PlacementInfo {
  ok: boolean;
  reason: Msg | null;
  x: number;
  y: number;
  w: number;
  h: number;
  rot: Rot;
  access: Point;
  cost: number;
  materials: number;
}

export function checkPlacement(sim: Sim, def: BuildDefId, x: number, y: number, rot: Rot, moveId?: string): PlacementInfo {
  const d = BUILDS[def];
  const founding = def === 'depot' && firstDepotPending(sim);
  const { w, h } = footprint(def, rot);
  const access = entranceFor(x, y, w, h, rot);
  // v2.0: aynı yerde yalnızca döndürme daha ucuzdur; aynı yer ve aynı yön "değişiklik yok"
  const mv = moveId ? sim.building(moveId) : undefined;
  const sameSpot = !!mv && mv.x === x && mv.y === y;
  const cost = moveId ? (sameSpot ? rotateCost(def) : moveCost(def)) : founding ? 0 : d.cost;
  const base = { x, y, w, h, rot, access, cost, materials: moveId || founding ? 0 : d.materials };
  const bad = (k: string, p?: Msg['p']): PlacementInfo => ({ ...base, ok: false, reason: msg(k, p) });
  if (!moveId && !founding) {
    const lock = buildLock(sim, def);
    if (!lock.ok) return { ...base, ok: false, reason: lock.reason };
  } else if (moveId && sameSpot && (mv!.rot ?? 0) === rot) return bad('r.moveNoChange');
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const r = tileBlockReason(sim, xx, yy, false, moveId);
      if (r) return bad(r);
    }
  const n = sim.map.size;
  if (founding) {
    const entranceProblem = tileBlockReason(sim, access.x, access.y, true);
    if (entranceProblem) return bad(entranceProblem);
    if (sim.map.tiles[access.y * n + access.x] === 'road') return bad('found319.clearEntrance');
    return { ...base, ok: true, reason: null };
  }
  if (access.x < 0 || access.y < 0 || access.x >= n || access.y >= n || sim.map.tiles[access.y * n + access.x] !== 'road') return bad('r.entranceNoRoad');
  if (!sim.connected(access)) return bad('r.disconnected');
  if (!sim.canAfford(cost)) return bad('r.noMoney', { amount: cost });
  return { ...base, ok: true, reason: null };
}

// ------------------------------------------------------------------ bina taşıma

export function moveCost(def: BuildDefId) {
  return Math.round((BUILDS[def].cost * MOVE.costShare) / 50) * 50;
}
/** v2.0 yerinde 90° döndürme: taşımanın yarısı (en az ₺50) */
export function rotateCost(def: BuildDefId) {
  return Math.max(50, Math.round(moveCost(def) / 2 / 50) * 50);
}

export function defOf(b: Building): BuildDefId | null {
  return b.kind === 'house' || b.kind === 'market' || b.kind === 'depot' || isService(b.kind) ? (b.kind as BuildDefId) : null;
}

/** Taşınabilir mi? Yalnızca tamamlanmış oyuncu binaları; aktif teslimat, hareket eden araç veya inşaat yokken. */
export function moveInfo(sim: Sim, b: Building): { ok: boolean; reason: Msg | null; cost: number } {
  if (activeFlight(sim,b.id)) return {ok:false,reason:msg('ops.busy'),cost:0};
  const def = b.builtBy === 'player' && !b.construction ? defOf(b) : null;
  if (!def) return { ok: false, reason: msg('r.cannotMove'), cost: 0 };
  const cost = moveCost(def);
  if (b.upgrade || b.depotWorks) return { ok: false, reason: msg('r.moveUpgrading'), cost };
  if (sim.state.contracts.some((c) => activeC(c) && (c.sourceId === b.id || c.destId === b.id))) return { ok: false, reason: msg('r.moveActive'), cost };
  if (b.kind === 'depot' && sim.vehiclesAt(b).some((v) => v.state !== 'idle')) return { ok: false, reason: msg('r.moveVehiclesOut'), cost };
  // v1.8: araç şu an bu binadan dönüş yükü alıyorsa bitmesini bekle
  if (sim.state.vehicles.some((v) => v.back && !v.back.loaded && v.back.fromId === b.id)) return { ok: false, reason: msg('r.moveBackhaul'), cost };
  return { ok: true, reason: null, cost };
}

/** Binayı yeni yere taşır: stok, nüfus, ad ve hatlar korunur; para yalnızca onayda kesilir. */
export function moveBuilding(sim: Sim, id: string, x: number, y: number, rot: Rot): Check {
  const b = sim.building(id);
  if (!b) return fail('r.notFound');
  const info = moveInfo(sim, b);
  if (!info.ok) return { ok: false, reason: info.reason! };
  const p = checkPlacement(sim, defOf(b)!, x, y, rot, id);
  if (!p.ok) return { ok: false, reason: p.reason! };
  const rotated = b.x === p.x && b.y === p.y;
  sim.expense(p.cost, 'move');
  recordUndo(sim, { kind: 'move', id: b.id, from: { x: b.x, y: b.y, w: b.w, h: b.h, rot: (b.rot ?? 0) as Rot, access: { ...b.access } }, amount: p.cost });
  b.x = p.x; b.y = p.y; b.w = p.w; b.h = p.h; b.rot = rot; b.access = p.access;
  sim.emit({ type: 'building_moved', id: b.id, rotated });
  // depodaki (boşta) araçlar yeni girişe park eder
  if (b.kind === 'depot') for (const v of sim.vehiclesAt(b)) {
    const pos = { x: p.access.x + 0.5, y: p.access.y + 0.5, heading: 0 };
    v.pos = { ...pos }; v.prevPos = { ...pos };
    v.path = [{ ...p.access }]; v.pathIndex = 0; v.segProgress = 0; v.targetBuildingId = b.id;
  }
  sim.invalidateRoutes();
  sim.notify('success', msg(rotated ? 'n.rotated' : 'n.moved', { name: b.name, amount: p.cost }), `move-${b.id}`, 0);
  // v1.8: bu binaya bağlı hatlar yeni girişe göre rota hesaplar; oyuncuya söylenir (yol yoksa hat 'yol yok' olur)
  for (const l of sim.state.lines) {
    if (l.sourceId !== b.id && l.destId !== b.id) continue;
    const a = sim.building(l.sourceId), d = sim.building(l.destId);
    const ok = !!a && !!d && Number.isFinite(sim.routeTiles(a.access, d.access));
    sim.notify(ok ? 'info' : 'warning', msg(ok ? 'n.lineRerouted' : 'n.lineNoRoute', { n: l.num }), `line-mv-${l.id}`, 0);
  }
  return { ok: true };
}

/** İnşaatı başlatır: para ödenir, şantiye kurulur; malzeme sevkiyatları otomatik planlanır, araç ataması oyuncudadır. */
export function placeBuilding(sim: Sim, def: BuildDefId, x: number, y: number, rot: Rot): Check & { id?: string } {
  const p = checkPlacement(sim, def, x, y, rot);
  if (!p.ok) {
    if (p.reason?.k === 'r.noMoney') sim.notify('error', p.reason, 'no-money');
    return { ok: false, reason: p.reason ?? msg('r.cannotPlace') };
  }
  const d = BUILDS[def];
  if (def === 'depot' && firstDepotPending(sim)) {
    // One starting kit replaces the former prebuilt depot + van. No purchase or duplicate grant.
    const b = createBuilding(sim.newId('pb'), 'depot', msg('place.depotMain'), x, y, p.access, true);
    Object.assign(b, { w: p.w, h: p.h, rot, builtBy: 'player' });
    b.stock.materials = CITY.starterMaterials;
    sim.state.chapter.flags.push('foundingDepotPlaced');
    sim.state.buildings.push(b);
    sim.state.vehicles.push(createVehicle(sim, 'van', b));
    sim.invalidateRoutes();
    sim.seedStarterContracts();
    sim.emit({ type: 'depot_built' });
    return { ok: true, id: b.id };
  }
  sim.expense(d.cost, 'construction');
  const b = createBuilding(sim.newId('pb'), 'site', msg('site.name', { what: msg(`build.${def}`) }), x, y, p.access, false);
  b.w = p.w;
  b.h = p.h;
  b.rot = rot;
  b.builtBy = 'player';
  b.construction = { def, required: d.materials, delivered: 0, phase: 'materials', phaseTime: 0, paid: d.cost, startedAt: sim.state.time };
  sim.state.buildings.push(b);
  sim.invalidateRoutes();
  planSupply(sim, b);
  recordUndo(sim, { kind: 'place', id: b.id, amount: d.cost });
  sim.emit({ type: 'construction_started', id: b.id });
  sim.notify('info', msg('n.siteStarted', { what: msg(`build.${def}`), n: d.materials }), `site-${b.id}`, 0);
  return { ok: true, id: b.id };
}

// ------------------------------------------------------------------ malzeme sevkiyatı (iç sevkiyat)

const activeC = (c: Contract) => c.status === 'accepted' || c.status === 'in_transit';

export function siteSupply(sim: Sim, site: Building) {
  const cs = sim.state.contracts.filter((c) => c.internal && c.destId === site.id && activeC(c));
  const inbound = cs.reduce((a, c) => a + (c.quantity - c.delivered), 0);
  const con = site.construction!;
  return { contracts: cs, inbound, need: Math.max(0, con.required - con.delivered - inbound) };
}

/** Malzeme kaynakları: kendi depoların (ücretsiz) ve yapı malzemesi tesisi (birim fiyatıyla). */
export function materialSources(sim: Sim, site: Building) {
  return sim.state.buildings
    .filter((b) => (b.kind === 'depot' && b.owned) || b.kind === 'materials')
    .map((b) => ({ b, avail: sim.available(b, 'materials'), tiles: sim.routeTiles(b.access, site.access) }))
    .filter((s) => s.avail > 0 && Number.isFinite(s.tiles))
    .sort((a, b) => (a.b.kind === 'depot' ? 0 : 1) - (b.b.kind === 'depot' ? 0 : 1) || a.tiles - b.tiles);
}

/** Eksik malzeme için iç sevkiyat oluşturur (kaynakta stok ayrılır). Aynı malzeme iki kez planlanmaz. */
export function planSupply(sim: Sim, site: Building) {
  if (!site.construction || site.construction.phase !== 'materials') return;
  let { need, contracts } = siteSupply(sim, site);
  if (need <= 0 || contracts.length >= 4) return;
  for (const src of materialSources(sim, site)) {
    if (need <= 0) break;
    const qty = Math.min(need, src.avail);
    if (qty < Math.min(need, 4)) continue; // çok küçük parçalara bölme
    const c = blankContract({
      id: sim.newId('c'), sourceId: src.b.id, destId: site.id, product: 'materials', quantity: qty, payment: 0, penalty: 0,
      durationHours: 0, createdAt: sim.state.time, expiresAt: Infinity, routeTiles: src.tiles,
    });
    c.internal = true;
    c.status = 'accepted';
    c.acceptedAt = sim.state.time;
    c.deadline = null;
    c.reservedRemaining = qty;
    src.b.reserved.materials = (src.b.reserved.materials ?? 0) + qty;
    sim.state.contracts.push(c);
    need -= qty;
  }
}

/** Şantiyeye boşaltma (tek kaynak: fleet.finishAction). Gerekenden fazlası sayılmaz. */
export function onSiteUnload(sim: Sim, site: Building, amount: number) {
  const con = site.construction;
  if (!con) return;
  con.delivered = Math.min(con.required, con.delivered + amount);
  // v4: temel ve iskelet teslim edilen malzemeyle yükselir; malzeme tamamlanınca kısa "son işler" başlar
  if (con.delivered >= con.required && con.phase === 'materials') {
    con.phase = 'frame';
    con.phaseTime = 0;
    sim.notify('info', msg('n.siteMaterialsDone', { what: msg(`build.${con.def}`) }), `site-mat-${site.id}`, 0);
  }
}

/** Tamamlanan şantiyeye ait, henüz araç atanmamış fazla sevkiyatları kapatır (rezervasyon geri verilir). */
function releaseSiteSupply(sim: Sim, b: Building) {
  for (const c of sim.state.contracts) {
    if (!c.internal || c.destId !== b.id || c.status !== 'accepted' || c.vehicleId) continue;
    const src = sim.building(c.sourceId);
    if (src) src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - c.reservedRemaining);
    c.reservedRemaining = 0;
    c.status = 'expired';
    c.finishedAt = sim.state.time;
  }
}

function completeSite(sim: Sim, b: Building) {
  releaseSiteSupply(sim, b);
  const con = b.construction!;
  const d = BUILDS[con.def];
  if (con.def === 'bridge') return openBridge(sim, b);
  const count = sim.state.buildings.filter((x) => x.kind === d.kind && x.builtBy === 'player').length + 1;
  b.kind = d.kind;
  b.construction = undefined;
  b.stock = {};
  b.reserved = {};
  if (d.kind === 'house') {
    b.residents = 0; // nüfus kademeli yerleşir (bkz. updateServices)
    b.name = msg('place.house', { n: count });
    b.level = 1;
    b.dev = { up: 0, down: 0 };
  } else if (d.kind === 'market') {
    b.name = msg('place.playerMarket', { n: count });
    b.stock.processed_food = 0;
    b.sales = { units: 0, revenue: 0 };
  } else if (isService(d.kind)) {
    b.name = msg(`place.${d.kind}`, { n: count });
    if (d.kind === 'fun') {
      b.stock[FUN.product] = 0;
      b.sales = { units: 0, revenue: 0 };
      b.service = 0;
    }
  } else {
    b.owned = true;
    b.name = msg('place.depotN', { n: sim.ownedDepots().length + 1 });
  }
  sim.invalidateRoutes();
  sim.emit({ type: 'construction_completed', id: b.id, kind: b.kind });
  if (d.kind === 'depot') sim.emit({ type: 'depot_built' });
  sim.notify('success', msg('n.siteDone', { name: b.name }), `site-done-${b.id}`, 0);
}

// ------------------------------------------------------------------ köprü projesi

export function bridgeBuilding(sim: Sim) {
  return sim.state.buildings.find((b) => b.kind === 'bridge' || b.construction?.def === 'bridge');
}

export function bridgeStartInfo(sim: Sim): Check & { cost: number; materials: number } {
  const d = BUILDS.bridge;
  const base = { cost: d.cost, materials: d.materials };
  if (sim.state.bridge !== 'none') return { ok: false, reason: msg('r.bridgeStarted'), ...base };
  const b = bridgeBuilding(sim);
  if (!b) return { ok: false, reason: msg('r.notFound'), ...base };
  if (!sim.connected(b.access)) return { ok: false, reason: msg('r.disconnected'), ...base };
  if (!sim.canAfford(d.cost)) return { ok: false, reason: msg('r.noMoney', { amount: d.cost }), ...base };
  return { ok: true, ...base };
}

/** Köprü inşaatını başlatır: para ödenir, nehir geçişindeki proje alanı şantiyeye döner, malzeme planlanır. */
export function startBridge(sim: Sim): Check {
  const info = bridgeStartInfo(sim);
  if (!info.ok) return info;
  const b = bridgeBuilding(sim)!;
  const d = BUILDS.bridge;
  sim.expense(d.cost, 'bridge');
  sim.undo = null;
  b.kind = 'site';
  b.builtBy = undefined;
  b.construction = { def: 'bridge', required: d.materials, delivered: 0, phase: 'materials', phaseTime: 0, paid: d.cost, startedAt: sim.state.time };
  sim.state.bridge = 'building';
  planSupply(sim, b);
  sim.emit({ type: 'construction_started', id: b.id });
  sim.notify('info', msg('n.bridgeStarted', { n: d.materials }), 'bridge-start', 0);
  return { ok: true };
}

/** Köprü tamamlandı: geçiş hücresi gerçek yola döner, doğu mahallesi açılır. */
function openBridge(sim: Sim, b: Building) {
  const br = sim.map.bridge;
  b.kind = 'bridge';
  b.construction = undefined;
  b.open = true;
  b.stock = {};
  b.reserved = {};
  sim.state.bridge = 'done';
  setRoadEdit(sim, br.y * sim.map.size + br.x, 1);
  onRoadsChanged(sim, []);
  sim.emit({ type: 'construction_completed', id: b.id, kind: 'bridge' });
  sim.emit({ type: 'bridge_opened' });
  sim.notify('success', msg('n.bridgeOpened'), 'bridge-open', 0);
}

// ------------------------------------------------------------------ iptal ve yıkım

export function cancelInfo(sim: Sim, b: Building) {
  const con = b.construction;
  if (!con) return { ok: false as const, reason: msg('r.notFound'), refund: 0, returned: 0 };
  if (con.def === 'bridge') return { ok: false as const, reason: msg('r.bridgeNoCancel'), refund: 0, returned: con.delivered };
  const moving = sim.state.contracts.some((c) => c.internal && c.destId === b.id && c.vehicleId && activeC(c));
  const refund = Math.round(con.paid * BUILDS[con.def].refundRatio);
  if (moving) return { ok: false as const, reason: msg('r.siteVehicleEnRoute'), refund, returned: con.delivered };
  return { ok: true as const, reason: null, refund, returned: con.delivered };
}

/**
 * İnşaat iptali: paranın bir kısmı iade edilir, teslim edilmiş malzeme ana depoya geri yazılır
 * (yer yoksa birim fiyatından iade). Araç atanmış sevkiyat varken iptal edilemez.
 */
export function cancelConstruction(sim: Sim, id: string): Check {
  const b = sim.building(id);
  if (!b || !b.construction) return fail('r.notFound');
  const info = cancelInfo(sim, b);
  if (!info.ok) return { ok: false, reason: info.reason };
  for (const c of sim.state.contracts) {
    if (!c.internal || c.destId !== b.id || !activeC(c)) continue;
    const src = sim.building(c.sourceId);
    if (src) src.reserved.materials = Math.max(0, (src.reserved.materials ?? 0) - c.reservedRemaining);
    c.reservedRemaining = 0;
    c.status = 'expired';
    c.finishedAt = sim.state.time;
  }
  returnMaterials(sim, b.construction.delivered);
  sim.income(info.refund, 'refund');
  if (sim.undo?.kind === 'place' && sim.undo.id === b.id) sim.undo = null;
  sim.state.buildings = sim.state.buildings.filter((x) => x.id !== b.id);
  sim.invalidateRoutes();
  sim.notify('info', msg('n.siteCancelled', { amount: info.refund, n: info.returned }), `site-cancel-${b.id}`, 0);
  return { ok: true };
}

function returnMaterials(sim: Sim, amount: number) {
  if (amount <= 0) return;
  const main = sim.ownedDepots()[0];
  let left = amount;
  if (main) {
    const room = Math.max(0, Math.floor(sim.depotStorage(main) - sim.depotUsed(main)));
    const put = Math.min(room, left);
    main.stock.materials = (main.stock.materials ?? 0) + put;
    left -= put;
  }
  if (left > 0) sim.income(left * PRODUCTS.materials.unitValue, 'refund');
}

export function demolishInfo(sim: Sim, b: Building): { ok: boolean; reason: Msg | null; refund: number } {
  if (activeFlight(sim,b.id)) return {ok:false,reason:msg('ops.busy'),refund:0};
  if (b.builtBy !== 'player' || b.construction) return { ok: false, reason: msg('r.cannotDemolish'), refund: 0 };
  const id = defOf(b);
  if (!id) return { ok: false, reason: msg('r.cannotDemolish'), refund: 0 };
  const def = BUILDS[id];
  const refund = Math.round(def.cost * def.refundRatio);
  if (b.upgrade || b.depotWorks) return { ok: false, reason: msg('r.demolishUpgrading'), refund };
  // hattın henüz araç atanmamış/yüklenmemiş bekleyen seferi engel değildir (hat silinirken güvenle iptal edilir)
  const touching = sim.state.contracts.some((c) => activeC(c) && (c.sourceId === b.id || c.destId === b.id) && !(c.lineId && !c.vehicleId && c.loaded === 0));
  if (touching) return { ok: false, reason: msg('r.demolishActive'), refund };
  if (sim.state.vehicles.some((v) => v.back && !v.back.loaded && v.back.fromId === b.id)) return { ok: false, reason: msg('r.moveBackhaul'), refund };
  if (b.kind === 'depot') {
    if (sim.vehiclesAt(b).length) return { ok: false, reason: msg('r.demolishVehicles'), refund };
    if (sim.depotUsed(b) > 0) return { ok: false, reason: msg('r.demolishStock'), refund };
  }
  return { ok: true, reason: null, refund };
}

/**
 * v2.0 yıkım önizlemesi: kaybolacak içerik (sakinler, raf stoğu), kaldırılacak dağıtım hatları, hizmet/market
 * erişimini kaybedecek konutlar ve iade. Engeller (aktif teslimat, araç, depo stoğu, süren yükseltme) demolishInfo'dadır.
 */
export function demolishPreview(sim: Sim, b: Building) {
  const info = demolishInfo(sim, b);
  const stock: { product: string; qty: number }[] = [];
  if (b.kind !== 'depot') for (const [k, v] of Object.entries(b.stock)) if ((v ?? 0) >= 1) stock.push({ product: k, qty: Math.floor(v!) });
  const lines = sim.state.lines.filter((l) => l.sourceId === b.id || l.destId === b.id).map((l) => l.num);
  const houses = sim.state.buildings.filter((h) => h.kind === 'house');
  const coverage = houses.filter((h) => h.id !== b.id && (h.svc?.market === b.id || Object.values(h.svc ?? {}).includes(b.id))).length;
  return { ...info, residents: b.kind === 'house' ? Math.floor(b.residents ?? 0) : 0, stock, lines, coverage };
}

/** Oyuncunun binasını yıkar. Stok, araç veya aktif görev varsa engellenir (ürün/araç kaybı olmaz). */
export function demolish(sim: Sim, id: string): Check {
  const b = sim.building(id);
  if (!b) return fail('r.notFound');
  const info = demolishInfo(sim, b);
  if (!info.ok) return { ok: false, reason: info.reason! };
  for (const c of sim.state.contracts) if (c.status === 'open' && (c.sourceId === b.id || c.destId === b.id)) c.status = 'expired';
  // v2.0: bu binaya bağlı dağıtım hatları kaldırılır (aktif seferi yoktur: yukarıda engellendi), araçlar serbest kalır
  for (const l of sim.state.lines.filter((x) => x.sourceId === b.id || x.destId === b.id)) {
    deleteLine(sim, l.id);
    sim.notify('info', msg('n.lineRemovedDemolish', { n: l.num }), `line-rm-${l.id}`, 0);
  }
  sim.income(info.refund, 'refund');
  if (sim.undo && 'id' in sim.undo && sim.undo.id === b.id) sim.undo = null;
  sim.state.buildings = sim.state.buildings.filter((x) => x.id !== b.id);
  sim.invalidateRoutes();
  sim.emit({ type: 'building_demolished', id: b.id, kind: b.kind });
  sim.notify('info', msg('n.demolished', { name: b.name, amount: info.refund }), `demolish-${b.id}`, 0);
  return { ok: true };
}

// ------------------------------------------------------------------ arazi

export function parcelPrice(sim: Sim, id: number) {
  const p = sim.map.parcels.find((x) => x.id === id);
  if (!p) return Infinity;
  const bought = Math.max(0, sim.state.land.owned.length - 1);
  return Math.round(((LAND.basePrice + LAND.stepPrice * bought) * (p.corner ? LAND.cornerMul : 1)) / 50) * 50;
}

export function parcelInfo(sim: Sim, id: number) {
  const m = sim.map, n = m.size;
  const p = m.parcels.find((x) => x.id === id)!;
  let usable = 0, roads = 0, connectedRoads = 0;
  for (let y = p.y0; y <= p.y1; y++)
    for (let x = p.x0; x <= p.x1; x++) {
      const i = y * n + x;
      if (m.tiles[i] === 'road') {
        roads++;
        if (sim.connected({ x, y })) connectedRoads++;
      } else if (m.tiles[i] !== 'water' && !m.blocked[i] && !coveredBy(sim, x, y)) usable++;
    }
  const owned = sim.state.land.owned.includes(id);
  const city = m.city;
  const touchesCity = p.x1 + 1 >= city.x0 && p.x0 - 1 <= city.x1 && p.y1 + 1 >= city.y0 && p.y0 - 1 <= city.y1 && !p.corner;
  const touchesOwned = m.parcels.some((q) => sim.state.land.owned.includes(q.id) && Math.abs(q.gx - p.gx) + Math.abs(q.gy - p.gy) === 1);
  const price = parcelPrice(sim, id);
  let can: Check = { ok: true };
  if (owned) can = fail('r.parcelOwned');
  else if (p.x0 >= m.eastX && sim.state.bridge !== 'done') can = fail('r.needBridge');
  else if (sim.level < p.unlockLevel) can = fail('r.levelRequired', { level: p.unlockLevel });
  else if (!touchesOwned && (sim.state.layout === 6 || !touchesCity)) can = fail('r.parcelNotAdjacent');
  else if (!sim.canAfford(price)) can = fail('r.noMoney', { amount: price });
  return { parcel: p, owned, usable, roads, connectedRoads, price, can };
}

export function buyParcel(sim: Sim, id: number): Check {
  const info = parcelInfo(sim, id);
  if (!info.can.ok) return info.can;
  sim.expense(info.price, 'land');
  sim.state.land.owned.push(id);
  snapshotParcel(sim, id);
  recordUndo(sim, { kind: 'land', parcel: id, amount: info.price });
  sim.emit({ type: 'land_bought', parcel: id });
  sim.notify('success', msg('n.landBought', { amount: info.price }), `land-${id}`, 0);
  return { ok: true };
}

// ------------------------------------------------------------------ yollar

export type RoadTileState = 'new' | 'upgrade' | 'existing' | 'remove' | 'invalid';
export interface RoadPlan {
  mode: 'build' | 'remove';
  kind: RoadKindId;
  tiles: { x: number; y: number; state: RoadTileState; reason?: string }[];
  cost: number; // build: maliyet, remove: iade
  ok: boolean;
  reason: Msg | null;
  /** remove: bağlantısı kesilecek işletmeler */
  disconnects: string[];
  /** build: yeni yol ana depodan ulaşılan yol ağına bağlanıyor mu (bağlanmıyorsa araçlar kullanamaz) */
  connects?: boolean;
  /** build: bu yolla yeniden bağlanacak işletmeler */
  reconnects?: string[];
  /** yükseltme aracı: yalnızca mevcut yolları ana yola çevirir */
  upgradeOnly?: boolean;
  /** v1.7 trafik: güzergâhtaki yolların şu anki ve en yoğun saatteki (18:00) tıkalı hücreleri; yükseltmeyle açılacaklar */
  traffic?: { jamNow: number; jamPeak: number; fixedPeak: number };
}

/** Izgaraya oturan L biçimli hat: önce yatay sonra dikey (flip ile önce dikey). */
export function roadLine(a: Point, b: Point, flip: boolean): Point[] {
  const pts: Point[] = [];
  const push = (x: number, y: number) => {
    if (!pts.some((p) => p.x === x && p.y === y)) pts.push({ x, y });
  };
  const runX = (y: number, x0: number, x1: number) => {
    const s = x1 >= x0 ? 1 : -1;
    for (let x = x0; ; x += s) { push(x, y); if (x === x1) break; }
  };
  const runY = (x: number, y0: number, y1: number) => {
    const s = y1 >= y0 ? 1 : -1;
    for (let y = y0; ; y += s) { push(x, y); if (y === y1) break; }
  };
  if (!flip) { runX(a.y, a.x, b.x); runY(b.x, a.y, b.y); }
  else { runY(a.x, a.y, b.y); runX(b.y, a.x, b.x); }
  return pts;
}

const MAX_ROAD_TILES = 60;

/** 3.24: iki uç köşeli (L) güzergâh gerektiriyorsa ve seçili yön geçersizken diğer yön geçerliyse diğer yönü döndürür. */
export function preferredRoadFlip(sim: Sim, a: Point, b: Point, kind: RoadKindId, flip: boolean): boolean {
  if (a.x === b.x || a.y === b.y) return flip;
  if (planRoad(sim, a, b, kind, flip).ok) return flip;
  return planRoad(sim, a, b, kind, !flip).ok ? !flip : flip;
}

export function planRoad(sim: Sim, a: Point, b: Point, kind: RoadKindId, flip = false, upgradeOnly = false): RoadPlan {
  const R = ROADS[kind];
  const n = sim.map.size;
  const line = roadLine(a, b, flip);
  const tiles: RoadPlan['tiles'] = [];
  let cost = 0;
  let firstBad: string | null = null;
  for (const p of line) {
    if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) { tiles.push({ ...p, state: 'invalid', reason: 'r.outOfBounds' }); firstBad ??= 'r.outOfBounds'; continue; }
    const i = p.y * n + p.x;
    if (sim.map.tiles[i] === 'road') {
      if (R.code > sim.map.roadKind[i] && sim.state.layout === 6 && !sim.ownsTile(p.x, p.y)) {
        tiles.push({ ...p, state: 'invalid', reason: 'r.notOwned' }); firstBad ??= 'r.notOwned'; continue;
      }
      if (R.code > sim.map.roadKind[i]) {
        tiles.push({ ...p, state: 'upgrade' });
        cost += R.costPerTile - ROADS.local.costPerTile;
      } else tiles.push({ ...p, state: 'existing' });
      continue;
    }
    if (upgradeOnly) { tiles.push({ ...p, state: 'invalid', reason: 'r.upgradeOnlyRoad' }); firstBad ??= 'r.upgradeOnlyRoad'; continue; }
    const r = tileBlockReason(sim, p.x, p.y, true);
    if (r) { tiles.push({ ...p, state: 'invalid', reason: r }); firstBad ??= r; continue; }
    tiles.push({ ...p, state: 'new' });
    cost += R.costPerTile;
  }
  // bağlantı önizlemesi: yeni hücreler ana depodan ulaşılan ağa bağlanıyor mu, kopuk işletmeler yeniden bağlanıyor mu
  const added = new Set(tiles.filter((t) => t.state === 'new').map((t) => t.y * n + t.x));
  let connects = true;
  let reconnects: string[] = [];
  if (added.size) {
    const seen = reachAfter(sim, added, new Set());
    connects = [...added].some((i) => seen[i]);
    reconnects = sim.state.buildings.filter((x) => !sim.connected(x.access) && seen[x.access.y * n + x.access.x]).map((x) => x.id);
  }
  // trafik: mevcut yol hücrelerinde şimdiki ve akşam yoğunluğundaki tıkanıklık (ana yol kapasitesiyle açılır mı?)
  const peak = computeTraffic(sim.map, sim.state.buildings, 18);
  let jamNow = 0, jamPeak = 0, fixedPeak = 0;
  for (const t of tiles) {
    if (t.state !== 'upgrade' && t.state !== 'existing') continue;
    const i = t.y * n + t.x;
    if (congestionAt(sim.map, i) < 0.999) jamNow++;
    if (peak.factor[i] < 0.999) {
      jamPeak++;
      if (t.state === 'upgrade' && peak.load[i] <= TRAFFIC.capacity.main) fixedPeak++;
    }
  }
  const base = { mode: 'build' as const, kind, tiles, cost, disconnects: [], connects, reconnects, upgradeOnly, traffic: { jamNow, jamPeak, fixedPeak } };
  if (sim.level < R.unlockLevel) return { ...base, ok: false, reason: msg('r.levelRequired', { level: R.unlockLevel }) };
  if (line.length > MAX_ROAD_TILES) return { ...base, ok: false, reason: msg('r.roadTooLong', { n: MAX_ROAD_TILES }) };
  if (firstBad) return { ...base, ok: false, reason: msg(firstBad) };
  if (!tiles.some((t) => t.state === 'new' || t.state === 'upgrade')) return { ...base, ok: false, reason: msg(upgradeOnly ? 'r.upgradeNothing' : 'r.roadNothing') };
  if (!sim.canAfford(cost)) return { ...base, ok: false, reason: msg('r.noMoney', { amount: cost }) };
  return { ...base, ok: true, reason: null };
}

/** Ana depodan yol ile ulaşılan hücreler (eklenen ve kaldırılan hücreler varsayılarak). */
function reachAfter(sim: Sim, added: Set<number>, removed: Set<number>) {
  const m = sim.map, n = m.size;
  const main = sim.ownedDepots().find((d) => d.name.k === 'place.depotMain') ?? sim.ownedDepots()[0];
  const seen = new Uint8Array(n * n);
  if (!main) return seen;
  const isRoad = (i: number) => (m.tiles[i] === 'road' || added.has(i)) && !removed.has(i);
  const s0 = main.access.y * n + main.access.x;
  const q: number[] = isRoad(s0) ? [s0] : [];
  if (q.length) seen[s0] = 1;
  while (q.length) {
    const i = q.pop()!;
    const x = i % n, y = (i - x) / n;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
      const j = ny * n + nx;
      if (!seen[j] && isRoad(j)) { seen[j] = 1; q.push(j); }
    }
  }
  return seen;
}

function setRoadEdit(sim: Sim, i: number, k: 0 | 1 | 2) {
  // haritaya hemen uygula (kayıt listesi yalnızca başlangıç haritasından farkları tutar)
  applyRoadEdits(sim.map, [{ i, k }]);
  const list = sim.state.roadEdits;
  const ex = list.find((e) => e.i === i);
  if (ex) ex.k = k;
  else list.push({ i, k });
  // ilk haline dönen hücre kayıttan çıkarılır
  if (sim.map.baseRoad[i] === k) sim.state.roadEdits = list.filter((e) => e.i !== i);
}

export function applyRoad(sim: Sim, a: Point, b: Point, kind: RoadKindId, flip = false, upgradeOnly = false): Check {
  const plan = planRoad(sim, a, b, kind, flip, upgradeOnly); // her zaman güncel durumla yeniden doğrulanır
  if (!plan.ok) return { ok: false, reason: plan.reason! };
  const n = sim.map.size;
  const code = ROADS[kind].code;
  let built = 0;
  const undo: { i: number; prev: 0 | 1 | 2 }[] = [];
  for (const t of plan.tiles) {
    if (t.state !== 'new' && t.state !== 'upgrade') continue;
    const i = t.y * n + t.x;
    undo.push({ i, prev: sim.map.roadKind[i] as 0 | 1 | 2 });
    setRoadEdit(sim, i, code);
    built++;
  }
  sim.expense(plan.cost, 'roads');
  recordUndo(sim, { kind: 'road', tiles: undo, amount: plan.cost, code });
  onRoadsChanged(sim, []);
  sim.emit({ type: 'road_built', tiles: built });
  return { ok: true };
}

export function planRoadRemoval(sim: Sim, a: Point, b: Point, flip = false): RoadPlan {
  const n = sim.map.size;
  const line = roadLine(a, b, flip);
  const tiles: RoadPlan['tiles'] = [];
  let refund = 0;
  let firstBad: string | null = null;
  const entrances = new Set(sim.state.buildings.map((x) => x.access.y * n + x.access.x));
  const occupied = new Set<number>();
  for (const v of sim.state.vehicles) {
    const cur = v.path[v.pathIndex];
    if (cur) occupied.add(cur.y * n + cur.x);
    const nxt = v.path[v.pathIndex + 1];
    if (nxt && v.segProgress > 0) occupied.add(nxt.y * n + nxt.x);
    const ct = currentTile(v);
    occupied.add(ct.y * n + ct.x);
  }
  for (const p of line) {
    if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) continue;
    const i = p.y * n + p.x;
    if (sim.map.tiles[i] !== 'road') continue;
    let reason: string | null = null;
    if (sim.map.baseRoad[i]) reason = 'r.cityRoad';
    else if (coveredBy(sim, p.x, p.y)) reason = 'r.roadIsBridge';
    else if (entrances.has(i)) reason = 'r.roadIsEntrance';
    else if (occupied.has(i)) reason = 'r.roadHasVehicle';
    if (reason) { tiles.push({ ...p, state: 'invalid', reason }); firstBad ??= reason; continue; }
    tiles.push({ ...p, state: 'remove' });
    const k = sim.map.roadKind[i] === 2 ? ROADS.main : ROADS.local;
    refund += Math.round(k.costPerTile * k.refundRatio);
  }
  const removeSet = new Set(tiles.filter((t) => t.state === 'remove').map((t) => t.y * n + t.x));
  const disconnects = removeSet.size ? disconnectedAfter(sim, removeSet) : [];
  const base = { mode: 'remove' as const, kind: 'local' as const, tiles, cost: refund, disconnects };
  if (firstBad) return { ...base, ok: false, reason: msg(firstBad) };
  if (!removeSet.size) return { ...base, ok: false, reason: msg('r.roadNothingToRemove') };
  return { ...base, ok: true, reason: null };
}

/** Kaldırma sonrası ana depodan ulaşılamayacak işletmeler (önizleme uyarısı). */
function disconnectedAfter(sim: Sim, removed: Set<number>) {
  const n = sim.map.size;
  if (!sim.ownedDepots().length) return [];
  const seen = reachAfter(sim, new Set(), removed);
  return sim.state.buildings
    .filter((b) => sim.connected(b.access) && !seen[b.access.y * n + b.access.x])
    .map((b) => b.id);
}

export function applyRoadRemoval(sim: Sim, a: Point, b: Point, flip = false): Check {
  const plan = planRoadRemoval(sim, a, b, flip);
  if (!plan.ok) return { ok: false, reason: plan.reason! };
  const n = sim.map.size;
  const removed: number[] = [];
  const undo: { i: number; prev: 0 | 1 | 2 }[] = [];
  for (const t of plan.tiles) {
    if (t.state !== 'remove') continue;
    const i = t.y * n + t.x;
    undo.push({ i, prev: sim.map.roadKind[i] as 0 | 1 | 2 });
    setRoadEdit(sim, i, 0);
    removed.push(i);
  }
  sim.income(plan.cost, 'refund');
  recordUndo(sim, { kind: 'remove', tiles: undo, amount: plan.cost });
  onRoadsChanged(sim, removed);
  sim.emit({ type: 'road_removed', tiles: removed.length });
  for (const id of plan.disconnects) {
    const bb = sim.building(id);
    if (bb) sim.notify('warning', msg('n.disconnected', { name: bb.name }), `disc-${id}`, 0);
  }
  return { ok: true };
}

/**
 * Yol ağı değişti: rotalar yeniden hesaplanır. Etkilenen araçlar bulundukları yerden yeniden yönlenir
 * (ışınlanma yok); rota bulunamazsa 'rota yok' durumunda bekler ve yol bağlanınca kaldığı yerden sürer.
 */
export function onRoadsChanged(sim: Sim, removed: number[]) {
  sim.invalidateRoutes();
  const n = sim.map.size;
  const rem = new Set(removed);
  for (const v of sim.state.vehicles) {
    const moving = v.state === 'to_pickup' || v.state === 'to_delivery' || v.state === 'returning';
    if (!moving) continue;
    const rest = v.path.slice(v.pathIndex + 1);
    // yeni yollar daha kısa rota sunabilir; kaldırılan hücreler varsa mutlaka yeniden yönlendir
    const hit = rest.some((p) => rem.has(p.y * n + p.x));
    const target = sim.building(v.targetBuildingId);
    if (!target) continue;
    if (hit || removed.length === 0) routeVehicle(sim, v, target, v.state);
  }
  retryStuck(sim);
}

/** 'Rota yok' durumundaki araçlar: yol bağlanınca görevine (veya depoya) devam eder. */
export function retryStuck(sim: Sim) {
  for (const v of sim.state.vehicles) {
    if (v.state !== 'no_route') continue;
    const target = sim.building(v.targetBuildingId) ?? sim.building(v.homeDepotId);
    if (!target) continue;
    const st = v.resume ?? (v.contractId ? (v.cargo > 0 ? 'to_delivery' : 'to_pickup') : 'returning');
    const p = sim.path(currentTile(v), target.access);
    if (p) routeVehicle(sim, v, target, st);
  }
}

// ------------------------------------------------------------------ öneri ("Haritada göster")

/**
 * Görevin "Göster" düğmesi için uygun yer önerisi: verilen parsellerde (yoksa oyuncunun arazisi ve şehir arsaları)
 * kurallara uyan ilk yerleşim. Yalnızca öneridir; para kesmez, hiçbir şey kurmaz.
 */
export function suggestPlacement(sim: Sim, def: BuildDefId, parcelIds?: number[]): { x: number; y: number; rot: Rot; w: number; h: number } | null {
  const m = sim.map;
  // 3.24: ilk depo için kuruluş önerisi (bölge yoluna tek düz yolla bağlanan, kıyı tarafındaki yer)
  if (def === 'depot' && !parcelIds && firstDepotPending(sim)) {
    const f = suggestFoundingDepot(sim, (s, d, x, y, rot) => checkPlacement(s, d, x, y, rot), (x, y) => !!tileBlockReason(sim, x, y, true));
    if (f) return f;
  }
  const ids = parcelIds ?? sim.state.land.owned;
  const areas = m.parcels.filter((p) => ids.includes(p.id));
  const cands: Point[] = [];
  for (const p of areas) for (let y = p.y0; y <= p.y1; y++) for (let x = p.x0; x <= p.x1; x++) cands.push({ x, y });
  if (!parcelIds) {
    const n = m.size;
    for (let i = 0; i < n * n; i++) if (m.tiles[i] === 'lot') cands.push({ x: i % n, y: Math.floor(i / n) });
  }
  // hizmet binalarında en çok konutu kapsayan yer seçilir; diğerlerinde tarama sırasındaki ilk uygun yer
  const svc = !!BUILDS[def].service || def === 'market';
  let best: { x: number; y: number; rot: Rot; w: number; h: number; score: number } | null = null;
  for (const c of cands) {
    for (const rot of [0, 1, 2, 3] as Rot[]) {
      const p = checkPlacement(sim, def, c.x, c.y, rot);
      if (!(p.ok || p.reason?.k === 'r.noMoney')) continue;
      if (!svc) return { x: p.x, y: p.y, rot, w: p.w, h: p.h };
      const score = previewCoverage(sim, def, p)?.houses.length ?? 0;
      if (!best || score > best.score) best = { x: p.x, y: p.y, rot, w: p.w, h: p.h, score };
    }
  }
  return best ? { x: best.x, y: best.y, rot: best.rot, w: best.w, h: best.h } : null;
}

/**
 * Yol aracı için başlangıç önerisi: verilen parsellerde (yoksa oyuncunun arazisinde) ağa bağlı bir yol hücresi;
 * buradan parselin içine en uzun boş düz hat açılabilen yer seçilir (yolun iki yanına bina sığsın).
 */
export function suggestRoadStart(sim: Sim, parcelIds?: number[]): Point | null {
  const m = sim.map, n = m.size;
  const ids = parcelIds ?? sim.state.land.owned;
  let best: { p: Point; run: number } | null = null;
  for (const p of m.parcels.filter((q) => ids.includes(q.id))) {
    const inP = (x: number, y: number) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1;
    const free = (x: number, y: number) => inP(x, y) && m.tiles[y * n + x] !== 'road' && !tileBlockReason(sim, x, y, true);
    for (let y = p.y0 - 1; y <= p.y1 + 1; y++)
      for (let x = p.x0 - 1; x <= p.x1 + 1; x++) {
        if (x < 0 || y < 0 || x >= n || y >= n || m.tiles[y * n + x] !== 'road' || !sim.connected({ x, y })) continue;
        for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          let run = 0;
          while (run < 12 && free(x + dx * (run + 1), y + dy * (run + 1))) run++;
          if (run > 0 && (!best || run > best.run)) best = { p: { x, y }, run };
        }
      }
  }
  return best?.p ?? null;
}

// ------------------------------------------------------------------ geri alma

/**
 * Son inşa işlemini geri alma. Yalnızca ekonomi ve teslimatlar açısından güvenliyse yapılır:
 * - Ödenen para tam iade edilir (alınan iade geri ödenir); günlük hesaptaki kalem de geri alınır.
 * - İşlemden sonra görev ödülü alındıysa, malzeme teslim edildiyse veya bir araç bu yolu/binayı kullanıyorsa geri alınamaz.
 * - Süre sınırı: UNDO.windowSec. Kayıt yüklenince geri alma geçmişi yoktur (kayda yazılmaz).
 */
export type UndoEntry = { at: number; claimed: number; amount: number } & (
  | { kind: 'road'; tiles: { i: number; prev: 0 | 1 | 2 }[]; code: 1 | 2 }
  | { kind: 'remove'; tiles: { i: number; prev: 0 | 1 | 2 }[] }
  | { kind: 'place'; id: string }
  | { kind: 'move'; id: string; from: { x: number; y: number; w: number; h: number; rot: Rot; access: Point } }
  | { kind: 'land'; parcel: number }
);

type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
const claimedCount = (sim: Sim) => sim.state.chapter.claimed.length + (sim.state.chapter2?.claimed.length ?? 0);

function recordUndo(sim: Sim, e: DistOmit<UndoEntry, 'at' | 'claimed'>) {
  sim.undo = { ...e, at: sim.state.time, claimed: claimedCount(sim) } as UndoEntry;
}

export function undoInfo(sim: Sim): Check & { entry: UndoEntry | null; refund: number } {
  const e = sim.undo;
  const no = (k: string, p?: Msg['p']) => ({ ok: false as const, reason: msg(k, p), entry: e, refund: 0 });
  if (!e) return no('r.undoNothing');
  if (sim.state.time - e.at > UNDO.windowSec) return no('r.undoExpired');
  if (claimedCount(sim) !== e.claimed) return no('r.undoReward');
  const n = sim.map.size;
  if (e.kind === 'road') {
    const entrances = new Set(sim.state.buildings.map((x) => x.access.y * n + x.access.x));
    const used = vehicleTiles(sim);
    for (const t of e.tiles) {
      if (sim.map.roadKind[t.i] !== e.code) return no('r.undoChanged');
      if (t.prev === 0 && entrances.has(t.i)) return no('r.undoEntrance');
      if (t.prev === 0 && used.has(t.i)) return no('r.undoVehicle');
    }
    return { ok: true, entry: e, refund: e.amount };
  }
  if (e.kind === 'remove') {
    for (const t of e.tiles) {
      const x = t.i % n, y = (t.i - x) / n;
      if (sim.map.tiles[t.i] === 'road' || coveredBy(sim, x, y) || sim.map.blocked[t.i]) return no('r.undoChanged');
    }
    if (!sim.canAfford(e.amount)) return no('r.noMoney', { amount: e.amount });
    return { ok: true, entry: e, refund: -e.amount };
  }
  if (e.kind === 'place') {
    const b = sim.building(e.id);
    if (!b?.construction) return no('r.undoChanged');
    if (b.construction.delivered > 0) return no('r.undoMaterials');
    if (sim.state.contracts.some((c) => c.destId === b.id && activeC(c) && (c.vehicleId || c.loaded > 0))) return no('r.undoHauling');
    return { ok: true, entry: e, refund: e.amount };
  }
  if (e.kind === 'move') {
    const b = sim.building(e.id);
    if (!b) return no('r.undoChanged');
    const mv = moveInfo(sim, b);
    if (!mv.ok) return no(mv.reason!.k, mv.reason!.p);
    for (let yy = e.from.y; yy < e.from.y + e.from.h; yy++)
      for (let xx = e.from.x; xx < e.from.x + e.from.w; xx++) if (tileBlockReason(sim, xx, yy, false, b.id)) return no('r.undoChanged');
    if (sim.map.tiles[e.from.access.y * n + e.from.access.x] !== 'road') return no('r.undoChanged');
    return { ok: true, entry: e, refund: e.amount };
  }
  // arazi: parselde oyuncu yolu veya binası yoksa
  const p = sim.map.parcels.find((x) => x.id === e.parcel)!;
  const inP = (x: number, y: number) => x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1;
  if (sim.state.buildings.some((b) => b.builtBy === 'player' && inP(b.x, b.y))) return no('r.undoLandUsed');
  if (sim.state.roadEdits.some((r) => { const x = r.i % n; return inP(x, (r.i - x) / n); })) return no('r.undoLandUsed');
  return { ok: true, entry: e, refund: e.amount };
}

/** Araçların bulunduğu ve henüz geçecekleri yol hücreleri */
function vehicleTiles(sim: Sim) {
  const n = sim.map.size;
  const out = new Set<number>();
  for (const v of sim.state.vehicles) {
    const ct = currentTile(v);
    out.add(ct.y * n + ct.x);
    for (let k = v.pathIndex; k < v.path.length; k++) out.add(v.path[k].y * n + v.path[k].x);
  }
  return out;
}

export function undoLast(sim: Sim): Check {
  const info = undoInfo(sim);
  if (!info.ok) return info;
  const e = info.entry!;
  sim.undo = null;
  if (e.kind === 'road' || e.kind === 'remove') {
    for (const t of e.tiles) setRoadEdit(sim, t.i, t.prev);
    if (e.kind === 'road') sim.revertExpense(e.amount, 'roads');
    else sim.revertIncome(e.amount, 'refund');
    onRoadsChanged(sim, e.kind === 'road' ? e.tiles.filter((t) => t.prev === 0).map((t) => t.i) : []);
  } else if (e.kind === 'place') {
    const b = sim.building(e.id)!;
    for (const c of sim.state.contracts) {
      if (!c.internal || c.destId !== b.id || !activeC(c)) continue;
      const src = sim.building(c.sourceId);
      if (src) src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - c.reservedRemaining);
      c.reservedRemaining = 0;
      c.status = 'expired';
      c.finishedAt = sim.state.time;
    }
    sim.state.buildings = sim.state.buildings.filter((x) => x.id !== b.id);
    sim.revertExpense(e.amount, 'construction');
    sim.invalidateRoutes();
  } else if (e.kind === 'move') {
    const b = sim.building(e.id)!;
    Object.assign(b, { x: e.from.x, y: e.from.y, w: e.from.w, h: e.from.h, rot: e.from.rot, access: { ...e.from.access } });
    if (b.kind === 'depot') for (const v of sim.vehiclesAt(b)) {
      const pos = { x: b.access.x + 0.5, y: b.access.y + 0.5, heading: 0 };
      v.pos = { ...pos }; v.prevPos = { ...pos };
      v.path = [{ ...b.access }]; v.pathIndex = 0; v.segProgress = 0;
    }
    sim.revertExpense(e.amount, 'move');
    sim.invalidateRoutes();
  } else {
    sim.state.land.owned = sim.state.land.owned.filter((x) => x !== e.parcel);
    dropParcelSnapshot(sim, e.parcel);
    sim.revertExpense(e.amount, 'land');
  }
  sim.notify('info', msg('n.undone'), 'undo', 0);
  return { ok: true };
}

// ------------------------------------------------------------------ şehir zamanlayıcı

const accBySim = new WeakMap<Sim, number>();
export function tickCity(sim: Sim, dt: number) {
  for (const b of sim.state.buildings) {
    const con = b.construction;
    if (!con || con.phase === 'materials') continue;
    con.phaseTime += dt;
    const d = BUILDS[con.def];
    if (con.phase === 'foundation' && con.phaseTime >= d.foundationSec) {
      con.phase = 'frame';
      con.phaseTime = 0;
    } else if (con.phase === 'frame' && con.phaseTime >= d.frameSec) {
      completeSite(sim, b);
    }
  }
  tickUpgrades(sim, dt);
  const acc = (accBySim.get(sim) ?? 0) + dt;
  if (acc < 1) { accBySim.set(sim, acc); return; }
  accBySim.set(sim, 0);
  // eksik malzemeyi planla (kaynakta stok birikince): yeni inşaatlar ve konut yükseltmeleri
  for (const b of sim.state.buildings) {
    if (b.construction?.phase === 'materials') planSupply(sim, b);
    else if (b.upgrade?.phase === 'materials') planUpgradeSupply(sim, b);
  }
  // konut → market erişimi, ürün bulunabilirliği ve kademeli nüfus
  updateServices(sim, 1);
  tickIdentity(sim, 1);
  tickFires(sim, 1);
  tickLines(sim);
  tickChapter(sim);
  tickFreePlay(sim);
}

/** İnşaat aşaması (1–5) ve ilerleme: arayüz ve görsel için. */
/**
 * İnşaat aşaması (1–5) ve aşama içi ilerleme: arayüz ve görsel için.
 * 1 alan çevrildi · 2 temel (malzemenin ilk %40'ı) · 3 iskelet (kalan malzeme) · 4 son işler (süre) · 5 tamamlandı
 */
/**
 * v2.0 şantiye etkinliği (görsel ve ses için; simülasyondan türetilir, hiçbir şeyi değiştirmez):
 * - 'working': iş aşaması sürüyor ya da yola çıkmış malzeme aracı var
 * - 'waiting': malzeme bekleniyor (araç atanmamış/stok yok)
 * Yeni bina şantiyesi (kind 'site') ve oyuncunun başlattığı konut yükseltmesi için; diğerleri null.
 */
export function siteActivity(sim: Sim, b: Building): 'working' | 'waiting' | null {
  const phase = b.kind === 'site' ? b.construction?.phase : b.kind === 'house' ? b.upgrade?.phase : b.depotWorks?.phase;
  if (!phase) return null;
  if (phase !== 'materials') return 'working';
  const inbound = sim.state.contracts.some((c) => c.destId === b.id && !!c.vehicleId && (c.status === 'accepted' || c.status === 'in_transit'));
  return inbound ? 'working' : 'waiting';
}

export function siteStage(b: Building): { stage: 1 | 2 | 3 | 4 | 5; frac: number } {
  const con = b.construction;
  if (!con) return { stage: 5, frac: 1 };
  const d = BUILDS[con.def];
  if (con.phase === 'materials') {
    const f = con.delivered / con.required;
    if (f <= 0) return { stage: 1, frac: 0 };
    if (f < STAGES.foundationShare) return { stage: 2, frac: f / STAGES.foundationShare };
    return { stage: 3, frac: (f - STAGES.foundationShare) / (1 - STAGES.foundationShare) };
  }
  if (con.phase === 'foundation') return { stage: 3, frac: 1 }; // eski kayıtlar
  return { stage: 4, frac: Math.min(1, con.phaseTime / d.frameSec) };
}


/** 3.25: şantiyeye/yükseltmeye giden araçlarda şu an gerçekten taşınan malzeme (0 ise "yolda" denmez). */
export function siteInbound(sim: Sim, b: Building): { assigned: number; onboard: number } {
  let assigned = 0, onboard = 0;
  for (const c of sim.state.contracts) {
    if (c.destId !== b.id || !c.vehicleId || (c.status !== 'accepted' && c.status !== 'in_transit')) continue;
    assigned++;
    const v = sim.vehicle(c.vehicleId);
    if (v?.contractId === c.id && v.cargoProduct === c.product) onboard += v.cargo;
  }
  return { assigned, onboard };
}
