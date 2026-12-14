import { countOrder } from './orders';
import { isDepotSupply } from './depotWorks';
import { onLineDelivered } from './lines';
import {
  CITY_DEMAND, BUSINESS_DEFS, CONTRACTS, LOADING, DEPOT, REWARDS, SIM_SECONDS_PER_GAME_HOUR, VEHICLE_TYPES, XP,
  type ContractKind, type ProductId, type VehicleTypeId,
} from '../config/balance';
import { blankContract, type Sim } from './sim';
import { onResidentDelivered } from './residents';
import { msg, type Building, type Contract, type Msg, type Vehicle } from './types';
import { routeVehicle } from './fleet';
import { grown, maxStockOf } from './growth';

export type Check = { ok: true } | { ok: false; reason: Msg };
export const fail = (k: string, p?: Msg['p']): Check => ({ ok: false, reason: msg(k, p) });

function tierFor(rep: number) {
  let t = CONTRACTS.tiers[0];
  for (const tier of CONTRACTS.tiers) if (rep >= tier.minRep) t = tier;
  return t;
}

export function priceFor(tiles: number, qty: number) {
  return Math.round(tiles * qty * CONTRACTS.ratePerUnitTile + qty * CONTRACTS.flatPerUnit);
}

function bestCapacity(sim: Sim) {
  const caps = sim.state.vehicles.map((v) => VEHICLE_TYPES[v.type].capacity);
  return Math.max(VEHICLE_TYPES.van.capacity, ...caps);
}

/** Yükleme/boşaltma hızı: işletmelerde sabit, depolarda rampa seviyesine bağlı. */
function handlingRate(b: Building) {
  return b.kind === 'depot' ? dockInfo(b).rate : LOADING.businessRate;
}

/**
 * Bir depoda rampa beklemesi için üst sınır tahmini (sim-saniye, işlem başına).
 * O depoda şu an rampada olan veya oraya yük almaya/bırakmaya giden diğer araçlar sayılır.
 * Gerçek bekleme varış sırasına bağlıdır; bu yüzden tahmin aralık olarak verilir.
 */
function dockWaitPerOp(sim: Sim, b: Building, selfId: string | null) {
  if (b.kind !== 'depot') return 0;
  const { docks, rate } = dockInfo(b);
  let competitors = 0;
  for (const v of sim.state.vehicles) {
    if (v.id === selfId || !v.contractId) continue;
    const vc = sim.contract(v.contractId);
    if (!vc) continue;
    if (vc.sourceId === b.id || vc.destId === b.id || b.dockUsers.includes(v.id) || b.dockQueue.includes(v.id)) competitors++;
  }
  if (competitors < docks) return 0;
  const avgCap = VEHICLE_TYPES.medium.capacity;
  return Math.ceil((competitors - docks + 1) / docks) * (LOADING.baseTime + avgCap / rate);
}

/**
 * Bir sözleşme için seçilen araç türüyle (veya belirli araçla) tahmini maliyet ve süre.
 * - Yükleme/boşaltma: kaynak ve hedefin gerçek hızı (depoda rampa seviyesi), kısmi son sefer dahil.
 * - Rampa beklemesi kesin bilinemez: `hours` beklemesiz, `hoursMax` olası beklemeyle üst sınırdır.
 */
