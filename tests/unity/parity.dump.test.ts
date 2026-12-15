// Unity taşıması: TypeScript simülasyonunun çıktısını JSON'a yazar; C# testleri (unity/dotnet/Tests) aynı girdiyle karşılaştırır.
// Yalnız CD_PARITY_OUT tanımlıyken çalışır (normal test koşusunda atlanır). Kullanım: CD_PARITY_OUT=/yol npx vitest run tests/unity
import { describe, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'fs';
import { generateWorld } from '../../src/sim/world';

const OUT = process.env.CD_PARITY_OUT;
const plain = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (_k, x) => (ArrayBuffer.isView(x) ? Array.from(x as unknown as ArrayLike<number>) : x)));

describe.skipIf(!OUT)('parity dump', () => {
  it('world', () => {
    mkdirSync(OUT!, { recursive: true });
    const cases: unknown[] = [];
    for (const seed of [20261008, 7, 42, 123456789]) for (const layout of [1, 2, 3, 4, 5, 6] as const) {
      const w = generateWorld(seed, layout);
      cases.push({ seed, layout, world: plain(w) });
    }
    writeFileSync(`${OUT}/world.json`, JSON.stringify(cases));
  });
});

// ---- adım adım simülasyon: aynı deterministik bot iki dilde de oynar (unity/dotnet/Tests/SimParityTests.cs ile aynı kurallar)
import { Sim } from '../../src/sim/sim';
import { acceptContract, assignVehicle, canAssign } from '../../src/sim/contracts';
import { buyVehicle, canBuyVehicle } from '../../src/sim/fleet';
import { checkPlacement, placeBuilding, type Rot } from '../../src/sim/city';
import { upgradeDepot, upgradeInfo } from '../../src/sim/build';
import { serialize, deserialize } from '../../src/sim/save';
import { BUILDS } from '../../src/config/city';
import { VEHICLE_TYPES, SIM_DT } from '../../src/config/balance';
import type { Contract } from '../../src/sim/types';

export function botLook(sim: Sim, st: { last: number; lastBuild: number }) {
  const s = sim.state;
  if (s.time - st.last < 5) return; st.last = s.time;
  const idle = s.vehicles.filter((v) => v.state === 'idle' && !v.lineId);
  const assign = (c: Contract) => { const v = idle.find((x) => canAssign(sim, c, x).ok); if (v && assignVehicle(sim, c.id, v.id).ok) idle.splice(idle.indexOf(v), 1); };
  for (const c of s.contracts.filter((c) => c.internal && c.status === 'accepted' && !c.vehicleId)) assign(c);
  for (const c of s.contracts.filter((c) => !c.internal && c.status === 'accepted' && !c.vehicleId)) assign(c);
  if (s.time - st.lastBuild >= 30) {
    st.lastBuild = s.time;
    const dep = sim.ownedDepots()[0];
    if (dep && idle.length === 0) for (const k of ['capacity', 'dock'] as const) { const u = upgradeInfo(sim, dep.id, k) as { ok?: boolean; cost?: number }; if (u.ok && s.cash > (u.cost ?? 0) + 6000) { upgradeDepot(sim, dep.id, k); break; } }
    if (!s.buildings.some((b) => b.construction) && s.cash > BUILDS.house.cost + 6000) {
      const n = sim.map.size; let done = false;
      for (let y = 1; y < n - 2 && !done; y++) for (let x = 1; x < n - 2 && !done; x++) for (const r of [0, 1, 2, 3] as Rot[]) { if (checkPlacement(sim, 'house', x, y, r).ok) { done = placeBuilding(sim, 'house', x, y, r).ok; break; } }
    }
  }
  for (const c of s.contracts.filter((c) => c.status === 'open' && !c.internal)) if (acceptContract(sim, c.id).ok) assign(c);
  const depot = sim.ownedDepots()[0];
  if (depot && idle.length === 0 && s.cash > 12000) for (const t of ['truck', 'medium', 'van'] as const) if (canBuyVehicle(sim, t, depot).ok && s.cash > VEHICLE_TYPES[t].price * 2.5) { buyVehicle(sim, t, depot.id); break; }
}

