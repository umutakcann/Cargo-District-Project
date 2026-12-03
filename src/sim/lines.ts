import { BUSINESS_DEFS, LOADING, PRODUCTS, SIM_SECONDS_PER_DAY, VEHICLE_TYPES, type ProductId, type VehicleTypeId } from '../config/balance';
import { consumptionRate } from './backhaul';
import { FRESH, LINES } from '../config/city';
import { maxStockOf } from './growth';
import { blankContract, type Sim } from './sim';
import { assignVehicle, fail, type Check } from './contracts';
import { routeVehicle } from './fleet';
import { countOrder } from './orders';
import { msg, type Building, type Contract, type DeliveryLine, type LineStatus, type Msg } from './types';

/**
 * Sürekli dağıtım hatları: oyuncu kaynak, hedef, ürün ve aracı seçer; araç hedef stok eşiğinin altına
 * düşüldükçe kendiliğinden sefer yapar. Her sefer bir iç sevkiyattır (contract.internal + lineId):
 * - Oyuncunun kendi tesisleri arasında taşıma gelir üretmez.
 * - Kaynak bir üretici (çiftlik, tesis, fabrika, malzeme tesisi) ise ürünün toptan bedeli yüklemede ödenir.
 * - Oyuncunun marketi ürünü nüfusa satar; gelir yalnızca bu satıştan doğar (economy.ts).
 * - Stok yalnızca gerçek yükleme/boşaltmada hareket eder (fleet.finishAction).
 */

const active = (c: Contract) => c.status === 'accepted' || c.status === 'in_transit';

/** Oyuncuya ait tesis: kendi depoları ve kendi inşa ettiği binalar */
export function isPlayerOwned(b: Building) {
  return (b.kind === 'depot' && b.owned) || b.builtBy === 'player';
}

/** Bu ürün için hat kaynağı olabilecek binalar */
export function lineSources(sim: Sim, p: ProductId) {
  return sim.state.buildings.filter((b) => {
    if (!sim.isUnlocked(b) || b.construction) return false;
    if (b.kind === 'depot' && b.owned) return true;
    return BUSINESS_DEFS[b.kind].produces === p;
  });
}

/** Bu ürün için hat hedefi olabilecek binalar: kendi depoların ve ürünü satan kendi marketlerin (v1.8: marketler taze gıda da satar) */
export function lineDests(sim: Sim, p: ProductId) {
  return sim.state.buildings.filter((b) => {
    if (b.construction) return false;
    if (b.kind === 'depot' && b.owned) return true;
    if (b.builtBy === 'player' && b.kind === 'market' && p === FRESH.product) return true;
    return b.builtBy === 'player' && BUSINESS_DEFS[b.kind].consumes === p;
  });
}

/** Hedefin bu üründeki stok sınırı */
export function destCap(dst: Building, p: ProductId) {
  if (dst.kind === 'market' && dst.builtBy === 'player' && p === FRESH.product) return FRESH.maxStock;
  return maxStockOf(dst);
}

/** Ürün seçenekleri: en az bir kaynak ve hedef varsa */
export function lineProducts(sim: Sim): ProductId[] {
  return (Object.keys(PRODUCTS) as ProductId[]).filter((p) => lineSources(sim, p).length && lineDests(sim, p).length);
}

export interface LineDraft {
  sourceId: string;
  destId: string;
  product: ProductId;
  vehicleId: string | null;
  maxLoad: number;
  targetStock: number;
  minLoad: number;
  /** v1.8: dönüşte hedefteki ambalajı al */
  backhaul?: boolean;
}

export function validateLine(sim: Sim, d: LineDraft, editingId?: string): Check {
  const src = sim.building(d.sourceId), dst = sim.building(d.destId);
  if (!src || !dst) return fail('r.linePick');
  if (src.id === dst.id) return fail('r.lineSame');
  if (!lineSources(sim, d.product).includes(src)) return fail('r.lineBadSource');
  if (!lineDests(sim, d.product).includes(dst)) return fail('r.lineBadDest');
  if (!Number.isFinite(sim.routeTiles(src.access, dst.access))) return fail('r.noRouteBetween', { a: src.name, b: dst.name });
  if (d.vehicleId) {
    const v = sim.vehicle(d.vehicleId);
    if (!v) return fail('r.notFound');
    if (v.lineId && v.lineId !== editingId) return fail('r.vehicleOnLine');
  }
  if (d.maxLoad < 1 || d.minLoad < 1 || d.minLoad > d.maxLoad) return fail('r.lineLoads');
  return { ok: true };
}

