// Yayın betikleri için ortak yardımcılar (bağımlılık yok).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const rel = (p) => path.join(ROOT, p);
export const read = (p) => fs.readFileSync(rel(p), 'utf8');
export const exists = (p) => fs.existsSync(rel(p));
export const write = (p, s) => fs.writeFileSync(rel(p), s);
export const pkg = () => JSON.parse(read('package.json'));
export const release = () => JSON.parse(read('release.json'));

/** Basit .env ayrıştırıcı (yorum, boş satır, KEY=VALUE). */
export function loadEnv(files) {
  const env = {};
  for (const f of files) {
    if (!exists(f)) continue;
    for (const line of read(f).split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return env;
}
export function arg(name, def = null) {
  const a = process.argv.find((x) => x.startsWith(`--${name}=`));
  if (a) return a.split('=').slice(1).join('=');
  return process.argv.includes(`--${name}`) ? true : def;
}

/** Uygulama kimliğinin geçtiği bütün yerler (set-app-id ve release-check aynı listeyi kullanır). */
export const APP_ID_LOCATIONS = [
  { file: 'capacitor.config.ts', re: /appId:\s*'([^']+)'/, tpl: (id) => `appId: '${id}'` },
  { file: 'src/config/app.config.ts', re: /appId:\s*'([^']+)'/, tpl: (id) => `appId: '${id}'` },
  { file: 'android/app/build.gradle', re: /namespace\s*=\s*"([^"]+)"/, tpl: (id) => `namespace = "${id}"` },
  { file: 'android/app/build.gradle', re: /applicationId\s+"([^"]+)"/, tpl: (id) => `applicationId "${id}"` },
  { file: 'android/app/src/main/res/values/strings.xml', re: /<string name="package_name">([^<]+)<\/string>/, tpl: (id) => `<string name="package_name">${id}</string>` },
  { file: 'android/app/src/main/res/values/strings.xml', re: /<string name="custom_url_scheme">([^<]+)<\/string>/, tpl: (id) => `<string name="custom_url_scheme">${id}</string>` },
  { file: 'ios/App/App.xcodeproj/project.pbxproj', re: /PRODUCT_BUNDLE_IDENTIFIER = ([^;]+);/g, tpl: (id) => `PRODUCT_BUNDLE_IDENTIFIER = ${id};` },
  { file: 'electron-builder.yml', re: /appId:\s*([^\s#]+)/, tpl: (id) => `appId: ${id}.desktop`, suffix: '.desktop' },
];
export const TEST_ADMOB_PUBLISHER = 'ca-app-pub-3940256099942544';
