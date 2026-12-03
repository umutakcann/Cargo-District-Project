import { DECOR_ITEMS, LIVERIES, MAX_DECOR, decorById, themeById } from '../config/cosmetics';
import type { CityLooks, GameState, PlacedDecor } from './types';

/**
 * v1.9 Görünüm seçimleri (kayıtta saklanır). SAHİPLİK DEĞİLDİR: satın alma hakları yalnızca EntitlementService'te,
 * mağazadan doğrulanmış olarak tutulur. Kayıt dosyası düzenlenip ücretli bir tema seçilse bile, hak yoksa
 * çizim ücretsiz görünüme döner (bkz. effectiveBuildingLook / effectiveVehicleLivery ve tests/collections.test.ts).
 */
export function emptyLooks(): CityLooks {
  return { buildings: {}, vehicles: {}, decor: [], defaults: {} };
}

const LIVERY_IDS = new Set(LIVERIES.map((l) => l.id));

/** Kayıttan gelen görünüm verisini doğrular: bilinmeyen tema/kaplama, var olmayan bina/araç ve geçersiz dekor atılır. */
export function sanitizeLooks(raw: unknown, state: Pick<GameState, 'buildings' | 'vehicles'>): CityLooks {
  const out = emptyLooks();
  const r = (raw && typeof raw === 'object' ? raw : {}) as Partial<CityLooks>;
  const bIds = new Set(state.buildings.map((b) => b.id)), vIds = new Set(state.vehicles.map((v) => v.id));
  for (const [id, th] of Object.entries(r.buildings ?? {})) {
    const b = state.buildings.find((x) => x.id === id);
    const t = themeById(th);
    if (bIds.has(id) && t && b && (t.kinds as string[]).includes(b.kind)) out.buildings[id] = t.id;
  }
  for (const [id, lv] of Object.entries(r.vehicles ?? {})) if (vIds.has(id) && typeof lv === 'string' && LIVERY_IDS.has(lv)) out.vehicles[id] = lv;
  for (const [kind, th] of Object.entries(r.defaults ?? {})) { const t = themeById(th); if (t && (t.kinds as string[]).includes(kind)) out.defaults[kind] = t.id; }
  const seen = new Set<string>();
  for (const d of Array.isArray(r.decor) ? r.decor : []) {
    if (out.decor.length >= MAX_DECOR) break;
    const x = d as PlacedDecor;
    if (!x || typeof x.id !== 'string' || seen.has(x.id) || !decorById(x.item)) continue;
    if (!Number.isInteger(x.x) || !Number.isInteger(x.y) || x.x < 0 || x.y < 0 || x.x > 400 || x.y > 400) continue;
    seen.add(x.id);
    out.decor.push({ id: x.id, item: x.item, x: x.x, y: x.y, rot: ((Math.round(x.rot) % 4) + 4) % 4 });
  }
  return out;
}

/** Çizilecek bina teması: seçim + hak + bina türü uygunluğu. Hak yoksa null (ücretsiz görünüm). */
export function effectiveBuildingLook(looks: CityLooks | undefined, b: { id: string; kind: string }, has: (e: string) => boolean): 'med' | 'modern' | null {
  const t = themeById(looks?.buildings[b.id]);
  if (!t || !(t.kinds as string[]).includes(b.kind) || !has(t.requires)) return null;
  return t.id;
}
/** Çizilecek araç kaplaması: araç seçimi (hak varsa), yoksa genel seçim (zaten hakka göre süzülmüş) */
export function effectiveVehicleLivery(looks: CityLooks | undefined, vehicleId: string, globalLivery: string, has: (e: string) => boolean): string {
  const id = looks?.vehicles[vehicleId];
  const l = id ? LIVERIES.find((x) => x.id === id) : null;
  return l && (l.requires === null || has(l.requires)) ? l.id : globalLivery;
}
export const decorAllowed = (item: string, has: (e: string) => boolean) => { const d = decorById(item); return !!d && (d.requires === null || has(d.requires)); };
export { DECOR_ITEMS };

// ---------------------------------------------------------------- dekor yerleşimi (yalnızca görsel)
import { tileBlockReason } from './city';
import type { Sim } from './sim';

/** Dekorun kapladığı hücreler (2×2 meydan sol-üst köşeden). */
export function decorTiles(item: string, x: number, y: number) {
  const size = decorById(item)?.size ?? 1;
  const out: { x: number; y: number }[] = [];
  for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) out.push({ x: x + dx, y: y + dy });
  return out;
}
/** Dekor buraya konabilir mi: yalnızca oyuncunun boş arazisi (yol, bina, su yok), başka dekorla çakışmaz. Neden döner. */
export function decorBlockReason(sim: Sim, item: string, x: number, y: number, ignoreId?: string): string | null {
  const looks = sim.state.looks;
  if (!decorById(item)) return 'r.decorUnknown';
  if (looks.decor.length >= MAX_DECOR && !ignoreId) return 'r.decorLimit';
  for (const t of decorTiles(item, x, y)) {
    const r = tileBlockReason(sim, t.x, t.y);
    if (r) return r;
    if (!sim.ownsTile(t.x, t.y)) return 'r.notOwned';
    for (const d of looks.decor) if (d.id !== ignoreId && decorTiles(d.item, d.x, d.y).some((q) => q.x === t.x && q.y === t.y)) return 'r.decorOverlap';
  }
  return null;
}
export function decorAt(sim: Sim, x: number, y: number) {
  return sim.state.looks.decor.find((d) => decorTiles(d.item, d.x, d.y).some((q) => q.x === x && q.y === y)) ?? null;
}
/** Üzerine bina/yol yapılmış (artık geçersiz) dekorları kaldırır. Hak etkilenmez; dekor tekrar yerleştirilebilir. */
export function pruneDecor(sim: Sim): number {
  const before = sim.state.looks.decor.length;
  sim.state.looks.decor = sim.state.looks.decor.filter((d) => decorTiles(d.item, d.x, d.y).every((t) => !tileBlockReason(sim, t.x, t.y) && sim.ownsTile(t.x, t.y)));
  return before - sim.state.looks.decor.length;
}
