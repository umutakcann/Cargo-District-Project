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