export const SIM_CASES: { name: string; seed: number; start: 'classic' | 'small' }[] = [
  { name: 'classic-20261008', seed: 20261008, start: 'classic' },
  { name: 'classic-7', seed: 7, start: 'classic' },
  { name: 'small-42', seed: 42, start: 'small' },
  { name: 'small-123456789', seed: 123456789, start: 'small' },
];
export const SIM_CHECK_EVERY = 240, SIM_TOTAL = 2160, SIM_AFTER_LOAD = 720;

describe.skipIf(!OUT)('parity dump: sim', () => {
  it('bot oynanışı + kayıt', () => {
    mkdirSync(OUT!, { recursive: true });
    const cases: unknown[] = [];
    for (const k of SIM_CASES) {
      let sim = k.start === 'classic' ? Sim.newGameClassic(k.seed) : Sim.newGame(k.seed);
      const st = { last: 0, lastBuild: 0 };
      const checkpoints: unknown[] = [plain(sim.state)];
      const run = (until: number) => { while (sim.state.time < until - 1e-9) { sim.step(SIM_DT); botLook(sim, st); if (sim.state.time >= checkpoints.length * SIM_CHECK_EVERY - 1e-9) checkpoints.push(plain(sim.state)); } };
      run(SIM_TOTAL);
      const save = serialize(sim, new Date(0));
      const loaded = deserialize(save);
      if (!loaded.ok) throw new Error('load ' + loaded.error);
      sim = loaded.sim;
      const afterLoad = plain(sim.state);
      run(SIM_TOTAL + SIM_AFTER_LOAD);
      cases.push({ ...k, checkpoints, save, afterLoad, repairs: loaded.repairs });
    }
    writeFileSync(`${OUT}/sim.json`, JSON.stringify(cases));
  }, 600_000);
});

// ---- 2. tur: botun dokunmadığı modüller. TS senaryosu her işlemi { adım, ad, argümanlar, sonuç } olarak kaydeder;
// C# aynı adımda aynı işlemleri oynatır (SimOpsParityTests.cs). Argümanlar TS'de durumdan seçilir, C#'ta aynen kullanılır.
import { lineDests, lineDefaults, createLine, setLineActive } from '../../src/sim/lines';
import { openAirLink, dispatchAir, configureAirRoute, stopAirRoute } from '../../src/sim/logistics';
import { openPort, stageToQuay, sail } from '../../src/sim/port';
import { plantField, fieldPlaceReason, removeField } from '../../src/sim/fields';
import { takeLoan, repayLoan, loanOptions } from '../../src/sim/loan';
import { refreshOrders, claimOrder } from '../../src/sim/orders';
import { markSeen, accrueOffline, claimOffline } from '../../src/sim/offline';
import { startVenture, claimVenture, buyResearch } from '../../src/sim/ventures';
import { tickWelcome } from '../../src/sim/residents';
import { restyle, removeObject, restoreObject } from '../../src/sim/cityEdits';
import { decorBlockReason } from '../../src/sim/looks';
import { startHouseUpgrade, upgradeReady } from '../../src/sim/upgrade';
import { buyParcel, parcelInfo, applyRoad, tileBlockReason, suggestPlacement, undoLast } from '../../src/sim/city';
import { foundingRoadExit } from '../../src/sim/founding';
import { DECOR_ITEMS } from '../../src/config/cosmetics';
import type { Point } from '../../src/sim/types';

