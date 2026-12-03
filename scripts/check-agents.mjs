#!/usr/bin/env node
// Cargo District ajan dosyalarını denetler (npm run agents:check):
// - her .claude/agents/cd-*.md: YAML başlığında name (dosya adıyla aynı) ve description; "Kaynak rol" atfı
// - AGENTS.md'deki akışta adı geçen her rolün dosyası var
// - ajan dosyalarında ve AGENTS.md'de geçen `npm run X` betikleri package.json'da, `scripts/…`, `tests/…`, `src/…` yolları depoda var
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath: Windows sürücü harfi ve boşluklu yollar doğru çözülür (URL.pathname '/C:/…' ve '%20' üretir)
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const dir = join(ROOT, '.claude/agents');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const errors = [];
const files = readdirSync(dir).filter((f) => /^cd-.*\.md$/.test(f));
const names = new Set();

function checkRefs(label, text) {
  for (const m of text.matchAll(/npm run ([a-z0-9:_-]+)/g)) if (!pkg.scripts[m[1]]) errors.push(`${label}: package.json'da yok: npm run ${m[1]}`);
  for (const m of text.matchAll(/`((?:scripts|tests|src|tools|docs)\/[^`\s*{}…]+?)`/g)) {
    const p = m[1].replace(/[),.;:]+$/, '');
    if (/[<>]/.test(p) || p.includes('**')) continue;
    if (!existsSync(join(ROOT, ...p.split('/')))) errors.push(`${label}: yol yok: ${p}`);
  }
}

for (const f of files) {
  // Windows'ta Git CRLF ile çıkarabilir: satır sonları normalleştirilir
  const text = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n');
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!fm) { errors.push(`${f}: YAML başlığı yok`); continue; }
  const name = fm[1].match(/^name:\s*(.+)$/m)?.[1].trim();
  const desc = fm[1].match(/^description:\s*(.+)$/m)?.[1].trim();
  if (name !== f.replace(/\.md$/, '')) errors.push(`${f}: name '${name}' dosya adıyla aynı değil`);
  if (!desc || desc.length < 40) errors.push(`${f}: description eksik/kısa`);
  if (!/Cargo/.test(desc ?? '')) errors.push(`${f}: description Cargo District'e özgü değil`);
  if (!/Kaynak rol/.test(text)) errors.push(`${f}: kaynak rol atfı (agency-agents, MIT) yok`);
  names.add(name);
  checkRefs(f, text);
}
const guide = readFileSync(join(ROOT, 'AGENTS.md'), 'utf8').replace(/\r\n/g, '\n');
for (const m of guide.matchAll(/\b(cd-[a-z0-9-]+)\b/g)) if (!names.has(m[1])) errors.push(`AGENTS.md: '${m[1]}' rolünün dosyası yok`);
checkRefs('AGENTS.md', guide);

if (errors.length) { console.error(errors.map((e) => `HATA  ${e}`).join('\n')); console.error(`\n${errors.length} hata`); process.exit(1); }
console.log(`Ajan dosyaları tamam: ${files.length} rol (${[...names].join(', ')})`);
