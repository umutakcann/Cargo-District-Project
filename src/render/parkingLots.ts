/**
 * 2.9: şehirdeki boş arsa blokları (style 'lots') için otopark yerleşimi — YALNIZCA GÖRSEL.
 * Hücreler oyunda inşa edilebilir arsa olarak kalır (sim/decor.ts 'lot' karoları değişmez); her öğe bulunduğu hücreye
 * kaydedilir ve oyuncu o hücreye yol/bina yapınca gizlenir (worldRenderer decorAt).
 *
 * Eski arsa süsleri (sarı/beyaz/pembe çiçek kareleri, gri/siyah taşlar, çayır öbekleri, kutu arabalar, ölçüm kazıkları)
 * hiçbir oyun sistemine bağlı değildi: yalnız worldRenderer'da rastgele üretiliyordu. Yerlerine bu yerleşim gelir.
 *
 * Her blok kendi boyutuna ve yol bağlantısına göre farklı bir düzen alır (aynı düzen kopyalanmaz):
 *  - 'full'   : bloğun tamamı otopark; uzun kenara paralel çift sıralı park adaları, ağaçlı ara adalar
 *  - 'half'   : yola bakan yarısı otopark, diğer yarısı ağaçlı cep parkı (yürüyüş yolu, bank)
 *  - 'twin'   : iki uçta iki küçük otopark, ortada yeşil bulvar
 * Ölçek: 1 hücre = 1 birim; sedan ≈0,42 birim (okunabilirlik için tıra göre biraz büyük). Park yeri 0,29 × 0,5; koridor 0,66.
 */
import type { CarModel } from './importedCars';

export interface Rect { x0: number; y0: number; x1: number; y1: number } // sürekli koordinat (hücre kenarları)
export interface LotBlock { x0: number; y0: number; x1: number; y1: number } // hücre indisleri (dahil)
export interface ParkingLayout {
  variant: 'full' | 'half' | 'twin';
  asphalt: Rect[];          // asfalt alanlar (sürekli koordinat)
  green: Rect[];            // çim/peyzaj alanları
  sidewalk: Rect[];         // kaldırım şeritleri
  stripes: { x: number; z: number; rot: number; len: number }[]; // park çizgileri (beyaz)
  crossings: { x: number; z: number; rot: number }[];           // yaya geçidi çizgileri (giriş koridorlarında)
  arrows: { x: number; z: number; rot: number }[];              // yön okları (koridorda)
  cars: { model: CarModel; x: number; z: number; rot: number; length: number }[];
  trees: { x: number; z: number; s: number }[];
  lamps: { x: number; z: number }[];
  benches: { x: number; z: number; rot: number }[];
  hedges: { x: number; z: number; w: number; d: number }[];
  paths: Rect[];             // parkta yürüyüş yolu
  entrances: { x: number; z: number; side: 'n' | 's' | 'w' | 'e' }[];
  /** yerleşimin kapladığı hücreler (gizleme kaydı ve zemin rengi için) */
  tiles: { x: number; y: number; kind: 'asphalt' | 'green' }[];
}

const BAY_W = 0.29, BAY_D = 0.5, AISLE = 0.66, EDGE = 0.22; // kaldırım + peyzaj bandı
// 3.11 otoparkta polis aracı yok; kullanıcının paketindeki sivil araçlar da park eder
const MODELS: CarModel[] = ['sedan', 'suv', 'hatchback', 'classic', 'minivan', 'muscle', 'pickup', 'sport'];

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/**
 * Tek blok için düzen. roads: bloğun dört kenarında yol hücresi sayısı (giriş yönü seçimi).
 * index: bloğun sırası (varyant çeşitlemesi), seed: harita tohumu.
 */