type Op = { step: number; op: string; args: unknown[]; r: unknown };
const tb = (sim: Sim) => (x: number, y: number) => tileBlockReason(sim, x, y);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const OPS: Record<string, (sim: Sim, ...a: any[]) => unknown> = {
  set: (sim, path: (string | number)[], value: unknown) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let o: any = sim.state; for (const k of path.slice(0, -1)) o = o[k]; o[path[path.length - 1]] = value; return null;
  },
  placeBuilding: (sim, def, x, y, rot) => placeBuilding(sim, def, x, y, rot),
  applyRoad: (sim, a, b, kind) => applyRoad(sim, a, b, kind),
  undoLast: (sim) => undoLast(sim),
  buyParcel: (sim, id) => buyParcel(sim, id),
  buyVehicle: (sim, t, depotId) => buyVehicle(sim, t, depotId),
  createLine: (sim, d) => createLine(sim, d),
  setLineActive: (sim, id, on) => setLineActive(sim, id, on),
  openAirLink: (sim, id) => openAirLink(sim, id),
  dispatchAir: (sim, id, p) => dispatchAir(sim, id, p),
  configureAirRoute: (sim, r) => configureAirRoute(sim, r),
  stopAirRoute: (sim, id) => stopAirRoute(sim, id),
  openPort: (sim, id) => openPort(sim, id),
  stageToQuay: (sim, p) => stageToQuay(sim, p),
  sail: (sim) => sail(sim),
  plantField: (sim, crop, x, y) => plantField(sim, crop, x, y, tb(sim)),
  removeField: (sim, id) => removeField(sim, id),
  takeLoan: (sim, a) => takeLoan(sim, a),
  repayLoan: (sim, full) => repayLoan(sim, full),
  refreshOrders: (sim, d) => refreshOrders(sim, d),
  claimOrder: (sim, id) => claimOrder(sim, id),
  markSeen: (sim, t) => markSeen(sim, t),
  accrueOffline: (sim, t) => accrueOffline(sim, t),
  claimOffline: (sim) => claimOffline(sim),
  startVenture: (sim, p, pace) => startVenture(sim, p, pace),
  claimVenture: (sim) => claimVenture(sim),
  buyResearch: (sim, k) => buyResearch(sim, k),
  tickWelcome: (sim) => tickWelcome(sim),
  restyle: (sim, k) => restyle(sim, k),
  removeObject: (sim, k) => removeObject(sim, k),
  restoreObject: (sim, k) => restoreObject(sim, k),
  placeDecor: (sim, item, x, y, rot) => { // game/cosmetics.ts placeDecor (tüm ürünler sahipli varsayılır)
    const r = decorBlockReason(sim, item, x, y); if (r) return r;
    sim.state.looks.decor.push({ id: `d${sim.state.nextId++}`, item, x, y, rot: ((rot % 4) + 4) % 4 }); return null;
  },
  startHouseUpgrade: (sim, id) => startHouseUpgrade(sim, id),
  // CANLI-1 (3.37.0): haftalık tema çarpanı (kayda yazılmaz; oyun katmanı verir)
  weekBoost: (sim, product: string | null, mul: number) => { sim.weekBoost = product ? { product: product as never, mul } : null; return null; },
};
/** Sonuç özeti: iki dilde karşılaştırılabilir biçim. */
const norm = (r: unknown): unknown => r === undefined || r === null ? null : typeof r === 'object' ? ('ok' in (r as object) ? !!(r as { ok: boolean }).ok : 'obj') : r;

export const OPS_CASES: { name: string; seed: number; start: 'classic' | 'small' | 'founding' }[] = [
  { name: 'ops-classic-20261008', seed: 20261008, start: 'classic' },
  { name: 'ops-small-42', seed: 42, start: 'small' },
  { name: 'ops-founding-7', seed: 7, start: 'founding' },
  { name: 'ops-founding-99', seed: 99, start: 'founding' },
];

