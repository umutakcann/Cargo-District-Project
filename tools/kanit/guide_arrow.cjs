// 3.35.1 kanıtı: rehber oku/halkası yalnız görünen hedefte; "teslimat" adımında hız düğmesi yalnız duraklatılmışken.
// Dikey 414×896 (telefon). Test kısayolu: öğretici adımı __cd ile doğrudan seçilir.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT, label = 'yeni'] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html, { viewport: { width: 414, height: 896 }, dpr: 1, keepGuide: true });
  await pg.locator('[data-test=menu-new]').tap({ force: true });
  for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
    const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
  await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.bump(); }); await pg.waitForTimeout(300);
  await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(500);
  await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(1500);
  const probe = () => pg.evaluate(() => { const ring = document.querySelector('.guide-ring'); const arrow = !!document.querySelector('.guide-arrow');
    let hit = null; if (ring) { const r = ring.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); hit = e ? e.tagName + '.' + (e.className?.baseVal ?? e.className) : null; }
    const coach = document.querySelector('.guide-coach')?.getBoundingClientRect();
    return { arrow, ring: !!ring, hitUnderRing: hit, text: ((document.querySelector('.guide-text')?.textContent ?? '')).slice(0, 70) || null, coachTop: coach ? Math.round(coach.top) : null }; });
  const rep = {};
  await pg.screenshot({ path: `${OUT}/${label}_1_kurulus_yol.png` }); rep.foundingRoad = await probe();
  await pg.evaluate(() => __cd.select({ type: 'building', id: __cd.sim.ownedDepots()[0].id })); await pg.waitForTimeout(1200);
  await pg.screenshot({ path: `${OUT}/${label}_2_kurulus_depo_secili.png` }); rep.foundingDepotSelected = await probe();
  // yolu çiz → teslimat tanıtımı
  await pg.evaluate(() => { const g = __cd, s = g.sim, n = s.map.size, p = s.map.parcels.find(p => p.starter); let ex = null; g.select(null);
    for (let y = p.y0; y <= p.y1 && !ex; y++) for (const x of [p.x0 - 1, p.x1 + 1]) if (x >= 0 && x < n && s.map.tiles[y * n + x] === 'road') ex = { x, y };
    g.setTool({ kind: 'road', road: 'local', a: null, b: null }); g.toolTap(s.ownedDepots()[0].access); g.toolTap(ex); });
  await pg.waitForTimeout(400); await pg.locator('[data-test=confirm-road]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1200);
  // teslimat adımı (test kısayolu: adım doğrudan seçilir)
  // teslimat tanıtımının 4/4 adımı ('deliver', indeks 3); tanışma balonları kapatılır
  // gerçek akış: ilk teklifi kabul et, minibüsü ata; sefer yola çıkınca tanıtım kendiliğinden 4/4'e geçer
  rep.moving = await pg.evaluate(() => { const g = __cd, s = g.sim; g.ui.guideIntro = null; g.ui.cards = [];
    for (const c of s.state.contracts.filter(c => !c.internal && c.status === 'open')) { const r = g.accept(c.id); if (r?.ok !== false) break; }
    const c = s.state.contracts.find(c => !c.internal && c.status === 'accepted'); const v = s.state.vehicles.find(v => v.state === 'idle');
    if (c && v) g.assign(c.id, v.id);
    for (let i = 0; i < 400 && !s.state.contracts.some(c => !c.internal && c.status === 'in_transit'); i++) s.step();
    return true; });
  // tanıtım adımları yalnız oyun döngüsünde ilerler (Sözleşmeler bir kez açılmış olmalı)
  await pg.evaluate(() => __cd.setPanel('contracts')); await pg.waitForTimeout(1500);
  await pg.evaluate(() => __cd.setPanel('none')); await pg.waitForTimeout(2500);
  rep.moving = await pg.evaluate(() => { const g = __cd, s = g.sim; g.ui.cards = []; g.bump(); return { step: s.state.tutorial.step, moving: s.state.contracts.some(c => !c.internal && c.status === 'in_transit') }; });
  const deliverStep = 3;
  rep.deliverStep = deliverStep;
  await pg.evaluate(() => { if (__cd.ui.paused) __cd.togglePause(); }); await pg.waitForTimeout(1500);
  await pg.screenshot({ path: `${OUT}/${label}_3_teslimat_calisiyor.png` }); rep.deliverRunning = await probe();
  await pg.evaluate(() => { if (!__cd.ui.paused) __cd.togglePause(); }); await pg.waitForTimeout(1500);
  await pg.screenshot({ path: `${OUT}/${label}_4_teslimat_duraklatildi.png` }); rep.deliverPaused = await probe();
  rep.errors = errs; console.log(JSON.stringify(rep, null, 1)); fs.writeFileSync(`${OUT}/${label}_rapor.json`, JSON.stringify(rep, null, 1)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
