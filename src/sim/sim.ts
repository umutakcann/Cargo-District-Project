import { emptyVentures } from './ventures';
import { tickDepotWorks } from './depotWorks';
import { emptyLogistics, tickLogistics } from './logistics';
import { tickPort } from './port';
import { PLAYER_FIELDS_FLAG, placeSampleField, stripAutoFields, tickFields } from './fields';
import { emptyLooks } from './looks';
import { ensureGrowth, grown } from './growth';
import {
  BUSINESS_DEFS, CONTRACTS, DEFAULT_SEED, DEPOT, ECONOMY, GOALS, LEVEL_XP, MAX_LEVEL, SIM_DT, SIM_SECONDS_PER_DAY, VEHICLE_RESALE_RATIO,
  VEHICLE_TYPES, type GoalId, type ProductId,
} from '../config/balance';
import { findPath, pathCost, pathLength } from './pathfinding';
import { CITY } from '../config/city';
import { tickCity } from './city';
import { Rng } from './rng';
import {
  msg, type Building, type Contract, type DayStats, type GameEvent, type GameNotification, type GameState, type LedgerCategory,
  type MapData, type Msg, type Point, type SimEvents,
} from './types';
import { generateWorld } from './world';
import type { UndoEntry } from './city';
import { tickProduction, dailyRollover } from './economy';
import { tickContracts, priceFor } from './contracts';
import { tickVehicles, createVehicle } from './fleet';
import { checkGoals } from './goals';
import { updateTraffic } from './traffic';
import { emptyDistricts } from './identity';
import { emptyOffline } from './offline';
import { emptyOrders } from './orders';
import { emptyLoan, loanDebt } from './loan';

export const SAVE_VERSION = 15;

export function emptyDay(): DayStats {
  return { income: 0, expense: 0, byCategory: {}, deliveries: 0, early: 0, failed: 0, busyVehicleTime: 0, totalVehicleTime: 0 };
}

export function newGameState(seed = DEFAULT_SEED, layout: 1 | 2 | 3 | 4 | 5 | 6 = 5): { state: GameState; map: MapData } {
  // v2.0: yeni oyunlar yeni şehir düzeniyle (2) başlar; eski kayıtlar yüklenirken düzen 1 korunur (bkz. save.ts)
  const { map, buildings } = generateWorld(seed, layout);
  ensureGrowth(buildings);
  // ilk inşaat için ana depoda başlangıç malzemesi (dış tedarikçi de hazır: yapı malzemesi tesisi)
  const main = buildings.find((b) => b.kind === 'depot' && b.owned);
  if (main) main.stock.materials = CITY.starterMaterials;
  const starter = map.parcels.find((p) => p.starter);
  const state: GameState = {
    version: SAVE_VERSION,
    logistics: emptyLogistics(),
    seed,
    layout,
    time: 0,
    day: 1,
    cash: ECONOMY.startCash,
    reputation: ECONOMY.startReputation,
    buildings,
    vehicles: [],
    contracts: [],
    nextId: 1,
    nextContractGen: 0,
    today: emptyDay(),
    yesterday: emptyDay(),
    lastSummary: null,
    negativeDays: 0,
    bankrupt: false,
    goals: Object.fromEntries(GOALS.map((g) => [g.id, false])) as Record<GoalId, boolean>,
    completedContracts: 0,
    progress: {
      xp: 0, level: 1, totalDeliveries: 0, earlyDeliveries: 0, failedContracts: 0, profitStreak: 0, bestDayProfit: 0,
      bestUtilization: 0, servedCustomers: [], upgradesBought: 0, refreshesToday: 0, claimedRewards: [], firstDeliveryAt: null,
    },
    // v4: yeni oyunlarda yönlendirmeyi Bölüm 1 görev zinciri yapar (eski sözleşme öğreticisi kapalı başlar)
    tutorial: { step: 0, active: false, completed: true },
    rngState: (seed ^ 0x9e3779b9) >>> 0,
    land: { owned: starter ? [starter.id] : [] },
    roadEdits: [],
    buildTutorial: { step: 0, active: false, completed: false },
    lines: [],
    chapter: { id: 'ch1', claimed: [], flags: [], completed: false },
    bridge: 'none',
    chapter2: { id: 'ch2', claimed: [], flags: [], completed: false },
    lastFireAt: 0,
    districts: emptyDistricts(),
    freePlay: { claimed: [] },
    ventures: emptyVentures(),
    looks: emptyLooks(),
    offline: emptyOffline(),
    orders: emptyOrders(),
    loan: emptyLoan(),
  };
  return { state, map };
}

