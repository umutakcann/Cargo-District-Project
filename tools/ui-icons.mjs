// 3.40.0 TASARIM-1: Arayüz ikon seti. Design Pack V1'in 20 çizgi ikonu (art/design-pack-v1/assets/ui_icons) ilgili adlara bağlanır;
// paket dışında kalan ikonlar aynı sade çizgi stilinde (Lucide, ISC) temiz olarak çizilir. Çıktı: src/ui/uiIcons.generated.ts + src/ui/icons.tsx.
// Eski el çizimi üretici (tools/hand-icons.mjs, 3.8–3.39) kaldırıldı; git geçmişinde duruyor. Kullanım: node tools/ui-icons.mjs
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LR = path.join(root, 'node_modules/lucide-react/dist/esm/icons');
const PACK = path.join(root, 'art/design-pack-v1/assets/ui_icons');
/** Uygulamadaki ikon adı → paket dosyası. speed_2x bağlanmadı: hız düğmeleri metin (1×/2×/3×) gösteriyor. */
export const PACK_MAP = {
  Hammer: 'build', FileText: 'contracts', Truck: 'fleet', Building2: 'company', Warehouse: 'warehouse', Sprout: 'field',
  Coins: 'money', Star: 'reputation', Clock: 'time', Settings: 'settings', MessageCircle: 'inbox', Pause: 'pause', Play: 'play',
  Upload: 'share', X: 'close', ArrowLeft: 'back', Info: 'info', Milestone: 'road', Camera: 'photo_mode',
};
const names = new Set(['Camera']);
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && !f.includes('generated')) { const s = fs.readFileSync(p, 'utf8'); for (const m of s.matchAll(/import\s*{([^}]*)}\s*from\s*'(?:lucide-react|\.\/icons|\.\.\/ui\/icons)'/gs)) for (const n of m[1].split(',')) { const k = n.trim().split(/\s+as\s+/)[0]; if (k && !k.startsWith('type ') && /^[A-Z]/.test(k)) names.add(k); } } } };
walk(path.join(root, 'src'));
const kebab = (n) => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/([a-zA-Z])([0-9])/g, '$1-$2').toLowerCase();
const ALIAS = { Home: 'house', Loader2: 'loader-circle', MoreHorizontal: 'ellipsis', Edit: 'pen', BarChart3: 'chart-column' };
async function lucide(n) {
  let f = path.join(LR, kebab(n) + '.mjs');
  if (!fs.existsSync(f) && ALIAS[n]) f = path.join(LR, ALIAS[n] + '.mjs');
  if (!fs.existsSync(f)) return null;
  let mod = await import(pathToFileURL(f));
  if (!mod.__iconData) { const t = fs.readFileSync(f, 'utf8').match(/from '\.\/([^']+)'/); if (t) mod = await import(pathToFileURL(path.join(LR, t[1]))); }
  return (mod.__iconData?.node ?? null)?.map(([tag, a]) => { const { key: _k, ...rest } = a; return [tag, rest]; });
}
const ALLOWED = new Set(['path', 'circle', 'ellipse', 'rect', 'line', 'polyline', 'polygon']);
const ATTRS = new Set(['d', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points']);
function pack(file) {
  const s = fs.readFileSync(path.join(PACK, file + '.svg'), 'utf8');
  const els = [];
  for (const m of s.matchAll(/<([a-z]+)\s([^>]*?)\/>/g)) {
    if (!ALLOWED.has(m[1])) throw new Error(`${file}: beklenmeyen öğe ${m[1]}`);
    const a = {}; for (const x of m[2].matchAll(/([a-z0-9-]+)="([^"]*)"/g)) if (ATTRS.has(x[1])) a[x[1]] = x[2];
    els.push([m[1], a]);
  }
  if (!els.length) throw new Error(file + ': boş');
  return els;
}
const out = {}; const source = {}; const miss = [];
for (const n of [...names].sort()) {
  if (PACK_MAP[n]) { out[n] = pack(PACK_MAP[n]); source[n] = 'pack:' + PACK_MAP[n]; continue; }
  const node = await lucide(n);
  if (!node) { miss.push(n); continue; }
  out[n] = node; source[n] = 'lucide';
}
if (miss.length) { console.error('bulunamadı:', miss.join(', ')); process.exit(1); }
fs.writeFileSync(path.join(root, 'src/ui/uiIcons.generated.ts'),
  `/* OTOMATİK ÜRETİLDİ — tools/ui-icons.mjs. Elle düzenlemeyin. Kaynak: Design Pack V1 (pack:*) ve Lucide (ISC). */\n` +
  `export type IconNode = [string, Record<string, string | number>][];\n` +
  `export const UI_ICONS: Record<string, IconNode> = {\n${Object.keys(out).map((k) => `  ${k}: ${JSON.stringify(out[k])},`).join('\n')}\n};\n` +
  `export const UI_ICON_SOURCE: Record<string, string> = ${JSON.stringify(source, null, 0).replace(/","/g, '",\n  "')};\n`);
const comp = `/* OTOMATİK ÜRETİLDİ — tools/ui-icons.mjs. 3.40.0 arayüz ikonları: lucide-react ile aynı adlar ve özellikler. */
import { createElement, forwardRef, type SVGProps } from 'react';
import { UI_ICONS } from './uiIcons.generated';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> { size?: number | string; strokeWidth?: number | string; absoluteStrokeWidth?: boolean }
export type LucideIcon = ReturnType<typeof make>;

function make(name: string) {
  const C = forwardRef<SVGSVGElement, IconProps>(({ size = 24, strokeWidth = 2, absoluteStrokeWidth: _a, className, ...rest }, ref) => (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className ? 'ui-icon ' + className : 'ui-icon'}
      aria-hidden={rest['aria-label'] ? undefined : true} data-icon={name} {...rest}>
      {UI_ICONS[name].map(([tag, a], i) => createElement(tag, { key: i, ...a }))}
    </svg>
  ));
  C.displayName = name;
  return C;
}

${Object.keys(out).map((n) => `export const ${n} = make('${n}');`).join('\n')}
`;
fs.writeFileSync(path.join(root, 'src/ui/icons.tsx'), comp);
console.log(`${Object.keys(out).length} ikon; paketten ${Object.values(source).filter((s) => s.startsWith('pack')).length}`);