export function lineDefaults(sim: Sim, destId: string | null, product: ProductId = 'processed_food'): LineDraft {
  const dst = destId ? sim.building(destId) : undefined;
  const p = dst && BUSINESS_DEFS[dst.kind].consumes ? BUSINESS_DEFS[dst.kind].consumes! : product;
  const dests = lineDests(sim, p);
  const d = dst && dests.includes(dst) ? dst : dests[0];
  const srcs = lineSources(sim, p).filter((s) => s.id !== d?.id);
  // varsayılan kaynak: stoğu olan en yakın
  const src = d ? srcs.sort((a, b) => (sim.available(b, p) > 0 ? 1 : 0) - (sim.available(a, p) > 0 ? 1 : 0) || sim.routeTiles(a.access, d.access) - sim.routeTiles(b.access, d.access))[0] : srcs[0];
  const free = sim.state.vehicles.find((v) => !v.lineId && !v.contractId) ?? sim.state.vehicles.find((v) => !v.lineId) ?? null;
  const cap = free ? VEHICLE_TYPES[free.type].capacity : 10;
  return {
    sourceId: src?.id ?? '', destId: d?.id ?? '', product: p, vehicleId: free?.id ?? null,
    maxLoad: cap, targetStock: Math.min(LINES.defaultTarget, d ? destCap(d, p) : LINES.defaultTarget), minLoad: Math.min(LINES.defaultMinLoad, cap),
  };
}

export function createLine(sim: Sim, d: LineDraft): Check & { id?: string } {
  const chk = validateLine(sim, d);
  if (!chk.ok) return chk;
  const s = sim.state;
  const num = (s.lines.reduce((a, l) => Math.max(a, l.num), 0) || 0) + 1;
  const line: DeliveryLine = { id: sim.newId('ln'), num, ...d, active: true, status: 'running', trips: 0, moved: 0, backhaul: !!d.backhaul, backTrips: 0, backUnits: 0, backIncome: 0, backSkip: null };
  s.lines.push(line);
  if (d.vehicleId) sim.vehicle(d.vehicleId)!.lineId = line.id;
  tickLine(sim, line);
  sim.notify('success', msg('n.lineCreated', { n: num }), `line-${line.id}`, 0);
  return { ok: true, id: line.id };
}

export function updateLine(sim: Sim, id: string, d: LineDraft): Check {
  const line = sim.state.lines.find((l) => l.id === id);
  if (!line) return fail('r.notFound');
  const chk = validateLine(sim, d, id);
  if (!chk.ok) return chk;
  // araç değişiyorsa eski araç serbest kalır (yükü varsa mevcut seferini bitirir)
  if (line.vehicleId !== d.vehicleId) {
    const old = sim.vehicle(line.vehicleId);
    if (old && old.lineId === id) old.lineId = null;
    if (d.vehicleId) sim.vehicle(d.vehicleId)!.lineId = id;
  }
  Object.assign(line, d);
  tickLine(sim, line);
  return { ok: true };
}

export function setLineActive(sim: Sim, id: string, on: boolean) {
  const line = sim.state.lines.find((l) => l.id === id);
  if (!line) return;
  line.active = on;
  if (!on) {
    releasePending(sim, line);
    line.status = 'paused';
  } else tickLine(sim, line);
}

/**
 * Hattı siler. Henüz yüklenmemiş sevkiyat iptal edilir ve kaynaktaki rezervasyon serbest kalır;
 * araç yüklüyse yükü kaybolmaz: mevcut seferini hedefe teslim ederek bitirir.
 */
export function deleteLine(sim: Sim, id: string) {
  const s = sim.state;
  const line = s.lines.find((l) => l.id === id);
  if (!line) return;
  releasePending(sim, line);
  for (const c of s.contracts) if (c.lineId === id) c.lineId = undefined;
  const v = sim.vehicle(line.vehicleId);
  if (v && v.lineId === id) v.lineId = null;
  s.lines = s.lines.filter((l) => l.id !== id);
}

/** Yüklenmemiş (kaynağa giden veya bekleyen) hat sevkiyatını iptal eder: rezervasyon geri verilir, araç depoya döner. */
function releasePending(sim: Sim, line: DeliveryLine) {
  for (const c of sim.state.contracts) {
    if (c.lineId !== line.id || !active(c) || c.loaded > 0) continue;
    const src = sim.building(c.sourceId);
    if (src) src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - c.reservedRemaining);
    const dst = sim.building(c.destId);
    if (dst?.kind === 'depot') dst.incoming = Math.max(0, dst.incoming - (c.quantity - c.delivered));
    c.reservedRemaining = 0;
    c.status = 'expired';
    c.finishedAt = sim.state.time;
    const v = sim.vehicle(c.vehicleId);
    if (v && v.contractId === c.id) {
      v.contractId = null;
      const home = sim.building(v.homeDepotId);
      if (home) routeVehicle(sim, v, home, 'returning');
    }
    c.vehicleId = null;
  }
}

