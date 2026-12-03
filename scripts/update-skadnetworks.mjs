#!/usr/bin/env node
// Google'ın yayımladığı SKAdNetwork listesini Info.plist'e ekler. Liste ağ erişimi gerektirdiği için bu betik İNDİRMEZ:
//   1) https://developers.google.com/admob/ios/3p-skadnetworks sayfasındaki XML (veya JSON) listesini bir dosyaya kaydedin
//   2) node scripts/update-skadnetworks.mjs indirilen-dosya.xml
// Mevcut kimlikler korunur, yinelenenler atlanır, tümü küçük harfe çevrilir.
import fs from 'node:fs';
import { read, write } from './lib.mjs';

const file = process.argv[2];
if (!file) { console.error('Kullanım: node scripts/update-skadnetworks.mjs <google-listesi.xml|json>'); process.exit(2); }
const src = fs.readFileSync(file, 'utf8');
const found = [...src.matchAll(/([a-z0-9]{6,12}\.skadnetwork)/gi)].map((m) => m[1].toLowerCase());
if (found.length < 10) { console.error(`Dosyada yalnızca ${found.length} kimlik bulundu; doğru listeyi indirdiğinizden emin olun.`); process.exit(1); }
const PLIST = 'ios/App/App/Info.plist';
let plist = read(PLIST);
const have = new Set([...plist.matchAll(/<string>([a-z0-9]+\.skadnetwork)<\/string>/g)].map((m) => m[1]));
const add = [...new Set(found)].filter((x) => !have.has(x));
const items = add.map((x) => `\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>${x}</string>\n\t\t</dict>`).join('\n');
plist = plist.replace(/(<key>SKAdNetworkItems<\/key>\s*<array>)/, `$1\n${items}`);
write(PLIST, plist);
console.log(`${add.length} yeni kimlik eklendi (toplam ${have.size + add.length}).`);
