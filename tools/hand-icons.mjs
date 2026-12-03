// 3.8: El çizimi ikon seti. Arayüzde kullanılan Lucide ikonlarını rough.js ile "elle çizilmiş" hale getirir ve
// src/ui/handIcons.generated.ts dosyasına yazar (çalışma anında hesap yok; tohumlu → her derlemede aynı çizim).
// Kullanım: node tools/hand-icons.mjs
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
import { createRequire } from 'module'; const rough = createRequire(import.meta.url)('roughjs/bundled/rough.cjs.js');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const LR = path.join(root, 'node_modules/lucide-react/dist/esm/icons');
const names = new Set();
const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f) && !f.includes('generated')) { const s = fs.readFileSync(p, 'utf8'); for (const m of s.matchAll(/import\s*{([^}]*)}\s*from\s*'(?:lucide-react|\.\/icons|\.\.\/ui\/icons)'/gs)) for (const n of m[1].split(',')) { const k = n.trim().split(/\s+as\s+/)[0]; if (k && !k.startsWith('type ') && /^[A-Z]/.test(k)) names.add(k); } } } };
walk(path.join(root, 'src'));
const kebab = (n) => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/([a-zA-Z])([0-9])/g, '$1-$2').toLowerCase();
const ALIAS = { Home: 'house', Loader2: 'loader-circle', MoreHorizontal: 'ellipsis', Edit: 'pen', BarChart3: 'chart-column' };
async function nodeOf(n) {
  let f = path.join(LR, kebab(n) + '.mjs');
  if (!fs.existsSync(f) && ALIAS[n]) f = path.join(LR, ALIAS[n] + '.mjs');
  if (!fs.existsSync(f)) return null;
  let mod = await import(pathToFileURL(f));
  if (!mod.__iconData) { const t = fs.readFileSync(f, 'utf8').match(/from '\.\/([^']+)'/); if (t) mod = await import(pathToFileURL(path.join(LR, t[1]))); }
  return mod.__iconData?.node ?? null;
}
const gen = rough.generator();
let seed = 7;
const out = {};
const miss = [];
let fallback = 0;
for (const n of [...names].sort()) {
  const node = await nodeOf(n);
  if (!node) { miss.push(n); continue; }
  const o = () => ({ roughness: 0.55, bowing: 0.9, strokeWidth: 2, seed: seed++, disableMultiStroke: false, preserveVertices: true, maxRandomnessOffset: 0.6 });
  const ds = [], fills = [];
  for (const [tag, a] of node) {
    let dr = null;
    const num = (k) => Number(a[k] ?? 0);
    if (tag === 'path') { try { dr = gen.path(a.d, o()); } catch { ds.push(a.d); fallback++; continue; } }
    else if (tag === 'circle') dr = gen.circle(num('cx'), num('cy'), num('r') * 2, o());
    else if (tag === 'ellipse') dr = gen.ellipse(num('cx'), num('cy'), num('rx') * 2, num('ry') * 2, o());
    else if (tag === 'line') dr = gen.line(num('x1'), num('y1'), num('x2'), num('y2'), o());
    else if (tag === 'rect') {
      const x = num('x'), y = num('y'), w = num('width'), h = num('height'), r = Math.min(num('rx') || num('ry'), w / 2, h / 2);
      const d = r > 0 ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`;
      dr = gen.path(d, o());
    } else if (tag === 'polyline' || tag === 'polygon') {
      const pts = a.points.trim().split(/[\s,]+/).map(Number); const pp = []; for (let i = 0; i < pts.length; i += 2) pp.push([pts[i], pts[i + 1]]);
      dr = tag === 'polygon' ? gen.polygon(pp, o()) : gen.linearPath(pp, o());
    }
    if (!dr) continue;
    for (const p of gen.toPaths(dr)) ds.push(p.d.replace(/(\d+\.\d{2})\d+/g, '$1'));
  }
  out[n] = ds.join(' ');
}
const body = `/* OTOMATİK ÜRETİLDİ — tools/hand-icons.mjs. Elle düzenlemeyin. Kaynak çizim: Lucide (ISC), rough.js ile el çizimi. */\nexport const HAND_ICONS: Record<string, string> = ${JSON.stringify(out, null, 0).replace(/","/g, '",\n"')};\n`;
fs.writeFileSync(path.join(root, 'src/ui/handIcons.generated.ts'), body);
const comp = `/* OTOMATİK ÜRETİLDİ — tools/hand-icons.mjs. 3.8 el çizimi ikonlar: lucide-react ile aynı adlar ve özellikler. */
import { forwardRef, type SVGProps } from 'react';
import { HAND_ICONS } from './handIcons.generated';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> { size?: number | string; strokeWidth?: number | string; absoluteStrokeWidth?: boolean }
export type LucideIcon = ReturnType<typeof make>;

function make(name: string) {
  const C = forwardRef<SVGSVGElement, IconProps>(({ size = 24, strokeWidth = 1.9, absoluteStrokeWidth: _a, className, ...rest }, ref) => (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className ? 'hand-icon ' + className : 'hand-icon'}
      aria-hidden={rest['aria-label'] ? undefined : true} {...rest}>
      <path d={HAND_ICONS[name]} />
    </svg>
  ));
  C.displayName = name;
  return C;
}

${Object.keys(out).map((n) => `export const ${n} = make('${n}');`).join('\n')}
`;
fs.writeFileSync(path.join(root, 'src/ui/icons.tsx'), comp);
console.log('ikon', Object.keys(out).length, 'düz yol', fallback, 'eksik', miss.join(' ') || '-', 'boyut', body.length);
