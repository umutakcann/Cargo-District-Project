#!/usr/bin/env node
// Cargo District uçtan uca test çalıştırıcısı (cd-test-engineer / cd-reality-checker için).
//   node scripts/e2e.mjs --plan            → git farkına göre hangi paketlerin çalışacağını yaz (çalıştırmaz)
//   node scripts/e2e.mjs --changed         → yalnız etkilenen paketleri çalıştır
//   node scripts/e2e.mjs --all             → bütün regresyon paketleri
//   node scripts/e2e.mjs v20_actions ui_v20 → belirli paketler
//   --base <ref>  farkın karşılaştırılacağı commit (varsayılan HEAD: kaydedilmemiş değişiklikler)
// Git gerektiren kipler (--plan, --changed): Git yoksa, klasör Git deposu değilse veya --base geçersizse açık hatayla
// çıkış kodu 3 ("değişiklikler belirlenemedi"). Değişiklik hiç yoksa ayrı mesaj ve çıkış 0 ("değişiklik yok").
// Python yorumlayıcısı: CD_PYTHON ortam değişkeni (varsayılan Windows'ta 'python', diğerlerinde 'python3').
// Sonuç: test-results/e2e-summary.json (tarih, commit, derleme zamanı, paket başına geçen/toplam, süre, günlük yolu).
// Paketler Chromium + SwiftShader ile çalışır: GERÇEK CİHAZ TESTİ DEĞİLDİR.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath: Windows sürücü harfi (C:\…) ve boşluk/özel karakterli yollar doğru çözülür (URL.pathname bozar)
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const baseIdx = args.indexOf('--base');
const baseGiven = baseIdx >= 0;
const base = baseGiven ? args[baseIdx + 1] : 'HEAD';
const PYTHON = process.env.CD_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
/** Çıkış kodları: 0 tamam / değişiklik yok · 1 test kaldı · 2 kullanım/derleme hatası · 3 değişiklikler belirlenemedi */
const EXIT_UNDETERMINED = 3;

function fail(code, msg) {
  console.error(`HATA: ${msg}`);
  process.exit(code);
}

/** Regresyon paketleri (görüntü üreticileri compare_shots/showcase/record/store_screenshots hariç) */
const SUITES = [
  'ui_blocking', 'boot_resilience', 'truck_forklift', 'water_motion', 'v20_actions', 'v20_life', 'ui_v20', 'bolum1_success', 'bolum2_success', 'paket1_v18', 'paket1_acceptance',
  'phase1_city', 'touch_regression', 'rotation_scenarios', 'collections_v19', 'mobile_stability', 'mobile_v19',
  'camera_gestures', 'parking_lots', 'depot_district', 'save_slots', 'audio_scape', 'living_city', 'world_v34', 'economy_v36', 'guide_v38', 'v310', 'v311_overlap', 'v311_city', 'v312_daily',
];

