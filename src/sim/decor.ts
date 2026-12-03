import type { Rng } from './rng';
import type { Block, DecorItem, DecorKind, TileType } from './types';

/**
 * Şehir dekoru (yalnızca görsel; oyun kurallarını etkilemez). Aynı seed aynı dekoru üretir.
 *
 * Bölge kimlikleri:
 * - Konut: bahçeli evler (kiremit), arduvaz çatılı evler, apartman mahallesi; arka bahçeler, çitler, havuzlar, küçük parklar
 * - Ticaret merkezi: tenteli dükkânlar, kafeler, birkaç simge kule, meydan ve çeşme, otopark
 * - Sanayi: beton avlular, hangarlar ve rampalar, konteyner yığınları, tanklar, paletler
 * - Doğa: ağaç kümeleri (yaprak/iğne/çalı), park yolları ve gölet, doğu kenarında kanal
 * Dekor yollara ve işletme binalarına taşmaz; binalar seçim için ayrıca tıklanır.
 */
export function generateDecor(
  rng: Rng,
  tiles: TileType[],
  occ: Uint8Array,
  blocks: Block[],
  n: number,
  rows: number[],
  cols: number[],
  layout: 1 | 2 | 3 | 4 | 5 | 6 = 1,
): DecorItem[] {
  const decor: DecorItem[] = [];
  /**
   * v2.0 düzeni (yalnızca yeni oyunlar): uzun tekrarlanan ev sıralarını kıran cep meydanları ve blok içine yürüyüş
   * bağlantıları, apartman bloklarında her zaman ortak meydan, sanayi ile konut arasında ağaç tamponu.
   * layout 1 dalı v1.x ile birebir aynı rastgele akışı kullanır (eski kayıtlar aynı dünyayı görür).
   */
  const v2 = layout >= 2;
  /** 3.12 düzeni: bulvar ağaçları, daha az park etmiş araba, şehir dışında kır dokusu (orman, tarla, çit) */
  const v3 = layout >= 3;
  /** 3.15 düzeni: bulvar ağaçları hücre ortasında durur (taç yola taşmaz). Rastgele akış aynı kalır. */
  const v4 = layout >= 4;
  /** v3'te park etmiş araba olasılığı azalır (kalabalık azalır, müşteri binaları öne çıkar) */
  const car = (p: number) => (v3 ? p * 0.4 : p);
  const blockOf = (x: number, y: number) => blocks.find((bb) => x >= bb.x0 && x <= bb.x1 && y >= bb.y0 && y <= bb.y1);
  const T = (x: number, y: number): TileType | 'out' => (x < 0 || y < 0 || x >= n || y >= n ? 'out' : tiles[y * n + x]);
  const free = (x: number, y: number) => T(x, y) === 'grass' && !occ[y * n + x];
  const freeRect = (x: number, y: number, w: number, h: number) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!free(xx, yy)) return false;
    return true;
  };
  const mark = (x: number, y: number, w = 1, h = 1) => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (xx >= 0 && yy >= 0 && xx < n && yy < n) occ[yy * n + xx] = 1;
  };
  const add = (kind: DecorKind, x: number, y: number, w: number, h: number, height: number, color: number, rot = 0, variant?: number, color2?: number) =>
    decor.push({ kind, x, y, w, h, height, color, rot, lod: 0, variant, color2 });
  /** Bitişik yolun yönü: nesnenin önü (+Z) yola baksın. Yol yoksa null. */
  const roadRot = (x: number, y: number): number | null => {
    if (T(x, y + 1) === 'road') return 0;
    if (T(x + 1, y) === 'road') return Math.PI / 2;
    if (T(x, y - 1) === 'road') return Math.PI;
    if (T(x - 1, y) === 'road') return -Math.PI / 2;
    return null;
  };
  const fwd = (rot: number) => ({ dx: Math.sin(rot), dy: Math.cos(rot) });

  const trees = (x: number, y: number, kind: 'round' | 'cone' | 'bush' | 'mix' = 'mix', autumn = 0) => {
    const v = kind === 'mix' ? rng.pick([0, 0, 1, 2]) : kind === 'round' ? 0 : kind === 'cone' ? 1 : 2;
    const greens = v === 1 ? [0x2f6b3a, 0x3a7a43, 0x2b5f35] : [0x4f8a3c, 0x5c9a45, 0x3f7a35, 0x6aa84f, 0x78b45a];
    const color = autumn && rng.chance(autumn) ? rng.pick([0xd08a2e, 0xc9622f, 0xe0b040]) : rng.pick(greens);
    const height = v === 2 ? rng.range(0.3, 0.45) : v === 1 ? rng.range(0.9, 1.5) : rng.range(0.6, 1.1);
    add('tree', x, y, 1, 1, height, color, rng.range(0, Math.PI), v);
  };

  // ---------------------------------------------------------------- konut
  const WALLS = {
    garden: [0xf3e3cc, 0xf1d9bf, 0xe9e2c8, 0xf6e9d6, 0xeed3c0, 0xdfe5cc],
    slate: [0xf4f2ec, 0xe3e8ea, 0xdfe7ef, 0xece6dc, 0xd7e1dc],
    apartments: [0xe8d9c4, 0xd9cfc0, 0xc9d3d6, 0xe4c9b4, 0xd0d8c4],
  };
  const ROOFS = {
    garden: [0xb4553b, 0xa84a35, 0xc0623f, 0x9a4a36, 0xc8714a],
    slate: [0x4f6f8f, 0x416f6b, 0x5b6f88, 0x7a4b3c, 0x48607a],
    apartments: [0xb3a68e, 0x7d9a6a],
  };

  // 3.12: ana bulvarlar (orta yatay ve dikey yol) iki yanında ağaç sırası — yol hiyerarşisi bir bakışta okunur
  if (v3) {
    const avenueRow = rows[2], avenueCol = cols[2];
    for (const b of blocks) {
      if (b.style === 'lots' || b.style === 'farm') continue;
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          const onAve = y === avenueRow - 1 || y === avenueRow + 1 || x === avenueCol - 1 || x === avenueCol + 1;
          // her ikinci hücre: ağaç–bina ritmi (cephe tamamen kaybolmaz)
          if (!onAve || !free(x, y) || (x + y) % 2) continue;
          const shift = v4 ? 0 : 0.3;
          const toward = y === avenueRow - 1 ? shift : y === avenueRow + 1 ? -shift : 0;
          const towardX = x === avenueCol - 1 ? shift : x === avenueCol + 1 ? -shift : 0;
          add('tree', x + 0.5 + towardX, y + 0.5 + toward, 1, 1, 0.95 + ((x * 31 + y * 17) % 5) * 0.06, [0x4f8a3c, 0x5c9a45, 0x3f7a35][(x + y) % 3], 0, 0);
          mark(x, y);
        }
    }
  }

  for (const b of blocks) {
    const style = b.style ?? 'lots';
    const dist = (x: number, y: number) => Math.min(x - b.x0, b.x1 - x, y - b.y0, b.y1 - y);
    const cx = (b.x0 + b.x1 + 1) / 2, cy = (b.y0 + b.y1 + 1) / 2;

    if (style === 'lots') {
      for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (!occ[y * n + x]) tiles[y * n + x] = 'lot';
      // köşelerde küçük parsel bayrakları
      for (const [fx, fy] of [[b.x0, b.y0], [b.x1, b.y1]] as const) add('flag', fx + 0.5, fy + 0.5, 0.1, 0.1, 0.45, 0xe2b33a);
      continue;
    }

    if (style === 'farm') {
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          if (!free(x, y)) continue;
          if (x + 1 <= b.x1 && y + 1 <= b.y1 && freeRect(x, y, 2, 2)) {
            add('field', x + 1, y + 1, 2, 2, 0.05, rng.pick([0x9fbf4a, 0xc9b25a, 0x7da343, 0xb7c464, 0xd6b85a]), (x + y) % 4 === 0 ? Math.PI / 2 : 0);
            mark(x, y, 2, 2);
          } else {
            add('hedge', x + 0.5, y + 0.5, 0.9, 0.25, 0.22, 0x3f7a35, rng.chance(0.5) ? 0 : Math.PI / 2);
            mark(x, y);
          }
        }
      continue;
    }

    if (style === 'park') {
      // çapraz yollar, gölet, banklar, karışık ağaçlar, oyun alanı
      const midX = Math.floor(cx), midY = Math.floor(cy);
      add('path', cx, midY + 0.5, b.x1 - b.x0 + 1, 0.42, 0.012, 0xd9cfb2);
      add('path', midX + 0.5, cy, 0.42, b.y1 - b.y0 + 1, 0.012, 0xd9cfb2);
      for (let x = b.x0; x <= b.x1; x++) mark(x, midY);
      for (let y = b.y0; y <= b.y1; y++) mark(midX, y);
      // gölet (sol üst çeyrek)
      const px = b.x0 + 1, py = b.y0 + 1;
      if (freeRect(px, py, 3, 2)) {
        add('water', px + 1.5, py + 1, 2.8, 1.8, 0.03, 0x3d8fbf);
        mark(px, py, 3, 2);
      }
      // oyun alanı (sağ alt)
      if (freeRect(midX + 2, midY + 2, 2, 2)) {
        add('plaza', midX + 3, midY + 3, 1.8, 1.8, 0.015, 0xd98c5a);
        add('fountain', midX + 3, midY + 3, 0.5, 0.5, 0.22, 0xe2b33a, 0, 1);
        mark(midX + 2, midY + 2, 2, 2);
      }
      for (const [bx, by, r] of [[midX + 0.5, midY - 1 + 0.5, Math.PI / 2], [midX - 1 + 0.5, midY + 0.5, 0], [midX + 1.5, midY + 0.5, Math.PI]] as const)
        add('bench', bx + (r === Math.PI / 2 ? 0.32 : 0), by, 0.36, 0.12, 0.1, 0x8a6a4a, r);
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          if (!free(x, y)) continue;
          if (rng.chance(0.62)) {
            trees(x + rng.range(0.25, 0.75), y + rng.range(0.25, 0.75), 'mix', 0.15);
            mark(x, y);
          }
        }
      continue;
    }

    if (style === 'garden' || style === 'slate') {
      const walls = WALLS[style], roofs = ROOFS[style];
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          if (!free(x, y)) continue;
          const d = dist(x, y);
          const rot = roadRot(x, y);
          const corner = (x === b.x0 || x === b.x1) && (y === b.y0 || y === b.y1);
          if (v2 && rot !== null && !corner && (x * 7 + y * 13) % 6 === 0) {
            // cep meydanı: taş döşeme, bank, lamba, ağaç; blok ortasındaki patikaya yürüyüş bağlantısı
            const f = fwd(rot);
            add('plaza', x + 0.5, y + 0.5, 0.98, 0.98, 0.014, style === 'garden' ? 0xe0d4ba : 0xd4d0c6);
            add('bench', x + 0.5 - f.dx * 0.28, y + 0.5 - f.dy * 0.28, 0.34, 0.12, 0.1, 0x8a6a4a, rot);
            trees(x + 0.5 + Math.cos(rot) * 0.3, y + 0.5 - Math.sin(rot) * 0.3, 'round');
            add('lamp', x + 0.5 - Math.cos(rot) * 0.34, y + 0.5 + Math.sin(rot) * 0.34, 0.06, 0.06, 0.5, 0x4a4f54, rot);
            const len = Math.max(0, Math.abs(f.dx) * Math.abs(cx - (x + 0.5)) + Math.abs(f.dy) * Math.abs(cy - (y + 0.5)) - 0.5);
            const vert = Math.abs(f.dy) > 0.5;
            if (len > 0.5) add('path', x + 0.5 - f.dx * (0.5 + len / 2), y + 0.5 - f.dy * (0.5 + len / 2), vert ? 0.28 : len, vert ? len : 0.28, 0.01, 0xd9cfb2);
            mark(x, y);
          } else if (rot !== null) {
            if (rng.chance(0.9)) {
              // ev, yoldan biraz geride (ön bahçe ve kaldırım görünür)
              const f = fwd(rot);
              const roof = style === 'garden' ? (rng.chance(0.7) ? 0 : 1) : rng.pick([0, 1, 1, 2]);
              const height = rng.range(0.5, 0.82) * (rng.chance(0.2) ? 1.35 : 1);
              add('house', x + 0.5 - f.dx * 0.07, y + 0.5 - f.dy * 0.07, 0.72, 0.62, height, rng.pick(walls), rot, roof, rng.pick(roofs));
              if (rng.chance(car(0.3))) {
                // garaj yolunda park etmiş araba
                const lx = Math.cos(rot) * 0.24, ly = -Math.sin(rot) * 0.24; // yana kaydır (garaj yolu)
                add('parked', x + 0.5 + f.dx * 0.34 + lx, y + 0.5 + f.dy * 0.34 + ly, 0.24, 0.13, 0.1, rng.pick([0xc0392b, 0x2e86c1, 0xf2f2f2, 0x2c3e50, 0x7f8c8d, 0xe2b33a]), rot + Math.PI / 2);
              }
            } else {
              trees(x + 0.5, y + 0.5, 'round');
            }
            mark(x, y);
          } else if (d === 1) {
            // arka bahçeler: çit, havuz, ağaç
            const r = rng.next();
            if (r < 0.12) add('pool', x + 0.5, y + 0.5, 0.55, 0.38, 0.03, 0x5ec4e6, rng.chance(0.5) ? 0 : Math.PI / 2);
            else if (r < 0.62) trees(x + rng.range(0.3, 0.7), y + rng.range(0.3, 0.7), style === 'slate' ? 'mix' : 'round', 0.08);
            else if (r < 0.75) trees(x + 0.5, y + 0.5, 'bush');
            // bahçe çiti: ön sıradaki evlerin arkasında, blok kenarına paralel kesintisiz hat
            const fc = style === 'garden' ? 0xf4f0e6 : 0xb08d68;
            if (x === b.x0 + 1) add('fence', x, y + 0.5, 0.04, 1, 0.12, fc);
            if (x === b.x1 - 1) add('fence', x + 1, y + 0.5, 0.04, 1, 0.12, fc);
            if (y === b.y0 + 1) add('fence', x + 0.5, y, 1, 0.04, 0.12, fc);
            if (y === b.y1 - 1) add('fence', x + 0.5, y + 1, 1, 0.04, 0.12, fc);
            mark(x, y);
          } else {
            // blok ortası: küçük mahalle parkı
            if (rng.chance(0.55)) trees(x + rng.range(0.25, 0.75), y + rng.range(0.25, 0.75), 'mix', 0.1);
            else if (rng.chance(0.12)) add('bench', x + 0.5, y + 0.5, 0.36, 0.12, 0.1, 0x8a6a4a, rng.chance(0.5) ? 0 : Math.PI / 2);
            mark(x, y);
          }
        }
      // blok ortasında patika
      add('path', cx, cy, 0.3, Math.max(1, b.y1 - b.y0 - 3), 0.01, 0xd9cfb2);
      continue;
    }

    if (style === 'apartments') {
      const walls = WALLS.apartments, roofs = ROOFS.apartments;
      let plazas = 0, playground = 0;
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          if (!free(x, y)) continue;
          const rot = roadRot(x, y);
          if (rot !== null) {
            const horiz = Math.abs(Math.sin(rot)) < 0.5; // yol üstte/altta → bina X boyunca uzar
            const w2 = horiz ? (x + 1 <= b.x1 && free(x + 1, y) && roadRot(x + 1, y) === rot) : (y + 1 <= b.y1 && free(x, y + 1) && roadRot(x, y + 1) === rot);
            const f = fwd(rot);
            const height = rng.range(1.3, 2.3);
            if (w2 && rng.chance(0.7)) {
              const ox = horiz ? 1 : 0.5, oy = horiz ? 0.5 : 1;
              add('apartment', x + ox - f.dx * 0.06, y + oy - f.dy * 0.06, horiz ? 1.82 : 0.78, horiz ? 0.78 : 1.82, height, rng.pick(walls), rot, rng.int(0, 2), rng.pick(roofs));
              mark(x, y, horiz ? 2 : 1, horiz ? 1 : 2);
            } else {
              add('apartment', x + 0.5 - f.dx * 0.06, y + 0.5 - f.dy * 0.06, 0.82, 0.78, height * 0.85, rng.pick(walls), rot, rng.int(0, 2), rng.pick(roofs));
              mark(x, y);
            }
          } else if (dist(x, y) >= 2 && freeRect(x, y, 2, 2) && x + 1 <= b.x1 - 1 && y + 1 <= b.y1 - 1 && (plazas + playground) < 2 && ((v2 && plazas === 0) || rng.chance(0.4))) {
            // site içi meydan (çeşmeli) veya oyun alanı — blok başına en fazla birer tane
            if (plazas === 0) {
              plazas++;
              add('plaza', x + 1, y + 1, 1.9, 1.9, 0.015, 0xcfc6b0);
              add('fountain', x + 1, y + 1, 0.45, 0.45, 0.2, 0xb9c7d2, 0, 0);
              add('bench', x + 0.4, y + 1, 0.34, 0.12, 0.1, 0x8a6a4a, Math.PI / 2);
            } else {
              playground++;
              add('plaza', x + 1, y + 1, 1.7, 1.7, 0.015, 0xd98c5a);
              add('fountain', x + 1, y + 1, 0.5, 0.5, 0.22, 0xe2b33a, 0, 1);
            }
            mark(x, y, 2, 2);
          } else {
            if (rng.chance(0.55)) trees(x + rng.range(0.3, 0.7), y + rng.range(0.3, 0.7), 'mix', 0.12);
            else if (rng.chance(car(0.35))) add('parked', x + 0.5, y + 0.5, 0.24, 0.13, 0.1, rng.pick([0xc0392b, 0x2e86c1, 0xf2f2f2, 0x2c3e50, 0x7f8c8d]), rng.chance(0.5) ? 0 : Math.PI / 2);
            mark(x, y);
          }
        }
      continue;
    }

    if (style === 'downtown') {
      let landmarks = 0, fountains = 0, parkings = 0;
      const AWN = [0xd94f3d, 0x2e8b6e, 0x2f6f9f, 0xe2b33a, 0x8e44ad, 0xe67e22];
      const STONE = [0xb9c7d2, 0xa9b8c4, 0xcfd6db, 0x9fb1bf, 0xd8cfc2, 0xc2b8a8, 0xc98b6b, 0xe3d3b0, 0xa7c4b5, 0xd6b5a0];
      // önce yüksek binalar (köşelerde, yola bakan 2x2)
      for (let y = b.y0; y <= b.y1 - 1; y++)
        for (let x = b.x0; x <= b.x1 - 1; x++) {
          if (!freeRect(x, y, 2, 2)) continue;
          const corner = (x === b.x0 || x === b.x1 - 1) && (y === b.y0 || y === b.y1 - 1);
          if (!corner || !rng.chance(0.75)) continue;
          const lm = landmarks < 1 && rng.chance(0.6);
          if (lm) landmarks++;
          const rot = roadRot(x, y) ?? roadRot(x + 1, y + 1) ?? 0;
          add('tower', x + 1, y + 1, 1.62, 1.62, lm ? rng.range(5.0, 6.2) : rng.range(2.2, 3.8), rng.pick(STONE), rot, lm ? rng.int(1, 2) : 0, lm ? 0x2a4d6e : [0x7d9a6a, 0xb3a68e, 0x5b7f9a][(x * 7 + y * 13) % 3]); // çatı rengi RNG akışını değiştirmez
          mark(x, y, 2, 2);
        }
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          if (!free(x, y)) continue;
          const rot = roadRot(x, y);
          if (rot !== null) {
            const f = fwd(rot);
            if (rng.chance(0.28)) {
              // kafe: alçak bina + kaldırımda şemsiyeler
              add('cafe', x + 0.5 - f.dx * 0.12, y + 0.5 - f.dy * 0.12, 0.8, 0.56, rng.range(0.5, 0.7), rng.pick([0xf1e4d0, 0xe8d3b8, 0xf4ece0]), rot, 0, rng.pick(AWN));
            } else {
              add('shop', x + 0.5 - f.dx * 0.06, y + 0.5 - f.dy * 0.06, 0.86, 0.74, rng.range(0.7, 1.35), rng.pick(STONE), rot, rng.int(0, 2), rng.pick(AWN));
            }
            mark(x, y);
          } else if (freeRect(x, y, 2, 2) && x + 1 <= b.x1 && y + 1 <= b.y1 && rng.chance(0.45)) {
            // iç bölgede orta yükseklikte ofis blokları (yoğun merkez)
            add('tower', x + 1, y + 1, 1.7, 1.7, rng.range(1.4, 2.6), rng.pick(STONE), 0, 0, rng.pick([0x7d9a6a, 0x5d7f5a, 0x9c6a52, 0x5b7f9a]));
            mark(x, y, 2, 2);
          } else if (freeRect(x, y, 2, 2) && x + 1 <= b.x1 && y + 1 <= b.y1 && (fountains < 1 || parkings < 1)) {
            // blok başına bir meydan (çeşmeli) ve bir otopark
            if (fountains < 1) {
              fountains++;
              add('plaza', x + 1, y + 1, 1.96, 1.96, 0.014, 0xd8d2c2);
              add('fountain', x + 1, y + 1, 0.55, 0.55, 0.24, 0xbfc9cf, 0, 0);
              add('bench', x + 0.35, y + 1, 0.34, 0.12, 0.1, 0x6e5a48, Math.PI / 2);
              add('bench', x + 1.65, y + 1, 0.34, 0.12, 0.1, 0x6e5a48, -Math.PI / 2);
            } else {
              parkings++;
              add('plaza', x + 1, y + 1, 1.96, 1.96, 0.014, 0x5a6066, 0, 1);
              for (let k = 0; k < 4; k++) if (rng.chance(car(0.75))) add('parked', x + 0.45 + (k % 2) * 1.1, y + 0.55 + Math.floor(k / 2) * 0.9, 0.26, 0.14, 0.1, rng.pick([0xc0392b, 0x2e86c1, 0xf2f2f2, 0x2c3e50, 0x7f8c8d, 0x16a085]), 0);
            }
            mark(x, y, 2, 2);
          } else {
            add('plaza', x + 0.5, y + 0.5, 0.98, 0.98, 0.012, 0xd8d2c2);
            if (rng.chance(0.4)) trees(x + 0.5, y + 0.5, 'round');
            mark(x, y);
          }
        }
      continue;
    }

    if (style === 'yards') {
      const CONT = [0x2f6f9f, 0xc0533a, 0x3f8a5a, 0xd9a43a, 0x7a4f8a, 0x8a9396];
      for (let y = b.y0; y <= b.y1; y++)
        for (let x = b.x0; x <= b.x1; x++) {
          if (!free(x, y)) continue;
          const rot = roadRot(x, y);
          if (v2 && rot !== null) {
            // konut/park bloğuna bakan sanayi kenarı: ağaç ve çit tamponu (bölgeler arası anlaşılır geçiş)
            const f = fwd(rot);
            const across = blockOf(Math.floor(x + 0.5 + f.dx * 2), Math.floor(y + 0.5 + f.dy * 2));
            if (across && (across.zone === 'residential' || across.style === 'park')) {
              trees(x + 0.5, y + 0.5, 'round');
              add('hedge', x + 0.5 + f.dx * 0.36, y + 0.5 + f.dy * 0.36, Math.abs(f.dy) > 0.5 ? 0.9 : 0.2, Math.abs(f.dy) > 0.5 ? 0.2 : 0.9, 0.2, 0x3f7a35, 0);
              mark(x, y);
              continue;
            }
          }
          if (freeRect(x, y, 2, 2) && x + 1 <= b.x1 && y + 1 <= b.y1 && rng.chance(rot !== null ? 0.55 : 0.3)) {
            const r2 = rot ?? roadRot(x + 1, y + 1) ?? 0;
            add('shed', x + 1, y + 1, 1.72, 1.5, rng.range(0.75, 1.25), rng.pick([0xd8dcdc, 0xc8ccc8, 0xe0ddd2, 0xc9c2b0]), r2, rng.int(0, 1), rng.pick([0x8b9397, 0x6f7b85, 0x9c5a44]));
            const f = fwd(r2);
            add('dock', x + 1 + f.dx * 0.86, y + 1 + f.dy * 0.86, 1.2, 0.2, 0.08, 0x4a4f54, r2);
            mark(x, y, 2, 2);
          } else if (rng.chance(0.42)) {
            // konteyner yığını (1-3 kat)
            const stack = rng.int(1, 3);
            for (let k = 0; k < stack; k++) add('container', x + 0.5, y + 0.5, 0.8, 0.32, 0.3, rng.pick(CONT), rng.chance(0.5) ? 0 : Math.PI / 2, k);
            mark(x, y);
          } else if (rng.chance(0.3)) {
            const c = rng.int(1, 3);
            for (let k = 0; k < c; k++) add('tank', x + 0.3 + (k % 2) * 0.4, y + 0.3 + Math.floor(k / 2) * 0.4, 0.32, 0.32, rng.range(0.5, 0.95), rng.pick([0xf0efe8, 0xd8dcdc, 0xb7c2c8]));
            mark(x, y);
          } else if (rng.chance(0.45)) {
            for (let k = 0; k < 3; k++) add('pallet', x + 0.25 + (k % 2) * 0.45, y + 0.3 + Math.floor(k / 2) * 0.4, 0.22, 0.22, rng.range(0.08, 0.2), rng.pick([0xd8c39a, 0xc9a66b, 0x9fb1bf]));
            mark(x, y);
          } else if (rot !== null && rng.chance(0.4)) {
            trees(x + 0.5, y + 0.5, 'round');
            mark(x, y);
          }
        }
      continue;
    }
  }

  // ---------------------------------------------------------------- doğa (şehir dışı): ağaç kümeleri ve açık çayırlar
  const cityMin = { x: cols[0], y: rows[0] }, cityMax = { x: cols[cols.length - 1], y: rows[rows.length - 1] };
  if (v3) countryside(rng, tiles, occ, n, cityMin, cityMax, add, mark, free, trees);
  else {
  const centers: { x: number; y: number; r: number; cone: boolean }[] = [];
  for (let i = 0; i < 9; i++) {
    const side = rng.int(0, 3);
    const along = rng.range(0, n);
    const depth = rng.range(0, 2.6);
    const p = side === 0 ? { x: along, y: depth } : side === 1 ? { x: along, y: n - 1 - depth } : side === 2 ? { x: depth, y: along } : { x: n - 1 - depth, y: along };
    centers.push({ ...p, r: rng.range(2.5, 5), cone: rng.chance(0.5) });
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const outside = x < cityMin.x || x > cityMax.x || y < cityMin.y || y > cityMax.y;
      if (!outside || !free(x, y)) continue;
      let p = 0.08;
      let cone = false;
      for (const c of centers) {
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < c.r) {
          p = Math.max(p, 0.85 - (d / c.r) * 0.5);
          cone = c.cone;
        }
      }
      if (rng.chance(p)) {
        trees(x + rng.range(0.3, 0.7), y + rng.range(0.3, 0.7), cone ? (rng.chance(0.75) ? 'cone' : 'round') : 'mix', 0.12);
        mark(x, y);
      }
    }
  }

  // ---------------------------------------------------------------- sokak lambaları (düz yol parçalarında, kaldırım kenarında)
  for (let y = cityMin.y; y <= cityMax.y; y++)
    for (let x = cityMin.x; x <= cityMax.x; x++) {
      if (T(x, y) !== 'road' || (x + y) % 3 !== 0) continue;
      const h = T(x - 1, y) === 'road' && T(x + 1, y) === 'road' && T(x, y - 1) !== 'road' && T(x, y + 1) !== 'road';
      const v = T(x, y - 1) === 'road' && T(x, y + 1) === 'road' && T(x - 1, y) !== 'road' && T(x + 1, y) !== 'road';
      if (!h && !v) continue;
      const s = (x * 7 + y * 3) % 2 ? 1 : -1;
      if (h) add('lamp', x + 0.5, y + 0.5 + s * 0.56, 0.06, 0.06, 0.55, 0x4a4f54, s > 0 ? Math.PI : 0);
      else add('lamp', x + 0.5 + s * 0.56, y + 0.5, 0.06, 0.06, 0.55, 0x4a4f54, s > 0 ? -Math.PI / 2 : Math.PI / 2);
    }

  for (const d of decor) d.lod = rng.next();
  return decor;
}

