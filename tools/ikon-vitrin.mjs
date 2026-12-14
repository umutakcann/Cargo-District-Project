// IKON-1 (3.39.0): ikon envanteri (docs/IKON_ENVANTERI.md) + vitrin sayfası (docs/ikon/vitrin.html).
// Kaynaklar: src/ui/handIcons.generated.ts (arayüz ikonları), src/ui/symbolIcons.generated.ts (ürün/mahsul), docs/ikon/app_*.svg.
// Kullanım: node tools/ikon-vitrin.mjs  (sonra: node tools/kanit/ikon_png.cjs → PNG çıktıları)
import fs from 'fs'; import path from 'path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const readMap = (f, k) => { const s = fs.readFileSync(path.join(root, f), 'utf8'); return JSON.parse(s.slice(s.indexOf('{', s.indexOf(k)), s.lastIndexOf('}') + 1)); };
const HAND = readMap('src/ui/handIcons.generated.ts', 'HAND_ICONS');
const SYM = readMap('src/ui/symbolIcons.generated.ts', 'SYMBOL_ICONS');
// kullanım: hangi dosya hangi ikonu içe aktarıyor
const use = {};
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && !f.includes('generated') && f !== 'icons.tsx') {
  const s = fs.readFileSync(p, 'utf8');
  for (const m of s.matchAll(/import\s*{([^}]*)}\s*from\s*'(?:\.\/icons|\.\.\/ui\/icons)'/gs)) for (const n of m[1].split(',')) { const k = n.trim().split(/\s+as\s+/)[0]; if (k && /^[A-Z]/.test(k)) (use[k] ??= new Set()).add(path.relative(root, p)); }
} } };
walk(path.join(root, 'src'));
const names = Object.keys(HAND).sort();
const unused = names.filter((n) => !use[n]);
// yönergenin dışında kalan elle yazılmış SVG'ler (bilinçli istisnalar)
const INLINE = [
  ['src/ui/Residents.tsx', 'Sakin yüzleri (dolgulu karakter çizimi) ve ilerleme halkası', 'istisna: ikon değil, karakter/gösterge'],
  ['src/ui/ActionMenu.tsx', 'Forklift (eylem menüsü)', 'aday: sembol setine taşınabilir'],
  ['src/ui/PhotoMode.tsx', 'Fotoğraf makinesi', 'aday: sembol setine taşınabilir'],
  ['src/ui/MainMenu.tsx', 'Marka silueti (şehir + vinç)', 'istisna: logo'],
  ['src/ui/Guide.tsx', 'Rehber oku', 'istisna: dinamik çizim'],
];
const PROD = [['ProductRawFood', 'Ham gıda', '#7fb04a'], ['ProductProcessedFood', 'İşlenmiş gıda', '#e0a23a'], ['ProductGoods', 'Ticari ürün', '#4f8fd6'], ['ProductMaterials', 'Yapı malzemesi', '#c08a55']];
const CROP = [['CropWheat', 'Buğday'], ['CropCorn', 'Mısır'], ['CropSunflower', 'Ayçiçeği'], ['CropOlive', 'Zeytin']];
let md = `# İkon envanteri (IKON-1, 3.39.0)\n\nOTOMATİK ÜRETİLDİ — \`node tools/ikon-vitrin.mjs\`. Vitrin: \`docs/ikon/vitrin.png\`.\n\n`;
md += `## Kural\n- **Tek kaynak:** arayüz ikonları \`src/ui/icons.tsx\` (üretici \`tools/hand-icons.mjs\`), ürün/mahsul sembolleri \`src/ui/ProductIcon.tsx\` (üretici \`tools/symbol-icons.mjs\`).\n- **Tek çizgi:** 24×24 ızgara, çizgi 1.9, yuvarlak uç; rough.js el çizimi (aynı ayarlar).\n- **Ürün = renk + şekil:** renk tek başına bilgi taşımaz; her ürün ve mahsulün ayrı silueti var.\n- **Etiket:** alt çubuk düğmelerinde ikonun altında kısa etiket var (\`dock-label\`).\n- **Rozet:** kırmızı/turuncu rozet yalnız oyuncudan eylem bekleniyorsa (toplanacak sipariş, araç bekleyen iş, boşta araç). Bilgi için rozet yok; bilgi metin/ipucu ile verilir.\n\n`;
md += `## Ürün ve mahsul sembolleri (${PROD.length + CROP.length})\n| Sembol | Anlam | Renk |\n|---|---|---|\n` + PROD.map(([n, l, c]) => `| \`${n}\` | ${l} | ${c} |`).join('\n') + '\n' + CROP.map(([n, l]) => `| \`${n}\` | ${l} (tarla) | metin rengi |`).join('\n') + '\n\n';
md += `## Arayüz ikonları (${names.length})\n| İkon | Kullanıldığı dosyalar |\n|---|---|\n` + names.map((n) => `| \`${n}\` | ${use[n] ? [...use[n]].sort().map((f) => f.replace('src/', '')).join(', ') : '— (kullanılmıyor)'} |`).join('\n') + '\n\n';
md += `## Setin dışındaki SVG'ler (${INLINE.length})\n| Dosya | Çizim | Karar |\n|---|---|---|\n` + INLINE.map((r) => `| \`${r[0]}\` | ${r[1]} | ${r[2]} |`).join('\n') + '\n\n';
md += `## Kullanılmayan ikonlar (${unused.length})\n${unused.length ? unused.map((n) => '`' + n + '`').join(', ') + ' — üretilen dosyada duruyor; ikon üretici yeniden çalıştırılınca düşer.' : 'yok'}\n\n`;
md += `## Uygulama ikonu adayları (1024 px taslak)\n| Aday | Dosya | Fikir |\n|---|---|---|\n| A | \`docs/ikon/app_A_kamyon.svg\` / \`.png\` | Kamyon önden: tek nesne, büyük siluet |\n| B | \`docs/ikon/app_B_artie.svg\` / \`.png\` | Anlatıcı Artie: kulaklıklı, sade yüz (karakter) |\n| C | \`docs/ikon/app_C_depo.svg\` / \`.png\` | Depo + minibüs: oyunun ana döngüsü |\n\nMağaza testi (A/B) yayın sonrası yapılır; bu taslaklar mağazaya gönderilmedi. Simge üretimi: seçilen PNG \`assets/icon.png\` olarak konur ve \`npm run assets\` çalıştırılır.\n`;
fs.writeFileSync(path.join(root, 'docs/IKON_ENVANTERI.md'), md);

