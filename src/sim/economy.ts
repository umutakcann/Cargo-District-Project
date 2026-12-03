import { retailRevenue } from './ventures';
import { maxStockOf, rateMulOf } from './growth';
import { cityDaily } from './city';
import { BUSINESS_DEFS, DEPOT, ECONOMY, PRODUCTS, SIM_SECONDS_PER_GAME_HOUR, VEHICLE_TYPES } from '../config/balance';
import { CITY, FRESH, FUN, PACKAGING, RETAIL } from '../config/city';
import { identityMods } from './identity';
import { offlineDaily } from './offline';
import { countOrder } from './orders';
import { loanDaily, rescueLoan } from './loan';
import type { Sim } from './sim';
import type { DayStats, DayTip, LedgerCategory } from './types';
import { emptyDay } from './sim';
import { msg, type DaySummary } from './types';

/** Üretim ve tüketim: tamamen simülasyon zamanına bağlı. */
export function tickProduction(sim: Sim, dt: number) {
  const hours = dt / SIM_SECONDS_PER_GAME_HOUR;
  for (const b of sim.state.buildings) {
    const def = BUSINESS_DEFS[b.kind];
    if (b.kind === 'farm' || b.kind === 'factory' || b.kind === 'materials') {
      const p = def.produces!;
      const cur = b.stock[p] ?? 0;
      b.stock[p] = Math.min(maxStockOf(b), cur + def.productionPerHour! * rateMulOf(b) * hours);
    } else if (b.kind === 'processor') {
      const raw = b.stock.raw_food ?? 0;
      const reservedRaw = b.reserved.raw_food ?? 0;
      const out = b.stock.processed_food ?? 0;
      const room = Math.max(0, maxStockOf(b) - out);
      const convert = Math.min(Math.max(0, raw - reservedRaw), def.productionPerHour! * rateMulOf(b) * hours, room);
      b.stock.raw_food = raw - convert;
      b.stock.processed_food = out + convert;
    } else if (b.kind === 'market' && b.builtBy === 'player') {
      // oyuncunun marketi: yakındaki nüfusa perakende satış yapar; gelir yalnızca bu satıştan doğar
      // mahalle kimliği (gastronomi): gıda talebi ve fiyat artar, ambalaj daha çok birikir
      const mod = identityMods(sim, b);
      const cur = b.stock.processed_food ?? 0;
      const want = (RETAIL.baseDemandPerHour + (b.demand ?? 0)) * mod.foodDemand * hours;
      const sold = Math.min(cur, want);
      // hizmet düzeyi: karşılanan talep oranının yumuşatılmış ortalaması (≈ 1 oyun saati)
      const k = Math.min(1, hours);
      b.service = (b.service ?? 0) * (1 - k) + (want > 0 ? sold / want : 1) * k;
      let soldAll = 0;
      if (sold > 0) {
        b.stock.processed_food = cur - sold;
        const revenue = retailRevenue(sim.state, sold * PRODUCTS.processed_food.unitValue * RETAIL.priceMul * mod.foodPrice);
        sim.income(revenue, 'market_sales');
        countOrder(sim, 'sales', revenue);
        b.sales = { units: (b.sales?.units ?? 0) + sold, revenue: (b.sales?.revenue ?? 0) + revenue };
        soldAll += sold;
      }
      // v1.8 taze gıda (çiftlik ürünü): ayrı ve daha küçük talep; yalnızca hat ile gelen stoktan satılır
      const fcur = b.stock[FRESH.product] ?? 0;
      if (fcur > 0) {
        const residents = (b.demand ?? 0) / CITY.demandPerResident; // hizmet verilen sakin sayısı
        const fwant = (FRESH.baseDemandPerHour + residents * FRESH.demandPerResidentHour) * mod.foodDemand * hours;
        const fsold = Math.min(fcur, fwant);
        if (fsold > 0) {
          b.stock[FRESH.product] = fcur - fsold;
          const revenue = retailRevenue(sim.state, fsold * PRODUCTS[FRESH.product].unitValue * FRESH.priceMul * mod.foodPrice);
          sim.income(revenue, 'market_sales');
          countOrder(sim, 'sales', revenue);
          b.sales = { units: (b.sales?.units ?? 0) + fsold, revenue: (b.sales?.revenue ?? 0) + revenue };
          soldAll += fsold;
        }
      }
      if (soldAll > 0) addPackaging(b, soldAll * PACKAGING.perFoodSold * mod.packaging);
    } else if (b.kind === 'fun') {
      // eğlence merkezi: ziyaretçi başına ürün tüketir, bilet geliri yalnızca ürün varken doğar
      const mod = identityMods(sim, b);
      const cur = b.stock[FUN.product] ?? 0;
      const want = Math.min(FUN.visitorsPerHour * mod.visitors, (b.demand ?? FUN.baseVisitorsPerHour) * mod.visitors) * hours;
      const served = Math.min(want, cur / FUN.goodsPerVisitor);
      const k = Math.min(1, hours);
      b.service = (b.service ?? 0) * (1 - k) + (want > 0 ? served / want : 1) * k;
      if (served > 0) {
        b.stock[FUN.product] = Math.max(0, cur - served * FUN.goodsPerVisitor);
        const revenue = served * FUN.ticket * mod.ticket;
        sim.income(revenue, 'fun_tickets');
        countOrder(sim, 'sales', revenue);
        if (b.builtBy) addPackaging(b, served * PACKAGING.perVisitor);
        b.sales = { units: (b.sales?.units ?? 0) + served, revenue: (b.sales?.revenue ?? 0) + revenue };
      }
    } else if (b.kind === 'market' || b.kind === 'mall' || b.kind === 'hotel') {
      const p = def.consumes!;
      const cur = b.stock[p] ?? 0;
      // konut nüfusu yakındaki markete ek talep getirir (bkz. city.ts)
      b.stock[p] = Math.max(0, cur - (def.consumptionPerHour! * rateMulOf(b) + (b.demand ?? 0)) * hours);
    }
  }
}

