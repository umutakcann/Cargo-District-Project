#!/usr/bin/env node
// Kalıcı uygulama kimliğini (Play paket adı / iOS bundle id) bütün kullanım yerlerinde değiştirir.
// Kimliği SİZ seçersiniz (sahip olduğunuz alan adının tersi önerilir, ör. alanadiniz.com → com.alanadiniz.cargodistrict).
// Bu betik kimlik uydurmaz; com.example ile başlayan veya geçersiz kimlikleri reddeder.
//   node scripts/set-app-id.mjs                 → yalnızca kullanım yerlerini listeler
//   node scripts/set-app-id.mjs com.sirket.oyun → değişiklikleri gösterir (kuru çalıştırma)
//   node scripts/set-app-id.mjs com.sirket.oyun --apply → uygular ve Android MainActivity paket klasörünü taşır
import fs from 'node:fs';
import path from 'node:path';
import { APP_ID_LOCATIONS, read, rel, write } from './lib.mjs';

const id = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;
const apply = process.argv.includes('--apply');

console.log('Uygulama kimliği kullanım yerleri:');
let current = null;
for (const L of APP_ID_LOCATIONS) {
  const s = read(L.file);
  const re = new RegExp(L.re.source, 'g');
  for (const m of s.matchAll(re)) {
    const v = L.suffix ? m[1].replace(L.suffix, '') : m[1];
    current ??= v;
    console.log(`  ${L.file}: ${m[0]}`);
  }
}
const javaDir = (appId) => path.join('android/app/src/main/java', ...appId.split('.'));
console.log(`  ${javaDir(current)}/MainActivity.java (package satırı ve klasör yolu)`);
if (!id) process.exit(0);

const valid = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){2,}$/.test(id);
if (!valid) { console.error(`HATA: '${id}' geçerli bir ters alan adı kimliği değil (küçük harf, en az üç bölüm, ör. com.alanadiniz.cargodistrict).`); process.exit(1); }
if (id.startsWith('com.example')) { console.error('HATA: com.example.* örnek kimliktir; mağazaya yüklenemez.'); process.exit(1); }

console.log(`\n${current} → ${id} ${apply ? '(UYGULANIYOR)' : '(kuru çalıştırma; uygulamak için --apply)'}`);
for (const L of APP_ID_LOCATIONS) {
  const s = read(L.file);
  const out = s.replace(new RegExp(L.re.source, 'g'), () => L.tpl(id));
  if (out !== s) { console.log(`  değişecek: ${L.file}`); if (apply) write(L.file, out); }
}
const from = javaDir(current), to = javaDir(id);
const act = path.join(from, 'MainActivity.java');
if (fs.existsSync(rel(act))) {
  console.log(`  taşınacak: ${act} → ${to}/MainActivity.java`);
  if (apply) {
    fs.mkdirSync(rel(to), { recursive: true });
    const src = fs.readFileSync(rel(act), 'utf8').replace(/^package [^;]+;/m, `package ${id};`);
    fs.writeFileSync(rel(path.join(to, 'MainActivity.java')), src);
    fs.rmSync(rel(act));
    // boş kalan eski klasörleri temizle
    let d = rel(from);
    while (d.startsWith(rel('android/app/src/main/java/')) && fs.readdirSync(d).length === 0) { fs.rmdirSync(d); d = path.dirname(d); }
  }
}
if (apply) console.log('\nTamam. Sonra: npm run cap:sync && npm run release:check -- --profile=prod. NOT: kimlik mağazaya ilk yüklemeden sonra değiştirilemez.');
