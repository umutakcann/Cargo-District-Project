const L = require('./lib.cjs');
(async () => {
  const [html, OUT] = process.argv.slice(2); require('fs').mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html);
  await pg.locator('[data-test=menu-new]').tap();
  await pg.waitForFunction("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", null, { timeout: 120000 });
  await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.bump(); });
  const p = await pg.evaluate(() => __cd.sim.map.parcels.find(p => p.starter));
  for (const [x, z, zoom, yaw, name] of [[3, (p.y0 + p.y1) / 2, 11, 0, 'a_start'], [-2, (p.y0 + p.y1) / 2, 7, 0, 'b_close'], [4, (p.y0+p.y1)/2, 22, 0, 'c_far'], [3, (p.y0+p.y1)/2, 11, Math.PI, 'd_back']]) {
    await pg.evaluate(([x, z, zoom, yaw]) => { const c = __cd.renderer.cam; c.focus(x, z); c.zoomTo(zoom); c.rotateBy(yaw); }, [x, z, zoom, yaw]);
    await L.frames(pg, 40);
    await pg.screenshot({ path: `${OUT}/${name}.png` });
  }
  console.log(errs.slice(0, 5));
  await b.close();
})();