function opsScenario(k: typeof OPS_CASES[number]) {
  let sim = k.start === 'classic' ? Sim.newGameClassic(k.seed) : k.start === 'small' ? Sim.newGame(k.seed) : Sim.newGameFounding(k.seed);
  const ops: Op[] = []; let steps = 0;
  const call = (op: string, ...args: unknown[]) => { const r = OPS[op](sim, ...args); ops.push({ step: steps, op, args: plain(args) as unknown[], r: plain(norm(r)) }); return r; };
  const st = { last: 0, lastBuild: 0 };
  const checkpoints: unknown[] = [];
  // kuruluş: önerilen depo + çıkışa en kısa yol (port330.test.ts ile aynı)
  if (k.start === 'founding') {
    const p = suggestPlacement(sim, 'depot')!;
    call('placeBuilding', 'depot', p.x, p.y, p.rot);
    const a = sim.ownedDepots()[0].access, b = foundingRoadExit(sim)!, n = sim.map.size, key = (q: Point) => q.y * n + q.x;
    const prev = new Map<number, Point | null>([[key(a), null]]), q = [a];
    for (let h = 0; h < q.length && !prev.has(key(b)); h++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p2 = { x: q[h].x + dx, y: q[h].y + dy };
      if (prev.has(key(p2)) || (key(p2) !== key(b) && tileBlockReason(sim, p2.x, p2.y, true))) continue;
      prev.set(key(p2), q[h]); q.push(p2);
    }
    for (let p2: Point | null = b; p2; p2 = prev.get(key(p2)) ?? null) if (sim.map.tiles[key(p2)] !== 'road') call('applyRoad', p2, p2, 'local');
  }
  // fikstür (açıkça): para ve seviye; havacılık rütbesi hava rotası için
  call('set', ['cash'], 200000); call('set', ['progress', 'level'], 3); call('set', ['ventures', 'ranks', 'aviation'], 1);
  call('refreshOrders', '2026-12-07'); call('markSeen', 1_000_000);
  call('weekBoost', 'raw_food', 1.2);
  checkpoints.push(plain(sim.state));
  let lineId: string | null = null; const done = new Set<string>();
  const at = (t: number, id: string) => sim.state.time >= t && !done.has(id) && (done.add(id), true);
  const script = () => {
    const s = sim.state, dep = sim.ownedDepots()[0];
    if (!dep) return;
    if (at(5, 'air')) { call('openAirLink', dep.id); call('set', ['buildings', s.buildings.indexOf(dep), 'stock', 'raw_food'], 60); call('dispatchAir', dep.id, 'raw_food'); }
    if (at(10, 'route')) call('configureAirRoute', { depotId: dep.id, product: 'raw_food', reserve: 20, cashBuffer: 500 });
    if (at(15, 'field')) {
      let ok = false;
      for (let y = Math.max(1, dep.y - 12); y < dep.y + 12 && !ok; y++) for (let x = Math.max(1, dep.x - 12); x < dep.x + 12 && !ok; x++) if (!fieldPlaceReason(sim, 'wheat', x, y, tb(sim))) ok = (call('plantField', 'wheat', x, y) as { ok: boolean }).ok;
    }
    if (at(20, 'line')) {
      call('buyVehicle', 'van', dep.id);
      const v = s.vehicles[s.vehicles.length - 1];
      for (const p of ['processed_food', 'raw_food', 'goods'] as const) {
        const d = lineDests(sim, p)[0]; if (!d) continue;
        const draft = { ...lineDefaults(sim, d.id, p), vehicleId: v.id, backhaul: true };
        const r = call('createLine', draft) as { ok: boolean; id?: string };
        if (r.ok) { lineId = r.id ?? s.lines[s.lines.length - 1]?.id ?? null; break; }
      }
    }
    if (at(30, 'loan')) { const o = loanOptions(sim); if (o.length) call('takeLoan', o[0]); }
    if (at(40, 'venture')) call('startVenture', 'freight', 'standard');
    if (at(60, 'research')) call('buyResearch', 'routing');
    if (at(90, 'edits')) { call('restyle', 'd:3'); call('restyle', 'd:3'); call('removeObject', 'g:100'); call('removeObject', 'd:7'); call('restoreObject', 'g:100'); }
    if (at(100, 'decor')) {
      const item = DECOR_ITEMS[0].id; let ok = false;
      for (let y = Math.max(1, dep.y - 10); y < dep.y + 10 && !ok; y++) for (let x = Math.max(1, dep.x - 10); x < dep.x + 10 && !ok; x++) if (!decorBlockReason(sim, item, x, y)) ok = call('placeDecor', item, x, y, 1) === null;
    }
    if (at(120, 'upgrade')) for (const h of s.buildings.filter((b) => b.kind === 'house').slice(0, 3)) call('startHouseUpgrade', h.id);
    if (at(150, 'port')) call('openPort', dep.id);
    if (at(200, 'parcel')) { const p = sim.map.parcels.find((q) => !s.land.owned.includes(q.id) && parcelInfo(sim, q.id).can.ok); if (p) call('buyParcel', p.id); }
    if (at(210, 'undo')) call('undoLast');
    if (at(300, 'claims')) { call('repayLoan', false); for (const o of s.orders.list ?? []) call('claimOrder', o.id); call('accrueOffline', 1_000_000 + 3_600_000); call('claimOffline'); }
    if (at(500, 'theme2')) call('weekBoost', 'goods', 1.2);
    if (at(700, 'themeOff')) call('weekBoost', null, 1);
    if (at(900, 'lineOff') && lineId) call('setLineActive', lineId, false);
    if (at(1000, 'lineOn') && lineId) call('setLineActive', lineId, true);
    if (at(1100, 'stopRoute')) call('stopAirRoute', dep.id);
    if (at(760, 'day2')) { call('claimVenture'); call('refreshOrders', '2026-12-08'); call('set', ['buildings', s.buildings.indexOf(dep), 'stock', 'goods'], 40); }
    if (Math.floor(s.time / 120) !== Math.floor((s.time - SIM_DT) / 120)) {
      const h = s.buildings.find((b) => b.kind === 'house' && !b.upgrade && upgradeReady(b));
      if (h) { call('set', ['buildings', s.buildings.indexOf(dep), 'stock', 'materials'], 200); call('startHouseUpgrade', h.id); }
    }
    if (Math.floor(s.time / 30) !== Math.floor((s.time - SIM_DT) / 30)) {
      call('tickWelcome');
      if (s.port) { call('stageToQuay', 'goods'); call('sail'); }
    }
  };
  const run = (until: number) => {
    while (sim.state.time < until - 1e-9) {
      sim.step(SIM_DT); steps++; botLook(sim, st); script();
      if (sim.state.time >= checkpoints.length * SIM_CHECK_EVERY - 1e-9) checkpoints.push(plain(sim.state));
    }
  };
  run(SIM_TOTAL);
  const save = serialize(sim, new Date(0));
  const loaded = deserialize(save);
  if (!loaded.ok) throw new Error('load ' + loaded.error);
  sim = loaded.sim;
  const loadedState = plain(sim.state);
  run(SIM_TOTAL + SIM_AFTER_LOAD);
  const fields = (sim.state.fields ?? []).length;
  return { ...k, ops, checkpoints, save, loadedState, repairs: loaded.repairs, summary: { ops: ops.length, ok: ops.filter((o) => o.r === true).length, fields, lines: sim.state.lines.length, flights: sim.state.logistics?.completed, port: sim.state.port?.voyages ?? null, decor: sim.state.looks.decor.length } };
}

