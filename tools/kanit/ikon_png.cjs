// IKON-1: vitrin ve uygulama ikonu adaylarını PNG'ye çevirir (Playwright Chromium).
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => {
  const dir = path.resolve(__dirname, '../../docs/ikon');
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
  for (const f of fs.readdirSync(dir).filter((f) => /^app_.*\.svg$/.test(f))) {
    await pg.setContent(`<html><body style="margin:0;background:transparent">${fs.readFileSync(path.join(dir, f), 'utf8')}</body></html>`);
    await pg.screenshot({ path: path.join(dir, f.replace('.svg', '.png')), omitBackground: true, clip: { x: 0, y: 0, width: 1024, height: 1024 } });
  }
  const v = await b.newPage({ viewport: { width: 1480, height: 900 }, deviceScaleFactor: 1 });
  await v.goto('file://' + path.join(dir, 'vitrin.html'));
  await v.screenshot({ path: path.join(dir, 'vitrin.png'), fullPage: true });
  await b.close(); console.log('ok');
})();