/** Konuma bağlı pürüzsüz gürültü (0–1): kır dokusunun orman/tarla bölgeleri. Aynı seed → aynı harita. */
function valueNoise(seed: number) {
  const h = (x: number, y: number) => {
    let t = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647)) | 0;
    t = Math.imul(t ^ (t >>> 13), 1274126177);
    return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
  };
  const sm = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number) => {
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
    const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
}

/**
 * 3.12 kır dokusu (yalnız görsel; tüm öğeler kaldırılabilir, satın alınan arazide inşaat engellenmez):
 * - orman kütleleri (iğne/yaprak karışık, kenarlara doğru seyrelir)
 * - şehre yakın tarım kuşağı: 4×3 hücrelik tarlalar, her tarla tek ürün rengi ve sıra yönü; tarla sınırlarında çit/ağaç
 * - geri kalan çayır: seyrek tek ağaç ve çalı
 * - yol kenarları (1 hücre) temiz kalır
 */
function countryside(
  rng: Rng, tiles: TileType[], occ: Uint8Array, n: number,
  cityMin: { x: number; y: number }, cityMax: { x: number; y: number },
  add: (kind: DecorKind, x: number, y: number, w: number, h: number, height: number, color: number, rot?: number, variant?: number, color2?: number) => void,
  mark: (x: number, y: number, w?: number, h?: number) => void,
  free: (x: number, y: number) => boolean,
  trees: (x: number, y: number, kind?: 'round' | 'cone' | 'bush' | 'mix', autumn?: number) => void,
) {
  const seed = rng.int(1, 1 << 30);
  const forest = valueNoise(seed), farm = valueNoise(seed ^ 0x9e37), conif = valueNoise(seed ^ 0x51f1);
  const CROPS = [0xd8c46a, 0x9fbf4a, 0x7da343, 0xc9a65a, 0xe3cf58, 0xa8835a, 0xb7c464];
  const nearRoad = (x: number, y: number) => {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < n && yy < n && tiles[yy * n + xx] === 'road') return true;
    }
    return false;
  };
  const fieldHash = (fx: number, fy: number) => (((fx * 73856093) ^ (fy * 19349663) ^ seed) >>> 0);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const outside = x < cityMin.x || x > cityMax.x || y < cityMin.y || y > cityMax.y;
      if (!outside || !free(x, y)) continue;
      const edge = Math.max(cityMin.x - x, x - cityMax.x, cityMin.y - y, y - cityMax.y); // şehirden uzaklık (hücre)
      const f = forest(x / 7, y / 7) + (edge > 7 ? 0.12 : 0) - (edge < 3 ? 0.2 : 0);
      if (nearRoad(x, y)) {
        if (rng.chance(0.06)) { trees(x + 0.5, y + 0.5, 'round'); mark(x, y); }
        continue;
      }
      if (f > 0.6) {
        // orman: içi sık, kenarı seyrek
        if (rng.chance(Math.min(0.92, 0.45 + (f - 0.6) * 3))) {
          trees(x + rng.range(0.25, 0.75), y + rng.range(0.25, 0.75), conif(x / 5, y / 5) > 0.55 ? (rng.chance(0.8) ? 'cone' : 'round') : 'mix', 0.1);
          mark(x, y);
        }
        continue;
      }
      if (edge <= 11 && farm(x / 9, y / 9) > 0.42) {
        // tarla parçası: 4×3 ızgara; sınır hücresinde ara sıra ağaç/çit
        const fx = Math.floor(x / 4), fy = Math.floor(y / 3), hsh = fieldHash(fx, fy);
        const bx = x % 4 === 3, by = y % 3 === 2;
        if ((bx || by) && hsh % 3 === 0 && rng.chance(0.55)) {
          if (rng.chance(0.4)) trees(x + 0.5, y + 0.5, 'round');
          else add('hedge', x + 0.5, y + 0.5, bx ? 0.25 : 0.95, bx ? 0.95 : 0.25, 0.2, 0x3f7a35);
          mark(x, y);
          continue;
        }
        add('crop', x + 0.5, y + 0.5, 1, 1, 0.04, CROPS[hsh % CROPS.length], (hsh >> 4) % 2 ? Math.PI / 2 : 0);
        mark(x, y);
        continue;
      }
      // çayır
      if (rng.chance(0.045)) { trees(x + rng.range(0.3, 0.7), y + rng.range(0.3, 0.7), rng.chance(0.3) ? 'bush' : 'mix', 0.12); mark(x, y); }
    }
}