describe.skipIf(!OUT)('parity dump: ops', () => {
  it('modül işlemleri', () => {
    mkdirSync(OUT!, { recursive: true });
    const cases = OPS_CASES.map(opsScenario);
    for (const c of cases) console.log(c.name, JSON.stringify(c.summary));
    writeFileSync(`${OUT}/ops.json`, JSON.stringify(cases));
  }, 600_000);
});

// ---- 3. tur: eski kayıtlar (v1–v14) ve bozuk kayıtlar. tests/save.test.ts ile aynı geri çevirme kuralları.
import { checksum } from '../../src/sim/save';
import { CITY_OFFSET } from '../../src/config/balance';

function legacyFiles(seed: number) {
  const sim = Sim.newGameClassic(seed); const st = { last: 0, lastBuild: 0 };
  while (sim.state.time < 600) { sim.step(SIM_DT); botLook(sim, st); }
  const files: { name: string; json: string }[] = [];
  const wrap = (v: number, s: unknown, withSum = true) => { const j = JSON.stringify(s); return withSum ? `{"version":${v},"savedAt":"x","checksum":"${checksum(j)}","state":${j}}` : JSON.stringify({ version: v, savedAt: 'x', state: s }); };
  const cur = () => JSON.parse(JSON.stringify(sim.state));
  const v2 = () => {
    const s = cur(), O = CITY_OFFSET;
    s.buildings = s.buildings.filter((b: { kind: string }) => b.kind !== 'materials');
    for (const b of s.buildings) { b.x -= O; b.y -= O; b.access.x -= O; b.access.y -= O; delete b.stock.materials; delete b.reserved.materials; }
    for (const v of s.vehicles) { v.pos.x -= O; v.pos.y -= O; v.prevPos.x -= O; v.prevPos.y -= O; v.path = v.path.map((p: Point) => ({ x: p.x - O, y: p.y - O })); }
    delete s.land; delete s.roadEdits; delete s.buildTutorial; s.version = 2; return s;
  };
  files.push({ name: 'v2', json: wrap(2, v2()) });
  { const s = v2(); const names: Record<string, string> = { 'place.farm': 'Yeşilova Çiftliği', 'place.processor': 'Akdere Gıda İşleme', 'place.depotMain': 'Merkez Depo' };
    s.buildings = s.buildings.filter((b: { kind: string }) => b.kind !== 'hotel').map((b: { name: { k: string } }) => ({ ...b, name: names[b.name.k] ?? 'Depo 2' }));
    s.vehicles = s.vehicles.map((v: { num: number; type: string }) => { const { num, noRoute: _n, ...rest } = v as never as Record<string, unknown> & { num: number }; void num; return { ...rest, name: `${v.type} ${v.num}`, noRouteReason: null }; });
    s.contracts = s.contracts.map((c: Record<string, unknown>) => { const { kind: _k, early: _e, sponsorClaimed: _s, xpGained: _x, ...rest } = c; return rest; });
    delete s.progress; delete s.lastSummary; s.goals = { first_delivery: true, five_contracts: false }; s.version = 1;
    files.push({ name: 'v1', json: wrap(1, s, false) }); }
  for (const v of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
    const s = cur(); s.version = v;
    if (v <= 8) delete s.logistics; if (v <= 10) delete s.ventures; if (v <= 6) { delete s.looks; delete s.freePlay; }
    if (v <= 11) { delete s.offline; delete s.orders; delete s.loan; }
    if (v === 13) for (const c of s.contracts) delete c.parHours;
    files.push({ name: `v${v}`, json: wrap(v, s) });
  }
  { const s = cur(); s.version = 13; s.layout = 5; files.push({ name: 'v13-layout5', json: wrap(13, s) }); }
  const good = serialize(sim, new Date(0));
  files.push({ name: 'v15', json: good });
  files.push({ name: 'tampered', json: good.replace(/"cash":([0-9.]+)/, '"cash":999999') });
  files.push({ name: 'future', json: good.replace('"version":15', '"version":99') });
  files.push({ name: 'half', json: good.slice(0, 500) });
  { const s = cur(); s.cash = 'x'; files.push({ name: 'shape', json: wrap(15, s) }); }
  { const s = cur(); s.vehicles[0].path = []; files.push({ name: 'nopath', json: wrap(15, s) }); }
  { const s = cur(); s.contracts[0].delivered = 9999; s.contracts[0].paid = true; s.vehicles[0].cargo = -5; s.reputation = 400; s.buildings[0].stock.goods = -3; files.push({ name: 'repairs', json: wrap(15, s) }); }
  return files;
}

