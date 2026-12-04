/**
 * 3.33 · Oyuncu tarlaları. Oyuncu kendi arazisine 3×3 tarla eker; ekin dört evreden geçer
 * (filizlenme → büyüme → olgunlaşma → hasat hazırlığı). Hasat evresinde traktör tarlayı biçer, ürün (ham gıda)
 * yolla en yakın sahip olunan depoya gider ve tarla yeniden ekilir (zeytin ağaçları kalır, yeniden ekilmez).
 * Kayıtta isteğe bağlı `state.fields`; eski kayıtlarda yoktur ve hiçbir şey değişmez.
 * Tutarlar oyunun kendi para birimidir (gerçek fiyat değil).
 */
import type { Sim } from './sim';
import type { Building, GameState, Point } from './types';
import { msg, type Msg } from './types';

export type CropId = 'wheat' | 'corn' | 'sunflower' | 'olive';
export const CROP_IDS: CropId[] = ['wheat', 'corn', 'sunflower', 'olive'];
export interface CropDef {
  /** Ekim bedeli (yerleştirmede bir kez) */
  cost: number;
  /** Her yeniden ekimde tohum gideri (zeytinde 0) */
  seed: number;
  /** Evre başına süre (sim-saniye; 1× hızda) */
  stageSec: number;
  /** Hasatta çıkan ham gıda (birim) */
  yield: number;
  unlockLevel: number;
  /** Çok yıllık: hasattan sonra yeniden ekilmez, olgunlaşma evresinden devam eder */
  perennial?: boolean;
}
export const CROPS: Record<CropId, CropDef> = {
  wheat: { cost: 300, seed: 40, stageSec: 60, yield: 24, unlockLevel: 1 },
  corn: { cost: 420, seed: 60, stageSec: 80, yield: 36, unlockLevel: 1 },
  sunflower: { cost: 480, seed: 60, stageSec: 75, yield: 32, unlockLevel: 2 },
  olive: { cost: 1200, seed: 0, stageSec: 110, yield: 40, unlockLevel: 2, perennial: true },
};
export const FIELD_SIZE = 3;
export const HARVEST_SEC = 18;
export const FIELD_STAGES = 4;

export interface FieldPlot {
  id: string;
  /** sol üst hücre */
  x: number;
  y: number;
  crop: CropId;
  /** filizlenmenin başladığı sim zamanı */
  plantedAt: number;
  /** traktör çalışmaya başladıysa zamanı */
  harvestAt: number | null;
  /** hasat edilen ürün depoya yolda */
  haul: { amount: number; depotId: string; startedAt: number; duration: number } | null;
  harvests: number;
  /** haritaya konan örnek tarla (oyuncu kaldırabilir) */
  sample?: boolean;
}

export const fieldsOf = (s: Sim) => s.state.fields ?? [];
export function fieldAt(sim: Sim, x: number, y: number) {
  return fieldsOf(sim).find(f => x >= f.x && x < f.x + FIELD_SIZE && y >= f.y && y < f.y + FIELD_SIZE);
}
/** 0..3: filizlenme, büyüme, olgunlaşma, hasat hazırlığı */
export function fieldStage(f: FieldPlot, time: number) {
  if (f.harvestAt != null) return 3;
  return Math.max(0, Math.min(3, Math.floor((time - f.plantedAt) / CROPS[f.crop].stageSec)));
}
/** hasat evresine kalan süre (sn); hasat hazırsa 0 */
export function fieldEta(f: FieldPlot, time: number) {
  return Math.max(0, Math.ceil(f.plantedAt + CROPS[f.crop].stageSec * 3 - time));
}
/** Traktör ilerlemesi 0..1 (hasat sürmüyorsa null) */
export function harvestProgress(f: FieldPlot, time: number) {
  return f.harvestAt == null ? null : Math.min(1, Math.max(0, (time - f.harvestAt) / HARVEST_SEC));
}

/** Tarla kenarındaki yol hücresi (erişim) */
export function fieldAccess(sim: Sim, f: Pick<FieldPlot, 'x' | 'y'>): Point | null {
  const n = sim.map.size;
  for (let i = 0; i < FIELD_SIZE; i++) for (const p of [{ x: f.x + i, y: f.y + FIELD_SIZE }, { x: f.x + i, y: f.y - 1 }, { x: f.x - 1, y: f.y + i }, { x: f.x + FIELD_SIZE, y: f.y + i }]) {
    if (p.x < 0 || p.y < 0 || p.x >= n || p.y >= n) continue;
    if (sim.map.tiles[p.y * n + p.x] === 'road' && sim.connected(p)) return p;
  }
  return null;
}
/** Hasadı alabilecek en yakın sahip olunan depo (yolla bağlı, yeri olan) */
export function harvestDepot(sim: Sim, f: FieldPlot): { depot: Building; tiles: number } | null {
  const a = fieldAccess(sim, f); if (!a) return null;
  let best: { depot: Building; tiles: number } | null = null;
  for (const d of sim.ownedDepots()) {
    if (!sim.connected(d.access)) continue;
    const tiles = sim.routeTiles(a, d.access);
    if (!Number.isFinite(tiles) || tiles <= 0 && (a.x !== d.access.x || a.y !== d.access.y)) continue;
    if (!best || tiles < best.tiles) best = { depot: d, tiles };
  }
  return best;
}
export const haulDuration = (tiles: number) => Math.round(12 + tiles * 0.6);

