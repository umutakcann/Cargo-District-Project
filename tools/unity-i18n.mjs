// Web metinleri → Unity: src/i18n/tr.ts ve en.ts düz JSON'a (Unity Resources/Dil/tr.json, en.json).
// Kullanım (Node 22+): node --experimental-strip-types tools/unity-i18n.mjs <çıkış klasörü>
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url';
const out = process.argv[2] || '.';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tr = (await import(pathToFileURL(path.join(root, 'src/i18n/tr.ts')))).tr;
const en = (await import(pathToFileURL(path.join(root, 'src/i18n/en.ts')))).en;
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'tr.json'), JSON.stringify(tr));
fs.writeFileSync(path.join(out, 'en.json'), JSON.stringify(en));
console.log('tr', Object.keys(tr).length, 'en', Object.keys(en).length);
