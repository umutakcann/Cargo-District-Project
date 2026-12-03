#!/usr/bin/env node
// Sürüm/build numarasını tek kaynaktan (package.json + release.json) native projelere yazar.
//   node scripts/version-sync.mjs           → iOS projesine yaz (Android build.gradle release.json'u doğrudan okur)
//   node scripts/version-sync.mjs --bump    → build numarasını 1 artır, sonra yaz
//   node scripts/version-sync.mjs --check   → yalnızca denetle; tutarsızsa çıkış kodu 1
import { arg, pkg, read, release, write } from './lib.mjs';

const r = release();
if (arg('bump')) {
  r.build += 1;
  write('release.json', JSON.stringify(r, null, 2) + '\n');
}
const version = pkg().version, build = r.build;
if (!/^\d+\.\d+\.\d+$/.test(version)) { console.error(`HATA: package.json version '${version}' X.Y.Z biçiminde olmalı`); process.exit(1); }
if (!Number.isInteger(build) || build < 1 || build > 2100000000) { console.error(`HATA: release.json build '${build}' 1..2100000000 aralığında tamsayı olmalı (Play sınırı)`); process.exit(1); }

const PBX = 'ios/App/App.xcodeproj/project.pbxproj';
let pbx = read(PBX);
const mv = [...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((m) => m[1]);
const cv = [...pbx.matchAll(/CURRENT_PROJECT_VERSION = ([^;]+);/g)].map((m) => m[1]);
const ok = mv.every((v) => v === version) && cv.every((v) => v === String(build));
if (arg('check')) {
  if (!ok) { console.error(`TUTARSIZ: package.json ${version} / build ${build} — iOS MARKETING_VERSION ${[...new Set(mv)]} / CURRENT_PROJECT_VERSION ${[...new Set(cv)]}. Düzeltmek için: npm run version:sync`); process.exit(1); }
  console.log(`Sürüm tutarlı: ${version} (${build})`);
  process.exit(0);
}
pbx = pbx.replace(/MARKETING_VERSION = [^;]+;/g, `MARKETING_VERSION = ${version};`).replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, `CURRENT_PROJECT_VERSION = ${build};`);
write(PBX, pbx);
console.log(`Yazıldı: iOS ${version} (${build}); Android versionName/versionCode build.gradle içinde release.json + package.json'dan okunur.`);
