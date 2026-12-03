// Kuruluş akışını gerçek düğmelerle oynar. Haritadaki iki yol ucu noktası game.toolTap ile verilir
// (dokunmatik ışın izleme yerine; KISAYOL olarak raporlanır). Para/zaman hilesi yok; hız 4× düğmesiyle.
const L = require('./lib.cjs');
const fs = require('fs');
(async () => {
  const [html, OUT, tag = ''] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html);
  const log = (...a) => console.log(...a);
  const shot = async (n) => { await L.frames(pg, 20); await pg.screenshot({ path: `${OUT}/${n}.png` }); };
  const t0 = Date.now();
  await pg.locator('[data-test=menu-new]').tap({ force: true });
  await pg.waitForFunction("window.__cd && __cd.renderer && __cd.renderer.frameNo > 2 && __cd.ui.screen==='game'", null, { timeout: 120000 });
  await shot('10_intro');
  for (let i = 0; i < 3; i++) { const n = pg.locator('[data-test=guide-next]'); if (await n.count()) { await n.tap({ force: true }); await pg.waitForTimeout(400); } }
  await shot('11_task');
  await pg.locator('[data-test=founding-focus]').first().tap({ force: true });
  await pg.waitForTimeout(800);
  await shot('12_depot_ghost');
  log('placement', JSON.stringify(await pg.evaluate('__cd.ui.placement && {ok:__cd.ui.placement.ok,x:__cd.ui.placement.x,y:__cd.ui.placement.y}')));
  await pg.locator('[data-test=confirm-place]').tap({ force: true });
  await pg.waitForTimeout(800);
  await shot('13_depot_placed');
  const f = pg.locator('[data-test=founding-focus]');
  if (await f.count()) await f.first().tap({ force: true }); else await pg.locator('[data-test=chapter-go]').tap({ force: true });
  await pg.waitForTimeout(600);
  const ends = await pg.evaluate(() => { const g = __cd; const d = g.sim.ownedDepots()[0]; const n = g.sim.map.size; const p = g.sim.map.parcels.find(p => p.starter);
    let ex = null; for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && g.sim.map.tiles[y * n + x] === 'road') ex = { x, y };
    for (let x = p.x0; x <= p.x1 && !ex; x++) for (const y of [p.y0 - 1, p.y1 + 1]) if (y >= 0 && y < n && g.sim.map.tiles[y * n + x] === 'road') ex = { x, y };
    return { a: d.access, b: ex, cash: g.sim.state.cash, tool: g.ui.tool && g.ui.tool.kind }; });
  log('road ends', JSON.stringify(ends), 'preset a', JSON.stringify(await pg.evaluate('__cd.ui.tool && __cd.ui.tool.a')));
  await pg.evaluate((e) => { if (!__cd.ui.tool.a) __cd.toolTap(e.a); __cd.toolTap(e.b); }, ends);
  await pg.waitForTimeout(500);
  await shot('14_road_plan');
  log('plan', JSON.stringify(await pg.evaluate('__cd.ui.roadPlan && {ok:__cd.ui.roadPlan.ok, cost:__cd.ui.roadPlan.cost, n:__cd.ui.roadPlan.tiles.length, reason:__cd.ui.roadPlan.reason}')));
  await pg.locator('[data-test=confirm-road]').tap({ force: true });
  await pg.waitForTimeout(1500);
  await shot('15_road_built');
  log('after road', JSON.stringify(await pg.evaluate('({cash:__cd.sim.state.cash, flags:__cd.sim.state.chapter.flags, tut:__cd.sim.state.tutorial, mode:__cd.ui.mode})')));
  // sözleşmeler
  const cbtn = pg.locator('.rail button, nav button').filter({ hasText: /Sözleşme/ }).first();
  await cbtn.tap({ force: true }); await pg.waitForTimeout(800);
  await shot('16_contracts');
  await pg.locator('[data-test=contract-accept]').first().tap({ force: true }); await pg.waitForTimeout(600);
  await pg.waitForSelector('[data-test=assign-btn]:not([disabled])', { timeout: 20000 }).catch(e => log('no assign btn', e.message));
  await pg.waitForTimeout(800);
  log('hit', await pg.evaluate(() => { const b = document.querySelector('[data-test=assign-btn]:not([disabled])'); if (!b) return 'none'; const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return JSON.stringify({ r: [r.x, r.y, r.width, r.height], hit: e && (e.className + '|' + e.tagName + '|' + (e.getAttribute('data-test') || '')), same: e === b || b.contains(e) }); }));
  await pg.locator('[data-test=assign-btn]:not([disabled])').first().tap({ force: true }).catch(e => log('assign fail', e.message));
  await pg.waitForTimeout(400);
  log('after assign', JSON.stringify(await pg.evaluate('({c:__cd.sim.state.contracts.filter(c=>!c.internal&&c.status!=="open").map(c=>c.status), panel:__cd.ui.panel, following:__cd.ui.following})')));
  await pg.waitForTimeout(600);
  await shot('17_assigned');
  const fb = pg.locator('[data-test=follow-btn]'); if (await fb.count()) await fb.first().tap({ force: true });
  for (let k = 0; k < (process.env.QUICK ? 0 : 5); k++) { await L.frames(pg, 90); await shot(`18_truck_${k}`); log('veh', JSON.stringify(await pg.evaluate('__cd.sim.state.vehicles.map(v=>({s:v.state,c:v.cargo,p:v.cargoProduct}))')), 'cash', await pg.evaluate('__cd.sim.state.cash')); }
  await pg.evaluate('__cd.setSpeed(4)');
  if (!process.env.QUICK) await pg.waitForFunction("__cd.sim.state.progress.totalDeliveries > 0", null, { timeout: 400000, polling: 1000 }).catch(e => log('no delivery', e.message));
  await pg.waitForFunction("__cd.ui.modal && __cd.ui.modal.kind==='first-receipt'", null, { timeout: 120000 }).catch(e => log('no receipt modal')); await pg.waitForTimeout(800); log('modal', JSON.stringify(await pg.evaluate('__cd.ui.modal')));
  await shot('19_receipt');
  log('receipt', await pg.locator('[data-test=first-receipt]').count(), await pg.locator('[data-test=receipt-net]').textContent().catch(()=>null), 'wall s', (Date.now() - t0) / 1000, 'simtime', await pg.evaluate('__cd.sim.state.time'));
  log('errors', errs.slice(0, 5));
  await b.close();
})();
