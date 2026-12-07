// UI denetimi: kuruluş sonrası ana ekran ve paneller; yatay 896×414 ve dikey 390×844. Fikstür: öğretici kapatılır, zaman sim.step ile 120 sn ileri.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  for (const [tag, vp] of [['896', { width: 896, height: 414 }], ['390p', { width: 390, height: 844 }]]) {
    const { b, pg, errs } = await L.open(html, { viewport: vp, dpr: 1, keepGuide: false });
    await pg.locator('[data-test=menu-new]').tap({ force: true });
    for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
      const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
    await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.bump(); }); await pg.waitForTimeout(300);
    await pg.screenshot({ path: `${OUT}/${tag}_00_founding.png` });
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(600);
    await pg.screenshot({ path: `${OUT}/${tag}_01_place_depot.png` });
    await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(600);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(500);
    await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, p = s.map.parcels.find(p => p.starter); let ex = null;
      for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && s.map.tiles[y * n + x] === 'road') ex = { x, y };
      if (!g.ui.tool.a) g.toolTap(s.ownedDepots()[0].access); g.toolTap(ex); });
    await pg.waitForTimeout(400); await pg.screenshot({ path: `${OUT}/${tag}_02_road_plan.png` });
    await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(1500);
    await pg.screenshot({ path: `${OUT}/${tag}_03_after_road.png` });
    await pg.evaluate(() => { const s = __cd.sim; for (let i = 0; i < 1200; i++) s.step(); __cd.bump(); });
    await pg.waitForTimeout(1200); await pg.screenshot({ path: `${OUT}/${tag}_04_main.png` });
    const shot = async (name, fn) => { await pg.evaluate(fn); await pg.waitForTimeout(900); await pg.screenshot({ path: `${OUT}/${tag}_${name}.png` }); };
    await shot('05_contracts', () => { __cd.setPanel('contracts'); });
    await shot('06_fleet', () => { __cd.setPanel('none'); __cd.setPanel('fleet'); });
    await shot('07_company', () => { __cd.setPanel('none'); __cd.openCompany('district'); });
    await shot('08_build', () => { __cd.setPanel('none'); __cd.setMode('build'); __cd.setTool(null); __cd.setBuildTab('homes'); });
    await shot('09_depot_select', () => { __cd.setMode('select'); __cd.select({ type: 'building', id: __cd.sim.ownedDepots()[0].id }); });
    await shot('11_inbox', () => { __cd.select(null); __cd.toggleInbox && __cd.toggleInbox(true); });
    await shot('12_main_noguide', () => { __cd.toggleInbox && __cd.toggleInbox(false); const s = __cd.sim; s.state.tutorial.active = false; s.state.tutorial.completed = true; s.state.chapter.flags.push('guideOff'); __cd.ui.cards = []; __cd.bump(); });
    await shot('10_operations', () => { __cd.openOperations(__cd.sim.ownedDepots()[0].id); });
    // dokunma hedefleri (tüm görünür düğmeler)
    await pg.evaluate(() => { __cd.ui.operations = null; __cd.select(null); __cd.bump(); }); await pg.waitForTimeout(400);
    const small = await pg.evaluate(() => [...document.querySelectorAll('button, [role=button]')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 44 || x[2] < 44));
    console.log(tag, 'under44', JSON.stringify(small));
    console.log(tag, 'errors', JSON.stringify(errs)); await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
