import { handlingDuration } from './ventures';
import { LOADING, SIM_SECONDS_PER_GAME_HOUR, VEHICLE_TYPES, type ProductId } from '../config/balance';
import { CITY, FRESH, FUN, PACKAGING, RETAIL } from '../config/city';
import { identityMods } from './identity';
import type { Sim } from './sim';
import { msg, type Building, type DeliveryLine, type Msg, type Vehicle } from './types';

/**
 * v1.8 Boş dönüş yükü: hat aracı hedefe teslimattan sonra oradaki ambalajı alır ve kendi deposuna getirir;
 * depoda geri dönüşüme birim fiyatla satılır.
 *
 * Kurallar (tek yerde):
 * - Ambalaj binada sınırlı birikir (PACKAGING.max); bir araca ayrılan kısım packagingReserved'de tutulur: aynı yük iki araca
 *   verilemez. Araç dönüş yükü taşırken başka sefere/sözleşmeye atanamaz (tickLine, canAssign).
 * - Stok yalnızca yükleme bitince düşer, gelir yalnızca depoda boşaltma bitince bir kez yazılır.
 * - Teslimat önceliği: hedefin stoğu, dönüş yükünün ekleyeceği gecikmeden önce bitecekse dönüş yükü alınmaz.
 */

export type Risk = 'low' | 'mid' | 'high';
export interface BackPlan {
  ok: boolean;
  reason: Msg | null;
  amount: number;
  income: number;
  /** Ek yol (hücre): hedef → depo → kaynak, doğrudan hedef → kaynak yerine */
  detour: number;
  detourCost: number;
  /** Ek süre (sim-saniye): yükleme + boşaltma + ek yol */
  extraSec: number;
  risk: Risk;
  /** Hedef stoğunun mevcut tüketimle bitme süresi (sim-saniye; tüketim yoksa Infinity) */
  emptyIn: number;
}

/**
 * Gecikme riski. high: dönüş yükü, aksi halde olmayacak bir stok bitişine yol açar (stok bir sonraki normal teslimata
 * yeter ama ek süreye yetmez) → alınmaz. mid: pay az ya da stok zaten yetmiyor (ek süre boş raf süresini uzatır).
 */
export function riskOf(emptyIn: number, cycle: number, extraSec: number): Risk {
  if (emptyIn >= cycle + extraSec + 10) return 'low';
  if (emptyIn >= cycle && emptyIn < cycle + extraSec) return 'high';
  return 'mid';
}

/** Bu bina ambalaj biriktirir mi (oyuncu marketi, eğlence merkezi) */
export function holdsPackaging(b: Building | undefined) {
  return !!b && b.builtBy === 'player' && !b.construction && (b.kind === 'market' || b.kind === 'fun');
}

export function packagingFree(b: Building) {
  return Math.max(0, Math.floor((b.packaging ?? 0) - (b.packagingReserved ?? 0) + 1e-9));
}

/** Hedefin bu üründe yaklaşık tüketimi (birim / sim-saniye) */
export function consumptionRate(sim: Sim, b: Building, product: string) {
  const mod = identityMods(sim, b);
  const perHour = b.kind === 'market' && b.builtBy === 'player'
    ? product === FRESH.product
      ? (FRESH.baseDemandPerHour + ((b.demand ?? 0) / CITY.demandPerResident) * FRESH.demandPerResidentHour) * mod.foodDemand
      : (RETAIL.baseDemandPerHour + (b.demand ?? 0)) * mod.foodDemand
    : b.kind === 'fun' ? Math.min(FUN.visitorsPerHour * mod.visitors, (b.demand ?? FUN.baseVisitorsPerHour) * mod.visitors) * FUN.goodsPerVisitor
    : 0;
  return perHour / SIM_SECONDS_PER_GAME_HOUR;
}

