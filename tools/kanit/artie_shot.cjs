// 3.31 kanıtı: Artie tanışma kartı, kuruluş rehberi, haber kartı; üç ekran boyutu. Fikstür: haber için seviye 2 (açıkça).
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  for (const [tag, vp] of [['896', { width: 896, height: 414 }], ['667', { width: 667, height: 375 }], ['390p', { width: 390, height: 844 }]]) {
    const { b, pg, errs } = await L.open(html, { viewport: vp, dpr: 2 });
    await pg.locator('[data-test=menu-new]').tap({ force: true });
    for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
      const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
    await pg.waitForSelector('[data-test=guide-intro]', { timeout: 20000 }).catch(async () => { await pg.screenshot({ path: OUT + '/dbg_' + tag + '.png' }); console.log(tag, 'no intro', await pg.evaluate(() => JSON.stringify({ gi: __cd.ui.guideIntro, scr: __cd.ui.screen, modal: __cd.ui.modal, cards: __cd.ui.cards.length }))); }); await pg.waitForFunction(() => !document.querySelector('.comms-card .guide-rest')?.textContent, null, { timeout: 15000 }).catch(() => console.log('typing not finished')); await pg.waitForTimeout(300);
    await pg.screenshot({ path: `${OUT}/A1_intro_${tag}.png` });
    const box = await pg.locator('.comms-card').boundingBox(); console.log(tag, 'card', JSON.stringify(box));
    for (let i = 0; i < 3; i++) { const n = pg.locator('[data-test=guide-next]'); if (await n.count()) { await n.tap({ force: true }); await pg.waitForTimeout(350); } }
    await pg.waitForFunction(() => !document.querySelector('.guide .guide-rest')?.textContent, null, { timeout: 15000 }).catch(() => console.log('typing2')); await pg.screenshot({ path: `${OUT}/A2_founding_${tag}.png` });
    // kuruluş tamamlanır (depo + yol), sonra haber: seviye 2
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(600);
    await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(600);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(500);
    await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, p = s.map.parcels.find(p => p.starter); let ex = null;
      for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && s.map.tiles[y * n + x] === 'road') ex = { x, y };
      if (!g.ui.tool.a) g.toolTap(s.ownedDepots()[0].access); g.toolTap(ex); });
    await pg.waitForTimeout(400); await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(1500);
    await pg.evaluate(() => { const s = __cd.sim; s.state.tutorial.active = false; s.state.tutorial.completed = true; s.state.progress.level = 2; __cd.ui.cards = []; if (!__cd.ui.paused) __cd.togglePause(); __cd.bump(); });
    await pg.waitForSelector('[data-test=narrator-news]', { timeout: 10000 }).catch(() => console.log(tag, 'no news', JSON.stringify(errs)));
    await pg.waitForFunction(() => !document.querySelector('.guide .guide-rest')?.textContent, null, { timeout: 15000 }).catch(() => console.log('typing3')); await pg.screenshot({ path: `${OUT}/A3_news_${tag}.png` });
    const small = await pg.evaluate(() => [...document.querySelectorAll('.guide button')].map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 18), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 44 || x[2] < 44));
    console.log(tag, 'under44', JSON.stringify(small));
    if (await pg.locator('[data-test=news-go]').count()) { await pg.locator('[data-test=news-go]').tap(); await pg.waitForTimeout(800);
      console.log(tag, 'after go', JSON.stringify(await pg.evaluate(() => ({ ops: __cd.ui.operations, flags: __cd.sim.state.chapter.flags.filter(f => f.startsWith('news:')) })))); }
    console.log(tag, 'errors', JSON.stringify(errs)); await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
