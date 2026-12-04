// 3.33 kanıtı: örnek tarla ve oyuncu tarlası; dört evre × dört ürün; traktör hasadı. Evre görüntüleri için zaman fikstürü (plantedAt) açıkça.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const { b, pg, errs } = await L.open(html, { dpr: 2 });
  for (let k = 0; k < 60; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break; if (k % 5 === 0) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
  await pg.evaluate(() => { __cd.guideSkip(); __cd.ui.guideIntro = null; if (!__cd.ui.paused) __cd.togglePause(); __cd.bump(); });
  const info = await pg.evaluate(() => { const s = __cd.sim; return { fields: s.state.fields, autoCrops: s.map.decor.filter(d => d.kind === 'crop' || d.kind === 'field').length }; });
  console.log('start', JSON.stringify(info));
  const f0 = info.fields[0];
  const cam = async (x, y, z = 4.5) => { await pg.evaluate(([x, y, z]) => { const c = __cd.renderer.cam; c.resetYaw && c.resetYaw(); c.focus(x, y); c.zoomTo(z); }, [x, y, z]); await pg.waitForTimeout(1400); await L.frames(pg, 8); };
  await cam(f0.x + 1.5, f0.y + 1.5, 9); await pg.screenshot({ path: `${OUT}/F0_sample_wide.png` });
  // 4 ürün × 4 evre: örnek tarlanın yanına geçici tarlalar (fikstür: doğrudan durum; ekim kuralları birim testte)
  await pg.evaluate(() => { const s = __cd.sim, f0 = s.state.fields[0]; const crops = ['wheat', 'corn', 'sunflower', 'olive'];
    s.state.fields = []; let k = 0;
    for (let c = 0; c < 4; c++) for (let st = 0; st < 4; st++) { const stageSec = { wheat: 60, corn: 80, sunflower: 75, olive: 110 }[crops[c]];
      s.state.fields.push({ id: 'g' + (k++), x: 2 + st * 4, y: 2 + c * 4, crop: crops[c], plantedAt: s.state.time - stageSec * st - 1, harvestAt: null, haul: null, harvests: 0 }); }
    window.__f0 = f0; });
  await cam(9.5, 9.5, 9.5); await pg.screenshot({ path: `${OUT}/F1_crops_stages_grid.png` });
  for (const [c, nm] of [[0, 'wheat'], [1, 'corn'], [2, 'sunflower'], [3, 'olive']]) { await cam(9.5, 3.5 + c * 4, 4.2); await pg.screenshot({ path: `${OUT}/F2_${nm}_stages.png` }); }
  // hasat: traktör
  await pg.evaluate(() => { const s = __cd.sim; for (const f of s.state.fields) if (f.x === 14) f.harvestAt = s.state.time - 7; });
  await cam(15.5, 9.5, 5); await pg.screenshot({ path: `${OUT}/F3_harvest_tractor.png` });
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