/** Dönüş yükü planı (önizleme ve gerçek karar aynı hesabı kullanır). */
export function backhaulPlan(sim: Sim, line: DeliveryLine, vehicle?: Vehicle | null): BackPlan {
  const v = vehicle ?? sim.vehicle(line.vehicleId);
  const dst = sim.building(line.destId), src = sim.building(line.sourceId);
  const none = (reason: Msg, extra: Partial<BackPlan> = {}): BackPlan => ({ ok: false, reason, amount: 0, income: 0, detour: 0, detourCost: 0, extraSec: 0, risk: 'low', emptyIn: Infinity, ...extra });
  if (!holdsPackaging(dst)) return none(msg('r.backNoPackaging'));
  if (!v || !src) return none(msg('r.backNoVehicle'));
  const home = sim.building(v.homeDepotId);
  if (!home) return none(msg('r.backNoVehicle'));
  const T = VEHICLE_TYPES[v.type];
  const amount = Math.min(T.capacity, packagingFree(dst!));
  const toHome = sim.routeTiles(dst!.access, home.access);
  const direct = sim.routeTiles(dst!.access, src.access);
  const homeSrc = src.id === home.id ? 0 : sim.routeTiles(home.access, src.access);
  if (!Number.isFinite(toHome)) return none(msg('r.backNoRoute', { to: home.name }));
  const detour = Math.max(0, Math.round(toHome + (Number.isFinite(homeSrc) ? homeSrc : 0) - (Number.isFinite(direct) ? direct : toHome)));
  const extraSec = 2 * (LOADING.baseTime + Math.max(amount, PACKAGING.minLoad) / LOADING.businessRate) + detour / T.speed;
  // teslimat önceliği: hedef stoğu (yeni teslim edilenle) normal döngü + ek süreden önce biterse risk yüksek
  const rate = consumptionRate(sim, dst!, line.product);
  const level = dst!.stock[line.product] ?? 0;
  const emptyIn = rate > 0 ? level / rate : Infinity;
  const cycle = (2 * (Number.isFinite(direct) ? direct : toHome)) / T.speed + 2 * (LOADING.baseTime + line.maxLoad / LOADING.businessRate);
  const risk = riskOf(emptyIn, cycle, extraSec);
  const base = { amount, income: amount * PACKAGING.price, detour, detourCost: detour * T.costPerTile, extraSec, risk, emptyIn };
  if (amount < PACKAGING.minLoad) return { ...base, ok: false, reason: msg('r.backTooLittle', { n: packagingFree(dst!), min: PACKAGING.minLoad }) };
  if (risk === 'high') return { ...base, ok: false, reason: msg('r.backPriority') };
  return { ...base, ok: true, reason: null };
}

/** Teslimat bitince (fleet): hat dönüş yükü açıksa ve uygunsa ambalaj yüklemeye başlar. true: başladı */
export function tryStartBackhaul(sim: Sim, v: Vehicle, line: DeliveryLine | undefined): boolean {
  if (!line || !line.backhaul || !line.active) return false;
  const plan = backhaulPlan(sim, line, v);
  line.backSkip = plan.ok ? null : plan.reason;
  if (!plan.ok) return false;
  const dst = sim.building(line.destId)!;
  dst.packagingReserved = (dst.packagingReserved ?? 0) + plan.amount;
  v.back = { kind: 'packaging', fromId: dst.id, amount: plan.amount, loaded: false, lineId: line.id };
  v.state = 'collecting';
  v.targetBuildingId = dst.id;
  v.actionAmount = plan.amount;
  v.actionTotal = handlingDuration(sim.state, LOADING.baseTime + plan.amount / LOADING.businessRate);
  v.actionTimer = v.actionTotal;
  return true;
}

/** Depoya varışta (fleet.arrive): dönüş yükü varsa boşaltmaya başlar. true: başladı */
export function tryStartDrop(sim: Sim, v: Vehicle): boolean {
  if (!v.back?.loaded) return false;
  v.state = 'collecting';
  v.actionAmount = v.back.amount;
  v.actionTotal = handlingDuration(sim.state, LOADING.baseTime + v.back.amount / LOADING.businessRate);
  v.actionTimer = v.actionTotal;
  return true;
}

