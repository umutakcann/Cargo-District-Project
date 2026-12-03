import fs from 'fs'; import path from 'path';
const src = process.argv[2], out = process.argv[3]; const LR = process.argv[4];
const names = new Set();
const walk = d => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.tsx?$/.test(f)) { const s = fs.readFileSync(p, 'utf8'); for (const m of s.matchAll(/import\s*{([^}]*)}\s*from\s*'lucide-react'/gs)) for (const n of m[1].split(',')) { const k = n.trim().split(/\s+as\s+/)[0]; if (k && !k.startsWith('type')) names.add(k); } } } };
walk(src);
const kebab = n => n.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').replace(/([a-zA-Z])([0-9])/g, '$1-$2').toLowerCase();
const sharp = (await import(process.env.SHARP)).default;
fs.mkdirSync(out, { recursive: true });
let ok = 0, miss = [];
for (const n of names) {
  let f = path.join(LR, 'dist/esm/icons', kebab(n) + '.mjs');
  if (!fs.existsSync(f)) { const alt = { Home: 'house', Loader2: 'loader-circle', MoreHorizontal: 'ellipsis', CircleCheck: 'circle-check', Navigation2: 'navigation-2', Edit: 'pen', BarChart3: 'chart-column' }[n]; if (alt) f = path.join(LR, 'dist/esm/icons', alt + '.mjs'); }
  if (!fs.existsSync(f)) { miss.push(n); continue; }
  let mod = await import(f);
  if (!mod.__iconData) { const t = fs.readFileSync(f, 'utf8').match(/from '\.\/([^']+)'/); if (t) mod = await import(path.join(path.dirname(f), t[1])); }
  if (!mod.__iconData) { miss.push(n); continue; }
  const node = mod.__iconData.node;
  const body = node.map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== 'key').map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(path.join(out, n + '.png')); ok++;
}
console.log('ok', ok, 'miss', miss.join(' '));