export function estimate(sim: Sim, c: Contract, typeId: VehicleTypeId, vehicle?: Vehicle) {
  const t = VEHICLE_TYPES[typeId];
  const src = sim.building(c.sourceId)!;
  const dst = sim.building(c.destId)!;
  const home = vehicle ? sim.building(vehicle.homeDepotId)! : sim.ownedDepots()[0];
  const start = vehicle ? currentTile(vehicle) : home.access;
  const open = c.status === 'open';
  const toLoad = open ? c.quantity : c.reservedRemaining;
  const toUnload = open ? c.quantity : c.quantity - c.delivered;
  const loadOps = toLoad > 0 ? Math.ceil(toLoad / t.capacity) : 0;
  const unloadOps = Math.max(loadOps, toUnload > 0 ? 1 : 0);
  const trips = Math.max(1, loadOps);
  const approach = sim.routeTiles(start, src.access);
  const back = sim.routeTiles(dst.access, home.access);
  const leg = c.routeTiles;
  const tiles = approach + leg * (2 * trips - 1) + back;
  const cost = tiles * t.costPerTile;
  const handling = loadOps * LOADING.baseTime + toLoad / handlingRate(src) + unloadOps * LOADING.baseTime + toUnload / handlingRate(dst);
  const wait = loadOps * dockWaitPerOp(sim, src, vehicle?.id ?? null) + unloadOps * dockWaitPerOp(sim, dst, vehicle?.id ?? null);
  // süre yol türüne göre (ana yol hızlı), mesafe gideri hücre sayısına göre
  const approachT = sim.routeCost(start, src.access), legT = sim.routeCost(src.access, dst.access);
  const seconds = (approachT + legT * (2 * trips - 1)) / t.speed + handling;
  return {
    trips,
    tiles,
    cost: Math.round(cost),
    profit: Math.round(c.payment - cost),
    /** beklemesiz teslim süresi (oyun saati) */
    hours: seconds / SIM_SECONDS_PER_GAME_HOUR,
    /** rampa beklemesi olursa üst sınır (oyun saati) */
    hoursMax: (seconds + wait) / SIM_SECONDS_PER_GAME_HOUR,
    /** süre rampa sırasına bağlı mı */
    uncertain: wait > 0,
    reachable: Number.isFinite(tiles),
  };
}

/** Sahip olunan araç türleri arasından bu sözleşme için en kârlı ve süreye sığan öneri. */
export function recommendVehicleType(sim: Sim, c: Contract): VehicleTypeId | null {
  const types = Array.from(new Set(sim.state.vehicles.map((v) => v.type)));
  const hours = c.status === 'open' ? c.durationHours : ((c.deadline ?? 0) - sim.state.time) / SIM_SECONDS_PER_GAME_HOUR;
  // 3.11 süreler sıkılaştı: önce rampa beklemesi olsa da %10 payla yetişen araçlar arasından en kârlısı; yoksa yalnız yetişen
  let best: { t: VehicleTypeId; profit: number; safe: boolean } | null = null;
  for (const t of types) {
    const e = estimate(sim, c, t);
    if (!e.reachable || e.hours > hours) continue;
    const safe = e.hoursMax <= hours * 0.9;
    if (!best || (safe && !best.safe) || (safe === best.safe && e.profit > best.profit)) best = { t, profit: e.profit, safe };
  }
  return best?.t ?? null;
}

export function currentTile(v: Vehicle) {
  const p = v.path[Math.min(v.pathIndex + (v.segProgress > 0 ? 1 : 0), v.path.length - 1)];
  return p ? { x: p.x, y: p.y } : { x: Math.round(v.pos.x - 0.5), y: Math.round(v.pos.y - 0.5) };
}

// ------------------------------------------------------------------ üretim

interface Candidate {
  src: Building;
  dst: Building;
  product: ProductId;
  maxQty: number;
  weight: number;
}

function pickKind(sim: Sim): ContractKind {
  const lvl = sim.level;
  const r = sim.rng.next();
  const k = CONTRACTS.kinds;
  if (lvl >= k.bulk.unlockLevel && r < k.bulk.chance) return 'bulk';
  if (lvl >= k.express.unlockLevel && r < k.bulk.chance + k.express.chance) return 'express';
  return 'standard';
}

/** Yeni sözleşme üretir. onlyDest verilirse yalnızca o binaya giden siparişler arasından seçer (yeni açılan market). */
/** 3.11 teklif akışı nüfusa bağlı: kaç açık teklif olabilir, yeni teklif kaç sim-saniyede bir gelir. */
export function offerFlow(sim: Sim) {
  const pop = sim.population();
  const D = CITY_DEMAND;
  const maxOpen = Math.min(D.maxOpen, D.baseOpen + Math.floor(pop / D.residentsPerOpen));
  const interval = Math.max(D.minInterval, D.baseInterval - pop * D.intervalPerResident);
  const nextAt = maxOpen < D.maxOpen ? (maxOpen - D.baseOpen + 1) * D.residentsPerOpen : null;
  return { pop, maxOpen, interval, nextAt };
}

