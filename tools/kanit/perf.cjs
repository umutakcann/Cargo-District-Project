const L = require('./lib.cjs');
(async () => {
  const html = process.argv[2];
  const t0 = Date.now();
  const { b, pg, errs } = await L.open(html); if (process.argv[3]) await pg.evaluate(([x, z]) => { window.__fx = x; window.__fz = z; }, [+process.argv[3], +process.argv[4]]);
  const menuMs = Date.now() - t0;
  await pg.locator('[data-test=menu-new]').tap();
  await pg.waitForFunction("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", null, { timeout: 120000 });
  await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.ui.paused = false; __cd.sim.state.chapter.flags.push('guideOff'); __cd.bump(); const p = __cd.sim.map.parcels.find(p => p.starter); const c = __cd.renderer.cam; const fx = +(window.__fx ?? 4), fz = window.__fz ?? (p.y0 + p.y1) / 2; c.focus(fx, fz); c.zoomTo(11); });
  await L.frames(pg, 30);
  const r = await pg.evaluate(async () => {
    const rr = __cd.renderer; const gl = rr.renderer;
    const f0 = rr.frameNo, t0 = performance.now(); let worst = 0, last = t0;
    await new Promise(res => { const tick = () => { const n = performance.now(); worst = Math.max(worst, n - last); last = n; if (rr.frameNo - f0 >= 120) res(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); });
    const dt = performance.now() - t0;
    return { fps: +(120 * 1000 / dt).toFixed(1), worstFrameMs: Math.round(worst), calls: gl.info.render.calls, tris: gl.info.render.triangles, geos: gl.info.memory.geometries, tex: gl.info.memory.textures };
  });
  console.log(JSON.stringify({ html: html.split('/').slice(-3).join('/'), menuMs, ...r, errs: errs.length }));
  await b.close();
})();