/** Değişen yol → etkilenen paketler (ilk eşleşen değil, eşleşenlerin hepsi) */
const RULES = [
  [/^src\/(main\.tsx|services\/ads\/)/, ['boot_resilience']],
  [/^src\/(ui\/(Guide|MainMenu|icons|handIcons|toy|App)|game\/game\.ts|assets\/fonts\/|i18n\/)/, ['guide_v38']],
  [/^src\/(sim\/alerts|ui\/Hud|ui\/toy)/, ['v310', 'v311_overlap', 'v311_city']],
  [/^src\/(game\/dailyRoute|ui\/DailyRoute|ui\/MainMenu|sim\/(world|decor))/, ['v312_daily']],
  [/^src\/(render\/(walkers|roadFx|weather)|assets\/people)/, ['world_v34']],
  [/^src\/(sim\/(offline|orders|loan|economy|save|lines|contracts)|ui\/(Economy36|ContractsPanel|CompanyPanel|Hud|Overlays)|game\/game\.ts|config\/balance)/, ['economy_v36']],
  [/^src\/(sim\/(upgrade|city|services)|game\/actions|ui\/(ActionMenu|BuildingDialogs|InfoPanel))/, ['v20_actions']],
  [/^src\/(render\/(siteCrew|figures|ambient)|sim\/city|game\/cityNews|ui\/CityLayer)/, ['v20_life']],
  [/^src\/(ui\/|i18n\/)/, ['ui_blocking', 'ui_v20', 'touch_regression']],
  [/^src\/game\/uiBlocking/, ['ui_blocking']],
  [/^src\/(sim\/(chapter|freeplay)|game\/game\.ts)/, ['bolum1_success', 'bolum2_success']],
  [/^src\/(sim\/save|services\/(SaveService|SlotStore)|ui\/(Saves|MainMenu)|platform\/storage)/, ['mobile_v19', 'mobile_stability', 'save_slots']],
  [/^src\/(services\/(purchases|Entitlement)|game\/cosmetics|ui\/(Collections|Store)|render\/collections|config\/products)/, ['collections_v19', 'touch_regression']],
  [/^src\/sim\/(lines|fleet|contracts|growth|traffic)/, ['paket1_v18', 'paket1_acceptance']],
  [/^src\/(sim\/(world|decor)|ui\/BuildUI)/, ['phase1_city']],
  [/^src\/(platform\/|ui\/(App|Hud)\.tsx|render\/camera)/, ['rotation_scenarios', 'mobile_stability']],
  [/^src\/render\/(water|caustics|weather|seaShader)/, ['water_motion']],
  [/^src\/(render\/(ambient|importedCars|quality)|sim\/journey|ui\/(LivingDistrict|CompanyPanel|InfoPanel|ContractsPanel))/, ['living_city']],
  [/^src\/(render\/(coast|seaShader|water|weather|walkers|ambient|importedProps|worldRenderer)|assets\/(props\/|walkers))/, ['world_v34', 'water_motion']],
  [/^src\/(render\/(camera|renderer)|ui\/Hud\.tsx|game\/game\.ts)/, ['camera_gestures']],
  [/^src\/(render\/(parkingLots|importedCars|worldRenderer|vehicleDetail|junctions)|assets\/cars\/)/, ['parking_lots', 'phase1_city']],
  [/^src\/(audio\/|assets\/audio\/|game\/game\.ts|services\/SettingsService|ui\/Overlays)/, ['audio_scape']],
  [/^src\/(render\/(models|importedProps|OperationsScene|renderer|warehouseMotion)|assets\/props\/)/, ['depot_district']],
  [/^src\/(render\/(importedTruck|importedForklift|warehouse|OperationsScene|models)|assets\/)/, ['truck_forklift']],
  [/^(src\/(platform\/|ui\/(App|Overlays)\.tsx|render\/renderer)|index\.html$)/, ['boot_resilience']],
  [/^(package\.json|vite\.config\.ts|index\.html|src\/main\.tsx)$/, ['ui_v20', 'bolum1_success']],
];
const FALLBACK = ['v20_actions', 'ui_v20']; // src altında kurala uymayan değişiklik

/** Git'i kabuksuz çalıştırır (argümanlar ayrı: boşluklu/özel karakterli ref güvenli). Hata gizlenmez. */
function git(gitArgs) {
  const r = spawnSync('git', gitArgs, { cwd: ROOT, encoding: 'utf8' });
  if (r.error) return { ok: false, out: '', err: r.error.code === 'ENOENT' ? 'git komutu bulunamadı (Git kurulu değil ya da PATH üzerinde değil)' : r.error.message };
  return { ok: r.status === 0, out: (r.stdout ?? '').trim(), err: (r.stderr ?? '').trim() || `git ${gitArgs.join(' ')} çıkış kodu ${r.status}` };
}

