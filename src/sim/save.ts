import { emptyVentures, validVentures } from './ventures';
import { sanitizeSince } from './neighborhood';
import { validDepotWorks, isDepotSupply } from './depotWorks';
import { emptyLogistics, normalizeLogistics } from './logistics';
import { sanitizePort } from './port';
import { sanitizeFields } from './fields';
import { ensureGrowth } from './growth';
import { CONTRACTS, CITY_OFFSET, GOALS, LEVEL_XP, MAX_LEVEL, VEHICLE_TYPES, type GoalId } from '../config/balance';
import { CITY } from '../config/city';
import { applyRoadEdits, generateWorld } from './world';
import { Sim, SAVE_VERSION, emptyDay } from './sim';
import { msg, type Building, type Contract, type DeliveryLine, type GameState, type Msg, type Vehicle } from './types';
import { emptyDistrict, emptyDistricts } from './identity';
import { emptyLooks, sanitizeLooks } from './looks';
import { sanitizeOffline } from './offline';
import { sanitizeOrders } from './orders';
import { sanitizeLoan } from './loan';
import { sanitizeResidents } from './residents';
import { sanitizeCityEdits } from './cityEdits';

/** Kayıt zarfı: sürüm + bütünlük özeti + durum. */
export interface SaveFile {
  version: number;
  savedAt: string;
  checksum: string;
  state: GameState;
}

export type LoadResult =
  | { ok: true; sim: Sim; savedAt: string; migratedFrom: number | null; repairs: string[] }
  | { ok: false; error: 'parse' | 'unknown' | 'version' | 'checksum' | 'corrupt' };

