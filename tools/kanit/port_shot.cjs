// Aşama G kanıtı: liman zinciri gerçek düğmelerle. Fikstür (açıkça): seviye 2, liman açma parası ve depo stoğu 30 birim.
// Süre atlatma: sim.step döngüsü (oyun içi zaman ilerletme; test kısayolu olarak raporlanır).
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
  const fx = await pg.evaluate(() => { __cd.skipTutorial && __cd.skipTutorial(); const s = __cd.sim, d = s.ownedDepots()[0];
    s.state.progress.level = Math.max(2, s.state.progress.level); s.state.cash = Math.max(s.state.cash, 4000); d.stock.raw_food = Math.max(30, d.stock.raw_food ?? 0);
    if (!__cd.ui.paused) __cd.togglePause(); __cd.openOperations(d.id); return { level: s.state.progress.level, cash: s.state.cash, stock: d.stock.raw_food }; });
  log('fixture', JSON.stringify(fx));
  await pg.waitForTimeout(800);
  await pg.locator('[data-test=ops-port-tab]').tap(); await pg.waitForTimeout(600); await shot('G1_port_closed');
  await pg.locator('[data-test=port-open]').tap(); await pg.waitForTimeout(400);
  await pg.locator('[data-test=port-stage]').tap(); await pg.waitForTimeout(200); await pg.locator('[data-test=port-stage]').tap(); await pg.waitForTimeout(400);
  await shot('G2_port_staging');
  log('staging', (await pg.locator('[data-test=port-panel]').innerText()).replace(/\n/g, ' | '));
  await pg.evaluate(() => { const s = __cd.sim; const t0 = s.state.time; while (s.state.time - t0 < 90) s.step(); __cd.bump(); });
  await pg.waitForTimeout(500); await pg.evaluate(() => document.querySelector('[data-test=port-ship]').scrollIntoView({ block: 'center' })); await shot('G3_port_quay_loaded');
  log('quay', (await pg.locator('[data-test=port-panel]').innerText()).replace(/\n/g, ' | '));
  // dünya görünümü: rıhtımda gemi + yük
  await pg.evaluate(() => { __cd.closeOperations(); const c = __cd.renderer.cam, p = __cd.renderer.world.portShip; c.resetYaw && c.resetYaw(); c.focus(-6, p.z - 3.5); c.zoomTo(7); });
  await pg.waitForTimeout(300); { const sk = pg.getByText('Öğreticiyi geç'); if (await sk.count()) { await sk.first().tap({ force: true }); await pg.waitForTimeout(400); } }
  await pg.waitForTimeout(1500); await shot('G4_world_ship_docked'); log('shipvis', JSON.stringify(await pg.evaluate(() => { const p = __cd.renderer.world.portShip; return [p.ship.visible, p.ship.position.x, p.cargo.count, __cd.renderer.frameNo, __cd.renderer.cam.target]; })));
  await pg.evaluate(() => { const d = __cd.sim.ownedDepots()[0]; __cd.openOperations(d.id); __cd.operationsView('port'); });
  await pg.waitForTimeout(800);
  const cash0 = await pg.evaluate(() => __cd.sim.state.cash);
  await pg.locator('[data-test=port-sail]').tap(); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const s = __cd.sim; const t0 = s.state.time; while (s.state.time - t0 < 30) s.step(); __cd.closeOperations(); const c = __cd.renderer.cam, p = __cd.renderer.world.portShip; c.focus(-6, p.z - 3.5); c.zoomTo(7); });
  await pg.waitForTimeout(1500); await shot('G5_world_ship_leaving');
  await pg.evaluate(() => { const s = __cd.sim; const t0 = s.state.time; while (s.state.time - t0 < 30) s.step(); const d = s.ownedDepots()[0]; __cd.openOperations(d.id); __cd.operationsView('port'); });
  await pg.waitForTimeout(800); await pg.evaluate(() => document.querySelector('[data-test=port-ship]').scrollIntoView({ block: 'center' })); await shot('G6_port_at_sea');
  log('sea', (await pg.locator('[data-test=port-panel]').innerText()).replace(/\n/g, ' | '));
  await pg.evaluate(() => { const s = __cd.sim; const t0 = s.state.time; while (s.state.time - t0 < 260) s.step(); __cd.bump(); });
  const res = await pg.evaluate(c0 => { const p = __cd.sim.state.port; return { voyages: p.voyages, revenue: p.revenue, cashDelta: __cd.sim.state.cash - c0, voyage: p.voyage }; }, cash0);
  log('result', JSON.stringify(res));
  await pg.evaluate(() => { const d = __cd.sim.ownedDepots()[0]; __cd.openOperations(d.id); __cd.operationsView('port'); });
  await pg.waitForTimeout(800); await pg.evaluate(() => document.querySelector('[data-test=port-ship]').scrollIntoView({ block: 'start' })); await shot('G7_port_paid');
  log('errors', JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
