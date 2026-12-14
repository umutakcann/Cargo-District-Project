// IKON-1 (3.39.0) kanıt: sözleşme kartında ürün sembolü, tarla çubuğunda mahsul sembolleri.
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
  console.log('product icons', await pg.locator('svg[data-symbol^=Product]').count());
  await pg.screenshot({ path: out + '/ikon_sozlesme.png' });
  await pg.evaluate(() => { __cd.setPanel('none'); __cd.startField('wheat'); }); await pg.waitForTimeout(900);
  console.log('crop icons', await pg.locator('svg[data-symbol^=Crop]').count());
  await pg.screenshot({ path: out + '/ikon_tarla.png' });
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