export function generateContract(sim: Sim, onlyDest?: string): Contract | null {
  const s = sim.state;
  const B = s.buildings.filter((b) => sim.isUnlocked(b));
  const cands: Candidate[] = [];
  const hasOpen = (src: Building, dst: Building) =>
    s.contracts.some((c) => c.sourceId === src.id && c.destId === dst.id && c.status === 'open');
  const room = (b: Building, p: ProductId) => maxStockOf(b) - (b.stock[p] ?? 0);

  const of = (k: Building['kind']) => B.filter((b) => b.kind === k);
  // oyuncunun kendi marketi dış müşteri değildir: ona giden sevkiyat taşıma geliri üretmez (dağıtım hattıyla beslenir)
  const consumersOf = (p: ProductId) => B.filter((b) => BUSINESS_DEFS[b.kind].consumes === p && b.kind !== 'processor' && !b.builtBy);
  for (const f of of('farm')) for (const p of of('processor'))
    cands.push({ src: f, dst: p, product: 'raw_food', maxQty: Math.min(sim.available(f, 'raw_food'), room(p, 'raw_food')), weight: 3 });
  for (const p of of('processor')) for (const m of consumersOf('processed_food'))
    cands.push({ src: p, dst: m, product: 'processed_food', maxQty: Math.min(sim.available(p, 'processed_food'), room(m, 'processed_food')), weight: m.kind === 'hotel' ? 3 : 2.5 });
  for (const f of of('factory')) for (const m of consumersOf('goods'))
    cands.push({ src: f, dst: m, product: 'goods', maxQty: Math.min(sim.available(f, 'goods'), room(m, 'goods')), weight: 2.5 });
  for (const d of sim.ownedDepots()) {
    const free = sim.depotStorage(d) - sim.depotUsed(d);
    for (const f of of('factory')) cands.push({ src: f, dst: d, product: 'goods', maxQty: Math.min(sim.available(f, 'goods'), free), weight: 1.2 });
    for (const p of of('processor')) cands.push({ src: p, dst: d, product: 'processed_food', maxQty: Math.min(sim.available(p, 'processed_food'), free), weight: 1 });
    for (const m of consumersOf('goods')) cands.push({ src: d, dst: m, product: 'goods', maxQty: Math.min(sim.available(d, 'goods'), room(m, 'goods')), weight: 3 });
    for (const m of consumersOf('processed_food')) cands.push({ src: d, dst: m, product: 'processed_food', maxQty: Math.min(sim.available(d, 'processed_food'), room(m, 'processed_food')), weight: 3 });
  }

  if (onlyDest) for (let i = cands.length - 1; i >= 0; i--) if (cands[i].dst.id !== onlyDest) cands.splice(i, 1);
  let kind = onlyDest ? 'standard' : pickKind(sim);
  const minQty = kind === 'bulk' ? CONTRACTS.bulkMinQty : 10;
  // gelişmiş işletmeler daha sık ve daha büyük sipariş verir
  for (const c of cands) c.weight *= Math.max(grown(c.src)?.weightMul ?? 1, grown(c.dst)?.weightMul ?? 1);
  let valid = cands.filter((c) => c.maxQty >= minQty && !hasOpen(c.src, c.dst));
  if (!valid.length && kind === 'bulk') {
    kind = 'standard';
    valid = cands.filter((c) => c.maxQty >= 10 && !hasOpen(c.src, c.dst));
  }
  if (!valid.length) return null;
  const total = valid.reduce((a, c) => a + c.weight, 0);
  let r = sim.rng.next() * total;
  let pick = valid[0];
  for (const c of valid) {
    r -= c.weight;
    if (r <= 0) { pick = c; break; }
  }
  const tier = tierFor(s.reputation);
  const kdef = CONTRACTS.kinds[kind];
  let raw = sim.rng.int(tier.qty[0], tier.qty[1]);
  if (kind === 'bulk') raw = Math.max(CONTRACTS.bulkMinQty, Math.round(tier.qty[1] * 2.5));
  if (kind === 'express') raw = Math.max(10, Math.round(raw * 0.6));
  raw = Math.round(raw * Math.max(grown(pick.src)?.qtyMul ?? 1, grown(pick.dst)?.qtyMul ?? 1));
  const qty = Math.max(10, Math.floor(Math.min(raw, pick.maxQty) / 5) * 5);
  const tiles = sim.routeTiles(pick.src.access, pick.dst.access);
  if (!Number.isFinite(tiles)) return null;
  const premium = BUSINESS_DEFS[pick.dst.kind].premium ? CONTRACTS.premiumCustomerMul : 1;
  // 3.11: müşteri pazarlığı (±payVariance) ve itibar çarpanı — iyi ve kötü teklif ayrışır, itibar kaybı fiyattan da vurur
  const haggle = 1 + (sim.rng.next() * 2 - 1) * CONTRACTS.payVariance;
  const repMul = 1 + ((s.reputation - 50) / 50) * CONTRACTS.repPayRange;
  const payment = Math.round(priceFor(tiles, qty) * kdef.payMul * premium * (grown(pick.dst)?.payMul ?? 1) * (onlyDest ? 1 : haggle * repMul) * (sim.weekBoost?.product === pick.product ? sim.weekBoost.mul : 1));
  const cap = bestCapacity(sim);
  const trips = Math.ceil(qty / cap);
  const tripSeconds = (2 * sim.routeCost(pick.src.access, pick.dst.access)) / VEHICLE_TYPES.medium.speed + 2 * (LOADING.baseTime + cap / LOADING.businessRate);
  const base = (kdef.timeMul * trips * tripSeconds + 30) / SIM_SECONDS_PER_GAME_HOUR;
  const hours = kind === 'express' ? Math.max(3, Math.ceil(base + 1)) : Math.max(CONTRACTS.minHours, Math.ceil(base + 1)); // 3.11: +2 → +1 saat pay

  const c = blankContract({
    id: sim.newId('c'), kind, sourceId: pick.src.id, destId: pick.dst.id, product: pick.product, quantity: qty, payment,
    penalty: Math.round(payment * kdef.penaltyRatio), durationHours: hours, createdAt: s.time,
    expiresAt: s.time + CONTRACTS.openLifetimeHours * SIM_SECONDS_PER_GAME_HOUR, routeTiles: tiles,
  });
  // 3.11 erken teslim: sürenin bir payı değil, en hızlı aracın (minibüs) beklemesiz ideal süresi ("par"). Kısa işlerde asgari süre
  // tabanı yüzünden her teslimat erken sayılıyordu; artık doğru araç seçimi ve yakın araç ödüllendirilir.
  const parTrip = (2 * sim.routeCost(pick.src.access, pick.dst.access)) / VEHICLE_TYPES.van.speed + 2 * (LOADING.baseTime + Math.min(cap, qty) / LOADING.businessRate);
  c.parHours = (trips * parTrip) / SIM_SECONDS_PER_GAME_HOUR;
  s.contracts.push(c);
  return c;
}