/**
 * Simülasyon bağlamı. Görselleştirmeden tamamen bağımsızdır (Three.js/React içermez);
 * testlerde başsız olarak çalıştırılabilir.
 */
export class Sim {
  state: GameState;
  map: MapData;
  events: SimEvents = { notifications: [], money: [], game: [] };
  rng: Rng;
  private pathCache = new Map<string, { tiles: number; cost: number }>();
  /** Ana depoya yol ile bağlı hücreler (yol değişince yeniden hesaplanır) */
  private reach: Uint8Array | null = null;
  private notifSeq = 1;
  private lastNotifByKey = new Map<string, number>();
  /** Son inşa işlemi (geri alma). Kayda yazılmaz. */
  undo: UndoEntry | null = null;
  /** CANLI-1 (3.37.0) haftalık tema: bu ürünün yeni sözleşme ödemesi ×mul. Kayda yazılmaz; oyun katmanı verir (testlerde null). */
  weekBoost: { product: ProductId; mul: number } | null = null;

  constructor(state: GameState, map: MapData) {
    this.state = state;
    this.map = map;
    this.rng = new Rng(state.rngState);
    stripAutoFields(state, map);
  }

  /** Eski başlangıç (2 araç, tam şehir görünür): eski dengeyi ölçen testler için. Yeni oyun Sim.newGame() küçük başlar. */
  static newGameClassic(seed = DEFAULT_SEED): Sim {
    const { state, map } = newGameState(seed, 4); // düzen 4: tam yol ızgaralı eski şehir
    const sim = new Sim(state, map);
    const depot = state.buildings.find((b) => b.kind === 'depot' && b.owned)!;
    state.vehicles.push(createVehicle(sim, 'van', depot));
    state.vehicles.push(createVehicle(sim, 'van', depot));
    state.vehicles.forEach((v) => { v.readyAt = undefined; });
    sim.seedStarterContracts();
    return sim;
  }

  static newGame(seed = DEFAULT_SEED): Sim {
    const { state, map } = newGameState(seed);
    const sim = new Sim(state, map);
    const depot = state.buildings.find((b) => b.kind === 'depot' && b.owned)!;
    // 3.16: sıfırdan başlangıç — 1 depo, 1 araç; kilitli binalar haritada görünmez (eski kayıtlar etkilenmez)
    state.smallStart = true;
    state.vehicles.push(createVehicle(sim, 'van', depot));
    sim.seedStarterContracts();
    return sim;
  }

  /** A genuinely empty player plot: the first depot is placed by the player, never prebuilt. */
  static newGameFounding(seed = DEFAULT_SEED): Sim {
    const { state, map } = newGameState(seed, 6);
    state.buildings = state.buildings.filter(b => !(b.kind === 'depot' && b.owned));
    state.smallStart = true;
    state.chapter.flags.push('founding319');
    // 3.24: yeni şehirler kıyıdan başlar (yalnız görsel kıyı/iskele; eski şehirlerde bayrak yok → değişmez)
    state.chapter.flags.push('coast324');
    // 3.33: tarlaları oyuncu kurar; haritada yalnız bir örnek tarla
    state.chapter.flags.push(PLAYER_FIELDS_FLAG);
    const sim = new Sim(state, map);
    placeSampleField(sim);
    return sim;
  }

