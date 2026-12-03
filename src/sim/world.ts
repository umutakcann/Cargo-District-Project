import { BUSINESS_DEFS, CITY_OFFSET, MAP_SIZE, type BusinessDef } from '../config/balance';
import { LAND } from '../config/city';
import { Rng } from './rng';
import { msg, type Block, type Building, type DecorItem, type MapData, type Msg, type Parcel, type Point, type TileType, type Zone } from './types';
import { generateDecor } from './decor';

const ZONES: Zone[][] = [
  ['industrial', 'industrial', 'commercial', 'commercial'],
  ['industrial', 'lots', 'commercial', 'commercial'],
  ['lots', 'residential', 'residential', 'lots'],
  ['residential', 'residential', 'residential', 'green'],
];

interface Placement {
  kind: BusinessDef['kind'];
  bi: number;
  bj: number;
  side: 'top' | 'bottom';
  name: Msg;
  owned?: boolean;
}

/** Aynı seed her zaman aynı haritayı ve aynı başlangıç işletmelerini üretir. */
export function generateWorld(seed: number, layout: 1 | 2 | 3 | 4 | 5 | 6 = 1): { map: MapData; buildings: Building[] } {
  const rng = new Rng(seed);
  const n = MAP_SIZE;
  const tiles: TileType[] = new Array(n * n).fill('grass');
  const occ = new Uint8Array(n * n); // dekor/bina doluluğu

  // Şehir 48×48'lik yerel düzende üretilir ve haritada CITY_OFFSET kadar kaydırılır; çevresi satın alınabilir arazidir.
  const O = CITY_OFFSET;
  const rows = [3, 13 + rng.int(0, 1), 24 + rng.int(-1, 1), 34 + rng.int(0, 1), 44].map((v) => v + O);
  const cols = [3, 13 + rng.int(0, 1), 23 + rng.int(-1, 1), 33 + rng.int(0, 1), 44].map((v) => v + O);
  for (const y of rows) for (let x = cols[0]; x <= cols[4]; x++) tiles[y * n + x] = 'road';
  for (const x of cols) for (let y = rows[0]; y <= rows[4]; y++) tiles[y * n + x] = 'road';
  // kenarlara uzanan bağlantı yolları (görsel olarak şehir dışına açılan yollar)
  for (let x = 0; x < cols[0]; x++) tiles[rows[2] * n + x] = 'road';
  for (let x = cols[4] + 1; x < n; x++) tiles[rows[1] * n + x] = 'road';
  for (let y = rows[4] + 1; y < n; y++) tiles[y * n + cols[2]] = 'road';

  const blocks: Block[] = [];
  const blockAt = (bi: number, bj: number): Block => blocks[bj * 4 + bi];
  for (let bj = 0; bj < 4; bj++)
    for (let bi = 0; bi < 4; bi++)
      blocks.push({ x0: cols[bi] + 1, y0: rows[bj] + 1, x1: cols[bi + 1] - 1, y1: rows[bj + 1] - 1, zone: ZONES[bj][bi] });

  const marketBlocks: [number, number][] = [[1, 3], [2, 3], [0, 3]];
  const m2 = marketBlocks[rng.int(0, 1)];
  const placements: Placement[] = [
    { kind: 'farm', bi: 0, bj: 0, side: 'top', name: msg('place.farm') },
    { kind: 'processor', bi: 1, bj: 0, side: 'bottom', name: msg('place.processor') },
    { kind: 'factory', bi: 0, bj: 1, side: 'bottom', name: msg('place.factory') },
    { kind: 'mall', bi: 2, bj: 1, side: 'top', name: msg('place.mall') },
    { kind: 'market', bi: 3, bj: 1, side: 'bottom', name: msg('place.market1') },
    { kind: 'market', bi: m2[0], bj: m2[1], side: 'top', name: msg('place.market2') },
    { kind: 'hotel', bi: 2, bj: 0, side: 'bottom', name: msg('place.hotel') },
    { kind: 'depot', bi: 1, bj: 2, side: 'top', name: msg('place.depotMain'), owned: true },
    // v3: yapı malzemesi tesisi (inşaat malzemesinin dış tedarikçisi; ilk inşaat kilitlenmez)
    { kind: 'materials', bi: 0, bj: 1, side: 'top', name: msg('place.materials') },
  ];

  const buildings: Building[] = [];
  let id = 1;
  for (const p of placements) {
    const def = BUSINESS_DEFS[p.kind];
    const b = blockAt(p.bi, p.bj);
    const x = b.x0 + Math.min(1, b.x1 - b.x0 + 1 - def.w);
    const y = p.side === 'top' ? b.y0 : b.y1 - def.h + 1;
    const access: Point = { x: x + Math.floor(def.w / 2), y: p.side === 'top' ? b.y0 - 1 : b.y1 + 1 };
    for (let yy = y; yy < y + def.h; yy++) for (let xx = x; xx < x + def.w; xx++) occ[yy * n + xx] = 1;
    buildings.push(createBuilding(`b${id++}`, p.kind, p.name, x, y, access, !!p.owned));
  }

  // başlangıç stokları
  for (const b of buildings) {
    if (b.kind === 'farm') b.stock.raw_food = 80;
    if (b.kind === 'processor') { b.stock.processed_food = 60; b.stock.raw_food = 30; }
    if (b.kind === 'factory') b.stock.goods = 70;
    if (b.kind === 'market') b.stock.processed_food = 20;
    if (b.kind === 'mall') b.stock.goods = 40;
    if (b.kind === 'hotel') b.stock.processed_food = 30;
    if (b.kind === 'materials') b.stock.materials = 50;
  }

  // mahalle karakterleri (aynı bölge türü içinde farklı görünüm)
  const resStyles: Block['style'][] = ['garden', 'slate', 'apartments'];
  let ri = rng.int(0, 2);
  for (const b of blocks) {
    if (b.zone === 'residential') b.style = resStyles[ri++ % 3];
    else if (b.zone === 'commercial') b.style = 'downtown';
    else if (b.zone === 'industrial') b.style = 'yards';
    else if (b.zone === 'green') b.style = 'park';
    else b.style = 'lots';
  }
  blockAt(0, 0).style = 'farm';
  // 3.16 (layout 5): boş arsa/otopark dokusu yok; açık bloklar çimen kalır
  if (layout >= 5) for (const b of blocks) if (b.style === 'lots' || b.style === 'yards' || b.style === 'downtown') b.style = 'park';

  // şehrin doğusunda kanal (yol üstünde köprü kalır)
  const canalX = cols[4] + 2;
  for (let y = 0; y < n; y++) if (tiles[y * n + canalX] !== 'road') tiles[y * n + canalX] = 'water';
  // 3.12 (layout 3): nehir cetvel gibi değil, doğuya doğru kıvrılır. Köprü satırı ve Nehir Mahallesi çevresinde düz kalır;
  // harita kenarlarında kayma 0 (harita dışı uzantı aynı sütundan devam eder). Kıvrım ayrı rastgele akışla: ana akış değişmez.
  if (layout >= 3) riverMeander(tiles, n, canalX, rows[1], seed);

  const decor = generateDecor(rng, tiles, occ, blocks, n, rows, cols, layout);
  // 3.16 (layout 5): sıfırdan başlayan şehir — kule, apartman, dükkan, depo, otopark vb. yapay süsler yok; yalnızca doğa (ağaç, tarla, su, çit)
  if (layout >= 5) {
    const keep = new Set(['tree', 'field', 'crop', 'water', 'hedge', 'path']);
    for (let i = decor.length - 1; i >= 0; i--) if (!keep.has(decor[i].kind)) decor.splice(i, 1);
  }

  // 3.12: kıvrımın batı kıyısında kalan "doğu" hücreleri sazlık/bataklıktır (kalıcı engel). Böylece Nehir Mahallesi'ne
  // köprüsüz ulaşılamaz; bölüm 2 hedefleri ve parsel kilitleri eskisi gibi çalışır.
  if (layout >= 3) {
    const eX = canalX + 1;
    for (let y = 0; y < n; y++) {
      let rx = -1;
      for (let x = canalX; x <= canalX + 3; x++) if (tiles[y * n + x] === 'water') { rx = x; break; }
      for (let x = eX; x < rx; x++) {
        if (tiles[y * n + x] !== 'grass') continue;
        for (let i = decor.length - 1; i >= 0; i--) if (Math.floor(decor[i].x) === x && Math.floor(decor[i].y) === y) decor.splice(i, 1);
        decor.push({ kind: 'water', x: x + 0.5, y: y + 0.5, w: 0.92, h: 0.92, height: 0.03, color: 0x4a8f7a, rot: 0, lod: 0, variant: 1 });
        occ[y * n + x] = 1;
      }
    }
  }
  // v4: doğu bağlantı yolunun nehir geçişi köprü projesidir (başlangıçta geçilemez). Yukarıdaki rastgele sıra değişmez.
  const bridge = { x: canalX, y: rows[1], access: { x: canalX - 1, y: rows[1] } };
  tiles[bridge.y * n + bridge.x] = 'water';
  // Nehir Mahallesi (köprüyle açılır): ayrı rastgele akışla müşteri binaları ve evler
  const er = new Rng((seed ^ 0xe457) >>> 0);
  const eastX = canalX + 1;
  const ey = rows[1];
  const eastPlacements: { kind: BusinessDef['kind']; x: number; w: number; name: Msg }[] = [
    { kind: 'market', x: eastX + 4, w: 2, name: msg('place.eastMarket') },
    { kind: 'hotel', x: eastX + 8, w: 3, name: msg('place.eastHotel') },
  ];
  const eastBuildings: Building[] = [];
  eastPlacements.forEach((p, i) => {
    const def = BUSINESS_DEFS[p.kind];
    const b = createBuilding(`be${i + 1}`, p.kind, p.name, p.x, ey + 1, { x: p.x + Math.floor(def.w / 2), y: ey }, false);
    b.district = 'east';
    b.stock[def.consumes ?? 'processed_food'] = 10;
    eastBuildings.push(b);
    for (let yy = ey + 1; yy < ey + 1 + def.h; yy++) for (let xx = p.x; xx < p.x + def.w; xx++) occ[yy * n + xx] = 1;
  });
  // v1.7: Nehir Meydanı alanı (Bölüm 2 ödülü): köprünün doğu ucunda, yolun güneyinde 2×2
  const plaza = createBuilding('bpl1', 'plaza', msg('place.plaza'), eastX + 1, ey + 1, { x: eastX + 2, y: ey }, false);
  plaza.district = 'east';
  plaza.open = false;
  for (let i = decor.length - 1; i >= 0; i--) {
    const d = decor[i];
    if (d.x > plaza.x - 0.5 && d.x < plaza.x + 2.5 && d.y > plaza.y - 0.5 && d.y < plaza.y + 2.5) decor.splice(i, 1);
  }
  for (let yy = plaza.y; yy < plaza.y + 2; yy++) for (let xx = plaza.x; xx < plaza.x + 2; xx++) occ[yy * n + xx] = 1;
  eastBuildings.push(plaza);
  const walls = [0xf1e2c8, 0xe9d3b0, 0xdfe6ea, 0xf3d9c4];
  const roofs = [0xb4553b, 0x8f4a3a, 0x5d6b78];
  for (let x = eastX + 1; x < n - 1; x += 2) {
    const y = ey - 1;
    if (tiles[y * n + x] !== 'grass' || occ[y * n + x]) continue;
    decor.push({ kind: 'house', x: x + 0.5, y: y + 0.5, w: 0.72, h: 0.62, height: 0.5 + er.next() * 0.25, color: er.pick(walls), rot: 0, lod: 0, variant: er.int(0, 2), color2: er.pick(roofs) });
    occ[y * n + x] = 1;
  }
  // 3.16 (layout 5): sıfırdan başlayan şehirde yalnızca gerekli yollar kalır — ana depodan ilk açık işletmelere ve
  // harita kenarı bağlantılarına giden en kısa yollar. Gerisi boş arazidir; oyuncu kendi yolunu yapar.
  if (layout >= 5) {
    const open = new Set(['farm', 'processor', 'market', 'materials', 'depot']);
    const starts = buildings.filter((b) => open.has(b.kind)).map((b) => b.access);
    starts.push({ x: cols[4], y: rows[1] }, { x: cols[2], y: rows[4] }, { x: cols[0], y: rows[2] });
    const root = buildings.find((b) => b.kind === 'depot' && b.owned)!.access;
    const prev = new Int32Array(n * n).fill(-2);
    const q: number[] = [root.y * n + root.x];
    prev[q[0]] = -1;
    for (let h = 0; h < q.length; h++) {
      const c = q[h], cx = c % n, cy = (c - cx) / n;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= n || ny >= n) continue;
        const ni = ny * n + nx;
        if (prev[ni] !== -2 || tiles[ni] !== 'road') continue;
        prev[ni] = c; q.push(ni);
      }
    }
    const keepRoad = new Uint8Array(n * n);
    for (const s of starts) { let c = s.y * n + s.x; while (c >= 0 && prev[c] !== -2) { keepRoad[c] = 1; c = prev[c]; } }
    for (let y = rows[0]; y <= rows[4]; y++) for (let x = cols[0]; x <= cols[4]; x++) if (tiles[y * n + x] === 'road' && !keepRoad[y * n + x]) tiles[y * n + x] = 'grass';
  }
  const city = { x0: O, y0: O, x1: O + 47, y1: O + 47 };
  const { parcels, parcelOf } = makeParcels(n, city, rows, tiles, blocks, layout === 6);
  // Layout 6: the player's starting plot is undeveloped. Regional supplier roads stay outside it.
  // A separate layout prevents a 3.18 save from silently losing its existing roads.
  if (layout === 6) {
    const start = parcels.find(p => p.starter);
    if (start) for (let y = start.y0; y <= start.y1; y++) for (let x = start.x0; x <= start.x1; x++)
      if (tiles[y * n + x] === 'road') tiles[y * n + x] = 'grass';
  }
  const roadKind = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) if (tiles[i] === 'road') roadKind[i] = 1;
  const baseRoad = roadKind.slice();
  const blocked = blockedTiles(decor, n);

  for (const p of parcels) if (p.x0 >= eastX && !p.corner) p.unlockLevel = 1; // doğu parselleri köprüyle açılır (bkz. parcelInfo)
  const bridgeB = createBuilding('bbr1', 'bridge', msg('place.bridge'), bridge.x, bridge.y, { ...bridge.access }, false);
  return { map: { seed, size: n, tiles, decor, blocks, roadKind, baseRoad, baseTiles: tiles.slice(), roadsVersion: 0, blocked, parcels, parcelOf, city, bridge, eastX, layout }, buildings: [...buildings, ...eastBuildings, bridgeB] };
}