// ------------------------------------------------------------------ kabul

export function canAccept(sim: Sim, c: Contract): Check {
  if (c.status !== 'open') return fail('r.notOpen');
  const src = sim.building(c.sourceId)!;
  const dst = sim.building(c.destId)!;
  if (sim.available(src, c.product) < c.quantity) return fail('r.sourceShort', { src: src.name, free: sim.available(src, c.product) });
  if (dst.kind === 'depot') {
    const free = sim.depotStorage(dst) - sim.depotUsed(dst);
    if (free < c.quantity) return fail('r.depotFull', { depot: dst.name, free: Math.floor(free) });
  }
  if (!Number.isFinite(c.routeTiles)) return fail('r.noRoad');
  return { ok: true };
}

export function acceptContract(sim: Sim, id: string): Check {
  const c = sim.contract(id);
  if (!c) return fail('r.notFound');
  const chk = canAccept(sim, c);
  if (!chk.ok) {
    if (chk.reason.k === 'r.depotFull') sim.notify('warning', chk.reason, 'depot-full');
    return chk;
  }
  const src = sim.building(c.sourceId)!;
  const dst = sim.building(c.destId)!;
  src.reserved[c.product] = (src.reserved[c.product] ?? 0) + c.quantity;
  c.reservedRemaining = c.quantity;
  if (dst.kind === 'depot' && !isDepotSupply(dst,c)) dst.incoming += c.quantity;
  c.status = 'accepted';
  c.acceptedAt = sim.state.time;
  c.deadline = sim.state.time + c.durationHours * SIM_SECONDS_PER_GAME_HOUR;
  sim.emit({ type: 'contract_accepted', id: c.id });
  return { ok: true };
}

// ------------------------------------------------------------------ atama

