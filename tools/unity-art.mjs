// Web 3.40 TASARIM-1 → Unity çalışma anı varlıkları (Resources altında; Unity ek paket gerektirmez).
// - Art/UI/Icons/*.svg → Resources/Icons/<ad>.png (96 px, beyaz; Image.color ile boyanır)
// - Art/Items/*.png    → Resources/Items/<ad>.png (128 px)
// - src/assets/fonts/*.woff2 → Resources/Fonts/*.ttf (python3 fontTools + brotli gerekir)
// Çalıştırma: node tools/unity-art.mjs
import { readdirSync, readFileSync, mkdirSync, existsSync } from 'fs';
import { join } from 'path';
import { execFileSync } from 'child_process';
import sharp from 'sharp';

const ROOT = new URL('..', import.meta.url).pathname;
const CD = join(ROOT, 'unity/CargoDistrict/Assets/CargoDistrict');
const ART = join(CD, 'Art'), RES = join(CD, 'Resources');
for (const d of ['Icons', 'Items', 'Fonts']) mkdirSync(join(RES, d), { recursive: true });

let n = 0;
for (const f of readdirSync(join(ART, 'UI/Icons')).filter((f) => f.endsWith('.svg'))) {
  const svg = readFileSync(join(ART, 'UI/Icons', f), 'utf8').replace(/color="[^"]*"/, 'color="#FFFFFF"').replace(/currentColor/g, '#FFFFFF');
  await sharp(Buffer.from(svg), { density: 384 }).resize(96, 96).png().toFile(join(RES, 'Icons', f.replace('.svg', '.png')));
  n++;
}
let m = 0;
for (const f of readdirSync(join(ART, 'Items')).filter((f) => f.endsWith('.png'))) {
  await sharp(join(ART, 'Items', f)).resize(128, 128).png().toFile(join(RES, 'Items', f));
  m++;
}
const FONTS = ['Baloo2-ExtraBold', 'Baloo2-SemiBold', 'Nunito-Bold', 'Nunito-Medium'];
const py = `
import sys
from fontTools.ttLib import TTFont
for src, dst in zip(sys.argv[1::2], sys.argv[2::2]):
    f = TTFont(src); f.flavor = None; f.save(dst)
`;
const args = FONTS.flatMap((x) => [join(ROOT, 'src/assets/fonts', x + '.woff2'), join(RES, 'Fonts', x + '.ttf')]);
execFileSync('python3', ['-c', py, ...args], { stdio: 'inherit' });
for (const l of ['OFL-Baloo2.txt', 'OFL-Nunito.txt']) if (existsSync(join(ROOT, 'src/assets/fonts', l))) execFileSync('cp', [join(ROOT, 'src/assets/fonts', l), join(RES, 'Fonts', l)]);
console.log(`ikon ${n} · öğe ${m} · yazı tipi ${FONTS.length}`);
