const L = require('./lib.cjs');
(async () => {
  const { b, pg, errs } = await L.open(process.argv[2]);
  const OUT = process.argv[3]; require('fs').mkdirSync(OUT, { recursive: true });
  await pg.locator('[data-test=menu-new]').tap();
  await pg.waitForFunction("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", null, { timeout: 120000 });
  await pg.evaluate(() => { const g = __cd; g.ui.guideIntro = null; g.ui.paused = true; g.bump(); });
  const views = [[36, 36, 30, 'whole'], [6, 36, 13, 'starter'], [84, 30, 16, 'harbor']];
  for (const [x, z, zoom, name] of views) {
    await pg.evaluate(([x, z, zoom]) => { const c = __cd.renderer.cam; c.focus(x, z); c.zoomTo(zoom); }, [x, z, zoom]);
    await L.frames(pg, 40);
    await pg.screenshot({ path: `${OUT}/${name}.png` });
  }
  const st = await pg.evaluate(() => { const s = __cd.sim; return { starter: s.map.parcels.find(p => p.starter), bounds: __cd.renderer.cam.bounds, layout: s.state.layout }; });
  console.log(JSON.stringify(st), errs);
  await b.close();
})();
