#!/usr/bin/env node
// SON native çıktıyı (AAB/APK) denetler — kaynak ayarlarına değil, mağazaya yüklenecek dosyaya bakar.
//   node scripts/check-native-output.mjs android/app/build/outputs/bundle/release/app-release.aab
// Denetimler:
//   - 16 KB sayfa boyutu: paketteki her .so dosyasının ELF LOAD segment hizalaması ≥ 16384 olmalı
//   - Play Billing sürümü: META-INF/com.android.billingclient_billing.version (≥ 8 beklenir)
//   - Google Mobile Ads / RevenueCat sürüm dosyaları (bilgi)
//   - targetSdk: (varsa) aapt2/bundletool ile; yoksa uyarı ve elle komut
//   - içerik: test profili derlemesi (cd-build-profile) mağaza paketine girmemeli
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const file = process.argv[2];
if (!file || !fs.existsSync(file)) { console.error('Kullanım: node scripts/check-native-output.mjs <app-release.aab|apk>'); process.exit(2); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cd-native-'));
execFileSync('unzip', ['-q', '-o', file, '-d', tmp]);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const files = walk(tmp);
let errors = 0;
const log = (lvl, msg) => { if (lvl === 'HATA') errors++; console.log(`${lvl.padEnd(6)} ${msg}`); };

/** ELF64/32 program başlıklarından PT_LOAD hizalamalarını okur. */
function loadAligns(buf) {
  if (buf.readUInt32BE(0) !== 0x7f454c46) return null;
  const is64 = buf[4] === 2, le = buf[5] === 1;
  const r16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const r32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const r64 = (o) => Number(le ? buf.readBigUInt64LE(o) : buf.readBigUInt64BE(o));
  const phoff = is64 ? r64(0x20) : r32(0x1c), phentsize = r16(is64 ? 0x36 : 0x2a), phnum = r16(is64 ? 0x38 : 0x2c);
  const out = [];
  for (let i = 0; i < phnum; i++) {
    const o = phoff + i * phentsize;
    if (r32(o) !== 1) continue; // PT_LOAD
    out.push(is64 ? r64(o + 0x30) : r32(o + 0x1c));
  }
  return out;
}
const sos = files.filter((f) => f.endsWith('.so'));
if (!sos.length) log('TAMAM', '16 KB: pakette yerel (.so) kütüphane yok');
for (const so of sos) {
  const al = loadAligns(fs.readFileSync(so));
  const name = path.relative(tmp, so);
  if (!al) log('UYARI', `${name}: ELF okunamadı`);
  else if (al.every((a) => a >= 16384)) log('TAMAM', `16 KB: ${name} (hizalama ${Math.min(...al)})`);
  else log('HATA', `16 KB: ${name} LOAD hizalaması ${Math.min(...al)} < 16384 — kütüphaneyi güncelleyin`);
}
const ver = (n) => { const f = files.find((x) => x.endsWith(n)); return f ? fs.readFileSync(f, 'utf8').trim() : null; };
const billing = ver('com.android.billingclient_billing.version');
if (!billing) log('UYARI', 'Play Billing sürüm dosyası bulunamadı (META-INF/com.android.billingclient_billing.version)');
else if (+billing.split('.')[0] >= 8) log('TAMAM', `Play Billing ${billing}`);
else log('HATA', `Play Billing ${billing} < 8 (31 Ağustos 2026 sonrası güncellemeler için 8+ gerekir)`);
for (const [n, label] of [['com.google.android.gms_play-services-ads.version', 'Google Mobile Ads'], ['com.google.android.gms_play-services-ads-lite.version', 'Google Mobile Ads (lite)'], ['com.revenuecat.purchases_purchases.version', 'RevenueCat']]) {
  const v = ver(n); if (v) log('BİLGİ', `${label} ${v}`);
}
const html = files.find((f) => /assets\/public\/index\.html$/.test(f));
if (html) {
  const m = fs.readFileSync(html, 'utf8').match(/cd-build-profile" content="([a-z]+)"/);
  if (m?.[1] === 'prod') log('TAMAM', 'Web içeriği prod profili'); else log('HATA', `Web içeriği profili '${m?.[1] ?? 'bilinmiyor'}' — npm run cap:sync:prod ile yeniden paketleyin`);
}
try {
  const out = execFileSync('aapt2', ['dump', 'badging', file], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  const t = out.match(/targetSdkVersion:'(\d+)'/)?.[1];
  log(+t >= 36 ? 'TAMAM' : 'HATA', `targetSdk ${t}`);
} catch {
  log('UYARI', 'aapt2 yok/AAB okunamadı: targetSdk için → bundletool dump manifest --bundle <aab> | grep targetSdk');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(errors ? `\n${errors} hata.` : '\nNative çıktı denetimi geçti.');
process.exit(errors ? 1 : 0);