/** Değişiklik planı için Git zorunlu: yoksa/depo değilse/taban geçersizse açık hata (çıkış 3). */
function requireGit() {
  const v = git(['--version']);
  if (!v.ok) fail(EXIT_UNDETERMINED, `değişiklikler belirlenemedi — ${v.err}. Belirli paketleri adıyla çalıştırın (ör. npm run e2e -- v20_actions) ya da --all kullanın.`);
  const repo = git(['rev-parse', '--is-inside-work-tree']);
  if (!repo.ok || repo.out !== 'true') fail(EXIT_UNDETERMINED, `değişiklikler belirlenemedi — ${ROOT} bir Git çalışma ağacı değil (${repo.err}). Kaynak ZIP'ten açıldıysa paketleri adıyla veya --all ile çalıştırın. Yeni Git commit'i eski değişiklikleri doğrulamaz; karşılaştırma için gerçek önceki sürüm gerekir.`);
  if (baseGiven && (!base || base.startsWith('--'))) fail(2, '--base bir değer ister (ör. --base HEAD~3 ya da --base main)');
  const ref = git(['rev-parse', '--verify', '--quiet', `${base}^{commit}`]);
  if (!ref.ok) fail(EXIT_UNDETERMINED, `değişiklikler belirlenemedi — taban '${base}' geçerli bir commit değil${base === 'HEAD' ? ' (depoda henüz commit yok)' : ''}.`);
}

function changedFiles() {
  const diff = git(['diff', '--name-only', base]);
  if (!diff.ok) fail(EXIT_UNDETERMINED, `değişiklikler belirlenemedi — git diff başarısız: ${diff.err}`);
  const untracked = git(['ls-files', '--others', '--exclude-standard']);
  if (!untracked.ok) fail(EXIT_UNDETERMINED, `değişiklikler belirlenemedi — git ls-files başarısız: ${untracked.err}`);
  return [...new Set([...diff.out.split('\n'), ...untracked.out.split('\n')].map((f) => f.trim()).filter(Boolean))];
}

/** package.json'da yalnız betik satırları değiştiyse oyun etkilenmez (bağımlılık sürümü değişirse etkilenir) */
function pkgDepsChanged() {
  const previous = git(['show', `${base}:package.json`]);
  // Yeni/silinmiş/geçersiz manifestte ihtiyatlı davran: regresyon seç.
  if (!previous.ok) return true;
  try {
    const before = JSON.parse(previous.out);
    const after = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    const stable = (v) => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object'
      ? Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])])) : v;
    return ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'overrides', 'resolutions', 'engines', 'type', 'imports', 'exports']
      .some(key => JSON.stringify(stable(before[key])) !== JSON.stringify(stable(after[key])));
  } catch { return true; }
}

function plan(files) {
  const out = new Set();
  for (const f of files) {
    if (['package-lock.json', 'npm-shrinkwrap.json'].includes(f) || (f === 'package.json' && pkgDepsChanged())) { SUITES.forEach(s => out.add(s)); continue; }
    if (f === 'package.json') continue;
    let hit = false;
    for (const [re, suites] of RULES) if (re.test(f)) { hit = true; suites.forEach((s) => out.add(s)); }
    if (!hit && f.startsWith('src/')) FALLBACK.forEach((s) => out.add(s));
  }
  return SUITES.filter((s) => out.has(s));
}

function newestSrcMtime(dir = join(ROOT, 'src')) {
  let m = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    m = Math.max(m, e.isDirectory() ? newestSrcMtime(p) : statSync(p).mtimeMs);
  }
  return m;
}

let suites;
if (flag('--all')) suites = SUITES;
else if (flag('--changed') || flag('--plan')) {
  requireGit();
  const files = changedFiles();
  if (!files.length) {
    console.log(`Değişiklik yok (taban: ${base}): çalıştırılacak paket yok.`);
    process.exit(0);
  }
  suites = plan(files);
  const src = files.filter((f) => /^(src\/|package(?:-lock)?\.json|npm-shrinkwrap\.json|vite\.config|index\.html)/.test(f));
  console.log(`Değişen dosya: ${files.length} (taban: ${base}); oyunu etkileyebilecek: ${src.length}`);
  for (const f of src.slice(0, 40)) console.log(`  ${f}`);
  if (!suites.length) console.log('Değişiklikler oyunu etkilemiyor (yalnız belge/betik/test dosyaları): çalıştırılacak paket yok.');
} else {
  if (baseGiven) fail(2, '--base yalnız --plan veya --changed ile kullanılır');
  suites = args.filter((a) => !a.startsWith('--'));
  if (!suites.length) fail(2, 'paket belirtilmedi. Kullanım: --plan | --changed [--base <ref>] | --all | <paket adları>');
}

