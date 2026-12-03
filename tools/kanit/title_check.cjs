const L = require('./lib.cjs');
(async () => {
  const { b, pg } = await L.open(process.argv[2]);
  await pg.locator('[data-test=menu-new]').tap();
  await pg.waitForFunction("window.__cd && __cd.renderer && __cd.ui.screen==='game'", null, { timeout: 120000 });
  await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.ui.paused = false; __cd.sim.state.chapter.flags.push('guideOff'); __cd.setPanel('contracts'); });
  await pg.waitForTimeout(800);
  console.log(await pg.evaluate(() => { const h = document.querySelector('.sheet-head h2'); const hd = h.closest('.sheet-head'); return { color: getComputedStyle(h).color, bg: getComputedStyle(hd).backgroundImage.slice(0, 60) }; }));
  await pg.screenshot({ path: process.argv[3] });
  await b.close();
})();
