// IKON-1 (3.39.0): ürün ve mahsul sembolleri. Ana ikon setiyle (tools/hand-icons.mjs) aynı ızgara (24×24),
// aynı çizgi kalınlığı (2) ve aynı rough.js ayarları; tohum ayrı (9001+) olduğundan mevcut ikonlar değişmez.
// Çizimler Cargo District'e özgüdür (başka bir oyundan alınmadı). Kullanım: node tools/symbol-icons.mjs
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const rough = createRequire(import.meta.url)('roughjs/bundled/rough.cjs.js');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const circ = (cx, cy, r) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const ell = (cx, cy, rx, ry) => `M${cx - rx} ${cy}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0`;
export const SYMBOLS = {
  // ürünler (sözleşme ve depo)
  ProductRawFood: ['M3 11h18l-2 9H5z', 'M7 11c0-2 1.5-3.5 3.5-3.5S13 9 13 11', 'M12 11c0-2 1.5-3.5 3.5-3.5', 'M10.5 7.5c0-1.5.8-2.5 2-3', 'M8 15h8'],
  ProductProcessedFood: ['M7 8h10v12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z', 'M6 4h12v4H6z', 'M7 12h10', 'M7 17h10', 'M10 14.5h4'],
  ProductGoods: ['M5 8h14l-1.2 13H6.2z', 'M9 8V6a3 3 0 0 1 6 0v2', 'M9 12.5h6'],
  ProductMaterials: ['M3 20h18', 'M4 15h7.5v5H4z', 'M12.5 15H20v5h-7.5z', 'M8 10h8v5H8z', 'M10 5h4v5h-4z'],
  // mahsuller (tarla)
  CropWheat: ['M12 22V7', 'M12 7c-1.8-1-2.4-3-1.6-5 1.8 1 2.4 3 1.6 5z', 'M12 12c-2.4-.4-3.8-2.3-3.6-4.8 2.4.4 3.8 2.3 3.6 4.8z', 'M12 12c2.4-.4 3.8-2.3 3.6-4.8-2.4.4-3.8 2.3-3.6 4.8z', 'M12 17c-2.4-.4-3.8-2.3-3.6-4.8 2.4.4 3.8 2.3 3.6 4.8z', 'M12 17c2.4-.4 3.8-2.3 3.6-4.8-2.4.4-3.8 2.3-3.6 4.8z'],
  CropCorn: ['M12 2.5c2.3 0 3.6 3.2 3.6 7.5s-1.3 7-3.6 7-3.6-2.7-3.6-7 1.3-7.5 3.6-7.5z', 'M10 7h4', 'M9.2 10.5h5.6', 'M10 14h4', 'M12 21.5c-3.5-.5-6.5-3-7-7.5 3.4.6 6 2.8 7 7.5z', 'M12 21.5c3.5-.5 6.5-3 7-7.5-3.4.6-6 2.8-7 7.5z'],
  CropSunflower: [circ(12, 8.5, 3), 'M12 2v1.5', 'M12 13.5V15', 'M5.5 8.5H7', 'M17 8.5h1.5', 'M7.4 3.9l1.1 1.1', 'M15.5 12l1.1 1.1', 'M16.6 3.9 15.5 5', 'M8.5 12l-1.1 1.1', 'M12 15v7', 'M12 19c-2.2 0-3.8-1.2-4.4-3.2 2.2 0 3.8 1.2 4.4 3.2z'],
  CropOlive: ['M4 21c4-5 8-9.5 16-17', 'M9 15.5c-1.3-2-1-4.3.9-5.6.9 2.1.6 4.3-.9 5.6z', 'M13.5 10.5c2.2-.3 4.1.8 4.8 2.9-2.2.4-4.1-.7-4.8-2.9z', 'M15.5 6.2c-.2-1.9.8-3.4 2.6-3.9.2 1.9-.8 3.4-2.6 3.9z', ell(7.2, 9.2, 1.8, 2.4)],
};
const gen = rough.generator();
let seed = 9001;
const out = {};
for (const [n, ds] of Object.entries(SYMBOLS)) {
  const parts = [];
  for (const d of ds) {
    const dr = gen.path(d, { roughness: 0.55, bowing: 0.9, strokeWidth: 2, seed: seed++, disableMultiStroke: false, preserveVertices: true, maxRandomnessOffset: 0.6 });
    for (const p of gen.toPaths(dr)) parts.push(p.d.replace(/(\d+\.\d{2})\d+/g, '$1'));
  }
  out[n] = parts.join(' ');
}
const body = `/* OTOMATİK ÜRETİLDİ — tools/symbol-icons.mjs. Elle düzenlemeyin. IKON-1 ürün ve mahsul sembolleri (özgün çizim, rough.js). */\nexport const SYMBOL_ICONS: Record<string, string> = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`;
fs.writeFileSync(path.join(root, 'src/ui/symbolIcons.generated.ts'), body);
console.log('sembol', Object.keys(out).length, 'boyut', body.length);
