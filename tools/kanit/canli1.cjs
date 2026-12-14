const L = require('./lib.cjs');
(async () => {
  const [html, out] = process.argv.slice(2);
  const { b, pg, errs } = await L.open(html, { viewport: { width: 1280, height: 720 }, dpr: 1, keepGuide: false });
  await pg.locator('[data-test=menu-new]').tap({ force: true });
  for (let k = 0; k < 60; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game')")) break; await pg.waitForTimeout(1000); }
  await pg.waitForTimeout(1500);
  await pg.evaluate(() => { const g = __cd; g.ui.guideIntro = null; g.skipTutorial && g.skipTutorial(); g.sim.state.tutorial.active = false; g.ui.cards = []; g.setPanel('contracts'); g.bump(); });
  await pg.waitForTimeout(1200);
  console.log('theme', await pg.evaluate(() => JSON.stringify(__cd.weekTheme())), 'banner', await pg.locator('[data-test=week-theme]').count(), 'tags', await pg.locator('[data-test=week-tag]').count());
  await pg.screenshot({ path: out + '/c1_contracts.png' });
  await pg.evaluate(() => { const g = __cd; g.setPanel('none'); g.sim.state.offline.pending = 420; g.sim.state.offline.pendingHours = 1.5; g.ui.modal = { kind: 'offline' }; g.bump(); });
  await pg.waitForTimeout(800);
  console.log('offline ad btn', await pg.locator('[data-test=offline-double]').count(), 'summary', await pg.locator('[data-test=offline-summary]').count());
  await pg.screenshot({ path: out + '/c1_offline.png' });
  await pg.locator('[data-test=offline-collect]').tap({ force: true });
  await pg.evaluate(() => __cd.startDaily()); await pg.waitForTimeout(2500);
  console.log('rest line', await pg.locator('[data-test=daily-rest]').count(), 'daily theme', await pg.evaluate(() => JSON.stringify([__cd.weekTheme(), __cd.sim.weekBoost])));
  await pg.screenshot({ path: out + '/c1_daily.png' });
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