/** Hedefte bulunan + yolda olan miktar */
function destLevel(sim: Sim, line: DeliveryLine, dst: Building) {
  const inbound = sim.state.contracts.filter((c) => c.destId === dst.id && c.product === line.product && active(c)).reduce((a, c) => a + (c.quantity - c.delivered), 0);
  return (dst.stock[line.product] ?? 0) + inbound;
}

function roomAt(sim: Sim, dst: Building) {
  if (dst.kind === 'depot') return Math.max(0, sim.depotStorage(dst) - sim.depotUsed(dst));
  return Number.POSITIVE_INFINITY;
}

/** Bir hattın durumunu değerlendirir; araç boştaysa yeni sefer başlatır. */
export function tickLine(sim: Sim, line: DeliveryLine) {
  const set = (st: LineStatus) => { line.status = st; };
  if (!line.active) return set('paused');
  const src = sim.building(line.sourceId), dst = sim.building(line.destId);
  if (!src || !dst || dst.construction) return set('missing');
  const v = sim.vehicle(line.vehicleId);
  if (!v) return set('noVehicle');
  // v1.8: dönüş yükü taşıyan araç yeni sefere çıkmaz (önce depoya bırakır)
  if (v.back) return set(v.state === 'no_route' || !Number.isFinite(sim.routeTiles(src.access, dst.access)) ? 'noRoute' : 'backhaul');
  const mine = sim.state.contracts.find((c) => c.lineId === line.id && active(c));
  if (mine) return set(mine.vehicleId ? 'running' : 'running');
  if (v.contractId) return set('vehicleBusy');
  if (v.readyAt !== undefined && sim.state.time < v.readyAt) return set('vehicleBusy');
  if (v.state !== 'idle' && v.state !== 'returning' && v.state !== 'no_route') return set('vehicleBusy');
  if (v.cargo > 0) return set('vehicleBusy');
  const level = destLevel(sim, line, dst);
  const cap = VEHICLE_TYPES[v.type].capacity;
  const need = Math.min(line.targetStock - level, roomAt(sim, dst), dst.kind === 'depot' ? Infinity : destCap(dst, line.product) - level);
  if (need < line.minLoad) return set('destFull');
  const avail = sim.available(src, line.product);
  const qty = Math.floor(Math.min(line.maxLoad, cap, avail, need));
  if (qty < line.minLoad) return set('waitingStock');
  if (!Number.isFinite(sim.routeTiles(src.access, dst.access))) return set('noRoute');
  const c = blankContract({
    id: sim.newId('c'), sourceId: src.id, destId: dst.id, product: line.product, quantity: qty, payment: 0, penalty: 0,
    durationHours: 0, createdAt: sim.state.time, expiresAt: Infinity, routeTiles: sim.routeTiles(src.access, dst.access),
  });
  c.internal = true;
  c.lineId = line.id;
  c.status = 'accepted';
  c.acceptedAt = sim.state.time;
  c.deadline = null;
  c.reservedRemaining = qty;
  src.reserved[line.product] = (src.reserved[line.product] ?? 0) + qty;
  if (dst.kind === 'depot') dst.incoming += qty;
  sim.state.contracts.push(c);
  const r = assignVehicle(sim, c.id, v.id);
  if (!r.ok) {
    // atanamadı (rota yok vb.): rezervasyonu geri al, güvenle bekle
    src.reserved[line.product] = Math.max(0, (src.reserved[line.product] ?? 0) - qty);
    if (dst.kind === 'depot') dst.incoming = Math.max(0, dst.incoming - qty);
    sim.state.contracts = sim.state.contracts.filter((x) => x.id !== c.id);
    return set('noRoute');
  }
  set('running');
}

/** Saniyede bir: tüm hatlar */
export function tickLines(sim: Sim) {
  for (const line of sim.state.lines) {
    const before = line.status;
    tickLine(sim, line);
    if (line.status === 'noRoute' && before !== 'noRoute') sim.notify('warning', msg('n.lineNoRoute', { n: line.num }), `line-nr-${line.id}`, 60);
    if (line.status === 'missing' && before !== 'missing') sim.notify('warning', msg('n.lineMissing', { n: line.num }), `line-ms-${line.id}`, 60);
  }
}

