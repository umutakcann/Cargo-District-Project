// Aşama E kanıtı: aynı kamera, gün/gece (renderer.previewHour: yalnız görüntü, simülasyon saati değişmez) ve düşük/yüksek kalite; duraklatma kontrolü.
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
  await pg.evaluate(() => { __cd.skipTutorial && __cd.skipTutorial(); __cd.setPanel('none'); });
  const cam = async () => { await pg.evaluate(() => { const s = __cd.sim, d = s.ownedDepots()[0], c = __cd.renderer.cam; c.resetYaw && c.resetYaw(); c.focus(d.x + 1, d.y + 2); c.zoomTo(11); }); await pg.waitForTimeout(1200); };
  const fps = async () => { const f0 = await pg.evaluate('__cd.renderer.frameNo'), t0 = Date.now(); await pg.waitForTimeout(4000); const f1 = await pg.evaluate('__cd.renderer.frameNo'); return ((f1 - f0) / ((Date.now() - t0) / 1000)).toFixed(1); };
  const q0 = await pg.evaluate('__cd.settings && __cd.settings.quality'); log('start quality', q0);
  await pg.evaluate(() => { if (!__cd.ui.paused) __cd.togglePause(); });
  // Yalnız sahne karşılaştırması için arayüz katmanı gizlenir (KISAYOL: CSS ile; oyunda böyle bir ayar yok).
  await pg.addStyleTag({ content: '.hud, .guide, [data-test=guide] { visibility: hidden !important; }' });
  for (const q of ['low', 'high']) {
    await pg.evaluate(q => __cd.updateSettings({ quality: q }), q); await pg.waitForTimeout(1500); await cam();
    for (const [h, n] of [[13, 'day'], [22, 'night']]) { await pg.evaluate(h => { __cd.renderer.previewHour = h; }, h); await pg.waitForTimeout(800); log('night', q, n, await pg.evaluate('__cd.renderer.nightLevel.toFixed(2)')); await shot(`E_${q}_${n}`); }
    await pg.evaluate(() => { __cd.renderer.previewHour = 13; });
    log('quality', q, 'fps(SwiftShader)', await fps(), 'draw', await pg.evaluate('__cd.renderer.renderer.info.render.calls'));
  }
  // duraklatma: süre ve teslimat ilerlemesi akmamalı
  const t1 = await pg.evaluate('__cd.sim.state.time'); await pg.waitForTimeout(3000); const t2 = await pg.evaluate('__cd.sim.state.time');
  log('paused time', t1, t2, t1 === t2 ? 'OK' : 'MOVED');
  await pg.evaluate(() => __cd.togglePause()); await pg.waitForTimeout(2000); log('resumed time advanced', (await pg.evaluate('__cd.sim.state.time')) > t2);
  await pg.evaluate(() => __cd.updateSettings({ musicVolume: 0, sfxVolume: 0, ambienceVolume: 0 })); await pg.waitForTimeout(300);
  log('muted settings', JSON.stringify(await pg.evaluate('({m:__cd.settings.musicVolume,s:__cd.settings.sfxVolume,a:__cd.settings.ambienceVolume})')));
  log('errors', JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