export function canAssign(sim: Sim, c: Contract, v: Vehicle): Check {
  if (c.status !== 'accepted') return fail('r.acceptFirst');
  if (c.vehicleId) return fail('r.alreadyAssigned');
  if (v.contractId) return fail('r.vehicleBusy');
  // v1.8: dönüş yükü taşıyan araç önce onu depoya bırakır
  if (v.back) return fail('r.vehicleBackhaul');
  // dağıtım hattına atanmış araç yalnızca kendi hattının seferlerini yapar
  if (v.lineId && c.lineId !== v.lineId) return fail('r.vehicleOnLine');
  if (v.readyAt !== undefined && sim.state.time < v.readyAt) return fail('r.vehicleArriving', { s: Math.ceil(v.readyAt - sim.state.time) });
  if (v.state !== 'idle' && v.state !== 'returning' && v.state !== 'no_route') return fail('r.vehicleUnavailable');
  if (v.cargo > 0) return fail('r.vehicleNotEmpty');
  const src = sim.building(c.sourceId)!;
  const dst = sim.building(c.destId)!;
  const start = currentTile(v);
  if (!Number.isFinite(sim.routeTiles(start, src.access))) return fail('r.noRouteTo', { to: src.name });
  if (!Number.isFinite(sim.routeTiles(src.access, dst.access))) return fail('r.noRouteBetween', { a: src.name, b: dst.name });
  const est = estimate(sim, c, v.type, v);
  const remainingHours = c.deadline === null ? Infinity : (c.deadline - sim.state.time) / SIM_SECONDS_PER_GAME_HOUR;
  if (est.hours > remainingHours)
    return fail('r.notEnoughTime', { need: est.hours.toFixed(1), left: Math.max(0, remainingHours).toFixed(1) });
  return { ok: true };
}

export function assignVehicle(sim: Sim, contractId: string, vehicleId: string): Check {
  const c = sim.contract(contractId);
  const v = sim.vehicle(vehicleId);
  if (!c || !v) return fail('r.notFound');
  const chk = canAssign(sim, c, v);
  if (!chk.ok) return chk;
  const est = estimate(sim, c, v.type, v);
  c.estimate = { cost: est.cost, profit: est.profit, trips: est.trips, vehicleType: v.type };
  c.vehicleId = v.id;
  c.status = 'in_transit';
  v.contractId = c.id;
  v.lastContractId = null;
  v.noRoute = null;
  const src = sim.building(c.sourceId)!;
  if (!routeVehicle(sim, v, src, 'to_pickup')) {
    c.vehicleId = null;
    c.status = 'accepted';
    v.contractId = null;
    return { ok: false, reason: v.noRoute ?? msg('r.noRoute') };
  }
  sim.emit({ type: 'contract_assigned', id: c.id });
  return { ok: true };
}

// ------------------------------------------------------------------ sonuç