const unknown = suites.filter((s) => !existsSync(join(ROOT, 'tests/e2e', `${s}.py`)));
if (unknown.length) { console.error(`Bilinmeyen paket: ${unknown.join(', ')}`); process.exit(2); }
if (suites.length) console.log(`Paketler (${suites.length}): ${suites.join(', ')}`);
if (flag('--plan') || !suites.length) process.exit(0);

const html = join(ROOT, 'dist-single/index.html');
if (!existsSync(html)) { console.error('dist-single/index.html yok: önce npm run build:single'); process.exit(2); }
const buildAt = statSync(html).mtimeMs;
if (buildAt < newestSrcMtime()) { console.error('UYARI: dist-single kaynaktan eski. Önce npm run build:single (eski derlemeyi test etmek yanıltır).'); process.exit(2); }

const outDir = join(ROOT, 'test-results/e2e');
mkdirSync(outDir, { recursive: true });
const results = [];
for (const s of suites) {
  const t0 = Date.now();
  console.log(`\n▶ ${s}`);
  const r = spawnSync(PYTHON, [join(ROOT, 'tests/e2e', `${s}.py`), join(outDir, s)], { cwd: ROOT, encoding: 'utf8', timeout: 50 * 60 * 1000, maxBuffer: 64 * 1024 * 1024 });
  if (r.error) fail(2, `${PYTHON} çalıştırılamadı (${r.error.code ?? r.error.message}); CD_PYTHON ile yorumlayıcıyı belirtin`);
  const log = (r.stdout ?? '') + (r.stderr ?? '');
  const logPath = join(outDir, `${s}.log`);
  writeFileSync(logPath, log);
  const m = [...log.matchAll(/(\d+)\/(\d+) (?:geçti|passed)/g)].pop();
  const fails = log.split('\n').filter((l) => l.startsWith('FAIL ')).slice(0, 10);
  const res = { suite: s, exit: r.status, passed: m ? Number(m[1]) : null, total: m ? Number(m[2]) : null, seconds: Math.round((Date.now() - t0) / 1000), log: `test-results/e2e/${s}.log`, fails };
  results.push(res);
  console.log(`  ${res.exit === 0 ? 'GEÇTİ' : 'KALDI'} ${res.passed ?? '?'}/${res.total ?? '?'} · ${res.seconds} sn${fails.length ? '\n  ' + fails.join('\n  ') : ''}`);
}
const head = git(['rev-parse', '--short', 'HEAD']);
const status = head.ok ? git(['status', '--porcelain']) : null;
const summary = {
  date: new Date().toISOString(),
  // Git yoksa sürüm bilgisi bilinmiyor: null + açık not (sessizce boş bırakılmaz)
  commit: head.ok ? head.out : null,
  dirty: status && status.ok ? !!status.out : null,
  git: head.ok ? 'var' : `belirlenemedi: ${head.err}`,
  build: new Date(buildAt).toISOString(),
  environment: 'Chromium + SwiftShader (emülasyon; gerçek cihaz değil)',
  suites: results,
  ok: results.every((r) => r.exit === 0),
};
mkdirSync(join(ROOT, 'test-results'), { recursive: true });
writeFileSync(join(ROOT, 'test-results/e2e-summary.json'), JSON.stringify(summary, null, 2) + '\n');
console.log(`\nÖzet: test-results/e2e-summary.json · ${summary.ok ? 'hepsi geçti' : 'KALAN VAR'}`);
process.exit(summary.ok ? 0 : 1);
