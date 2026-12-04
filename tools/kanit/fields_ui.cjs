// 3.33 kanıtı: kuruluş → Artie tarla haberi → örnek tarla kartı → oyuncu buğday eker (önizleme + Ek) → zaman ileri → traktör.
// Fikstür (açıkça): öğretici kapatılır; zaman sim.step ile ileri alınır; yer araması oyun kuralıyla (fieldPreviewReason).
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  for (const [tag, vp] of [['667', { width: 667, height: 375 }], ['390p', { width: 390, height: 844 }]]) {
    const { b, pg, errs } = await L.open(html, { viewport: vp, dpr: 2, keepGuide: false });
    await pg.locator('[data-test=menu-new]').tap({ force: true });
    for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
      const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
    await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.bump(); }); await pg.waitForTimeout(300);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(600);
    await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(600);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(500);
    await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, p = s.map.parcels.find(p => p.starter); let ex = null;
      for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && s.map.tiles[y * n + x] === 'road') ex = { x, y };
      if (!g.ui.tool.a) g.toolTap(s.ownedDepots()[0].access); g.toolTap(ex); });
    await pg.waitForTimeout(400); await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(1500);
    await pg.evaluate(() => { const s = __cd.sim; s.state.tutorial.active = false; s.state.tutorial.completed = true; __cd.ui.cards = []; if (!__cd.ui.paused) __cd.togglePause(); __cd.bump(); });
    await pg.waitForSelector('[data-test=narrator-news]', { timeout: 10000 }).catch(() => console.log(tag, 'no news'));
    await pg.waitForFunction(() => !document.querySelector('.guide .guide-rest')?.textContent, null, { timeout: 15000 }).catch(() => {});
    await pg.screenshot({ path: `${OUT}/U1_news_${tag}.png` });
    await pg.locator('[data-test=news-go]').tap({ force: true }); await pg.waitForTimeout(1200); await L.frames(pg, 6);
    await pg.screenshot({ path: `${OUT}/U2_sample_card_${tag}.png` });
    console.log(tag, 'card', await pg.locator('[data-test=field-line]').textContent().catch(() => 'none'));
    // ürün listesi
    await pg.locator('[data-test=field-done]').tap({ force: true }); await pg.waitForTimeout(300);
    await pg.locator('[data-test=crop-wheat]').tap({ force: true }); await pg.waitForTimeout(300);
    await pg.screenshot({ path: `${OUT}/U3_crop_pick_${tag}.png` });
    const spot = await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, tool = g.ui.tool;
      for (let y = 0; y < n - 3; y++) for (let x = 0; x < n - 3; x++) { tool.at = { x, y }; const road = [[x - 1, y + 1], [x + 3, y + 1], [x + 1, y - 1], [x + 1, y + 3], [x - 1, y], [x + 3, y], [x, y - 1], [x, y + 3], [x - 1, y + 2], [x + 3, y + 2], [x + 2, y - 1], [x + 2, y + 3]].some(([a, b]) => s.map.tiles[b * n + a] === 'road' && s.connected({ x: a, y: b }));
        if (!g.fieldPreviewReason() && s.ownsTile(x, y) && road) { tool.at = null; return { x, y }; } }
      tool.at = null; return null; });
    console.log(tag, 'spot', JSON.stringify(spot));
    await pg.evaluate(([x, y]) => { __cd.toolTap({ x: x + 1, y: y + 1 }); __cd.renderer.cam.focus(x + 1.5, y + 1.5); __cd.renderer.cam.zoomTo(7); }, [spot.x, spot.y]);
    await pg.waitForTimeout(900); await L.frames(pg, 6);
    await pg.screenshot({ path: `${OUT}/U4_preview_${tag}.png` });
    const small = await pg.evaluate(() => [...document.querySelectorAll('.field-bar button')].map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 18), Math.round(r.width), Math.round(r.height)]; }).filter(x => x[1] < 44 || x[2] < 44));
    console.log(tag, 'under44', JSON.stringify(small));
    const cash0 = await pg.evaluate(() => __cd.sim.state.cash);
    await pg.locator('[data-test=field-plant]').tap({ force: true }); await pg.waitForTimeout(800); await L.frames(pg, 6);
    console.log(tag, 'planted', JSON.stringify(await pg.evaluate(c => ({ n: __cd.sim.state.fields.length, spent: c - __cd.sim.state.cash }), cash0)));
    await pg.screenshot({ path: `${OUT}/U5_planted_${tag}.png` });
    // zaman ileri: hasada kadar (sim adımı), traktör görüntüsü
    console.log(tag, 'before ff', await pg.locator('[data-test=field-line]').textContent().catch(() => '-'));
    await pg.screenshot({ path: `${OUT}/U5b_waiting_${tag}.png` });
    // fikstür (açıkça): depo stoğu boşaltılır (satış/sözleşme yerine), böylece traktör çıkabilir
    await pg.evaluate(() => { const s = __cd.sim; for (const d of s.ownedDepots()) d.stock = {}; const f = s.state.fields[s.state.fields.length - 1]; for (let i = 0; i < 40000 && f.harvestAt == null; i++) s.step(); for (let i = 0; i < 70; i++) s.step(); __cd.bump(); });
    await pg.waitForTimeout(600); await L.frames(pg, 6);
    await pg.screenshot({ path: `${OUT}/U6_tractor_${tag}.png` });
    console.log(tag, 'line', await pg.locator('[data-test=field-line]').textContent().catch(() => 'no card'));
    console.log(tag, 'errors', JSON.stringify(errs)); await b.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