export function completeContract(sim: Sim, c: Contract, v: Vehicle | undefined) {
  if (c.paid) return; // tek seferlik ödeme
  if (c.internal) {
    // iç sevkiyat: para, XP, itibar ve teslimat istatistiği üretmez
    c.paid = true;
    c.status = 'completed';
    c.finishedAt = sim.state.time;
    const dst = sim.building(c.destId);
    if (c.lineId) onLineDelivered(sim, c); // hat seferleri sessizdir: teslim efekti ve hat sayacı yeterli
    else if (dst) sim.notify('success', msg('n.materialsDelivered', { n: c.quantity, dst: dst.name }), `mat-${c.id}`, 0);
    return;
  }
  c.paid = true;
  c.status = 'completed';
  c.finishedAt = sim.state.time;
  const s = sim.state;
  const elapsed = c.finishedAt - (c.acceptedAt ?? c.finishedAt);
  const parLimit = c.parHours !== undefined ? c.parHours * CONTRACTS.earlyParMul * SIM_SECONDS_PER_GAME_HOUR : c.durationHours * SIM_SECONDS_PER_GAME_HOUR * CONTRACTS.earlyRatio;
  const early = elapsed <= Math.max(0.1 * SIM_SECONDS_PER_GAME_HOUR, Math.min(parLimit, c.durationHours * SIM_SECONDS_PER_GAME_HOUR * 0.5)); // UI earlyHours ile aynı
  c.early = early;
  const bonus = early ? Math.round(c.payment * CONTRACTS.onTimeBonusRatio) : 0;
  sim.income(c.payment, 'contract');
  if (bonus) sim.income(bonus, 'bonus');
  c.actualRevenue = c.payment + bonus;
  if (v) v.income += c.actualRevenue;
  s.reputation = Math.min(100, s.reputation + CONTRACTS.repGain);
  s.completedContracts += 1;
  const p = s.progress;
  p.totalDeliveries += 1;
  s.today.deliveries += 1;
  if (early) { p.earlyDeliveries += 1; s.today.early += 1; }
  if (c.kind === 'express') countOrder(sim, 'express');
  if (p.firstDeliveryAt === null) p.firstDeliveryAt = s.time;
  const dst = sim.building(c.destId)!;
  if (dst.kind !== 'depot' && !p.servedCustomers.includes(dst.id)) p.servedCustomers.push(dst.id);
  const xp = (XP.deliveryBase + c.quantity * XP.perUnit) * (early ? XP.earlyMul : 1) * CONTRACTS.kinds[c.kind].xpMul;
  c.xpGained = Math.round(xp);
  sim.addXp(xp);
  const at = { x: dst.x + dst.w / 2, y: dst.y + dst.h / 2 };
  sim.moneyPop(c.actualRevenue, at);
  sim.emit({ type: 'contract_completed', id: c.id, x: at.x, y: at.y, early });
  sim.notify('success', msg(bonus ? 'n.deliveredEarly' : 'n.delivered', { dst: dst.name, amount: c.actualRevenue }), `done-${c.id}`, 0);
  if (c.residentId) onResidentDelivered(sim, c); // 3.10: isteği veren sakin teşekkür eder (+dostluk)
}

/**
 * Başarısızlık kuralı:
 * - ceza kesilir, itibar düşer,
 * - kaynakta ayrılmış ama yüklenmemiş stok serbest bırakılır,
 * - araçta kalan yük tasfiye edilir (değersiz olarak elden çıkarılır, kaynağa iade edilmez),
 * - araç ve sözleşme serbest kalır; araç deposuna döner.
 */
export function failContract(sim: Sim, c: Contract) {
  if (c.status !== 'accepted' && c.status !== 'in_transit') return;
  const s = sim.state;
  const src = sim.building(c.sourceId)!;
  const dst = sim.building(c.destId)!;
  src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - c.reservedRemaining);
  c.reservedRemaining = 0;
  if (dst.kind === 'depot' && !isDepotSupply(dst,c)) dst.incoming = Math.max(0, dst.incoming - (c.quantity - c.delivered));
  sim.expense(c.penalty, 'penalty');
  s.reputation = Math.max(0, s.reputation - CONTRACTS.repLoss);
  s.progress.failedContracts += 1;
  s.today.failed += 1;
  c.status = 'failed';
  c.finishedAt = s.time;
  const v = sim.vehicle(c.vehicleId);
  if (v) {
    if (v.cargo > 0) {
      c.liquidated += v.cargo;
      v.cargo = 0;
      v.cargoProduct = null;
    }
    releaseDock(sim, v);
    v.contractId = null;
    v.lastContractId = c.id;
    const home = sim.building(v.homeDepotId)!;
    routeVehicle(sim, v, home, 'returning');
  }
  sim.emit({ type: 'contract_failed', id: c.id });
  sim.notify('error', msg('n.failed', { src: src.name, dst: dst.name, amount: c.penalty }), `fail-${c.id}`, 0);
}

export function releaseDock(sim: Sim, v: Vehicle) {
  for (const b of sim.state.buildings) {
    if (b.kind !== 'depot') continue;
    b.dockUsers = b.dockUsers.filter((id) => id !== v.id);
    b.dockQueue = b.dockQueue.filter((id) => id !== v.id);
  }
  v.waitingForDock = false;
}

export function dockInfo(b: Building) {
  return DEPOT.dockLevels[b.dockLevel];
}

// ------------------------------------------------------------------ ödüllü reklam ödülleri

export function sponsorAmount(c: Contract) {
  return Math.min(REWARDS.sponsorCap, Math.round(c.payment * REWARDS.sponsorRatio));
}

