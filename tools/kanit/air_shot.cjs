// Aşama D kanıtı: kuruluş sonra depo → Hava kargo sekmesi (hava/kara kartı, liman etiketi).
// ilk dış sözleşme 16 birime çekilir ve kaynakta 16 birim sağlanır. Kabul/ata gerçek düğmelerle.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html, { dpr: 2 });
  const shot = async n => { await L.frames(pg, 20); await pg.screenshot({ path: `${OUT}/${n}.png` }); };
  const log = (...a) => console.log(...a);
  await pg.locator('[data-test=menu-new]').tap({ force: true });
  await pg.waitForFunction("window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2", null, { timeout: 120000 });
  for (let i = 0; i < 3; i++) { const n = pg.locator('[data-test=guide-next]'); if (await n.count()) { await n.tap({ force: true }); await pg.waitForTimeout(300); } }
  await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(600);
  await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(600);
  await pg.locator('[data-test=founding-focus]').first().tap({ force: true }).catch(() => pg.locator('[data-test=chapter-go]').tap({ force: true }));
  await pg.waitForTimeout(500);
  await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, p = s.map.parcels.find(p => p.starter); let ex = null;
    for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && s.map.tiles[y * n + x] === 'road') ex = { x, y };
    if (!g.ui.tool.a) g.toolTap(s.ownedDepots()[0].access); g.toolTap(ex); });
  await pg.waitForTimeout(400); await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(1200);
  await pg.evaluate(() => { __cd.skipTutorial && __cd.skipTutorial(); const d = __cd.sim.ownedDepots()[0]; __cd.openOperations(d.id); __cd.operationsView('air'); });
  await pg.waitForTimeout(1500); await pg.evaluate(() => document.querySelector('[data-test=air-vs-land]').scrollIntoView({ block: 'center' })); await pg.waitForTimeout(300); await shot('D1_air_vs_land');
  log('card', await pg.locator('[data-test=air-vs-land]').innerText().catch(e => 'none ' + e.message));
  log('errors', JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
