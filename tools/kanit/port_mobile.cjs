const L = require('./lib.cjs');
(async () => {
  const { b, pg, errs } = await L.open(process.argv[2], { viewport: { width: 667, height: 375 }, dpr: 2 });
  await pg.locator('[data-test=menu-new]').tap({ force: true });
  await pg.waitForFunction("window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2", null, { timeout: 120000 });
  // fikstür: depo doğrudan yerleştirilir (yalnız düzen ölçümü)
  await pg.waitForTimeout(1500);
  for (let i = 0; i < 3; i++) { const n = pg.locator('[data-test=guide-next]'); if (await n.count()) { await n.tap({ force: true }); await pg.waitForTimeout(400); } }
  await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(800);
  await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(800);
  await pg.evaluate(() => { const s = __cd.sim, d = s.ownedDepots()[0]; s.state.progress.level = 2; s.state.cash = 9000; d.stock.raw_food = 40; if (!__cd.ui.paused) __cd.togglePause(); __cd.openOperations(d.id); });
  await pg.waitForTimeout(1200);
  await pg.locator('[data-test=ops-port-tab]').tap(); await pg.waitForTimeout(500);
  const small = await pg.evaluate(() => [...document.querySelectorAll('.operations button, .operations select, .operations label.port-auto')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24) || e.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 44 || x[2] < 44));
  console.log('under44', JSON.stringify(small));
  await pg.screenshot({ path: '' + (process.argv[3] || '.') + '/G8_mobile_port_closed.png' });
  console.log('reason', await pg.locator('[data-test=port-panel] [role=status]').innerText()); await pg.evaluate(() => { const s = __cd.sim; s.state.port = { depotId: s.ownedDepots()[0].id, quay: { raw_food: 30 }, transfers: [], voyage: null, autoSail: true, voyages: 0, revenue: 0 }; __cd.bump(); }); await pg.waitForTimeout(500);
  const small2 = await pg.evaluate(() => [...document.querySelectorAll('.operations button, .operations select, .operations label.port-auto')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 24) || e.getAttribute('aria-label'), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 44 || x[2] < 44));
  console.log('under44_open', JSON.stringify(small2));
  await pg.screenshot({ path: '' + (process.argv[3] || '.') + '/G9_mobile_port_open.png' });
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