/** FNV-1a 32 bit: kazara bozulmayı (yarım yazma, depolama hatası) yakalamak için. Güvenlik amaçlı değildir. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function serialize(sim: Sim, now = new Date()): string {
  const stateJson = JSON.stringify(sim.state);
  return `{"version":${SAVE_VERSION},"savedAt":${JSON.stringify(now.toISOString())},"checksum":"${checksum(stateJson)}","state":${stateJson}}`;
}

export function peekSavedAt(json: string | null): string | null {
  if (!json) return null;
  try {
    return (JSON.parse(json) as SaveFile).savedAt ?? null;
  } catch {
    return null;
  }
}

/** Kayıt verisini çözer, gerekirse geçirir (migration), tutarlılığı onarır ve yeni bir Sim üretir. */
export function deserialize(json: string): LoadResult {
  let file: Partial<SaveFile> & { state?: unknown };
  try {
    file = JSON.parse(json);
  } catch {
    return { ok: false, error: 'parse' };
  }
  if (!file || typeof file !== 'object' || typeof file.version !== 'number') return { ok: false, error: 'unknown' };
  if (!Number.isInteger(file.version) || file.version > SAVE_VERSION || file.version < 1) return { ok: false, error: 'version' };
  if (file.checksum !== undefined) {
    const stateJson = JSON.stringify(file.state);
    if (checksum(stateJson) !== file.checksum) return { ok: false, error: 'checksum' };
  }
  let state = file.state as GameState;
  if (!isStateShape(state)) return { ok: false, error: 'corrupt' };
  // Two branches used layout 5 for different terrain. Never reinterpret an untagged v13 map.
  if (file.version === 13 && state.layout === 5) return { ok: false, error: 'version' };
  let migratedFrom: number | null = null;
  if (file.version < SAVE_VERSION) {
    migratedFrom = file.version;
    try {
      state = migrate(state, file.version);
    } catch {
      return { ok: false, error: 'corrupt' };
    }
  }
  for (const v of state.vehicles) {
    if (!Array.isArray(v.path) || v.path.length === 0 || typeof v.pathIndex !== 'number') return { ok: false, error: 'corrupt' };
  }
  state.layout = state.layout === 6 ? 6 : state.layout === 5 ? 5 : state.layout === 4 ? 4 : state.layout === 3 ? 3 : state.layout === 2 ? 2 : 1;
  const { map } = generateWorld(state.seed, state.layout);
  state.land ??= { owned: [] };
  { const since = sanitizeSince(state.land.since); if (since) state.land.since = since; else delete state.land.since; }
  state.roadEdits = Array.isArray(state.roadEdits) ? state.roadEdits.filter((e) => Number.isInteger(e?.i) && (e.k === 0 || e.k === 1 || e.k === 2)) : [];
  state.buildTutorial ??= { step: 0, active: false, completed: false };
  state.lines = Array.isArray(state.lines) ? state.lines : [];
  state.chapter ??= { id: 'ch1', claimed: [], flags: [], completed: false };
  state.bridge ??= 'none';
  state.chapter2 ??= { id: 'ch2', claimed: [], flags: [], completed: false };
  state.lastFireAt = Number.isFinite(state.lastFireAt) ? state.lastFireAt : 0;
  state.districts = { ...emptyDistricts(), ...(state.districts ?? {}) };
  for (const k of ['west', 'east'] as const) state.districts[k] = { ...emptyDistrict(), ...state.districts[k] };
  for (const b of state.buildings) if (b.kind === 'house') { b.level ??= 1; b.dev ??= { up: 0, down: 0 }; }
  state.freePlay = { claimed: Array.isArray(state.freePlay?.claimed) ? [...new Set(state.freePlay.claimed.filter((x) => typeof x === 'string'))] : [] };
  if (!validVentures(state.ventures)) return { ok: false, error: 'corrupt' };
  state.looks = sanitizeLooks(state.looks, state);
  // 3.11 seviye eğrisi yavaşladı: eski kayıtta kazanılmış seviye geri alınmaz; XP o seviyenin başlangıcına çekilir
  // (yoksa ilerleme çubuğu eksi görünür). Bir sonraki seviye yeni eğriye göre gelir.
  if (state.progress && Number.isFinite(state.progress.level)) {
    const lv = Math.max(1, Math.min(MAX_LEVEL, Math.floor(state.progress.level)));
    state.progress.level = lv;
    state.progress.xp = Math.max(Number.isFinite(state.progress.xp) ? state.progress.xp : 0, LEVEL_XP[lv - 1]);
  }
  // v12 (3.6): çevrimdışı gelir, günlük siparişler, kredi. Eski kayıtlarda boş başlar; bozuk değerler sıfırlanır.
  state.offline = sanitizeOffline(state.offline);
  state.orders = sanitizeOrders(state.orders);
  state.loan = sanitizeLoan(state.loan);
  { const r = sanitizeResidents(state.residents); if (r) state.residents = r; else delete state.residents; } // 3.10
  { const c = sanitizeCityEdits(state.cityEdits); if (c) state.cityEdits = c; else delete state.cityEdits; } // 3.11
  applyRoadEdits(map, state.roadEdits);
  if(!state.buildings.every(validDepotWorks)) return {ok:false,error:'corrupt'};
  const repairs = repair(state);
  normalizeLogistics(state);
  sanitizePort(state);
  sanitizeFields(state);
  ensureGrowth(state.buildings); // eski kayıtlar: büyüyebilir işletmeler sıfır ilerlemeyle eklenir
  return { ok: true, sim: new Sim(state, map), savedAt: file.savedAt ?? '', migratedFrom, repairs };
}

function isStateShape(s: unknown): s is GameState {
  const x = s as GameState;
  return !!x && typeof x.seed === 'number' && typeof x.time === 'number' && typeof x.cash === 'number' && Number.isFinite(x.cash) &&
    Array.isArray(x.buildings) && Array.isArray(x.vehicles) && Array.isArray(x.contracts) && !!x.goals && !!x.tutorial;
}

// ------------------------------------------------------------------ geçişler

const V1_PLACE_NAMES: Record<string, string> = {
  'Yeşilova Çiftliği': 'place.farm',
  'Akdere Gıda İşleme': 'place.processor',
  'Demirhan Fabrikası': 'place.factory',
  'Liman AVM': 'place.mall',
  'Köşe Market': 'place.market1',
  'Mahalle Market': 'place.market2',
  'Merkez Depo': 'place.depotMain',
};