/** Hat sevkiyatı tamamlandı (fleet → completeContract). */
export function onLineDelivered(sim: Sim, c: Contract) {
  const line = sim.state.lines.find((l) => l.id === c.lineId);
  if (!line) return;
  line.trips += 1;
  countOrder(sim, 'lineTrips');
  line.moved += c.delivered;
  sim.emit({ type: 'line_trip', id: line.id });
}

// ------------------------------------------------------------------ v1.8 haritada hat planı

/** Kaynak ve hedef arasında kurulabilecek ürünler (dokunarak hat kurma) */
export function productsBetween(sim: Sim, srcId: string, dstId: string): ProductId[] {
  const src = sim.building(srcId), dst = sim.building(dstId);
  if (!src || !dst || src.id === dst.id) return [];
  return (Object.keys(PRODUCTS) as ProductId[]).filter((p) => lineSources(sim, p).includes(src) && lineDests(sim, p).includes(dst));
}

/** Bina en az bir ürün için hat kaynağı olabilir mi */
export function canBeSource(sim: Sim, b: Building) {
  return (Object.keys(PRODUCTS) as ProductId[]).some((p) => lineSources(sim, p).includes(b) && lineDests(sim, p).some((d) => d.id !== b.id));
}

export interface LinePlan {
  ok: boolean;
  reason: Msg | null;
  path: { x: number; y: number }[];
  tiles: number;
  /** Seçili araç ve türü (araç yoksa varsayım: panelvan) */
  vehicleId: string | null;
  vehicleType: VehicleTypeId;
  cap: number;
  /** Bir gidiş-dönüş süresi (sim-sn) ve günlük sefer */
  cycleSec: number;
  tripsDay: number;
  /** Aracın günlük taşıma kapasitesi, hedefin günlük talebi (depo: yok) ve beklenen taşıma */
  capacityDay: number;
  demandDay: number | null;
  unitsDay: number;
  /** Günlük işletme gideri: yol + aracın günlük gideri; toptan alım ayrı */
  runDay: number;
  wholesaleDay: number;
}

/**
 * Hat önizleme tahmini. Varsayımlar (arayüzde yazılır): trafik ve rampa beklemesi yok, her seferde tam yük,
 * hedef talebi bugünkü düzeyde sabit, araç yalnızca bu hatta çalışır. Gerçek değerler bunlardan sapabilir.
 */
export function planLine(sim: Sim, srcId: string, dstId: string, product: ProductId, vehicleId: string | null): LinePlan {
  const src = sim.building(srcId), dst = sim.building(dstId);
  const v = vehicleId ? sim.vehicle(vehicleId) : undefined;
  const type: VehicleTypeId = v?.type ?? 'van';
  const T = VEHICLE_TYPES[type];
  const base: LinePlan = { ok: false, reason: null, path: [], tiles: 0, vehicleId: v?.id ?? null, vehicleType: type, cap: T.capacity, cycleSec: 0, tripsDay: 0, capacityDay: 0, demandDay: null, unitsDay: 0, runDay: 0, wholesaleDay: 0 };
  if (!src || !dst) return { ...base, reason: msg('r.linePick') };
  const path = sim.path(src.access, dst.access);
  if (!path) return { ...base, reason: msg('r.noRouteBetween', { a: src.name, b: dst.name }) };
  const tiles = Math.max(1, path.length - 1);
  const cycleSec = (2 * tiles) / T.speed + 2 * (LOADING.baseTime + T.capacity / LOADING.businessRate);
  const tripsDay = SIM_SECONDS_PER_DAY / cycleSec;
  const capacityDay = tripsDay * T.capacity;
  const rate = dst.kind === 'depot' ? null : consumptionRate(sim, dst, product);
  const demandDay = rate === null ? null : rate * SIM_SECONDS_PER_DAY;
  const unitsDay = demandDay === null ? capacityDay : Math.min(capacityDay, demandDay);
  const runDay = (unitsDay / T.capacity) * 2 * tiles * T.costPerTile + T.dailyCost;
  const wholesaleDay = isPlayerOwned(src) ? 0 : unitsDay * PRODUCTS[product].unitValue;
  const chk = validateLine(sim, { sourceId: src.id, destId: dst.id, product, vehicleId: v?.id ?? null, maxLoad: T.capacity, targetStock: 1, minLoad: 1 });
  return { ...base, ok: chk.ok, reason: chk.ok ? null : chk.reason, path, tiles, cycleSec, tripsDay, capacityDay, demandDay, unitsDay, runDay, wholesaleDay };
}