/** Nehir kıvrımı: her satırda kanal sütunundan 0–3 hücre doğuya kayar; kayma değişen satırda iki hücre de su olur (kesintisiz). */
function riverMeander(tiles: TileType[], n: number, canalX: number, bridgeY: number, seed: number) {
  const r = new Rng((seed ^ 0x51ae) >>> 0);
  const ph = r.range(0, Math.PI * 2), k = r.pick([2, 3]);
  const off = (y: number) => {
    if (Math.abs(y - bridgeY) <= 4) return 0;
    const edge = Math.min(1, y / 6, (n - 1 - y) / 6); // kenarlara doğru sönümlenir
    const band = Math.min(1, (Math.abs(y - bridgeY) - 4) / 5); // köprü çevresine yumuşak geçiş
    const s = 1.5 * (1 + Math.sin(ph + (y / (n - 1)) * Math.PI * k)) * edge * band;
    return Math.max(0, Math.min(3, Math.round(s)));
  };
  for (let y = 0; y < n; y++) {
    const a = off(y), b = y + 1 < n ? off(y + 1) : a;
    for (let x = canalX; x <= canalX + 3; x++) {
      const i = y * n + x;
      if (tiles[i] === 'road') continue;
      const wet = x === canalX + a || (x > canalX + Math.min(a, b) - 1 && x <= canalX + Math.max(a, b) && x >= canalX + Math.min(a, b));
      tiles[i] = wet ? 'water' : 'grass';
    }
    // geniş kıvrım dirseğinde nehir iki hücreye açılır (doğal görünüm)
    if (a === 3 && tiles[y * n + canalX + 2] !== 'road') tiles[y * n + canalX + 2] = 'water';
  }
}