const svg = (d, size, color = '#102C40') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
const app = (f) => fs.readFileSync(path.join(root, 'docs/ikon', f), 'utf8').replace(/width="1024" height="1024"/, 'width="100%" height="100%"');
const html = `<!DOCTYPE html><html lang="tr"><meta charset="utf-8"><title>Cargo District · İkon ve sembol vitrini</title>
<style>
body{margin:0;background:#FFF5DC;color:#102C40;font:15px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
.wrap{width:1400px;padding:32px 40px}
h1{margin:0 0 4px;font-size:30px} h2{margin:28px 0 12px;font-size:20px;border-bottom:2px solid #102C40;padding-bottom:4px}
.sub{color:#45606f;margin:0 0 8px}
.grid{display:grid;gap:12px}
.sym{grid-template-columns:repeat(8,1fr)} .sym .c{background:#fff;border-radius:14px;padding:14px 8px;text-align:center;box-shadow:0 1px 0 #d8cdb4}
.sym small{display:block;margin-top:6px;font-weight:600}
.chips{display:flex;gap:10px;flex-wrap:wrap;margin-top:12px}
.chip{display:inline-flex;align-items:center;gap:6px;background:#fff;border-radius:16px;padding:4px 12px;font-size:14px;border:1px solid #d8cdb4}
.ui{grid-template-columns:repeat(10,1fr)} .ui .c{background:#fff;border-radius:10px;padding:10px 4px;text-align:center;font-size:11px;color:#45606f;word-break:break-all}
.ui .c svg{display:block;margin:0 auto 4px}
.apps{grid-template-columns:repeat(3,1fr);gap:28px} .apps .c{text-align:center} .apps .big{width:300px;height:300px;margin:0 auto}
.apps .sm{display:flex;gap:14px;justify-content:center;align-items:end;margin-top:10px} .apps .sm div{border-radius:22%;overflow:hidden}
.dock{display:inline-flex;flex-direction:column;gap:8px;background:#102C40;border-radius:16px;padding:10px;color:#FFF5DC}
.db{position:relative;width:84px;height:70px;border-radius:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12px;font-weight:700;border:1px solid #2a5a78}
.db .b{position:absolute;top:-6px;right:-6px;background:#e5484d;color:#fff;border-radius:11px;min-width:22px;height:22px;font-size:12px;display:flex;align-items:center;justify-content:center;padding:0 5px}
.rules{display:flex;gap:30px;align-items:flex-start} .rules ul{margin:0;padding-left:18px} .ok{color:#1f8a5b;font-weight:700} .no{color:#c0392b;font-weight:700}
.note{font-size:13px;color:#45606f}
</style><div class="wrap">
<h1>Cargo District · İkon ve sembol vitrini</h1>
<p class="sub">IKON-1 · 3.39.0 · tek kaynak, tek çizgi (24×24, 1.9), el çizimi · özgün çizimler</p>
<h2>Ürün ve mahsul sembolleri — renk + ayrı şekil</h2>
<div class="grid sym">${PROD.map(([n, l, c]) => `<div class="c">${svg(SYM[n], 64, c)}<small>${l}</small></div>`).join('')}${CROP.map(([n, l]) => `<div class="c">${svg(SYM[n], 64)}<small>${l}</small></div>`).join('')}</div>
<div class="chips">${PROD.map(([n, l, c]) => `<span class="chip">${svg(SYM[n], 16, c)}${l}</span>`).join('')}<span class="note">← sözleşme kartında 16 px</span></div>
<h2>Uygulama ikonu adayları (1024 px taslak)</h2>
<div class="grid apps">${[['app_A_kamyon.svg', 'A · Kamyon önden'], ['app_B_artie.svg', 'B · Artie (anlatıcı)'], ['app_C_depo.svg', 'C · Depo + minibüs']].map(([f, l]) => `<div class="c"><div class="big">${app(f)}</div><b>${l}</b><div class="sm"><div style="width:120px;height:120px">${app(f)}</div><div style="width:60px;height:60px">${app(f)}</div><div style="width:32px;height:32px">${app(f)}</div></div></div>`).join('')}</div>
<h2>Rozet kuralı ve alt çubuk etiketleri</h2>
<div class="rules"><div class="dock">
<div class="db">${svg(HAND.Hammer, 24, '#FFF5DC')}İnşa</div>
<div class="db">${svg(HAND.FileText, 24, '#FFF5DC')}Sözleşmeler<span class="b">2✓</span></div>
<div class="db">${svg(HAND.Truck, 24, '#FFF5DC')}Filo<span class="b">3</span></div>
<div class="db">${svg(HAND.Building2, 24, '#FFF5DC')}Şirket</div></div>
<ul><li><span class="ok">Rozet var:</span> toplanacak sipariş (2✓), araç bekleyen iş (2!), boşta araç (3) — oyuncudan eylem bekleniyor.</li>
<li><span class="no">Rozet yok:</span> bilgi, haber, istatistik — metin veya ipucuyla verilir.</li>
<li>Her alt çubuk düğmesinde ikon + kısa etiket; yalnız ikon kullanılmaz.</li>
<li>Rozet en fazla 2 karakter (9+); dokunma alanı ≥ 44 px.</li></ul></div>
<h2>Arayüz ikon seti (${names.length}) — tek kaynak: src/ui/icons.tsx</h2>
<div class="grid ui">${names.map((n) => `<div class="c">${svg(HAND[n], 28)}${n}</div>`).join('')}</div>
</div></html>`;
fs.writeFileSync(path.join(root, 'docs/ikon/vitrin.html'), html);
console.log('ikon', names.length, 'sembol', Object.keys(SYM).length, 'kullanılmayan', unused.length);
