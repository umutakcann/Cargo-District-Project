const L = require('./lib.cjs');
(async () => {
  const [html, OUT] = process.argv.slice(2); require('fs').mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html, { dpr: 1 });
  await pg.locator('[data-test=menu-new]').tap();
  await pg.waitForFunction("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", null, { timeout: 120000 });
  await pg.evaluate(() => { const g = __cd; g.ui.guideIntro = null; g.ui.paused = false; g.sim.state.chapter.flags.push('guideOff'); g.bump(); g.focusFounding(); });
  await L.frames(pg, 10);
  await pg.evaluate(() => __cd.confirmBuild());
  await L.frames(pg, 10);
  const d = await pg.evaluate(() => { const d = __cd.sim.ownedDepots()[0]; return { x: d.x + d.w / 2, z: d.y + d.h / 2 }; });
  for (const [zoom, yaw, name] of [[4.5, 0, 'near'], [4.5, Math.PI, 'near_back'], [8, 0, 'mid']]) {
    await pg.evaluate(([x, z, zoom, yaw]) => { const c = __cd.renderer.cam; __cd.setTool(null); __cd.setMode('select'); c.focus(x, z); c.zoomTo(zoom); c.rotateBy(yaw); }, [d.x, d.z, zoom, yaw]);
    await L.frames(pg, 40);
    await pg.screenshot({ path: `${OUT}/${name}.png` });
  }
  console.log(errs.slice(0, 3));
  await b.close();
})();