export function layoutParking(b: LotBlock, roads: { n: number; s: number; w: number; e: number }, index: number, seed: number): ParkingLayout {
  const r = rng((seed ^ (b.x0 * 73856093) ^ (b.y0 * 19349663) ^ 0x9a2c) >>> 0);
  const W = b.x1 - b.x0 + 1, H = b.y1 - b.y0 + 1;
  const variant: ParkingLayout['variant'] = (['full', 'half', 'twin'] as const)[index % 3];
  const out: ParkingLayout = { variant, asphalt: [], green: [], sidewalk: [], stripes: [], crossings: [], arrows: [], cars: [], trees: [], lamps: [], benches: [], hedges: [], paths: [], entrances: [], tiles: [] };
  const X0 = b.x0, Y0 = b.y0, X1 = b.x1 + 1, Y1 = b.y1 + 1;
  // kaldırım halkası (dört kenar); girişlerde asfalt kaldırımı keser (alçaltılmış kaldırım)
  const SW = 0.12;
  out.sidewalk.push({ x0: X0, y0: Y0, x1: X1, y1: Y0 + SW }, { x0: X0, y0: Y1 - SW, x1: X1, y1: Y1 }, { x0: X0, y0: Y0 + SW, x1: X0 + SW, y1: Y1 - SW }, { x0: X1 - SW, y0: Y0 + SW, x1: X1, y1: Y1 - SW });
  const inner: Rect = { x0: X0 + EDGE, y0: Y0 + EDGE, x1: X1 - EDGE, y1: Y1 - EDGE };
  // satırlar uzun kenara paralel (yatay = koridor X boyunca)
  const horizontal = W >= H;
  // otopark alanı(ları)
  const lots: Rect[] = [];
  if (variant === 'full') lots.push(inner);
  else if (variant === 'half') {
    // yola en çok bakan uzun kenar tarafı otopark (eşitse tohuma göre)
    const depth = 2 * (BAY_D * 2 + AISLE) + 0.2; // iki modül
    if (horizontal) {
      const north = roads.n > roads.s || (roads.n === roads.s && r() < 0.5);
      lots.push(north ? { ...inner, y1: inner.y0 + depth } : { ...inner, y0: inner.y1 - depth });
    } else {
      const west = roads.w > roads.e || (roads.w === roads.e && r() < 0.5);
      lots.push(west ? { ...inner, x1: inner.x0 + depth } : { ...inner, x0: inner.x1 - depth });
    }
  } else {
    const depth = (BAY_D * 2 + AISLE) + 0.15; // tek modül
    if (horizontal) lots.push({ ...inner, y1: inner.y0 + depth }, { ...inner, y0: inner.y1 - depth });
    else lots.push({ ...inner, x1: inner.x0 + depth }, { ...inner, x0: inner.x1 - depth });
  }
  const fill = 0.38 + r() * 0.27; // doluluk bloğa göre %38–65
  for (const L of lots) {
    out.asphalt.push(L);
    // modüller: [park yeri][koridor][park yeri], koridor uzun kenar boyunca
    const along = horizontal ? L.x1 - L.x0 : L.y1 - L.y0;
    const across = horizontal ? L.y1 - L.y0 : L.x1 - L.x0;
    const mod = BAY_D * 2 + AISLE;
    const k = Math.max(1, Math.floor((across + 0.05) / mod));
    const spare = across - k * mod;
    const start = (horizontal ? L.y0 : L.x0) + spare / 2;
    // bölmeler: kenarlarda giriş payı (koridorun yola açılması için 0,5 boş), her 7 park yerinde ağaçlı ada
    const lead = 0.42, slots = Math.floor((along - 2 * lead) / BAY_W);
    const aStart = (horizontal ? L.x0 : L.y0) + (along - slots * BAY_W) / 2;
    const isle = 7 + Math.floor(r() * 3);
    for (let m = 0; m < k; m++) {
      const c0 = start + m * mod; // modül başlangıcı (karşı eksende)
      const aisleMid = c0 + BAY_D + AISLE / 2;
      // koridorun iki ucu yola açılır: giriş + yaya geçidi + yön oku
      for (const end of [0, 1] as const) {
        const ax = end ? (horizontal ? L.x1 : L.y1) : (horizontal ? L.x0 : L.y0);
        const outer = end ? (horizontal ? X1 : Y1) : (horizontal ? X0 : Y0);
        // giriş şeridi peyzaj bandını ve kaldırımı keser
        const g: Rect = horizontal
          ? { x0: Math.min(ax, outer), x1: Math.max(ax, outer), y0: aisleMid - AISLE / 2, y1: aisleMid + AISLE / 2 }
          : { y0: Math.min(ax, outer), y1: Math.max(ax, outer), x0: aisleMid - AISLE / 2, x1: aisleMid + AISLE / 2 };
        out.asphalt.push(g);
        const side = horizontal ? (end ? 'e' : 'w') : (end ? 's' : 'n');
        const ex = horizontal ? (ax + outer) / 2 : aisleMid, ez = horizontal ? aisleMid : (ax + outer) / 2;
        out.entrances.push({ x: ex, z: ez, side });
        // yaya geçidi kaldırım hizasında
        const cw = end ? outer - SW / 2 : outer + SW / 2;
        for (let s = -2; s <= 2; s++) out.crossings.push(horizontal ? { x: cw, z: aisleMid + s * 0.11, rot: 0 } : { x: aisleMid + s * 0.11, z: cw, rot: Math.PI / 2 });
      }
      // tek yön akış okları (bir uçtan girip diğerinden çıkış)
      const dir = m % 2 ? Math.PI : 0;
      for (const f of [0.3, 0.7]) {
        const a = (horizontal ? L.x0 : L.y0) + along * f;
        out.arrows.push(horizontal ? { x: a, z: aisleMid, rot: dir } : { x: aisleMid, z: a, rot: dir - Math.PI / 2 });
      }
      // iki sıra park yeri
      for (const row of [0, 1] as const) {
        const rc = row === 0 ? c0 + BAY_D / 2 : c0 + BAY_D + AISLE + BAY_D / 2; // park yeri merkezi (karşı eksen)
        const toAisle = row === 0 ? 1 : -1; // koridora doğru yön (karşı eksende)
        for (let sIdx = 0; sIdx <= slots; sIdx++) {
          const a = aStart + sIdx * BAY_W;
          // çizgi
          out.stripes.push(horizontal ? { x: a, z: rc, rot: Math.PI / 2, len: BAY_D * 0.92 } : { x: rc, z: a, rot: 0, len: BAY_D * 0.92 });
          if (sIdx === slots) break;
          const ac = a + BAY_W / 2;
          const isIsle = (sIdx + 1) % isle === 0 && sIdx > 0 && sIdx < slots - 1;
          if (isIsle) {
            // ağaçlı ada (park yeri yerine) + iki sırada bir aydınlatma
            const tx = horizontal ? ac : rc, tz = horizontal ? rc : ac;
            out.green.push(horizontal ? { x0: a + 0.02, x1: a + BAY_W - 0.02, y0: rc - BAY_D / 2 + 0.03, y1: rc + BAY_D / 2 - 0.03 } : { y0: a + 0.02, y1: a + BAY_W - 0.02, x0: rc - BAY_D / 2 + 0.03, x1: rc + BAY_D / 2 - 0.03 });
            out.trees.push({ x: tx, z: tz, s: 0.34 + r() * 0.1 });
            if (row === 0) out.lamps.push(horizontal ? { x: tx, z: rc + BAY_D / 2 - 0.05 } : { x: rc + BAY_D / 2 - 0.05, z: tz });
            continue;
          }
          if (r() > fill) continue;
          const model = MODELS[Math.floor(r() * MODELS.length)];
          // çoğu araç burnu koridora bakacak biçimde geri park eder; bir kısmı ileri park
          const nose = r() < 0.65 ? toAisle : -toAisle;
          const jitter = (r() - 0.5) * 0.03, jr = (r() - 0.5) * 0.06;
          const len = 0.42;
          if (horizontal) out.cars.push({ model, x: ac + jitter, z: rc, rot: (nose > 0 ? -Math.PI / 2 : Math.PI / 2) + jr, length: len });
          else out.cars.push({ model, x: rc, z: ac + jitter, rot: (nose > 0 ? Math.PI : 0) + jr, length: len });
        }
      }
    }
  }
  // otopark dışında kalan iç alan: yeşil (cep parkı / bulvar)
  const greenRest: Rect[] = [];
  if (variant !== 'full') {
    if (horizontal) {
      const ys = lots.map((l) => [l.y0, l.y1]).flat().sort((a, b) => a - b);
      const edges = [inner.y0, ...ys, inner.y1];
      for (let i = 0; i + 1 < edges.length; i++) {
        const a = edges[i], c = edges[i + 1];
        if (c - a > 0.2 && !lots.some((l) => l.y0 <= a + 1e-6 && l.y1 >= c - 1e-6)) greenRest.push({ ...inner, y0: a + 0.06, y1: c - 0.06 });
      }
    } else {
      const xs = lots.map((l) => [l.x0, l.x1]).flat().sort((a, b) => a - b);
      const edges = [inner.x0, ...xs, inner.x1];
      for (let i = 0; i + 1 < edges.length; i++) {
        const a = edges[i], c = edges[i + 1];
        if (c - a > 0.2 && !lots.some((l) => l.x0 <= a + 1e-6 && l.x1 >= c - 1e-6)) greenRest.push({ ...inner, x0: a + 0.06, x1: c - 0.06 });
      }
    }
  }
  for (const g of greenRest) {
    out.green.push(g);
    // yürüyüş yolu: parkın ortasından uzun eksen boyunca + iki uçta kaldırıma bağlantı
    const midA = horizontal ? (g.y0 + g.y1) / 2 : (g.x0 + g.x1) / 2;
    const p: Rect = horizontal ? { x0: g.x0 - EDGE, x1: g.x1 + EDGE, y0: midA - 0.09, y1: midA + 0.09 } : { y0: g.y0 - EDGE, y1: g.y1 + EDGE, x0: midA - 0.09, x1: midA + 0.09 };
    out.paths.push(p);
    const along = horizontal ? g.x1 - g.x0 : g.y1 - g.y0, depth = horizontal ? g.y1 - g.y0 : g.x1 - g.x0;
    // ağaç kümeleri yolun iki yanında, aralıklar tohumla değişir
    for (let t = 0.5; t < along - 0.3; t += 0.9 + r() * 0.6) for (const side of [-1, 1]) {
      if (depth < 0.9) continue;
      const off = side * (0.28 + r() * Math.max(0, depth / 2 - 0.55));
      const a = (horizontal ? g.x0 : g.y0) + t, c = midA + off;
      out.trees.push(horizontal ? { x: a, z: c, s: 0.32 + r() * 0.18 } : { x: c, z: a, s: 0.32 + r() * 0.18 });
    }
    // banklar yol kenarında
    for (let t = 1.2; t < along - 0.6; t += 2.4) {
      const a = (horizontal ? g.x0 : g.y0) + t;
      out.benches.push(horizontal ? { x: a, z: midA - 0.17, rot: 0 } : { x: midA - 0.17, z: a, rot: Math.PI / 2 });
    }
  }
  // otopark çevresinde alçak çit (peyzaj bandında, girişler hariç), aydınlatma köşelerde
  for (const L of lots) {
    for (const [x, z] of [[L.x0, L.y0], [L.x1, L.y0], [L.x0, L.y1], [L.x1, L.y1]] as const) out.lamps.push({ x: x + (x === L.x0 ? -0.1 : 0.1), z: z + (z === L.y0 ? -0.1 : 0.1) });
  }
  // peyzaj bandı (kaldırım ile otopark arası) yeşil
  out.green.push({ x0: X0 + SW, y0: Y0 + SW, x1: X1 - SW, y1: Y0 + EDGE }, { x0: X0 + SW, y0: Y1 - EDGE, x1: X1 - SW, y1: Y1 - SW }, { x0: X0 + SW, y0: Y0 + EDGE, x1: X0 + EDGE, y1: Y1 - EDGE }, { x0: X1 - EDGE, y0: Y0 + EDGE, x1: X1 - SW, y1: Y1 - EDGE });
  for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) {
    const cx = x + 0.5, cy = y + 0.5;
    const inLot = out.asphalt.some((a) => cx >= a.x0 && cx <= a.x1 && cy >= a.y0 && cy <= a.y1);
    out.tiles.push({ x, y, kind: inLot ? 'asphalt' : 'green' });
  }
  return out;
}

/** Bir dikdörtgeni hücre sınırlarında parçalara böler (her parça tek hücreye kaydedilir → oyuncu inşa edince gizlenir). */
export function splitByTiles(r: Rect): { x: number; y: number; rect: Rect }[] {
  const out: { x: number; y: number; rect: Rect }[] = [];
  for (let ty = Math.floor(r.y0); ty < Math.ceil(r.y1); ty++) for (let tx = Math.floor(r.x0); tx < Math.ceil(r.x1); tx++) {
    const rect = { x0: Math.max(r.x0, tx), y0: Math.max(r.y0, ty), x1: Math.min(r.x1, tx + 1), y1: Math.min(r.y1, ty + 1) };
    if (rect.x1 - rect.x0 > 1e-4 && rect.y1 - rect.y0 > 1e-4) out.push({ x: tx, y: ty, rect });
  }
  return out;
}