/** Hasat neden bekliyor? (hazırsa ve sorun yoksa null) */
export function harvestWait(sim: Sim, f: FieldPlot): Msg | null {
  if (!fieldAccess(sim, f)) return msg('field.noRoad');
  const h = harvestDepot(sim, f);
  if (!h) return msg('field.noDepot');
  if (depotRoom(sim, h.depot.id) < Math.min(HAUL_MIN, CROPS[f.crop].yield)) return msg('field.depotFull');
  return null;
}
/** Depoda boş yer kadar taşınır; en az bu kadar yer yoksa hasat bekler. */
export const HAUL_MIN = 10;
/** Depodaki boş yer (yoldaki tarla hasatları düşülür) */
export function depotRoom(sim: Sim, depotId: string) {
  const d = sim.building(depotId); if (!d) return 0;
  const onWay = fieldsOf(sim).reduce((a, f) => a + (f.haul?.depotId === depotId ? f.haul.amount : 0), 0);
  return Math.max(0, sim.depotStorage(d) - sim.depotUsed(d) - onWay);
}

export function fieldPlaceReason(sim: Sim, crop: CropId, x: number, y: number, tileReason: (x: number, y: number) => string | null): Msg | null {
  if (!(crop in CROPS)) return msg('field.unknown');
  if (sim.level < CROPS[crop].unlockLevel) return msg('r.levelRequired', { level: CROPS[crop].unlockLevel });
  for (let dy = 0; dy < FIELD_SIZE; dy++) for (let dx = 0; dx < FIELD_SIZE; dx++) {
    if (fieldAt(sim, x + dx, y + dy)) return msg('r.overlap');
    const r = tileReason(x + dx, y + dy); if (r) return msg(r);
  }
  if (!sim.canAfford(CROPS[crop].cost)) return msg('r.noMoney', { amount: CROPS[crop].cost });
  return null;
}
export function plantField(sim: Sim, crop: CropId, x: number, y: number, tileReason: (x: number, y: number) => string | null): { ok: boolean; reason?: Msg; id?: string } {
  const r = fieldPlaceReason(sim, crop, x, y, tileReason);
  if (r) return { ok: false, reason: r };
  sim.expense(CROPS[crop].cost, 'depot_build');
  const id = sim.newId('fld');
  (sim.state.fields ??= []).push({ id, x, y, crop, plantedAt: sim.state.time, harvestAt: null, haul: null, harvests: 0 });
  return { ok: true, id };
}
/** Kaldırma: para iade edilmez; yolda olan hasat yine depoya ulaşır (kayıp yok). */
export function removeField(sim: Sim, id: string) {
  const f = fieldsOf(sim).find(q => q.id === id); if (!f) return false;
  if (f.haul) { const d = sim.building(f.haul.depotId); if (d) d.stock.raw_food = (d.stock.raw_food ?? 0) + f.haul.amount; }
  sim.state.fields = fieldsOf(sim).filter(q => q.id !== id);
  return true;
}

export function tickFields(sim: Sim) {
  const list = sim.state.fields; if (!list?.length) return;
  const now = sim.state.time;
  for (const f of list) {
    const def = CROPS[f.crop];
    // ürün depoya varır (bir kez)
    if (f.haul && now - f.haul.startedAt >= f.haul.duration) {
      const d = sim.building(f.haul.depotId);
      if (d) {
        d.stock.raw_food = (d.stock.raw_food ?? 0) + f.haul.amount;
        sim.addXp(6);
        sim.notify('success', msg('field.delivered', { units: f.haul.amount }), `fh-${f.id}`, 5);
      }
      f.haul = null;
    }
    if (f.harvestAt == null) {
      if (fieldStage(f, now) < 3 || f.haul) continue;
      // hasat hazırlığı: depo ve yol hazırsa traktör çalışmaya başlar
      if (!harvestWait(sim, f)) f.harvestAt = now;
    } else if (now - f.harvestAt >= HARVEST_SEC) {
      const h = harvestDepot(sim, f);
      if (!h || harvestWait(sim, f)) continue; // biçildi ama depo/yol kayboldu: bekler
      f.haul = { amount: Math.min(def.yield, depotRoom(sim, h.depot.id)), depotId: h.depot.id, startedAt: now, duration: haulDuration(h.tiles) };
      f.harvests++;
      f.harvestAt = null;
      if (def.perennial) f.plantedAt = now - def.stageSec * 2; // zeytin: ağaçlar kalır, olgunlaşmadan devam
      else { f.plantedAt = now; if (def.seed) sim.expense(def.seed, 'depot_build'); }
    }
  }
}

