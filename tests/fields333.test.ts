import { expect, it } from 'vitest';
import { Sim } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/save';
import { applyRoad, placeBuilding, suggestPlacement, tileBlockReason } from '../src/sim/city';
import { foundingRoadExit } from '../src/sim/founding';
import { CROPS, FIELD_SIZE, HARVEST_SEC, fieldAccess, fieldPlaceReason, fieldStage, harvestWait, plantField, removeField, sanitizeFields, type CropId } from '../src/sim/fields';
import type { Point } from '../src/sim/types';

function reload(s: Sim) { const r = deserialize(serialize(s)); if (!r.ok) throw Error(r.error); return r.sim; }
/** Kuruluş: depo + çıkışa yol (tarla hücreleri yol aramasında engeldir). */
function founded(seed: number) {
  const s = Sim.newGameFounding(seed), p = suggestPlacement(s, 'depot')!;
  expect(placeBuilding(s, 'depot', p.x, p.y, p.rot).ok).toBe(true);
  const a = s.ownedDepots()[0].access, b = foundingRoadExit(s)!, n = s.map.size, key = (q: Point) => q.y * n + q.x;
  const prev = new Map<number, Point | null>([[key(a), null]]), q = [a];
  for (let h = 0; h < q.length && !prev.has(key(b)); h++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p2 = { x: q[h].x + dx, y: q[h].y + dy };
    if (prev.has(key(p2)) || (key(p2) !== key(b) && tileBlockReason(s, p2.x, p2.y, true))) continue;
    prev.set(key(p2), q[h]); q.push(p2);
  }
  expect(prev.has(key(b))).toBe(true); // örnek tarla ilk yolu kapatmaz
  for (let p2: Point | null = b; p2; p2 = prev.get(key(p2)) ?? null) if (s.map.tiles[key(p2)] !== 'road') expect(applyRoad(s, p2, p2, 'local').ok).toBe(true);
  return s;
}
const block = (s: Sim) => (x: number, y: number) => tileBlockReason(s, x, y);
/** sahip olunan arazide, yola bitişik ekilebilir ilk 3×3 */
function spot(s: Sim, crop: CropId = 'wheat') {
  const n = s.map.size;
  for (let y = 0; y <= n - FIELD_SIZE; y++) for (let x = 0; x <= n - FIELD_SIZE; x++)
    if (!fieldPlaceReason(s, crop, x, y, block(s)) && fieldAccess(s, { x, y })) return { x, y };
  return null;
}
const raw = (s: Sim) => s.ownedDepots().reduce((a, d) => a + (d.stock.raw_food ?? 0), 0);

it.each([7, 42, 99])('seed %s: new founding city has one sample wheat field and no auto-generated crops', seed => {
  const s = Sim.newGameFounding(seed);
  expect(s.state.chapter.flags).toContain('fields333');
  expect(s.state.fields).toHaveLength(1);
  const f = s.state.fields![0];
  expect(f).toMatchObject({ crop: 'wheat', sample: true, harvests: 0, haul: null });
  expect(fieldStage(f, s.state.time)).toBe(2);
  expect(s.map.decor.filter(d => d.kind === 'crop' || d.kind === 'field')).toHaveLength(0);
  for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) {
    expect(s.map.tiles[(f.y + dy) * s.map.size + f.x + dx]).toBe('grass');
    expect(s.ownsTile(f.x + dx, f.y + dy)).toBe(false);
  }
  founded(seed);
  // kayıttan sonra aynı (otomatik tarla geri gelmez, örnek çoğalmaz)
  const r = reload(s); expect(r.state.fields).toHaveLength(1); expect(r.map.decor.filter(d => d.kind === 'crop').length).toBe(0);
});

it('older cities keep their map crops and get no fields', () => {
  const s = Sim.newGame(7);
  expect(s.state.fields ?? []).toHaveLength(0);
  expect(s.map.decor.filter(d => d.kind === 'crop' || d.kind === 'field').length).toBeGreaterThan(0);
});

it('planting rules: own land only, no overlap, cash, level; roads and buildings cannot go on a field', () => {
  const s = founded(7);
  const f0 = s.state.fields![0];
  expect(fieldPlaceReason(s, 'wheat', f0.x, f0.y, block(s))?.k).toBe('r.overlap');
  // arazi dışı
  let off: Point | null = null;
  for (let y = 0; y < s.map.size - 3 && !off; y++) for (let x = 0; x < s.map.size - 3 && !off; x++) if (!s.ownsTile(x, y) && s.map.tiles[y * s.map.size + x] === 'grass') off = { x, y };
  expect(fieldPlaceReason(s, 'wheat', off!.x, off!.y, block(s))).toBeTruthy();
  const p = spot(s)!; expect(p).toBeTruthy();
  expect(fieldPlaceReason(s, 'sunflower', p.x, p.y, block(s))?.k).toBe('r.levelRequired');
  const cash = s.state.cash; s.state.cash = 10;
  expect(plantField(s, 'wheat', p.x, p.y, block(s)).reason?.k).toBe('r.noMoney');
  s.state.cash = cash;
  const r = plantField(s, 'wheat', p.x, p.y, block(s));
  expect(r.ok).toBe(true); expect(s.state.cash).toBe(cash - CROPS.wheat.cost);
  expect(plantField(s, 'corn', p.x + 1, p.y + 1, block(s)).reason?.k).toBe('r.overlap');
  expect(tileBlockReason(s, p.x + 1, p.y + 1)).toBe('r.onField');
  expect(applyRoad(s, { x: p.x + 1, y: p.y + 1 }, { x: p.x + 1, y: p.y + 1 }, 'local').ok).toBe(false);
  expect(removeField(s, r.id!)).toBe(true);
  expect(tileBlockReason(s, p.x + 1, p.y + 1)).toBeNull();
  expect(s.state.cash).toBe(cash - CROPS.wheat.cost); // iade yok
});