  // ---------- zaman ----------
  step(dt = SIM_DT) {
    const s = this.state;
    if (s.bankrupt || (s.layout === 6 && !s.chapter.flags.includes('foundingDepotPlaced'))) return;
    const prevDay = Math.floor(s.time / SIM_SECONDS_PER_DAY);
    s.time += dt;
    updateTraffic(this.map, s.buildings, s.time);
    tickProduction(this, dt);
    tickVehicles(this, dt);
    tickContracts(this, dt);
    tickCity(this, dt);
    tickDepotWorks(this, dt);
    tickLogistics(this);
    tickPort(this);
    tickFields(this);
    const curDay = Math.floor(s.time / SIM_SECONDS_PER_DAY);
    if (curDay > prevDay) dailyRollover(this);
    checkGoals(this);
    s.rngState = this.rng.state;
  }

  newId(prefix: string) {
    return `${prefix}${this.state.nextId++}`;
  }

  // ---------- para ----------
  income(amount: number, cat: LedgerCategory) {
    if (amount <= 0) return;
    this.state.cash += amount;
    this.state.today.income += amount;
    this.state.today.byCategory[cat] = (this.state.today.byCategory[cat] ?? 0) + amount;
  }
  expense(amount: number, cat: LedgerCategory) {
    if (amount <= 0) return;
    this.state.cash -= amount;
    this.state.today.expense += amount;
    this.state.today.byCategory[cat] = (this.state.today.byCategory[cat] ?? 0) - amount;
  }
  /** Geri alma: bugünkü gider kalemini tersine çevirir (gelir olarak sayılmaz). */
  revertExpense(amount: number, cat: LedgerCategory) {
    if (amount <= 0) return;
    this.state.cash += amount;
    this.state.today.expense -= amount;
    this.state.today.byCategory[cat] = (this.state.today.byCategory[cat] ?? 0) + amount;
  }
  /** Geri alma: alınan iadeyi geri öder (gider olarak sayılmaz). */
  revertIncome(amount: number, cat: LedgerCategory) {
    if (amount <= 0) return;
    this.state.cash -= amount;
    this.state.today.income -= amount;
    this.state.today.byCategory[cat] = (this.state.today.byCategory[cat] ?? 0) - amount;
  }
  canAfford(amount: number) {
    return this.state.cash >= amount;
  }
  moneyPop(amount: number, at: Point) {
    this.events.money.push({ id: this.notifSeq++, amount: Math.round(amount), x: at.x, y: at.y });
  }

  // ---------- ilerleme ----------
  get level() {
    return this.state.progress.level;
  }
  addXp(amount: number) {
    const p = this.state.progress;
    p.xp += Math.round(amount);
    while (p.level < MAX_LEVEL && p.xp >= LEVEL_XP[p.level]) {
      p.level++;
      this.emit({ type: 'level_up', level: p.level });
      this.notify('success', msg('n.levelUp', { level: p.level }), `lvl-${p.level}`, 0);
    }
  }
  levelProgress() {
    const p = this.state.progress;
    if (p.level >= MAX_LEVEL) return { cur: p.xp, next: null as number | null, frac: 1 };
    const base = LEVEL_XP[p.level - 1];
    const next = LEVEL_XP[p.level];
    return { cur: p.xp, next, frac: Math.max(0, Math.min(1, (p.xp - base) / (next - base))) };
  }
  isUnlocked(b: Building) {
    if (b.district === 'east' && this.state.bridge !== 'done') return false;
    if (b.kind === 'plaza') return !!b.open;
    const lvl = BUSINESS_UNLOCK[b.kind] ?? 1;
    return this.level >= lvl;
  }

