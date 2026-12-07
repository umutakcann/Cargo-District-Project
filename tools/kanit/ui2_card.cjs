// UI-2 kanıtı: binaya dokununca bağlamsal kart. Yatay 896×414 ve dikey 390×844; kendi depo, oyuncu konutu (şantiye → bitmiş), şehir binası.
// Kullanım: node tools/kanit/ui2_card.cjs <html> <çıkış> [etiket]   (eski sürümle karşılaştırma için aynı betik eski derlemede de çalışır)
// Fikstür (test kısayolu): öğretici kapatılır, +20000 para, sim.step ile zaman ileri; konut yeri debug kancasıyla aranır; şantiye malzemesi tamamlanmış sayılır.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT, label = 'yeni'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const report = {};
  for (const [tag, vp] of [['896', { width: 896, height: 414 }], ['390p', { width: 390, height: 844 }]]) {
    const { b, pg, errs } = await L.open(html, { viewport: vp, dpr: 1, keepGuide: false });
    await pg.locator('[data-test=menu-new]').tap({ force: true });
    for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
      const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
    await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.bump(); }); await pg.waitForTimeout(300);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(500);
    await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(500);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(400);
    await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, p = s.map.parcels.find(p => p.starter); let ex = null;
      for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && s.map.tiles[y * n + x] === 'road') ex = { x, y };
      if (!g.ui.tool.a) g.toolTap(s.ownedDepots()[0].access); g.toolTap(ex); });
    await pg.waitForTimeout(300); await pg.locator('[data-test=confirm-road]').tap({ force: true }); await pg.waitForTimeout(800);
    await pg.evaluate(() => { const s = __cd.sim; s.state.tutorial.active = false; s.state.tutorial.completed = true; s.state.chapter.flags.push('guideOff'); __cd.ui.cards = []; s.state.money += 20000; for (let i = 0; i < 600; i++) s.step(); __cd.bump(); });
    // konut yerleştir (yerleştirme aracının kendi kontrolüyle geçerli ilk yer)
    const placed = await pg.evaluate(() => { const g = __cd, s = g.sim, d = s.ownedDepots()[0];
      g.setMode('build'); g.setTool({ kind: 'place', def: 'house', rot: 0 });
      for (let r = 2; r < 14; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) for (let rot = 0; rot < 4; rot++) {
        g.ui.tool.rot = rot; g.buildTileChanged({ x: d.x + dx, y: d.y + dy });
        if (g.ui.placement?.ok) { g.confirmBuild(); g.setTool(null); g.setMode('select'); return s.state.buildings.filter(b => b.builtBy === 'player' && b.kind !== 'depot').map(b => b.id).pop(); } }
      g.setTool(null); g.setMode('select'); return null; });
    const shot = async (name, fn) => { await pg.evaluate(fn); await pg.waitForTimeout(900); await pg.screenshot({ path: `${OUT}/${label}_${tag}_${name}.png` }); };
    const card = () => pg.evaluate(() => { const c = document.querySelector('[data-test=action-menu]'); if (!c) return null; const r = c.getBoundingClientRect();
      const btn = [...c.querySelectorAll('button')].filter(e => e.offsetParent).map(e => { const q = e.getBoundingClientRect(); return [e.dataset.test, Math.round(q.width), Math.round(q.height)]; });
      return { h: Math.round(r.height), w: Math.round(r.width), top: Math.round(r.top), mapFree: +(1 - (r.width * r.height) / (innerWidth * innerHeight)).toFixed(2), btn,
        name: c.querySelector('[data-test=sel-name]')?.textContent ?? null, status: c.querySelector('[data-test=sel-status]')?.textContent ?? null }; });
    const r = report[tag] = { placed };
    await shot('01_depot', () => __cd.select({ type: 'building', id: __cd.sim.ownedDepots()[0].id })); r.depot = await card();
    if (placed) { await shot('02_site', (id) => __cd.select({ type: 'building', id: __cd.sim.state.buildings.filter(b => b.builtBy === 'player' && b.kind !== 'depot').pop().id })); r.site = await card(); }
    // şantiyeyi bitir: zaman ileri (kamyon malzemeyi taşır); bitmezse rapora yazılır
    await pg.evaluate(() => { __cd.select(null); const s = __cd.sim; for (const b of s.state.buildings) if (b.kind === "site" && b.builtBy === "player" && b.construction) { b.construction.delivered = b.construction.required; b.construction.phase = "foundation"; } for (let i = 0; i < 6000 && s.state.buildings.some(b => b.kind === 'site' && b.builtBy === 'player'); i++) s.step(); __cd.bump(); });
    const house = await pg.evaluate(() => __cd.sim.state.buildings.find(b => b.builtBy === 'player' && b.kind === 'house')?.id ?? null); r.houseDone = !!house;
    if (house) {
      await shot('03_house', () => __cd.select({ type: 'building', id: __cd.sim.state.buildings.find(b => b.builtBy === 'player' && b.kind === 'house').id })); r.house = await card();
      const more = pg.locator('[data-test=act-more]');
      if (await more.count()) { await more.tap(); await pg.waitForTimeout(500); await pg.screenshot({ path: `${OUT}/${label}_${tag}_04_house_more.png` }); r.houseMore = await card(); }
    }
    await shot('05_city', () => { const s = __cd.sim; const c = s.state.buildings.find(b => !b.owned && !b.builtBy && b.kind !== 'house' && b.kind !== 'bridge') ; __cd.select({ type: 'building', id: c.id }); }); r.city = await card();
    r.errors = errs; console.log(tag, JSON.stringify(r)); await b.close();
  }
  fs.writeFileSync(`${OUT}/${label}_rapor.json`, JSON.stringify(report, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
