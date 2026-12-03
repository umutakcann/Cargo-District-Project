// Aşama B kanıtı: kuruluşu gerçek düğmelerle kurar (yol ucu toolTap kısayolu), sonra AÇIK FİKSTÜR:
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
  const id = await pg.evaluate(() => { const s = __cd.sim, c = s.state.contracts.find(c => c.status === 'open' && !c.internal);
    c.quantity = 16; const src = s.building(c.sourceId); src.stock[c.product] = Math.max(16, src.stock[c.product] || 0); return c.id; });
  log('fixture contract', id);
  await pg.locator('.rail button, nav button').filter({ hasText: /Sözleşme/ }).first().tap({ force: true }); await pg.waitForTimeout(600);
  await pg.locator('[data-test=contract-accept]').first().tap({ force: true }); await pg.waitForTimeout(500);
  await pg.locator('[data-test=assign-btn]:not([disabled])').first().tap({ force: true }); await pg.waitForTimeout(300);
  await pg.evaluate(() => { __cd.follow(null); __cd.setSpeed(4); });
  await pg.waitForTimeout(300); await pg.evaluate(() => __cd.skipTutorial && __cd.skipTutorial());
  const wait = async (cond) => pg.waitForFunction(cond, null, { timeout: 400000, polling: 250 });
  const openActive = async () => { await pg.evaluate(() => { if (!__cd.ui.paused) __cd.togglePause(); __cd.setPanel('contracts'); }); await pg.waitForTimeout(300);
    await pg.locator('[role=tab], .tabs button').filter({ hasText: /Aktif/ }).first().tap({ force: true }).catch(e => log('tab', e.message)); await pg.waitForTimeout(400); };
  await wait(`(()=>{const c=__cd.sim.contract('${id}'),v=__cd.sim.vehicle(c.vehicleId);return v&&v.state==='to_delivery'&&v.cargo>0&&c.delivered===0})()`);
  await openActive(); await shot('B1_trace_trip1'); log('trip1', await pg.locator('[data-test=shipment-trace]').first().getAttribute('data-trip'));
  await pg.evaluate(() => { __cd.setPanel('none'); if (__cd.ui.paused) __cd.togglePause(); });
  await wait(`(()=>{const c=__cd.sim.contract('${id}'),v=__cd.sim.vehicle(c.vehicleId);return v&&v.state==='to_pickup'&&c.delivered===10})()`);
  await openActive(); await shot('B2_trace_between'); log('between', await pg.locator('[data-test=trace-note]').first().textContent());
  await pg.evaluate(() => { __cd.setPanel('none'); if (__cd.ui.paused) __cd.togglePause(); });
  await wait(`(()=>{const c=__cd.sim.contract('${id}'),v=__cd.sim.vehicle(c.vehicleId);return v&&(v.state==='unloading')&&c.delivered===10&&!v.waitingForDock})()`);
  await pg.evaluate(() => __cd.setSpeed(1));
  const dep = await pg.evaluate('__cd.sim.ownedDepots()[0].id');
  await pg.evaluate(d => { __cd.openOperations(d); }, dep); await pg.waitForTimeout(1500); await pg.evaluate(() => { if (!__cd.ui.paused) __cd.togglePause(); }); await pg.waitForTimeout(800); await shot('B3_depot_unload_trip2');
  log('dock', await pg.locator('[data-test=dock-trace]').first().textContent().catch(() => 'no dock-trace'));
  await pg.evaluate(() => { __cd.closeOperations(); if (__cd.ui.paused) __cd.togglePause(); __cd.setSpeed(4); });
  await wait(`__cd.sim.contract('${id}').status==='completed'`);
  log('done', JSON.stringify(await pg.evaluate(`(()=>{const c=__cd.sim.contract('${id}');return {d:c.delivered,l:c.loaded}})()`)), 'errors', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