/** Kalıcı dekor (ev, dükkân, hangar, tarla…) altındaki hücreler. Ağaç, çit, bank gibi küçük dekor kaldırılabilir. */
const CLEARABLE = new Set<DecorItem['kind']>(['tree', 'fence', 'hedge', 'bench', 'lamp', 'parked', 'flag', 'path', 'crop']);
function blockedTiles(decor: DecorItem[], n: number) {
  const out = new Uint8Array(n * n);
  for (const d of decor) {
    if (CLEARABLE.has(d.kind)) continue;
    const x0 = Math.floor(d.x - d.w / 2 + 0.05), x1 = Math.floor(d.x + d.w / 2 - 0.05);
    const y0 = Math.floor(d.y - d.h / 2 + 0.05), y1 = Math.floor(d.y + d.h / 2 - 0.05);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (x >= 0 && y >= 0 && x < n && y < n) out[y * n + x] = 1;
  }
  return out;
}

/**
 * Arazi parselleri: harita 12×12'lik ızgaraya bölünür; şehir merkezi dışındaki halka parselleri satın alınabilir.
 * Başlangıç parseli, ana depoya en yakın batı yolunu içeren parseldir (yol bağlantısı hazır).
 */
function makeParcels(n: number, city: MapData['city'], rows: number[], tiles: TileType[], blocks: Block[], includeCity = false) {
  const S = LAND.parcelSize;
  const G = Math.ceil(n / S);
  const parcelOf = new Int16Array(n * n).fill(-1);
  const parcels: Parcel[] = [];
  const starterGy = Math.floor(rows[2] / S);
  const indBlocks = blocks.filter((b) => b.zone === 'industrial' || b.style === 'farm');
  for (let gy = 0; gy < G; gy++)
    for (let gx = 0; gx < G; gx++) {
      const x0 = gx * S, y0 = gy * S, x1 = Math.min(n - 1, x0 + S - 1), y1 = Math.min(n - 1, y0 + S - 1);
      const inCity = x0 >= city.x0 && x1 <= city.x1 && y0 >= city.y0 && y1 <= city.y1;
      if (inCity && !includeCity) continue;
      const id = gy * G + gx;
      const corner = (gx === 0 || gx === G - 1) && (gy === 0 || gy === G - 1);
      let water = false;
      for (let y = y0; y <= y1 && !water; y++) for (let x = Math.max(0, x0 - 2); x <= Math.min(n - 1, x1 + 2) && !water; x++) if (tiles[y * n + x] === 'water') water = true;
      const near = (b: Block) => b.x0 <= x1 + S / 2 && b.x1 >= x0 - S / 2 && b.y0 <= y1 + S / 2 && b.y1 >= y0 - S / 2;
      const starter = gx === 0 && gy === starterGy;
      parcels.push({
        id, x0, y0, x1, y1, gx, gy, corner, starter,
        unlockLevel: starter ? 1 : gx === G - 1 || corner ? 3 : 2,
        coastal: water || gx === G - 1,
        industrial: indBlocks.some(near),
        airport: gy === G - 1 && !corner && x1 - x0 >= S - 1,
      });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) parcelOf[y * n + x] = id;
    }
  // başlangıç parseline komşu olanlar seviye 1'de açılabilir
  const st = parcels.find((p) => p.starter);
  if (st) for (const p of parcels) if (!p.starter && Math.abs(p.gx - st.gx) + Math.abs(p.gy - st.gy) === 1) p.unlockLevel = 1;
  return { parcels, parcelOf };
}

/** Kayıttaki yol düzenlemelerini haritaya uygular (yükleme ve her düzenlemeden sonra). */
export function applyRoadEdits(map: MapData, edits: { i: number; k: 0 | 1 | 2 }[]) {
  for (const e of edits) {
    if (e.i < 0 || e.i >= map.tiles.length) continue;
    if (e.k === 0) {
      const base = map.baseTiles[e.i];
      if (map.tiles[e.i] === 'road') map.tiles[e.i] = base === 'road' ? 'grass' : base;
      map.roadKind[e.i] = 0;
    } else {
      map.tiles[e.i] = 'road';
      map.roadKind[e.i] = e.k;
    }
  }
  if (edits.length) map.roadsVersion++;
}

export function createBuilding(id: string, kind: BusinessDef['kind'], name: Msg, x: number, y: number, access: Point, owned: boolean): Building {
  const def = BUSINESS_DEFS[kind];
  return {
    id, kind, name, x, y, w: def.w, h: def.h, access, owned,
    stock: {}, reserved: {}, incoming: 0, capacityLevel: 0, dockLevel: 0, dockUsers: [], dockQueue: [],
  };
}