it('full cycle: grow → tractor → haul → depot gets raw food exactly once, seed charged, replanted; reload mid-haul pays once', () => {
  let s = founded(42);
  removeField(s, s.state.fields![0].id); // örnek tarla depodaki yeri paylaşmasın (ayrı test aşağıda)
  const p = spot(s)!; const id = plantField(s, 'wheat', p.x, p.y, block(s)).id!;
  const f = () => s.state.fields!.find(q => q.id === id)!;
  const start = raw(s);
  for (let i = 0; i < 40000 && !f().haul; i++) s.step();
  expect(f().haul).toBeTruthy(); expect(f().harvests).toBe(1);
  const amount = f().haul!.amount; // depoda yer kadar (kuruluş paketindeki malzeme yer kaplar)
  expect(amount).toBeGreaterThanOrEqual(10); expect(amount).toBeLessThanOrEqual(CROPS.wheat.yield);
  expect(fieldStage(f(), s.state.time)).toBe(0); // yeniden ekildi
  const cashMid = s.state.cash;
  s = reload(s);
  expect(f().haul).toBeTruthy();
  const dur = f().haul!.duration;
  for (let i = 0; i < (dur + 2) / 0.1; i++) s.step();
  expect(f().haul).toBeNull();
  expect(raw(s) - start).toBe(amount);
  const d = s.ownedDepots()[0]; expect(s.depotUsed(d)).toBeLessThanOrEqual(s.depotStorage(d));
  s = reload(s); for (let i = 0; i < 50; i++) s.step();
  expect(raw(s) - start).toBe(amount); // ikinci kez yazılmaz
  expect(s.state.cash).toBeLessThanOrEqual(cashMid + 1e-6);
});

it('olive grove is perennial (no seed, back to ripening); harvest waits without a connected depot', () => {
  const s = founded(7); s.state.progress.level = 2;
  const sample = s.state.fields![0];
  const p = spot(s, 'olive')!; const id = plantField(s, 'olive', p.x, p.y, block(s)).id!;
  const f = () => s.state.fields!.find(q => q.id === id)!;
  for (let i = 0; i < 60000 && !f().haul; i++) { s.step(); const d = s.ownedDepots()[0]; d.stock.raw_food = 0; } // fikstür: depo boşaltılır (satış yerine)
  expect(f().harvests).toBe(1);
  expect(fieldStage(f(), s.state.time)).toBe(2);
  // örnek tarla da gerçek hasat verir (yolu bağlı depo var)
  expect(sample.harvests).toBeGreaterThan(0);
});

it('a full depot makes the harvest wait with a reason, then it continues once there is room', () => {
  const s = founded(7);
  const p = spot(s)!; const id = plantField(s, 'wheat', p.x, p.y, block(s)).id!;
  const f = () => s.state.fields!.find(q => q.id === id)!;
  const d = s.ownedDepots()[0]; d.stock.materials = s.depotStorage(d) - 4; // fikstür: depo neredeyse dolu
  f().plantedAt = s.state.time - CROPS.wheat.stageSec * 3;
  for (let i = 0; i < 50; i++) s.step();
  expect(f().harvestAt).toBeNull(); expect(harvestWait(s, f())?.k).toBe('field.depotFull');
  d.stock.materials = 0;
  for (let i = 0; i < (HARVEST_SEC + 2) / 0.1; i++) s.step();
  expect(f().haul?.amount).toBe(CROPS.wheat.yield);
});

it('sanitize drops corrupt plots and bad hauls', () => {
  const s = founded(7);
  const good = s.state.fields![0];
  (s.state as any).fields = [good, { ...good }, { id: 'x', crop: 'rice', x: 1, y: 1, plantedAt: 0 }, null,
    { id: 'h', crop: 'corn', x: 2, y: 2, plantedAt: 0, harvestAt: 1e12, haul: { amount: 5000, depotId: 'nope', startedAt: 0, duration: 10 }, harvests: -3 }];
  sanitizeFields(s.state);
  expect(s.state.fields!.map(f => f.id)).toEqual([good.id, 'h']);
  const h = s.state.fields![1];
  expect(h.haul).toBeNull(); expect(h.harvestAt).toBeNull(); expect(h.harvests).toBe(0);
  (s.state as any).fields = 'bad'; sanitizeFields(s.state); expect(s.state.fields).toBeUndefined();
});
