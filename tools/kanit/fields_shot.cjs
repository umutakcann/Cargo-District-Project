// Tarla/zemin görünümü: kırsal (şehir dışı) yakın ve uzak; düşük ve yüksek kalite.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT, tag = 'x'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  for (const q of ['low', 'high']) {
    const { b, pg, errs } = await L.open(html, { dpr: 1 });
    for (let k = 0; k < 60; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break; if (k % 5 === 0) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
    await pg.evaluate(q => { __cd.guideSkip && __cd.guideSkip(); __cd.ui.guideIntro = null; __cd.updateSettings && __cd.updateSettings({ quality: q }); __cd.bump(); }, q);
    await pg.waitForTimeout(2500);
    const spot = await pg.evaluate(() => { const s = __cd.sim, c = s.map.city, n = s.map.size; const crops = s.map.decor.filter(d => d.kind === 'crop'); const fields = s.map.decor.filter(d => d.kind === 'field');
      const p = crops[Math.floor(crops.length / 2)] || { x: n - 5, y: n - 5 }; return { n, city: c, crops: crops.length, fields: fields.length, x: p.x, y: p.y }; });
    console.log(q, JSON.stringify(spot));
    for (const [nm, z, fx, fy] of [['near', 7, spot.x, spot.y], ['far', 22, spot.x, spot.y], ['city', 9, spot.city.x0 + 10, spot.city.y0 + 14]]) {
      await pg.evaluate(([x, y, z]) => { const c = __cd.renderer.cam; c.resetYaw && c.resetYaw(); c.focus(x, y); c.zoomTo(z); }, [fx, fy, z]);
      await pg.waitForTimeout(1800); await L.frames(pg, 10);
      await pg.screenshot({ path: `${OUT}/${tag}_${q}_${nm}.png` });
    }
    console.log(q, 'errors', JSON.stringify(errs)); await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
