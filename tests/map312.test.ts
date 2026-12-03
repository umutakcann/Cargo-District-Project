import { describe, expect, it } from 'vitest';
import { generateWorld } from '../src/sim/world';
import { Sim, newGameState } from '../src/sim/sim';
import { deserialize, serialize } from '../src/sim/save';
import { DEFAULT_SEED } from '../src/config/balance';

/** 3.12 harita düzeni 3: kıvrımlı nehir, kır dokusu, bulvar ağaçları. Eski kayıtlar kendi düzeniyle açılır. */
describe('3.12 harita düzeni 3', () => {
  it('yeni oyun düzen 4 ile başlar (3.15); aynı seed aynı haritayı üretir', () => {
    const sim = Sim.newGame();
    expect(sim.state.layout).toBe(5); // 3.16: yeni oyun düzeni 5 (3.15: 4); düzen 3 kayıtları aşağıda korunur
    const a = generateWorld(DEFAULT_SEED, 3).map, b = generateWorld(DEFAULT_SEED, 3).map;
    expect(a.tiles.join()).toBe(b.tiles.join());
    expect(a.decor.length).toBe(b.decor.length);
  });

  it('yollar ve müşteri binaları düzen 2 ile aynı yerde (görevler, testler, rehber konumları bozulmaz)', () => {
    for (const seed of [DEFAULT_SEED, 7, 12345]) {
      const w2 = generateWorld(seed, 2), w3 = generateWorld(seed, 3);
      const n = w2.map.size;
      for (let i = 0; i < n * n; i++) expect(w3.map.tiles[i] === 'road').toBe(w2.map.tiles[i] === 'road');
      expect(w3.buildings.map((b) => `${b.id}@${b.x},${b.y}`)).toEqual(w2.buildings.map((b) => `${b.id}@${b.x},${b.y}`));
    }
  });

  it('nehir kıvrılır ama kesintisizdir; köprü hücresi su, köprü satırı düz', () => {
    for (const seed of [DEFAULT_SEED, 7, 99, 12345]) {
      const { map } = generateWorld(seed, 3);
      const n = map.size, cx = map.bridge.x;
      const xs: number[] = [];
      for (let y = 0; y < n; y++) {
        const row: number[] = [];
        for (let x = cx; x <= cx + 3; x++) if (map.tiles[y * n + x] === 'water') row.push(x);
        if (y === map.bridge.y) { expect(map.tiles[y * n + cx]).toBe('water'); continue; }
        expect(row.length).toBeGreaterThan(0); // her satırda su var (yol satırları hariç değil: köprü dışında yol yok)
        xs.push(row[0]);
        if (y > 0 && xs.length > 1) {
          // komşu satırlar en az bir sütunda temas eder (çapraz kopukluk yok)
          const prev: number[] = [];
          for (let x = cx; x <= cx + 3; x++) if (map.tiles[(y - 1) * n + x] === 'water') prev.push(x);
          expect(row.some((x) => prev.includes(x))).toBe(true);
        }
      }
      expect(new Set(xs).size).toBeGreaterThan(1); // gerçekten kıvrılıyor
      expect(map.tiles[0 * n + cx]).toBe('water'); // harita kenarında kanal sütununda (harita dışı uzantı ile hizalı)
      expect(map.tiles[(n - 1) * n + cx]).toBe('water');
      for (let y = map.bridge.y - 4; y <= map.bridge.y + 4; y++) expect(map.tiles[y * n + cx]).toBe('water');
    }
  });

  it('Nehir Mahallesi köprüsüz erişilemez: şehirden yürüyen dolgu doğu hücrelerine ulaşmaz (kıyı bataklığı engel)', () => {
    for (const seed of [DEFAULT_SEED, 7, 99, 12345]) {
      const { map, buildings } = generateWorld(seed, 3);
      const n = map.size;
      const depot = buildings.find((b) => b.kind === 'depot')!;
      const seen = new Uint8Array(n * n);
      const q = [depot.access.y * n + depot.access.x];
      seen[q[0]] = 1;
      const bridgeI = map.bridge.y * n + map.bridge.x;
      while (q.length) {
        const i = q.pop()!;
        const x = i % n, y = (i - x) / n;
        expect(x >= map.eastX, `seed ${seed}: köprüsüz doğu hücresi ${x},${y}`).toBe(false);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
          const j = yy * n + xx;
          if (seen[j] || j === bridgeI || map.tiles[j] === 'water' || map.blocked[j]) continue;
          seen[j] = 1;
          q.push(j);
        }
      }
    }
  });

  it('kır tarlaları ve ağaçlar inşaatı engellemez (kaldırılabilir dekor)', () => {
    const { map } = generateWorld(DEFAULT_SEED, 3);
    const n = map.size;
    const crops = map.decor.filter((d) => d.kind === 'crop');
    expect(crops.length).toBeGreaterThan(200);
    for (const c of crops) expect(map.blocked[Math.floor(c.y) * n + Math.floor(c.x)]).toBe(0);
    // şehir dışında orman kütlesi var (eski düzende seyrek ağaç)
    const out = (d: { x: number; y: number }) => d.x < map.city.x0 || d.x > map.city.x1 + 1 || d.y < map.city.y0 || d.y > map.city.y1 + 1;
    const t2 = generateWorld(DEFAULT_SEED, 2).map.decor.filter((d) => d.kind === 'tree' && out(d)).length;
    const t3 = map.decor.filter((d) => d.kind === 'tree' && out(d)).length;
    expect(t3).toBeGreaterThan(t2 * 2);
  });

  it('daha az kalabalık: park etmiş araba sayısı düzen 2nin yarısından az', () => {
    const c = (L: 2 | 3) => generateWorld(DEFAULT_SEED, L).map.decor.filter((d) => d.kind === 'parked').length;
    expect(c(3)).toBeLessThan(c(2) / 2);
  });

  it('kayıt: düzen 4 kaydı düzen 4, düzen 3 kaydı düzen 3 olarak açılır; düzen 2 kaydı kendi haritasını korur', () => {
    const sim = Sim.newGame();
    const r3 = deserialize(serialize(sim));
    if (!r3.ok) throw new Error(String(r3.error));
    expect(r3.sim.state.layout).toBe(5);
    expect(r3.sim.map.decor.length).toBe(sim.map.decor.length);
    const old = newGameState(DEFAULT_SEED, 2);
    const r2 = deserialize(serialize(new Sim(old.state, old.map)));
    if (!r2.ok) throw new Error(String(r2.error));
    expect(r2.sim.state.layout).toBe(2);
    expect(r2.sim.map.decor.some((d) => d.kind === 'crop')).toBe(false);
  });

  it('3.15 düzen 4: harita ve nesne sayısı düzen 3 ile aynı; yalnız bulvar ağaçları hücre ortasında', () => {
    const a = generateWorld(DEFAULT_SEED, 3).map, b = generateWorld(DEFAULT_SEED, 4).map;
    expect(b.tiles.join()).toBe(a.tiles.join());
    expect(b.decor.length).toBe(a.decor.length);
    const moved = b.decor.filter((d, i) => d.kind === 'tree' && (d.x !== a.decor[i].x || d.y !== a.decor[i].y));
    expect(moved.length).toBeGreaterThan(0);
    for (const d of moved) { expect(d.x % 1).toBeCloseTo(0.5); expect(d.y % 1).toBeCloseTo(0.5); }
    // düzen 3 kaydı kendi ağaç konumunu korur
    const old = newGameState(DEFAULT_SEED, 3);
    const r = deserialize(serialize(new Sim(old.state, old.map)));
    if (!r.ok) throw new Error(String(r.error));
    expect(r.sim.state.layout).toBe(3);
    expect(r.sim.map.decor.map((d) => d.x).join()).toBe(a.decor.map((d) => d.x).join());
  });
});
