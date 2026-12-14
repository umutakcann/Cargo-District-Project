// 3.40.0 TASARIM-1: ikon envanteri (docs/IKON_ENVANTERI.md) + vitrin sayfası (docs/ikon/vitrin.html).
// Kaynaklar: src/ui/uiIcons.generated.ts (arayüz ikonları), src/assets/items (ürün/mahsul), art/design-pack-v1/assets/app_icons.
// Kullanım: node tools/ikon-vitrin.mjs  (sonra: node tools/kanit/ikon_png.cjs → docs/ikon/vitrin.png)
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const gen = fs.readFileSync(path.join(root, 'src/ui/uiIcons.generated.ts'), 'utf8');
const UI = Object.fromEntries([...gen.matchAll(/^ {2}(\w+): (\[.*\]),$/gm)].map((m) => [m[1], JSON.parse(m[2])]));
const SRC = JSON.parse(gen.slice(gen.indexOf('{', gen.indexOf('UI_ICON_SOURCE')), gen.lastIndexOf('}') + 1));
const use = {};
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && !f.includes('generated') && f !== 'icons.tsx') {
  const s = fs.readFileSync(p, 'utf8');
  for (const m of s.matchAll(/import\s*{([^}]*)}\s*from\s*'(?:\.\/icons|\.\.\/ui\/icons)'/gs)) for (const n of m[1].split(',')) { const k = n.trim().split(/\s+as\s+/)[0]; if (k && /^[A-Z]/.test(k)) (use[k] ??= new Set()).add(path.relative(root, p)); }
} } };
walk(path.join(root, 'src'));
const names = Object.keys(UI).sort();
const unused = names.filter((n) => !use[n]);
const packNames = names.filter((n) => SRC[n].startsWith('pack'));
const INLINE = [
  ['src/ui/Residents.tsx', 'Sakin yüzleri (dolgulu karakter çizimi) ve ilerleme halkası', 'istisna: ikon değil, karakter/gösterge'],
  ['src/ui/ActionMenu.tsx', 'Forklift (eylem menüsü)', 'aday: pakete eklenebilir'],
  ['src/ui/MainMenu.tsx', 'Marka silueti (şehir + vinç)', 'istisna: logo'],
  ['src/ui/Guide.tsx', 'Rehber oku', 'istisna: dinamik çizim'],
];
const ITEMS = [['raw_food', 'Ham gıda'], ['processed_food', 'İşlenmiş gıda'], ['goods', 'Ticari ürün'], ['materials', 'Yapı malzemesi'], ['wheat', 'Buğday'], ['corn', 'Mısır'], ['sunflower', 'Ayçiçeği'], ['olive', 'Zeytin']];
const APPS = [['A_truck', 'A · Kamyon'], ['B_dispatcher', 'B · Sevkiyatçı'], ['C_warehouse', 'C · Depo']];
let md = `# İkon envanteri (TASARIM-1, 3.40.0)\n\nOTOMATİK ÜRETİLDİ — \`node tools/ikon-vitrin.mjs\`. Vitrin: \`docs/ikon/vitrin.png\`.\n\n`;
md += `## Kural\n- **Kaynak:** Cargo District Design Pack V1 (\`art/design-pack-v1/\`, özgün PNG/SVG'ler dokunulmadan saklanır).\n- **Arayüz ikonları:** \`src/ui/icons.tsx\` (üretici \`tools/ui-icons.mjs\`). Paketteki ${packNames.length} ikon ilgili adlara bağlı; kalanlar aynı sade çizgi stilinde (Lucide, ISC). 24×24, çizgi 2, yuvarlak uç.\n- **Ürün/mahsul:** \`src/ui/ProductIcon.tsx\` → \`src/assets/items/*.webp\` (128 px, paketteki 512 px görsellerden \`tools/design-pack.py\`).\n- **Ürün = şekil + renk:** her ürünün ayrı silueti var; adı her zaman yazıyla da verilir.\n- **Etiket:** alt çubuk düğmelerinde ikonun altında kısa etiket var (\`dock-label\`).\n- **Rozet:** yalnız oyuncudan eylem bekleniyorsa.\n\n`;
md += `## Ürün ve mahsul görselleri (${ITEMS.length})\n| Dosya | Anlam |\n|---|---|\n` + ITEMS.map(([n, l]) => `| \`${n}\` | ${l} |`).join('\n') + '\n\n';
md += `## Arayüz ikonları (${names.length})\n| İkon | Kaynak | Kullanıldığı dosyalar |\n|---|---|---|\n` + names.map((n) => `| \`${n}\` | ${SRC[n]} | ${use[n] ? [...use[n]].sort().map((f) => f.replace('src/', '')).join(', ') : '— (kullanılmıyor)'} |`).join('\n') + '\n\n';
md += `Paketteki \`speed_2x\` bağlanmadı: hız düğmeleri metin (1×/2×/3×) gösteriyor; dosya \`art/design-pack-v1/assets/ui_icons/\` altında duruyor.\n\n`;
md += `## Setin dışındaki SVG'ler (${INLINE.length})\n| Dosya | Çizim | Karar |\n|---|---|---|\n` + INLINE.map((r) => `| \`${r[0]}\` | ${r[1]} | ${r[2]} |`).join('\n') + '\n\n';
md += `## Kullanılmayan ikonlar (${unused.length})\n${unused.length ? unused.map((n) => '`' + n + '`').join(', ') : 'yok'}\n\n`;
md += `## Uygulama ikonu adayları (Design Pack V1, 1024 px)\n| Aday | Dosya |\n|---|---|\n` + APPS.map(([f, l]) => `| ${l} | \`art/design-pack-v1/assets/app_icons/${f}.png\` |`).join('\n') + `\n\n**Seçilen yayın ikonu: C · Depo** (kullanıcı onayı, 3.40.0). Kaynak: \`assets/icon-only.png\`, \`assets/icon-foreground.png\` (%62, Android güvenli alan), \`assets/icon-background.png\` (#061243), \`assets/splash*.png\`; Android/iOS dosyaları \`npm run assets\` ile üretildi. Önizleme: \`docs/ikon/uygulama_ikonu_C.png\`. Mağazaya gönderim yok.\n`;
fs.writeFileSync(path.join(root, 'docs/IKON_ENVANTERI.md'), md);