/** collecting süresi bitti: yükleme (binada) veya boşaltma ve satış (depoda). Döner: araç sonra nereye gidecek */
export function finishCollect(sim: Sim, v: Vehicle): 'home' | 'idle' {
  const back = v.back;
  if (!back) return 'home';
  if (!back.loaded) {
    const src = sim.building(back.fromId);
    let got = 0;
    if (src) {
      got = Math.max(0, Math.min(back.amount, Math.floor((src.packaging ?? 0) + 1e-9)));
      src.packaging = Math.max(0, (src.packaging ?? 0) - got);
      src.packagingReserved = Math.max(0, (src.packagingReserved ?? 0) - back.amount);
    }
    if (got <= 0) { sim.emit({ type: 'backhaul_cancelled' }); v.back = null; return 'home'; }
    back.amount = got;
    back.loaded = true;
    return 'home';
  }
  // depoda: geri dönüşüme satış (tek sefer)
  const income = back.amount * PACKAGING.price;
  sim.income(income, 'recycling');
  v.income += income;
  const line = sim.state.lines.find((l) => l.id === back.lineId);
  if (line) {
    line.backTrips = (line.backTrips ?? 0) + 1;
    line.backUnits = (line.backUnits ?? 0) + back.amount;
    line.backIncome = (line.backIncome ?? 0) + income;
  }
  sim.emit({ type: 'backhaul_sold', vehicleId: v.id, amount: back.amount, income });
  v.back = null;
  return 'idle';
}

/** Ayrılmış ama yüklenmemiş dönüş yükünü bırak (araç satıldı/hat silindi/yol kesildi). */
export function releaseBack(sim: Sim, v: Vehicle) {
  if (!v.back || v.back.loaded) return;
  sim.emit({ type: 'backhaul_cancelled' });
  const b = sim.building(v.back.fromId);
  if (b) b.packagingReserved = Math.max(0, (b.packagingReserved ?? 0) - v.back.amount);
  v.back = null;
}

/**
 * Hat kurulmadan önce dönüş yükü tahmini (önizleme). Bir seferde gelecek ambalaj: teslim edilen yük satıldıkça biriken
 * miktar (ürün başına oran × kimlik çarpanı), araç kapasitesiyle sınırlı. Varsayım: hedef her seferi satar.
 */
export function backhaulPreview(sim: Sim, srcId: string, dstId: string, product: string, vehicleId: string | null) {
  const src = sim.building(srcId), dst = sim.building(dstId);
  if (!src || !holdsPackaging(dst)) return null;
  const v = vehicleId ? sim.vehicle(vehicleId) : undefined;
  const T = VEHICLE_TYPES[v?.type ?? 'van'];
  const home = (v && sim.building(v.homeDepotId)) || sim.ownedDepots()[0];
  if (!home) return null;
  const mod = identityMods(sim, dst!);
  const perUnit = dst!.kind === 'fun' ? PACKAGING.perVisitor / FUN.goodsPerVisitor : PACKAGING.perFoodSold * mod.packaging;
  const amount = Math.min(T.capacity, Math.floor(T.capacity * perUnit));
  const toHome = sim.routeTiles(dst!.access, home.access);
  const direct = sim.routeTiles(dst!.access, src.access);
  const homeSrc = src.id === home.id ? 0 : sim.routeTiles(home.access, src.access);
  if (!Number.isFinite(toHome)) return { ok: false as const, reason: msg('r.backNoRoute', { to: home.name }) };
  const detour = Math.max(0, Math.round(toHome + (Number.isFinite(homeSrc) ? homeSrc : 0) - (Number.isFinite(direct) ? direct : toHome)));
  const extraSec = 2 * (LOADING.baseTime + Math.max(amount, PACKAGING.minLoad) / LOADING.businessRate) + detour / T.speed;
  const rate = consumptionRate(sim, dst!, product);
  const emptyIn = rate > 0 ? ((dst!.stock[product as ProductId] ?? 0) + T.capacity) / rate : Infinity;
  const cycle = (2 * (Number.isFinite(direct) ? direct : toHome)) / T.speed + 2 * (LOADING.baseTime + T.capacity / LOADING.businessRate);
  const risk = riskOf(emptyIn, cycle, extraSec);
  return { ok: true as const, amount, income: amount * PACKAGING.price, detour, detourCost: detour * T.costPerTile, extraSec, risk, home: home.name };
}