export function canClaimSponsor(sim: Sim, c: Contract): Check {
  if (c.status !== 'completed' || !c.paid) return fail('r.sponsorNotCompleted');
  if (c.sponsorClaimed) return fail('r.sponsorClaimed');
  if (c.finishedAt === null || sim.state.time - c.finishedAt > REWARDS.sponsorWindowHours * SIM_SECONDS_PER_GAME_HOUR) return fail('r.sponsorExpired');
  return { ok: true };
}

/** Idempotent: aynı rewardId veya aynı sözleşme için ikinci çağrı ödül vermez. */
export function claimSponsorBonus(sim: Sim, contractId: string, rewardId: string): Check {
  const p = sim.state.progress;
  if (p.claimedRewards.includes(rewardId)) return fail('r.rewardDuplicate');
  const c = sim.contract(contractId);
  if (!c) return fail('r.notFound');
  const chk = canClaimSponsor(sim, c);
  if (!chk.ok) return chk;
  const amount = sponsorAmount(c);
  c.sponsorClaimed = true;
  rememberReward(sim, rewardId);
  sim.income(amount, 'sponsor');
  const dst = sim.building(c.destId)!;
  sim.moneyPop(amount, { x: dst.x + dst.w / 2, y: dst.y + dst.h / 2 });
  sim.notify('success', msg('n.sponsor', { amount }), `sponsor-${c.id}`, 0);
  return { ok: true };
}

export function canRefreshOffers(sim: Sim): Check {
  if (sim.state.progress.refreshesToday >= REWARDS.refreshPerDay) return fail('r.refreshLimit', { n: REWARDS.refreshPerDay });
  return { ok: true };
}

/** Açık teklifleri geri çeker ve yenilerini üretir. Kabul edilmiş sözleşmelere dokunmaz. */
export function refreshOffers(sim: Sim, rewardId: string): Check {
  const p = sim.state.progress;
  if (p.claimedRewards.includes(rewardId)) return fail('r.rewardDuplicate');
  const chk = canRefreshOffers(sim);
  if (!chk.ok) return chk;
  rememberReward(sim, rewardId);
  p.refreshesToday += 1;
  for (const c of sim.state.contracts) if (c.status === 'open') c.status = 'expired';
  let made = 0;
  const flow = offerFlow(sim);
  for (let i = 0; i < flow.maxOpen * 3 && made < flow.maxOpen; i++) if (generateContract(sim)) made++;
  sim.state.nextContractGen = sim.state.time + flow.interval;
  sim.notify('info', msg('n.refreshed', { n: made }), 'refreshed', 0);
  return { ok: true };
}

function rememberReward(sim: Sim, id: string) {
  const list = sim.state.progress.claimedRewards;
  list.push(id);
  if (list.length > 200) list.splice(0, list.length - 200);
}

export function tickContracts(sim: Sim, _dt: number) {
  const s = sim.state;
  for (const c of s.contracts) {
    if (c.status === 'open' && s.time >= c.expiresAt) c.status = 'expired';
    if ((c.status === 'accepted' || c.status === 'in_transit') && c.deadline !== null) {
      if (s.time >= c.deadline) failContract(sim, c);
      else if (!c.warned && c.deadline - s.time < c.durationHours * SIM_SECONDS_PER_GAME_HOUR * 0.25) {
        c.warned = true;
        const dst = sim.building(c.destId)!;
        sim.notify('warning', msg('n.deadlineSoon', { dst: dst.name }), `warn-${c.id}`, 0);
      }
    }
  }
  const finished = s.contracts.filter((c) => c.status === 'completed' || c.status === 'failed' || c.status === 'expired');
  if (finished.length > 40) {
    const drop = new Set(finished.slice(0, finished.length - 40).map((c) => c.id));
    s.contracts = s.contracts.filter((c) => !drop.has(c.id));
  }
  if (s.time >= s.nextContractGen) {
    // 3.11: itibarı düşük şirkete müşteriler daha seyrek iş verir
    // 3.11: nüfus teklif akışını büyütür (offerFlow)
    const flow = offerFlow(sim);
    s.nextContractGen = s.time + flow.interval * (s.reputation < CONTRACTS.lowRep ? CONTRACTS.lowRepGenMul : 1);
    const open = s.contracts.filter((c) => c.status === 'open' && !c.internal).length;
    if (open < flow.maxOpen) generateContract(sim);
  }
}