const svg = (n, size, color = '#102C40') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${UI[n].map(([t, a]) => `<${t} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('')}</svg>`;
const item = (n, s) => `<img src="../../src/assets/items/${n}.webp" width="${s}" height="${s}" alt="">`;
const html = `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>Cargo District · İkon vitrini</title>
<style>
body{margin:0;background:#FFF5DC;color:#102C40;font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.wrap{width:1400px;padding:32px 40px} h1{margin:0 0 4px;font-size:30px} h2{margin:28px 0 12px;font-size:20px;border-bottom:2px solid #102C40;padding-bottom:4px}
.sub{color:#45606f;margin:0 0 8px} .grid{display:grid;gap:12px}
.sym{grid-template-columns:repeat(8,1fr)} .sym .c{background:#fff;border-radius:14px;padding:14px 8px;text-align:center;box-shadow:0 1px 0 #d8cdb4} .sym small{display:block;margin-top:6px;font-weight:600}
.chips{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px} .chip{display:inline-flex;align-items:center;gap:6px;background:#fff;border-radius:16px;padding:4px 12px;font-size:14px;border:1px solid #d8cdb4}
.ui{grid-template-columns:repeat(10,1fr)} .ui .c{background:#fff;border-radius:10px;padding:10px 4px;text-align:center;font-size:11px;color:#45606f;word-break:break-all} .ui .c.p{background:#102C40;color:#FFF5DC} .ui .c svg{display:block;margin:0 auto 4px}
.apps{grid-template-columns:repeat(3,1fr);gap:28px} .apps .c{text-align:center} .apps img.big{width:300px;height:300px;border-radius:22%}
.apps .sm{display:flex;gap:14px;justify-content:center;align-items:end;margin-top:10px} .apps .sm img{border-radius:22%}
.note{font-size:13px;color:#45606f}
</style><div class="wrap">
<h1>Cargo District · İkon vitrini</h1>
<p class="sub">TASARIM-1 · 3.40.0 · kaynak: Design Pack V1 · koyu kutular = paketten gelen ikonlar</p>
<h2>Ürün ve mahsul görselleri</h2>
<div class="grid sym">${ITEMS.map(([n, l]) => `<div class="c">${item(n, 96)}<small>${l}</small></div>`).join('')}</div>
<div class="chips">${ITEMS.slice(0, 4).map(([n, l]) => `<span class="chip">${item(n, 18)}${l}</span>`).join('')}<span class="note">← sözleşme kartında 18 px</span></div>
<h2>Uygulama ikonu adayları — seçilen: C · Depo</h2>
<div class="grid apps">${APPS.map(([f, l]) => { const s = `../../art/design-pack-v1/assets/app_icons/${f}.png`; return `<div class="c"><img class="big" src="${s}"><br><b>${l}</b><div class="sm"><img src="${s}" width="120"><img src="${s}" width="60"><img src="${s}" width="32"></div></div>`; }).join('')}</div>
<h2>Arayüz ikon seti (${names.length}; paketten ${packNames.length})</h2>
<div class="grid ui">${names.map((n) => SRC[n].startsWith('pack') ? `<div class="c p">${svg(n, 28, '#FFF5DC')}${n}</div>` : `<div class="c">${svg(n, 28)}${n}</div>`).join('')}</div>
</div></html>`;
fs.writeFileSync(path.join(root, 'docs/ikon/vitrin.html'), html);
console.log('ikon', names.length, 'paket', packNames.length, 'kullanılmayan', unused.length);