/** v1 (masaüstü web) → v2 (mobil) geçişi. */
export function migrate(input: GameState, from: number): GameState {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const s = input as any;
  if (from < 2) {
    for (const b of s.buildings) {
      if (typeof b.name === 'string') {
        const known = V1_PLACE_NAMES[b.name];
        const m = /^Depo (\d+)$/.exec(b.name);
        b.name = known ? msg(known) : m ? msg('place.depotN', { n: Number(m[1]) }) : msg('place.custom', { name: b.name });
      }
    }
    // v2'de eklenen otel, kayıttaki şehre seed'den aynı konumla eklenir (kilitli başlar)
    if (!s.buildings.some((b: Building) => b.kind === 'hotel')) {
      const fresh = generateWorld(s.seed).buildings.find((b) => b.kind === 'hotel');
      // yeni üretim v3 koordinatlarında; v2 düzenine geri kaydırılır (aşağıdaki v3 geçişi yeniden kaydırır)
      if (fresh) s.buildings.push(shiftBuilding({ ...fresh, id: 'bh1' }, -CITY_OFFSET));
    }
    for (const v of s.vehicles) {
      if (typeof v.num !== 'number') {
        const m = /(\d+)\s*$/.exec(String(v.name ?? ''));
        v.num = m ? Number(m[1]) : 1;
      }
      delete v.name;
      v.noRoute = null;
      delete v.noRouteReason;
      v.lastContractId ??= null;
    }
    for (const c of s.contracts as Contract[]) {
      c.kind ??= 'standard';
      c.early ??= false;
      c.sponsorClaimed ??= false;
      c.xpGained ??= 0;
      c.warned ??= false;
    }
    s.today = { ...emptyDay(), ...s.today };
    s.yesterday = { ...emptyDay(), ...s.yesterday };
    s.lastSummary ??= null;
    const goals: Record<GoalId, boolean> = Object.fromEntries(GOALS.map((g) => [g.id, !!s.goals?.[g.id]])) as Record<GoalId, boolean>;
    s.goals = goals;
    const done = s.completedContracts ?? 0;
    const xp = done * 20 + GOALS.filter((g) => goals[g.id]).reduce((a, g) => a + g.xp, 0);
    let level = 1;
    while (level < MAX_LEVEL && xp >= LEVEL_XP[level]) level++;
    s.progress = {
      xp, level, totalDeliveries: done, earlyDeliveries: 0, failedContracts: 0, profitStreak: 0, bestDayProfit: 0, bestUtilization: 0,
      servedCustomers: [], upgradesBought: s.buildings.filter((b: Building) => b.owned).reduce((a: number, b: Building) => a + b.capacityLevel + b.dockLevel, 0),
      refreshesToday: 0, claimedRewards: [], firstDeliveryAt: done > 0 ? 0 : null,
    };
    s.version = 2;
  }
  if (from < 3) {
    // v2 → v3: harita 48→72 büyüdü, şehir CITY_OFFSET kadar kaydırıldı. Tüm koordinatlar aynı ölçüde kaydırılır.
    const O = CITY_OFFSET;
    for (const b of s.buildings) shiftBuilding(b, O);
    for (const v of s.vehicles) {
      v.pos.x += O; v.pos.y += O;
      v.prevPos.x += O; v.prevPos.y += O;
      v.path = v.path.map((p: { x: number; y: number }) => ({ x: p.x + O, y: p.y + O }));
    }
    const world = generateWorld(s.seed);
    if (!s.buildings.some((b: Building) => b.kind === 'materials')) {
      const plant = world.buildings.find((b) => b.kind === 'materials');
      if (plant) s.buildings.push({ ...plant, id: 'bmat1' });
    }
    const main = s.buildings.find((b: Building) => b.kind === 'depot' && b.owned && b.name?.k === 'place.depotMain');
    if (main) main.stock.materials = (main.stock.materials ?? 0) + CITY.starterMaterials;
    const starter = world.map.parcels.find((p) => p.starter);
    s.land = { owned: starter ? [starter.id] : [] };
    s.roadEdits = [];
    s.buildTutorial = { step: 0, active: false, completed: false };
    s.version = 3;
  }
  if (from < 4) {
    // v3 → v4: nehir geçişi artık köprü projesi. Eski haritalarda bu geçiş açıktı: köprü tamamlanmış sayılır,
    // yol düzenlemesiyle açık tutulur. Yeni doğu mahallesi binaları eklenir. Dağıtım hatları ve bölüm durumu başlar.
    const world = generateWorld(s.seed);
    const n = world.map.size, br = world.map.bridge;
    s.roadEdits = Array.isArray(s.roadEdits) ? s.roadEdits : [];
    if (!s.roadEdits.some((e: { i: number }) => e.i === br.y * n + br.x)) s.roadEdits.push({ i: br.y * n + br.x, k: 1 });
    for (const wb of world.buildings) {
      if ((wb.kind === 'bridge' || wb.district === 'east') && !s.buildings.some((b: Building) => b.id === wb.id)) {
        const copy = { ...wb, stock: { ...wb.stock } };
        if (copy.kind === 'bridge') copy.open = true;
        s.buildings.push(copy);
      }
    }
    s.bridge = 'done';
    s.lines = [];
    // köprü bu kayıtta zaten açıktı: köprü görevleri ödülsüz kapalı sayılır (bedava ödül yok)
    s.chapter = { id: 'ch1', claimed: ['bridgeSupply', 'bridgeDone'], flags: ['legacy'], completed: false };
    s.version = 4;
  }
  if (from < 5) {
    // v4 → v5: şehir hizmetleri ve konut kademeleri (mevcut konutlar 1. kademeden başlar), Bölüm 2 durumu,
    // Nehir Meydanı alanı (seed'den aynı konumda; kilitli başlar). Para, stok ve nüfus değişmez.
    const world = generateWorld(s.seed);
    for (const wb of world.buildings) {
      if (wb.kind === 'plaza' && !s.buildings.some((b: Building) => b.id === wb.id)) s.buildings.push({ ...wb, stock: {} });
    }
    for (const b of s.buildings as Building[]) if (b.kind === 'house') { b.level = 1; b.dev = { up: 0, down: 0 }; }
    s.chapter2 = { id: 'ch2', claimed: [], flags: [], completed: false };
    s.lastFireAt = s.time ?? 0;
    s.version = 5;
  }
  if (from < 6) {
    // v5 → v6: mahalle kimlikleri sıfırdan başlar (geçmiş teslimatlar geriye dönük sayılmaz), dönüş yükü kapalı,
    // ambalaj sıfır. Para, stok, nüfus ve hatlar değişmez.
    s.districts = emptyDistricts();
    for (const l of (s.lines ?? []) as DeliveryLine[]) { l.backhaul = false; l.backTrips = 0; l.backUnits = 0; l.backIncome = 0; l.backSkip = null; }
    for (const b of s.buildings as Building[]) { b.packaging = 0; b.packagingReserved = 0; }
    for (const v of s.vehicles as Vehicle[]) v.back = null;
    s.version = 6;
  }
  if (from < 7) {
    // v6 → v7: serbest oyun hedefleri (henüz talep edilmiş kademe yok; koşulu sağlananlar bölüm 2 bittiyse bir kez verilir)
    // ve görünüm seçimleri (boş = ücretsiz görünüm). Para, stok, nüfus, hatlar değişmez. Satın alma hakkı kayda YAZILMAZ.
    s.freePlay = { claimed: [] };
    s.looks = emptyLooks();
    s.version = 7;
  }
  if (from < 8) {
    // v7 → v8 (v2.0): eski şehirler kendi dünya düzenini korur (layout 1: yollar, dekor ve engel hücreleri aynı).
    // Konut kademeleri korunur. Otomatik yükseltme ilerlemesi (dev.up) silinmez: süre dolunca konut artık kendiliğinden
    // yükselmez, "Yükseltilebilir" olur ve oyuncu onaylar (bkz. docs/CHANGES_v2.0.md "Yükseltme geçiş kuralı").
    s.layout = 1;
    s.version = 8;
  }
  if (from < 9) { s.logistics = emptyLogistics(); s.version = 9; }
  if(from<10){ for(const b of s.buildings) delete b.depotWorks; s.version=10; }
  if (from < 11) { s.ventures = emptyVentures(); s.version = 11; }
  if (from < 12) { s.version = 12; } // 3.6: yeni alanlar deserialize içinde boş/sanitize edilerek eklenir
  if (from === 13) {
    // Earlier v13 layout 1–4 contracts without a benchmark used the half-deadline rule.
    for (const c of s.contracts) if (!c.internal && c.parHours === undefined && c.durationHours > 0)
      c.parHours = c.durationHours / (2 * CONTRACTS.earlyParMul);
  }
  if (from < 14) s.version = 14;
  if (from < 15) s.version = 15; // new layout is opt-in; existing cities and roads are unchanged
  return s as GameState;
}

