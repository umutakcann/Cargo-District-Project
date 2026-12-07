// 3.35.1 kanıtı: dikey 414×896, bulutlu hava zorlanır (test kısayolu: weather.forced), üç yakınlıkta bulut ve gölge opaklığı.
// Kullanım: node tools/kanit/cloud_shadow.cjs <html> <çıkış>
const L = require('./lib.cjs');
(async () => {
  const [html, OUT] = process.argv.slice(2);
  const { b, pg, errs } = await L.open(html, { viewport: { width: 414, height: 896 }, dpr: 1, keepGuide: false });
  await pg.locator('[data-test=menu-new]').tap({ force: true });
  for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
    const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
  await pg.evaluate(() => { __cd.ui.guideIntro = null; const s=__cd.sim; s.state.chapter.flags.push('guideOff'); __cd.bump(); });
  for (const [n, z] of [['z13', 13], ['z22', 22], ['z30', 30]]) {
    await pg.evaluate((z) => { __cd.renderer.weather.forced = { kind: 'cloudy', cover: 0.8, rain: 0 }; __cd.renderer.cam.zoomTo(z); }, z); await pg.waitForTimeout(2500);
    const st = await pg.evaluate(() => __cd.renderer.weather?.cloudState?.() ?? null);
    await pg.screenshot({ path: `${OUT}/${n}.png` }); console.log(n, st && JSON.stringify({o:st.opacity,s:st.shadow}));
  }
  console.log(JSON.stringify(errs)); await b.close();
})();