describe.skipIf(!OUT)('parity dump: saves', () => {
  it('eski ve bozuk kayıtlar', () => {
    const out: unknown[] = [];
    for (const seed of [20261008, 7]) for (const f of legacyFiles(seed)) {
      const r = deserialize(f.json);
      const row: Record<string, unknown> = { name: `${seed}-${f.name}`, json: f.json, ok: r.ok };
      if (!r.ok) row.error = r.error;
      else {
        row.migratedFrom = r.migratedFrom; row.repairs = r.repairs; row.loaded = plain(r.sim.state);
        const st = { last: r.sim.state.time, lastBuild: r.sim.state.time };
        const t0 = r.sim.state.time; while (r.sim.state.time < t0 + 360 - 1e-9) { r.sim.step(SIM_DT); botLook(r.sim, st); }
        row.after = plain(r.sim.state);
      }
      out.push(row);
    }
    writeFileSync(`${OUT}/saves.json`, JSON.stringify(out));
    console.log(out.map((r) => `${(r as { name: string }).name}:${(r as { ok: boolean }).ok ? 'ok' : (r as { error: string }).error}`).join(' '));
  }, 600_000);
});

// ---- 4. tur (web 3.37–3.38 → Unity): kart görünümü (net, süzgeç, toplu atama planı) ve haftalık tema/mola günü.
// Kayıt metni + beklenen sonuçlar yazılır; C# kaydı açıp aynı işlevleri çalıştırır (CardViewParityTests.cs).
import { contractNet, filterContracts, planBatchAssign, productsIn, vehicleGroup, NO_FILTER } from '../../src/game/cardView';
import { generateContract } from '../../src/sim/contracts';
import { weekOf, dailyStreakInfo, emptyRecords, recordResult } from '../../src/game/dailyRoute';
import { weekTheme, weekThemeDaysLeft } from '../../src/game/weekTheme';