function shiftBuilding<T extends { x: number; y: number; access: { x: number; y: number } }>(b: T, d: number): T {
  b.x += d;
  b.y += d;
  b.access = { x: b.access.x + d, y: b.access.y + d };
  return b;
}

// ------------------------------------------------------------------ onarım

/**
 * Tutarlılık kuralları. Kayıt hangi anda alınmış olursa olsun yükleme para, ürün veya
 * teslimat çoğaltmasın: rezervasyonlar ve depoya gelen miktar aktif sözleşmelerden
 * yeniden hesaplanır, sınır dışı değerler kırpılır.
 */
export function repair(s: GameState): string[] {
  const out: string[] = [];
  const active = (c: Contract) => c.status === 'accepted' || c.status === 'in_transit';
  for (const c of s.contracts) {
    if (c.delivered > c.quantity) { c.delivered = c.quantity; out.push(`delivered:${c.id}`); }
    if (c.paid && c.status !== 'completed') { c.status = 'completed'; out.push(`paid:${c.id}`); }
    if (c.status === 'completed' && !c.paid) { c.paid = true; out.push(`unpaid:${c.id}`); }
    if (c.reservedRemaining < 0 || !active(c)) c.reservedRemaining = active(c) ? Math.max(0, c.reservedRemaining) : 0;
  }
  for (const b of s.buildings) {
    for (const k of Object.keys(b.stock) as (keyof typeof b.stock)[]) {
      if (!Number.isFinite(b.stock[k]!) || b.stock[k]! < 0) { b.stock[k] = 0; out.push(`stock:${b.id}`); }
    }
    const reserved: Building['reserved'] = {};
    for (const c of s.contracts) if (active(c) && c.sourceId === b.id) reserved[c.product] = (reserved[c.product] ?? 0) + c.reservedRemaining;
    b.reserved = reserved;
    if (b.kind === 'depot') {
      b.incoming = s.contracts.filter((c) => active(c) && c.destId === b.id && !isDepotSupply(b,c)).reduce((a, c) => a + (c.quantity - c.delivered), 0);
    }
    const ids = new Set(s.vehicles.map((v) => v.id));
    b.dockUsers = (b.dockUsers ?? []).filter((id) => ids.has(id));
    b.dockQueue = (b.dockQueue ?? []).filter((id) => ids.has(id));
  }
  for (const v of s.vehicles) {
    const cap = VEHICLE_TYPES[v.type].capacity;
    if (v.cargo < 0 || v.cargo > cap) { v.cargo = Math.max(0, Math.min(cap, v.cargo)); out.push(`cargo:${v.id}`); }
    if (v.cargo === 0) v.cargoProduct = null;
    const c = s.contracts.find((x) => x.id === v.contractId);
    if (v.contractId && (!c || !active(c) || c.vehicleId !== v.id)) {
      v.contractId = null;
      out.push(`orphan:${v.id}`);
    }
    if (!v.contractId && (v.state === 'loading' || v.state === 'unloading' || v.state === 'to_pickup' || v.state === 'to_delivery')) {
      // görevsiz kalan araç: bulunduğu yerden depoya dönecek şekilde güvenle sonlandır
      const cur = v.path[Math.min(v.pathIndex, v.path.length - 1)];
      v.path = [cur];
      v.pathIndex = 0;
      v.segProgress = 0;
      v.state = 'returning';
      v.waitingForDock = false;
      v.cargo = 0;
      v.cargoProduct = null;
    }
    v.pathIndex = Math.max(0, Math.min(v.pathIndex, v.path.length - 1));
  }
  for (const c of s.contracts) {
    if (c.vehicleId && !s.vehicles.some((v) => v.id === c.vehicleId && v.contractId === c.id)) {
      c.vehicleId = null;
      if (c.status === 'in_transit') c.status = 'accepted';
      out.push(`unassigned:${c.id}`);
    }
  }
  // v1.8 dönüş yükü: ambalaj ayrımı yalnızca yüklemesi süren araçlardan yeniden hesaplanır; tutarsız durum güvenle kapanır
  for (const b of s.buildings) {
    if (b.packaging !== undefined && (!Number.isFinite(b.packaging) || b.packaging < 0)) { b.packaging = 0; out.push(`pack:${b.id}`); }
    if (b.packaging !== undefined || b.packagingReserved !== undefined) b.packagingReserved = 0;
  }
  for (const v of s.vehicles) {
    if (v.back && (!Number.isFinite(v.back.amount) || v.back.amount <= 0)) { v.back = null; out.push(`back:${v.id}`); }
    if (v.back && !v.back.loaded) {
      const b = s.buildings.find((x) => x.id === v.back!.fromId);
      if (v.state === 'collecting' && b) b.packagingReserved = (b.packagingReserved ?? 0) + v.back.amount;
      else { v.back = null; out.push(`back:${v.id}`); }
    }
    if (v.state === 'collecting' && !v.back) { v.state = 'returning'; out.push(`collect:${v.id}`); }
  }
  // v2.0 konut yükseltmesi: değerler sınırda tutulur; yükseltmesi olmayan konuta giden malzeme sevkiyatı (araçsız) kapatılır
  for (const b of s.buildings) {
    const u = b.upgrade;
    if (u) {
      if ((u.to !== 2 && u.to !== 3) || b.kind !== 'house' || (b.level ?? 1) >= u.to) { b.upgrade = undefined; out.push(`upgrade:${b.id}`); continue; }
      u.delivered = Math.max(0, Math.min(u.required, Number.isFinite(u.delivered) ? u.delivered : 0));
      if (u.phase !== 'materials' && u.phase !== 'work') u.phase = u.delivered >= u.required ? 'work' : 'materials';
      if (!Number.isFinite(u.phaseTime) || u.phaseTime < 0) u.phaseTime = 0;
    }
  }
  for (const c of s.contracts) {
    if (!c.internal || !active(c) || c.vehicleId || c.lineId) continue;
    const d = s.buildings.find((b) => b.id === c.destId);
    if (d && d.kind === 'house' && !d.upgrade) {
      const src = s.buildings.find((b) => b.id === c.sourceId);
      if (src) src.reserved[c.product] = Math.max(0, (src.reserved[c.product] ?? 0) - c.reservedRemaining);
      c.reservedRemaining = 0;
      c.status = 'expired';
      out.push(`upgradeSupply:${c.id}`);
    }
  }
  if (!Number.isFinite(s.reputation)) s.reputation = 50;
  s.reputation = Math.max(0, Math.min(100, s.reputation));
  return out;
}

export type { Msg };