/** Kayıt onarımı: bozuk tarla atılır, sayılar düzeltilir. */
export function sanitizeFields(s: GameState) {
  if (s.fields === undefined) return;
  if (!Array.isArray(s.fields)) { delete s.fields; return; }
  const seen = new Set<string>();
  const n = Number.isFinite(s.time) ? s.time : 0;
  s.fields = s.fields.filter(f => f && typeof f.id === 'string' && !seen.has(f.id) && seen.add(f.id) && (f.crop in CROPS)
    && Number.isInteger(f.x) && Number.isInteger(f.y) && f.x >= 0 && f.y >= 0 && Number.isFinite(f.plantedAt) && f.plantedAt <= n + 1);
  for (const f of s.fields) {
    if (f.harvestAt != null && !(Number.isFinite(f.harvestAt) && f.harvestAt <= n)) f.harvestAt = null;
    const h = f.haul;
    if (h && !(Number.isInteger(h.amount) && h.amount > 0 && h.amount <= 100 && typeof h.depotId === 'string'
      && s.buildings.some(b => b.id === h.depotId && b.kind === 'depot' && b.owned) && Number.isFinite(h.startedAt) && h.startedAt <= n
      && Number.isFinite(h.duration) && h.duration > 0 && h.duration < 600)) f.haul = null;
    f.harvests = Number.isInteger(f.harvests) && f.harvests >= 0 ? f.harvests : 0;
    if (f.sample !== true) delete f.sample;
  }
}

/**
 * Örnek tarla: kuruluş haritasında başlangıç arazisinin yakınında, bölge yoluna bitişik 3×3 boş çayır.
 * Oyuncunun arazisi dışındadır (yalnız gösterim ve gerçek hasat). Olgunlaşma evresinde başlar.
 */
export function placeSampleField(sim: Sim) {
  const m = sim.map, n = m.size, st = m.parcels.find(p => p.starter);
  if (!st) return null;
  const free = (x: number, y: number) => x >= 0 && y >= 0 && x < n && y < n && m.tiles[y * n + x] === 'grass' && !m.blocked[y * n + x]
    && !sim.state.buildings.some(b => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) && !sim.ownsTile(x, y);
  const cx = (st.x0 + st.x1) / 2, cy = (st.y0 + st.y1) / 2;
  let best: { x: number; y: number; d: number } | null = null;
  for (let y = 0; y <= n - FIELD_SIZE; y++) for (let x = 0; x <= n - FIELD_SIZE; x++) {
    let ok = true;
    for (let dy = 0; dy < FIELD_SIZE && ok; dy++) for (let dx = 0; dx < FIELD_SIZE && ok; dx++) ok = free(x + dx, y + dy);
    if (!ok) continue;
    let road = false;
    for (let i = 0; i < FIELD_SIZE && !road; i++) for (const p of [[x + i, y + FIELD_SIZE], [x + i, y - 1], [x - 1, y + i], [x + FIELD_SIZE, y + i]])
      if (p[0] >= 0 && p[1] >= 0 && p[0] < n && p[1] < n && m.tiles[p[1] * n + p[0]] === 'road') road = true;
    if (!road) continue;
    const d = Math.hypot(x + 1.5 - cx, y + 1.5 - cy);
    if (d < 9) continue; // başlangıç arazisine bitişik olmasın (oyuncunun ilk yolu/deposu için yer kalsın)
    if (!best || d < best.d) best = { x, y, d };
  }
  if (!best) return null;
  const f: FieldPlot = { id: sim.newId('fld'), x: best.x, y: best.y, crop: 'wheat', plantedAt: sim.state.time - CROPS.wheat.stageSec * 2, harvestAt: null, haul: null, harvests: 0, sample: true };
  (sim.state.fields ??= []).push(f);
  return f;
}

/** 3.33: oyuncu tarlalı şehirlerde haritanın kendiliğinden tarlaları (ve tarla çitleri) çizilmez; ağaçlar kalır. */
export const PLAYER_FIELDS_FLAG = 'fields333';
export function stripAutoFields(state: GameState, map: import('./types').MapData) {
  if (!state.chapter.flags.includes(PLAYER_FIELDS_FLAG)) return;
  const c = map.city;
  map.decor = map.decor.filter(d => d.kind !== 'crop' && d.kind !== 'field'
    && !(d.kind === 'hedge' && (d.x < c.x0 || d.x > c.x1 + 1 || d.y < c.y0 || d.y > c.y1 + 1)));
}
