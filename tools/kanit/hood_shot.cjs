// Aşama C kanıtı: kuruluş (gerçek düğmeler; yol uçları toolTap KISAYOLU) → komşu parsel satın al → aynı açıdan ÖNCE →
// parsele yol + ev şantiyesi (kamera artı işaretiyle yerleşim, gerçek onay) → minibüsle malzeme (Ata düğmesi) → ev + sakin → aynı açıdan SONRA.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html, { dpr: 2 });
  const shot = async n => { await L.frames(pg, 30); await pg.screenshot({ path: `${OUT}/${n}.png` }); };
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
  await pg.waitForTimeout(400); await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(1000);
  await pg.evaluate(() => __cd.skipTutorial && __cd.skipTutorial());
  // arazi: oyuncu gibi parsel seçer; satın alınabilir ilk komşu parsel
  await pg.evaluate(() => __cd.setBuildTab('land')); await pg.waitForTimeout(400);
  const plot = await pg.evaluate(async () => { const g = __cd; for (const p of g.sim.map.parcels) { if (p.starter) continue;
      g.ui.tool.selected = p.id; g.bump(); await new Promise(r => setTimeout(r, 60));
      if (document.querySelector('[data-test=buy-land]:not([disabled])')) return { id: p.id, x0: p.x0, x1: p.x1, y0: p.y0, y1: p.y1 }; } return null; });
  log('plot', JSON.stringify(plot));
  const view = async () => { await pg.evaluate(p => { const c = __cd.renderer.cam; c.resetYaw && c.resetYaw(); c.focus((p.x0 + p.x1 + 1) / 2, (p.y0 + p.y1 + 1) / 2); c.zoomTo(13); }, plot); await pg.waitForTimeout(900); };
  await view(); await shot('C0_map_before');
  await pg.locator('[data-test=buy-land]').tap({ force: true }); await pg.waitForTimeout(600);
  await pg.evaluate(id => { __cd.ui.tool.selected = id; __cd.bump(); }, plot.id); await pg.waitForTimeout(400); await shot('C1_card_before');
  log('before', await pg.locator('[data-test=parcel-impact]').innerText().catch(e => 'none ' + e.message));
  // yol: depo girişinden parsel ortasına
  const mid = { x: (plot.x0 + plot.x1) >> 1, y: (plot.y0 + plot.y1) >> 1 };
  await pg.evaluate(() => __cd.setTool({ kind: 'road', road: 'local', a: null, b: null, flip: false })); await pg.waitForTimeout(400);
  await pg.evaluate(m => { const g = __cd; g.toolTap(g.sim.ownedDepots()[0].access); g.toolTap(m); }, mid); await pg.waitForTimeout(500);
  log('road plan', JSON.stringify(await pg.evaluate('__cd.ui.roadPlan && {ok:__cd.ui.roadPlan.ok,cost:__cd.ui.roadPlan.cost,reason:__cd.ui.roadPlan.reason}')));
  await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(800);
  // ev: inşa → ev; kamerayı parsel içinde gezdirerek geçerli yer bul (artı işareti = yerleşim noktası)
  await pg.evaluate(() => __cd.setTool({ kind: 'place', def: 'house', rot: 0 })); await pg.waitForTimeout(300);
  let placed = false;
  for (let dy = -4; dy <= 4 && !placed; dy++) for (let dx = -4; dx <= 4 && !placed; dx++) {
    for (const rot of [0, 1, 2, 3]) {
      await pg.evaluate(([x, y, r]) => { if (__cd.ui.tool.rot !== r) __cd.setTool({ kind: 'place', def: 'house', rot: r }); __cd.renderer.cam.focus(x + .5, y + .5); }, [mid.x + dx, mid.y + dy, rot]);
      await L.frames(pg, 4);
      const ok = await pg.evaluate(p => { const q = __cd.ui.placement; return !!(q && q.ok && q.x >= p.x0 && q.x <= p.x1 && q.y >= p.y0 && q.y <= p.y1); }, plot);
      if (ok) { const n0 = await pg.evaluate('__cd.sim.state.buildings.length');
        await pg.locator('[data-test=confirm-place]').first().tap({ force: true }).catch(() => {});
        await pg.waitForTimeout(400);
        if (await pg.evaluate('__cd.sim.state.buildings.length') > n0) { placed = true; break; }
        log('rejected', JSON.stringify(await pg.evaluate('(__cd.ui.toasts||[]).slice(-1).map(t=>t.text)')));
        await pg.evaluate(() => __cd.setTool({ kind: 'place', def: 'house', rot: 0 })); }
    }
  }
  log('house placed', placed); await pg.waitForTimeout(600);
  await pg.evaluate(() => { __cd.setTool && __cd.setPanel('none'); __cd.setBuildTab && 0; });
  // malzeme: Sözleşmeler → Aktif/kabul edilmiş iç iş → Ata
  await pg.evaluate(() => { __cd.ui.mode = 'select'; __cd.setPanel('contracts'); }); await pg.waitForTimeout(500);
  await pg.locator('[role=tab], .tabs button').filter({ hasText: /Aktif/ }).first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(400);
  const assign = pg.locator('[data-test=assign-btn]:not([disabled])');
  log('assign buttons', await assign.count()); if (await assign.count()) await assign.first().tap({ force: true });
  await pg.evaluate(() => { __cd.setPanel('none'); __cd.setSpeed(4); });
  const site = await pg.evaluate(p => { const b = __cd.sim.state.buildings.find(b => b.kind !== 'depot' && b.x >= p.x0 && b.x <= p.x1 && b.y >= p.y0 && b.y <= p.y1); return b && b.id; }, plot);
  log('site', site);
  // sonraki teslimatlar için oyuncu yine Ata der (araç boşa çıktıkça)
  for (let k = 0; k < 400; k++) {
    const st = await pg.evaluate(id => { const s = __cd.sim, b = s.building(id), v = s.state.vehicles[0];
      return { kind: b && b.kind, res: b && b.residents || 0, v: v.state, open: s.state.contracts.some(c => c.internal && c.destId === id && c.status === 'accepted' && !c.vehicleId) }; }, site);
    if (st.kind === 'house' && st.res >= 1) break;
    if (st.v === 'idle' && st.open) { await pg.evaluate(() => __cd.setPanel('contracts')); await pg.waitForTimeout(300);
      await pg.locator('[role=tab], .tabs button').filter({ hasText: /Aktif/ }).first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(300);
      if (await assign.count()) await assign.first().tap({ force: true }); await pg.evaluate(() => __cd.setPanel('none')); }
    await pg.waitForTimeout(1500);
  }
  await pg.evaluate(() => { __cd.setSpeed(1); if (!__cd.ui.paused) __cd.togglePause(); });
  log('house', JSON.stringify(await pg.evaluate(id => { const b = __cd.sim.building(id); return { kind: b.kind, res: b.residents }; }, site)));
  await pg.evaluate(() => __cd.setBuildTab('land')); await pg.waitForTimeout(300);
  await pg.evaluate(id => { __cd.ui.tool.selected = id; __cd.bump(); }, plot.id); await view(); await shot('C2_map_after_card');
  log('after', await pg.locator('[data-test=parcel-impact]').innerText().catch(e => 'none ' + e.message));
  await pg.evaluate(() => { __cd.ui.tool = null; __cd.ui.mode = 'select'; __cd.bump(); }); await view(); await shot('C3_map_after');
  log('errors', JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