  // ---------- olaylar ----------
  emit(e: GameEvent) {
    this.events.game.push(e);
  }
  notify(kind: GameNotification['kind'], text: Msg, key = text.k, cooldown = 20) {
    const last = this.lastNotifByKey.get(key);
    if (last !== undefined && this.state.time - last < cooldown) return;
    this.lastNotifByKey.set(key, this.state.time);
    this.events.notifications.push({ id: this.notifSeq++, kind, text, key, time: this.state.time });
  }
  drainEvents(): SimEvents {
    const e = this.events;
    this.events = { notifications: [], money: [], game: [] };
    return e;
  }

  // ---------- sorgular ----------
  building(id: string | null): Building | undefined {
    if (!id) return undefined;
    return this.state.buildings.find((b) => b.id === id);
  }
  vehicle(id: string | null) {
    if (!id) return undefined;
    return this.state.vehicles.find((v) => v.id === id);
  }
  contract(id: string | null): Contract | undefined {
    if (!id) return undefined;
    return this.state.contracts.find((c) => c.id === id);
  }
  ownedDepots() {
    return this.state.buildings.filter((b) => b.kind === 'depot' && b.owned);
  }
  population() {
    return this.state.buildings.reduce((a, b) => a + (b.kind === 'house' ? Math.floor(b.residents ?? 0) : 0), 0);
  }
  available(b: Building, p: ProductId) {
    return Math.max(0, Math.floor((b.stock[p] ?? 0) - (b.reserved[p] ?? 0) + 1e-9));
  }
  depotUsed(b: Building) {
    return Object.values(b.stock).reduce((a, v) => a + (v ?? 0), 0) + b.incoming;
  }
  depotStorage(b: Building) {
    return DEPOT.capacityLevels[b.capacityLevel].storage + (grown(b)?.depotStorage ?? 0);
  }
  depotFleetSlots(b: Building) {
    return DEPOT.capacityLevels[b.capacityLevel].fleetSlots + (grown(b)?.fleetSlots ?? 0);
  }
  vehiclesAt(b: Building) {
    return this.state.vehicles.filter((v) => v.homeDepotId === b.id);
  }
  private route(a: Point, b: Point) {
    const key = `${a.x},${a.y}|${b.x},${b.y}`;
    let d = this.pathCache.get(key);
    if (d === undefined) {
      const p = findPath(this.map, a, b);
      d = { tiles: pathLength(p), cost: pathCost(this.map, p) };
      this.pathCache.set(key, d);
    }
    return d;
  }
  /** Rota uzunluğu (hücre): yakıt/mesafe gideri bununla hesaplanır */
  routeTiles(a: Point, b: Point): number {
    return this.route(a, b).tiles;
  }
  /** Rota zaman maliyeti (hız 1 için saniye-hücre): ana yollar daha düşük */
  routeCost(a: Point, b: Point): number {
    return this.route(a, b).cost;
  }
  /** Yol ağı değişti: rota önbelleği ve bağlantı haritası sıfırlanır. */
  invalidateRoutes() {
    this.pathCache.clear();
    this.reach = null;
  }
  /** Ana depodan yol ile ulaşılabilir mi (bağlantısı kesilen işletme uyarısı için) */
  connected(p: Point): boolean {
    if (!this.reach) {
      const n = this.map.size;
      const r = new Uint8Array(n * n);
      const start = this.ownedDepots().find((d) => d.name.k === 'place.depotMain') ?? this.ownedDepots()[0];
      if (start) {
        const q = [start.access.y * n + start.access.x];
        if (this.map.tiles[q[0]] === 'road') r[q[0]] = 1;
        while (q.length) {
          const i = q.pop()!;
          const x = i % n, y = (i - x) / n;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
            const j = ny * n + nx;
            if (!r[j] && this.map.tiles[j] === 'road') { r[j] = 1; q.push(j); }
          }
        }
      }
      this.reach = r;
    }
    const n = this.map.size;
    return p.x >= 0 && p.y >= 0 && p.x < n && p.y < n && this.reach[p.y * n + p.x] === 1;
  }
  ownsTile(x: number, y: number) {
    const n = this.map.size;
    if (x < 0 || y < 0 || x >= n || y >= n) return false;
    const pid = this.map.parcelOf[y * n + x];
    return pid >= 0 && this.state.land.owned.includes(pid);
  }
  path(a: Point, b: Point) {
    return findPath(this.map, a, b);
  }

  companyValue() {
    const s = this.state;
    const veh = s.vehicles.reduce((a, v) => a + VEHICLE_TYPES[v.type].price * VEHICLE_RESALE_RATIO, 0);
    const dep = this.ownedDepots().reduce(
      (a, b) =>
        a + DEPOT.value +
        (DEPOT.capacityUpgradeCost.slice(0, b.capacityLevel + 1).reduce((x, y) => x + y, 0) +
          DEPOT.dockUpgradeCost.slice(0, b.dockLevel + 1).reduce((x, y) => x + y, 0)) * 0.5,
      0,
    );
    // 3.6: kredi borcu düşülür (çekilen kredi şirket değerini şişirmez)
    return Math.round(s.cash + veh + dep - loanDebt(this));
  }

  gameClock() {
    const totalMin = this.state.time * 2 + 6 * 60;
    const day = Math.floor(totalMin / 1440) + 1;
    const min = Math.floor(totalMin % 1440);
    return { day, hour: Math.floor(min / 60), minute: min % 60 };
  }

  seedStarterContracts() {
    const s = this.state;
    const farm = s.buildings.find((b) => b.kind === 'farm')!;
    const proc = s.buildings.find((b) => b.kind === 'processor')!;
    const factory = s.buildings.find((b) => b.kind === 'factory')!;
    const mall = s.buildings.find((b) => b.kind === 'mall')!;
    const markets = s.buildings.filter((b) => b.kind === 'market');
    const make = (src: Building, dst: Building, product: ProductId, qty: number, hours: number) => {
      const tiles = this.routeTiles(src.access, dst.access);
      // 3.16: kilitli ya da yolla bağlı olmayan işletmeler için başlangıç sözleşmesi üretilmez (eskiden ödeme 'Infinity' olabiliyordu)
      if (!Number.isFinite(tiles) || (s.smallStart && (!this.isUnlocked(src) || !this.isUnlocked(dst)))) return;
      const payment = priceFor(tiles, qty);
      s.contracts.push(blankContract({
        id: this.newId('c'), sourceId: src.id, destId: dst.id, product, quantity: qty, payment,
        penalty: Math.round(payment * CONTRACTS.penaltyRatio), durationHours: hours, createdAt: 0, expiresAt: 60 * 30, routeTiles: tiles,
      }));
    };
    make(farm, proc, 'raw_food', 10, 8);
    make(proc, markets[0], 'processed_food', 20, 10);
    make(factory, mall, 'goods', 20, 10);
    s.nextContractGen = 40;
  }
}

const BUSINESS_UNLOCK: Partial<Record<Building['kind'], number>> = Object.fromEntries(
  Object.values(BUSINESS_DEFS).map((d) => [d.kind, d.unlockLevel ?? 1]),
);

export function blankContract(c: Pick<Contract, 'id' | 'sourceId' | 'destId' | 'product' | 'quantity' | 'payment' | 'penalty' | 'durationHours' | 'createdAt' | 'expiresAt' | 'routeTiles'> & Partial<Contract>): Contract {
  return {
    kind: 'standard', acceptedAt: null, deadline: null, status: 'open', vehicleId: null, reservedRemaining: 0, loaded: 0, delivered: 0,
    paid: false, estimate: null, actualCost: 0, actualRevenue: 0, liquidated: 0, finishedAt: null, warned: false, early: false,
    sponsorClaimed: false, xpGained: 0,
    ...c,
  };
}
