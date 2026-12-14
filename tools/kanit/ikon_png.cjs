// TASARIM-1: vitrin sayfasını PNG'ye çevirir (Playwright Chromium).
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const dir = path.resolve(__dirname, '../../docs/ikon');
  const b = await chromium.launch();
  const v = await b.newPage({ viewport: { width: 1480, height: 900 }, deviceScaleFactor: 1 });
  await v.goto('file://' + path.join(dir, 'vitrin.html'));
  await v.waitForLoadState('load');
  await v.screenshot({ path: path.join(dir, 'vitrin.png'), fullPage: true });
  await b.close(); console.log('ok');
})();
