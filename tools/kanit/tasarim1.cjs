// TASARIM-1 (3.40.0) kanıt: sözleşme kartında paket ürün görselleri, tarla çubuğunda mahsul görselleri, alt çubukta paket ikonları.
// TEST KISAYOLLARI: Günün Rotası şehri; seviye 3 (ayçiçeği/zeytin açık), 400 adım ilerletilir.
const L = require('./lib.cjs');
(async () => {
  const [html, out] = process.argv.slice(2);
  const { b, pg, errs } = await L.open(html, { viewport: { width: 1280, height: 720 }, dpr: 2, keepGuide: false });
  await pg.evaluate(() => __cd.startDaily());
  for (let k = 0; k < 60; k++) { if (await pg.locator('[data-test=daily-begin]').count()) break; await pg.waitForTimeout(1000); }
  await pg.locator('[data-test=daily-begin]').tap({ force: true }); await pg.waitForTimeout(800);
  await pg.evaluate(() => { const s = __cd.sim; s.state.progress.level = 3; for (let i = 0; i < 400; i++) s.step(); __cd.ui.cards = []; __cd.setPanel('contracts'); __cd.bump(); });
  await pg.waitForTimeout(900);
  const loaded = await pg.evaluate(() => [...document.querySelectorAll('img.item-icon')].filter((i) => i.complete && i.naturalWidth > 0).length);
  console.log('product imgs', await pg.locator('img.product-icon').count(), 'loaded', loaded);
  console.log('pack icons in DOM', await pg.evaluate(() => [...new Set([...document.querySelectorAll('svg[data-icon]')].map((s) => s.dataset.icon))].join(',')));
  await pg.screenshot({ path: out + '/tasarim_sozlesme.png' });
  await pg.evaluate(() => { __cd.setPanel('none'); __cd.startField('wheat'); }); await pg.waitForTimeout(900);
  console.log('crop imgs', await pg.locator('img.crop-icon').count());
  await pg.screenshot({ path: out + '/tasarim_tarla.png' });
  await pg.evaluate(() => { __cd.cancelTool?.(); __cd.setPanel('fleet'); __cd.bump(); }); await pg.waitForTimeout(900);
  await pg.screenshot({ path: out + '/tasarim_filo.png' });
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
