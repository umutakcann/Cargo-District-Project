#!/usr/bin/env node
// Yayın ön kontrolü. Mağaza derlemesinden önce çalışır; hata varsa çıkış kodu 1.
//   node scripts/release-check.mjs --profile=prod   → mağaza derlemesi (örnek kimlik, test reklamı, eksik yapılandırma = HATA)
//   node scripts/release-check.mjs --profile=test   → kapalı test derlemesi (test reklamları serbest; örnek kimlik UYARI)
//   --json  → makine okunur çıktı
// Ortam: .env, .env.<profile>, .env.<profile>.local ve süreç ortamı (CI) birleştirilir. Hiçbir değer yazdırılmaz; yalnızca var/yok ve biçim.
import { execSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';
import { APP_ID_LOCATIONS, TEST_ADMOB_PUBLISHER, arg, exists, loadEnv, pkg, read, release, rel } from './lib.mjs';

const profile = arg('profile', 'prod');
if (!['prod', 'test'].includes(profile)) { console.error('--profile=prod|test'); process.exit(2); }
const PROD = profile === 'prod';
const env = { ...loadEnv(['.env', `.env.${profile}`, `.env.${profile}.local`]), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_') || k.startsWith('ORG_GRADLE_PROJECT_'))) };
const out = [];
const add = (level, id, msg, fix = '') => out.push({ level, id, msg, fix });
const E = (id, msg, fix) => add('HATA', id, msg, fix);
const W = (id, msg, fix) => add('UYARI', id, msg, fix);
const OK = (id, msg) => add('TAMAM', id, msg);
const prodOrWarn = (id, msg, fix) => (PROD ? E : W)(id, msg, fix);

// 1) uygulama kimliği
const ids = new Set();
for (const L of APP_ID_LOCATIONS) for (const m of read(L.file).matchAll(new RegExp(L.re.source, 'g'))) ids.add(L.suffix ? m[1].replace(L.suffix, '') : m[1]);
if (ids.size !== 1) E('app-id-consistent', `Uygulama kimliği dosyalar arasında farklı: ${[...ids].join(', ')}`, 'npm run app-id -- <kimlik> --apply');
else if ([...ids][0].startsWith('com.example')) prodOrWarn('app-id', `Örnek uygulama kimliği kullanılıyor (${[...ids][0]}). Mağaza bu kimliği kabul etmez.`, 'Kalıcı kimliği seçin, sonra: npm run app-id -- com.alanadiniz.cargodistrict --apply');
else OK('app-id', `Uygulama kimliği: ${[...ids][0]}`);

// 2) sürüm
try { execSync('node scripts/version-sync.mjs --check', { cwd: rel('.'), stdio: 'pipe' }); OK('version', `Sürüm ${pkg().version} (${release().build}) Android/iOS tutarlı`); }
catch (e) { E('version', String(e.stdout || e.stderr).trim(), 'npm run version:sync'); }

// 3) Android
const vars = read('android/variables.gradle');
const target = +(vars.match(/targetSdkVersion\s*=\s*(\d+)/) || [])[1], compile = +(vars.match(/compileSdkVersion\s*=\s*(\d+)/) || [])[1];
if (target >= 36 && compile >= 36) OK('android-target', `targetSdk ${target}, compileSdk ${compile} (kaynak ayarı; son AAB'de npm run native:check ile doğrulayın)`);
else E('android-target', `targetSdk ${target} / compileSdk ${compile} < 36`, 'android/variables.gradle → 36');
const manifest = read('android/app/src/main/AndroidManifest.xml');
if (/android:appCategory="game"/.test(manifest)) OK('android-category', 'Manifest: android:appCategory="game"'); else E('android-category', 'Manifest oyun kategorisi yok', '<application android:appCategory="game">');
if (/android:debuggable="true"/.test(manifest)) E('android-debuggable', 'Manifest debuggable=true');
const gradleProps = loadEnv(['android/gradle.properties']);
const home = path.join(os.homedir(), '.gradle/gradle.properties');
const userGradle = fs.existsSync(home) ? Object.fromEntries(fs.readFileSync(home, 'utf8').split('\n').map((l) => l.split('=')).filter((a) => a.length > 1).map(([k, ...v]) => [k.trim(), v.join('=').trim()])) : {};
const androidAdmobApp = env.ORG_GRADLE_PROJECT_ADMOB_APP_ID || gradleProps.ADMOB_APP_ID || userGradle.ADMOB_APP_ID || null;
if (!androidAdmobApp || androidAdmobApp.startsWith(TEST_ADMOB_PUBLISHER)) prodOrWarn('android-admob-app', 'Android AdMob uygulama kimliği yok → Google TEST kimliği kullanılır', '~/.gradle/gradle.properties içine ADMOB_APP_ID=ca-app-pub-…~… (ya da -PADMOB_APP_ID=…)');
else OK('android-admob-app', 'Android AdMob uygulama kimliği tanımlı (test kimliği değil)');
if (!exists('android/keystore.properties') && !env.ORG_GRADLE_PROJECT_KEYSTORE) W('android-signing', 'android/keystore.properties yok: yükleme anahtarı ile imzalama yapılandırılmamış (Play App Signing için yükleme anahtarı gerekir)', 'docs/RELEASE_BUILD.md → İmzalama');
else OK('android-signing', 'İmzalama yapılandırması yerelde mevcut (içerik okunmadı)');

// 4) iOS
const pbx = read('ios/App/App.xcodeproj/project.pbxproj');
const dep = [...pbx.matchAll(/IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/g)].map((m) => +m[1]);
if (dep.length && Math.min(...dep) >= 15) OK('ios-deployment', `iOS deployment target ${Math.min(...dep)} (Capacitor 8 alt sınırı 15)`); else E('ios-deployment', `iOS deployment target ${dep}`, '15.0');
const iosAdmob = [...pbx.matchAll(/ADMOB_APP_ID = "?([^";]+)"?;/g)].map((m) => m[1]);
if (!iosAdmob.length || iosAdmob.some((v) => v.startsWith(TEST_ADMOB_PUBLISHER))) prodOrWarn('ios-admob-app', 'iOS AdMob uygulama kimliği Google TEST kimliği', 'Xcode → App target → Build Settings → ADMOB_APP_ID (Release) ya da xcodebuild ADMOB_APP_ID=…');
else OK('ios-admob-app', 'iOS AdMob uygulama kimliği tanımlı');
if (exists('ios/App/App/PrivacyInfo.xcprivacy') && /PrivacyInfo\.xcprivacy in Resources/.test(pbx)) OK('ios-privacy-manifest', 'PrivacyInfo.xcprivacy mevcut ve hedefe ekli');
else E('ios-privacy-manifest', 'PrivacyInfo.xcprivacy yok veya hedefe ekli değil');
const plist = read('ios/App/App/Info.plist');
const skan = [...plist.matchAll(/<string>([a-z0-9]+\.skadnetwork)<\/string>/g)].length;
if (skan >= 40) OK('ios-skadnetwork', `${skan} SKAdNetwork kimliği`);
else prodOrWarn('ios-skadnetwork', `Yalnızca ${skan} SKAdNetwork kimliği var. Google'ın güncel listesi eklenmeli.`, "Google'ın listesini indirip: node scripts/update-skadnetworks.mjs <indirilen.xml>");
if (/NSUserTrackingUsageDescription/.test(plist)) W('ios-att', 'NSUserTrackingUsageDescription var: ATT istemi beyanı gerekir');

// 5) web derleme yapılandırması (istemciye giren, gizli olmayan kimlikler)
if (PROD && env.VITE_BUILD_PROFILE !== 'prod') E('profile', `VITE_BUILD_PROFILE=prod değil (${env.VITE_BUILD_PROFILE ?? 'yok'})`, '.env.prod');
const units = ['VITE_ADMOB_ANDROID_INTERSTITIAL', 'VITE_ADMOB_ANDROID_REWARDED', 'VITE_ADMOB_IOS_INTERSTITIAL', 'VITE_ADMOB_IOS_REWARDED'];
if (PROD) {
  if (env.VITE_ADS_PRODUCTION !== '1') E('ads-production', 'VITE_ADS_PRODUCTION=1 değil: test reklamları kullanılır', '.env.prod');
  for (const u of units) {
    const v = env[u];
    if (!v) E('ads-unit', `${u} boş`, '.env.prod.local');
    else if (v.startsWith(TEST_ADMOB_PUBLISHER)) E('ads-unit', `${u} Google TEST birimi`, 'AdMob konsolundaki gerçek birim kimliği');
    else if (!/^ca-app-pub-\d+\/\d+$/.test(v)) E('ads-unit', `${u} biçimi geçersiz (ca-app-pub-…/…)`);
  }
} else OK('ads-test', 'Test profili: yalnızca Google test reklam birimleri');
for (const [k, prefix] of [['VITE_RC_ANDROID_KEY', 'goog_'], ['VITE_RC_IOS_KEY', 'appl_']]) {
  const v = env[k];
  if (v && /^sk_/.test(v)) E('rc-secret', `${k} bir RevenueCat GİZLİ anahtarı (sk_) — istemciye ASLA konmaz`, 'Public SDK key kullanın');
  else if (!v) prodOrWarn('rc-key', `${k} boş: native mağaza "yapılandırılmadı" durumunda kalır, satın alma yapılamaz`, '.env.prod.local (RevenueCat → Project settings → API keys → Public)');
  else if (!v.startsWith(prefix)) W('rc-key', `${k} beklenen '${prefix}' önekiyle başlamıyor`);
  else OK('rc-key', `${k} tanımlı`);
}
for (const k of ['VITE_SUPPORT_EMAIL', 'VITE_PRIVACY_URL']) if (!env[k]) prodOrWarn('support', `${k} boş: mağaza ve uygulama içi gizlilik/destek bağlantısı zorunlu`, '.env.prod.local'); else OK('support', `${k} tanımlı`);
if (!env.VITE_CRASH_DSN) W('crash', 'VITE_CRASH_DSN boş: uzak hata raporlama KAPALI (uygulama çalışır, yalnızca yerel kayıt)', 'İsteğe bağlı: docs/TELEMETRY.md');

// 6) katalog
const cat = JSON.parse(read('src/config/products.json'));
for (const p of cat.products) {
  if ('price' in p || 'priceString' in p) E('catalog-price', `${p.id}: katalogda sabit fiyat var`);
  if (p.available && (!p.storeIds?.android || !p.storeIds?.ios)) E('catalog-ids', `${p.id}: platform ürün kimliği eksik`);
}
OK('catalog', `Satışta: ${cat.products.filter((p) => p.available).map((p) => p.id).join(', ')}`);

// 7) sırlar: depoda izlenen dosyalarda imza/anahtar olmamalı
try {
  const tracked = execSync('git ls-files', { cwd: rel('.'), encoding: 'utf8' }).split('\n');
  const bad = tracked.filter((f) => /\.(jks|keystore|p12|p8|mobileprovision)$|keystore\.properties$|\.env\.[^/]*\.local$|google-services\.json$|GoogleService-Info\.plist$/.test(f));
  if (bad.length) E('secrets-tracked', `Depoda imzalama/gizli dosya: ${bad.join(', ')}`, 'git rm --cached ve .gitignore');
  const grep = tracked.filter((f) => /\.(ts|tsx|js|mjs|json|xml|plist|gradle|properties|yml)$/.test(f) && !f.startsWith('node_modules') && exists(f))
    .filter((f) => /-----BEGIN (RSA |EC )?PRIVATE KEY-----|"private_key"\s*:|\bsk_[A-Za-z0-9]{20,}/.test(read(f)));
  if (grep.length) E('secrets-content', `Gizli anahtar içeriği şüphesi: ${grep.join(', ')}`);
  else OK('secrets', 'İzlenen dosyalarda imzalama dosyası veya gizli anahtar deseni yok');
} catch { W('secrets', 'git yok; sır taraması atlandı'); }

// 8) native projelere kopyalanmış web derlemesinin profili (cap sync sonrası)
for (const f of ['android/app/src/main/assets/public/index.html', 'ios/App/App/public/index.html']) {
  if (!exists(f)) { W('synced-web', `${f} yok (henüz cap sync çalışmadı)`); continue; }
  const m = read(f).match(/<meta name="cd-build-profile" content="([a-z]+)"/);
  const p = m ? m[1] : 'bilinmiyor';
  if (PROD && p !== 'prod') E('synced-web', `${f} profili '${p}' — mağaza derlemesi için npm run cap:sync:prod`);
  else OK('synced-web', `${f} profili: ${p}`);
}

if (arg('json')) console.log(JSON.stringify({ profile, results: out }, null, 2));
else {
  console.log(`Cargo District yayın ön kontrolü — profil: ${profile}\n`);
  for (const r of out) console.log(`${r.level.padEnd(6)} ${r.id.padEnd(22)} ${r.msg}${r.fix ? `\n       → ${r.fix}` : ''}`);
  const errs = out.filter((r) => r.level === 'HATA').length, warns = out.filter((r) => r.level === 'UYARI').length;
  console.log(`\n${errs} hata, ${warns} uyarı. ${errs ? 'DERLEME DURDURULDU.' : 'Ön kontrol geçti (native çıktı ayrıca npm run native:check ile denetlenmeli).'}`);
}
process.exit(out.some((r) => r.level === 'HATA') ? 1 : 0);