/** Gün sonu: sabit giderler, gün özeti, seri hedefleri, iflas kontrolü. */
export function dailyRollover(sim: Sim) {
  const s = sim.state;
  cityDaily(sim); // konutlardan şehir geliri (gün sonunda, hizmet erişimine göre)
  for (const b of s.buildings) if (b.sales) b.sales = { units: 0, revenue: 0 };
  for (const v of s.vehicles) {
    const c = VEHICLE_TYPES[v.type].dailyCost;
    sim.expense(c, 'daily_vehicle');
    v.expense += c;
  }
  for (const _d of sim.ownedDepots()) sim.expense(DEPOT.dailyCost, 'daily_depot');
  loanDaily(sim); // 3.6 kredi taksiti (faiz payı gider)
  const t = s.today;
  offlineDaily(sim, t); // 3.6 çevrimdışı gelir ortalaması
  const net = t.income - t.expense;
  const utilization = t.totalVehicleTime > 0 ? t.busyVehicleTime / t.totalVehicleTime : null;
  const summary: DaySummary = {
    day: s.day, income: Math.round(t.income), expense: Math.round(t.expense), net: Math.round(net),
    deliveries: t.deliveries, early: t.early, failed: t.failed, utilization, vehicles: s.vehicles.length,
  };
  Object.assign(summary, dayReport(t, summary));
  const p = s.progress;
  p.profitStreak = net > 0 ? p.profitStreak + 1 : 0;
  p.bestDayProfit = Math.max(p.bestDayProfit, net);
  // filo verimliliği yalnızca en az iki araç ve gün içinde teslimat varsa sayılır (boş günler ödüllendirilmez)
  if (utilization !== null && s.vehicles.length >= 2 && t.deliveries > 0) p.bestUtilization = Math.max(p.bestUtilization, utilization);
  p.refreshesToday = 0;
  s.lastSummary = summary;
  s.yesterday = t;
  s.today = emptyDay();
  s.day += 1;
  sim.emit({ type: 'day_end', summary });
  if (s.cash < 0) {
    s.negativeDays += 1;
    // 3.6: iflas yerine önce banka acil kredisi; borç tavanı aşılacaksa eski kural (iflas)
    if (s.negativeDays >= ECONOMY.bankruptDaysAllowed && rescueLoan(sim)) {
      s.negativeDays = 0;
    } else if (s.negativeDays >= ECONOMY.bankruptDaysAllowed) {
      s.bankrupt = true;
      sim.emit({ type: 'bankrupt' });
      sim.notify('error', msg('n.bankrupt'), 'bankrupt', 0);
    } else {
      sim.notify('error', msg('n.negativeCash'), 'neg-cash', 0);
    }
  } else {
    s.negativeDays = 0;
  }
}

/** Ambalaj birikimi (sınırlı: sonsuz kaynak oluşmaz) */
function addPackaging(b: { packaging?: number }, amount: number) {
  b.packaging = Math.min(PACKAGING.max, (b.packaging ?? 0) + amount);
}

/** 3.12 yatırım kalemleri: gider yazar ama kalıcı değer üretir (rapor bunları "zarar" diye yorumlamaz) */
const INVEST = new Set<string>(['vehicle_purchase', 'depot_build', 'depot_upgrade', 'construction', 'materials', 'land', 'roads', 'bridge', 'move']);

/**
 * 3.12 gün sonu raporu ("neden kazandım / kaybettim"): en büyük 2 gelir + 2 gider kalemi ve tek neden.
 * Öncelik: başarısız iş > hiç teslimat yok > yatırım günü > sabit gider geliri aşıyor > boşta filo > erken teslim yok > iyi gün.
 */
export function dayReport(t: DayStats, s: Pick<DaySummary, 'net' | 'deliveries' | 'early' | 'failed' | 'utilization' | 'vehicles'>): Pick<DaySummary, 'top' | 'tip'> {
  const rows = Object.entries(t.byCategory).map(([cat, amount]) => ({ cat: cat as LedgerCategory, amount: Math.round(Number(amount ?? 0)) })).filter((r) => r.amount !== 0);
  const inc = rows.filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount).slice(0, 2);
  const exp = rows.filter((r) => r.amount < 0).sort((a, b) => a.amount - b.amount).slice(0, 2);
  const sum = (f: (c: string) => boolean) => rows.filter((r) => r.amount < 0 && f(r.cat)).reduce((n, r) => n - r.amount, 0);
  const invest = sum((c) => INVEST.has(c));
  const fixed = sum((c) => c === 'daily_vehicle' || c === 'daily_depot' || c === 'upkeep' || c === 'loan_interest');
  const opIncome = rows.filter((r) => r.amount > 0 && r.cat !== 'loan').reduce((n, r) => n + r.amount, 0);
  let tip: DayTip = 'good';
  if (s.failed > 0) tip = 'failed';
  else if (s.deliveries === 0) tip = 'noJobs';
  else if (s.net < 0 && invest > 0 && s.net + invest >= 0) tip = 'invest';
  else if (s.net < 0 && fixed > opIncome * 0.5) tip = 'fixed';
  else if (s.vehicles >= 2 && s.utilization !== null && s.utilization < 0.3) tip = 'idle';
  else if (s.early === 0) tip = 'early';
  return { top: [...inc, ...exp], tip };
}