describe.skipIf(!OUT)('parity dump: cardview + canli1', () => {
  it('kart görünümü ve takvim', () => {
    mkdirSync(OUT!, { recursive: true });
    const cases: unknown[] = [];
    for (const seed of [11, 7, 42]) {
      const sim = Sim.newGame(seed); sim.state.cash = 200000; sim.state.progress.level = 6;
      const st = { last: 0, lastBuild: 0 };
      while (sim.state.time < 300) sim.step(SIM_DT);
      for (let i = 0; i < 30; i++) generateContract(sim);
      const depot = sim.ownedDepots()[0];
      for (let i = 0; i < 3; i++) buyVehicle(sim, 'van', depot.id);
      for (const v of sim.state.vehicles) v.readyAt = undefined;
      const open = sim.state.contracts.filter((c) => c.status === 'open' && !c.internal);
      open.slice(0, 4).forEach((c) => acceptContract(sim, c.id));
      void st;
      const all = sim.state.contracts.filter((c) => !c.internal);
      const filters = [NO_FILTER, { ...NO_FILTER, dist: 'near' as const }, { ...NO_FILTER, dist: 'far' as const }, { ...NO_FILTER, profit: 'gain' as const }, ...productsIn(all).map((p) => ({ ...NO_FILTER, product: p }))];
      const ids = sim.state.vehicles.map((v) => v.id);
      cases.push({
        seed, save: serialize(sim, new Date(0)),
        nets: all.map((c) => ({ id: c.id, net: contractNet(sim, c) })),
        products: productsIn(all),
        filters: filters.map((f) => ({ f, ids: filterContracts(sim, all, f).map((c) => c.id) })),
        groups: sim.state.vehicles.map((v) => vehicleGroup(v)),
        planAll: planBatchAssign(sim, ids), planOne: planBatchAssign(sim, ids.slice(0, 1)),
      });
    }
    const days = ['2026-11-09', '2026-11-15', '2026-11-16', '2026-03-23', '2026-03-29', '2026-03-30', '2026-10-25', '2026-10-26', '2027-01-01', '2026-12-31', '2024-02-29', '1970-01-01'];
    const cal = days.map((k) => ({ k, week: weekOf(k), theme: weekTheme(k).id, left: weekThemeDaysLeft(k) }));
    const streaks: unknown[] = [];
    const sets = [['2026-11-09', '2026-11-10', '2026-11-12'], ['2026-11-09', '2026-11-11', '2026-11-13'], ['2026-11-13', '2026-11-15', '2026-11-16', '2026-11-18'], ['2026-11-09', '2026-11-10'], ['2026-03-27', '2026-03-28', '2026-03-30', '2026-03-31']];
    for (const played of sets) for (const today of ['2026-11-12', '2026-11-13', '2026-11-18', '2026-11-19', '2026-03-31', '2026-04-01']) {
      const r = emptyRecords(); for (const k of played) recordResult(r, k, 10);
      streaks.push({ played, today, info: dailyStreakInfo(r, today) });
    }
    writeFileSync(`${OUT}/cardview.json`, JSON.stringify({ cases, cal, streaks }));
  });
});
