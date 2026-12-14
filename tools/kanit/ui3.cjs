// UI-3 (3.38.0) kanıt: sözleşme süzgeçleri + tek net satırı + filo toplu atama.
// TEST KISAYOLLARI: Günün Rotası şehri kullanılır; nakit 200.000, seviye 6, 3 minibüs anında hazır, 8×400 simülasyon adımı ileri ve gelen teklifler kabul edilir (Aktif sekmesinde süzgeç için).
const L = require('./lib.cjs');
(async () => {
  const [html, out, w = '1280', h = '720'] = process.argv.slice(2);
  const { b, pg, errs } = await L.open(html, { viewport: { width: +w, height: +h }, dpr: 1, keepGuide: false });
  // Günün Rotası şehri: kurulu şehir, çok teklif (kayda yazılmaz)
  await pg.evaluate(() => __cd.startDaily());
  for (let k = 0; k < 60; k++) { if (await pg.locator('[data-test=daily-begin]').count()) break; const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
  await pg.locator('[data-test=daily-begin]').tap({ force: true }); await pg.waitForTimeout(800);
  // dikey ekranda "Yatay ekranda daha rahat" uyarısı: dikeyde devam
  for (let k = 0; k < 5; k++) { const cont = pg.getByText('Dikeyde devam et'); if (!(await cont.count())) break; await cont.first().tap({ force: true }).catch(() => {}); await pg.waitForTimeout(600); }
  const info = await pg.evaluate(() => {
    const g = __cd, s = g.sim; g.skipTutorial && g.skipTutorial(); s.state.tutorial.active = false; g.ui.cards = []; s.state.cash = 200000; s.state.progress.level = 6;
    const gen = window.__cdGen; const d = s.ownedDepots()[0];
    for (let i = 0; i < 3; i++) g.buy('van', d.id);
    for (const v of s.state.vehicles) v.readyAt = undefined;
    // teklifler: oyunun kendi üretimi zamanla gelir; burada 1200 adım ilerletilir
    let open = [];
    for (let k = 0; k < 8; k++) {
      for (let i = 0; i < 400; i++) s.step();
      open = s.state.contracts.filter((c) => c.status === 'open' && !c.internal);
      open.forEach((c) => g.accept(c.id));
    }
    open = s.state.contracts.filter((c) => c.status === 'accepted' && !c.vehicleId && !c.internal);
    g.ui.cards = []; g.ui.modal = null; g.bump();
    return { open: open.length, vehicles: s.state.vehicles.length };
  });
  console.log('state', JSON.stringify(info));
  await pg.evaluate(() => { __cd.ui.contractsTabHint = 'active'; __cd.setPanel('contracts'); }); await pg.waitForTimeout(900);
  console.log('filters', await pg.locator('[data-test=contract-filters]').count(), 'net-lines', await pg.locator('[data-test=net-line]').count());
  await pg.screenshot({ path: out + '/ui3_sozlesmeler.png' });
  const before = await pg.locator('[data-test=net-line]').count();
  await pg.locator('[data-test=filter-near]').tap({ force: true }); await pg.waitForTimeout(300);
  console.log('near filter', before, '->', await pg.locator('[data-test=net-line]').count());
  await pg.screenshot({ path: out + '/ui3_suzgec.png' });
  await pg.evaluate(() => { __cd.setPanel('none'); __cd.setPanel('fleet'); }); await pg.waitForTimeout(800);
  await pg.locator('[data-test=fleet-select]').tap({ force: true }); await pg.waitForTimeout(300);
  await pg.locator('[data-test=fleet-select-idle]').tap({ force: true }); await pg.waitForTimeout(300);
  await pg.screenshot({ path: out + '/ui3_filo_secim.png' });
  const assignedBefore = await pg.evaluate(() => __cd.sim.state.contracts.filter((c) => c.vehicleId && !c.internal).length);
  await pg.locator('[data-test=fleet-batch-assign]').tap({ force: true }); await pg.waitForTimeout(500);
  console.log('batch assigned', assignedBefore, '->', await pg.evaluate(() => __cd.sim.state.contracts.filter((c) => c.vehicleId && !c.internal).length));
  await pg.screenshot({ path: out + '/ui3_filo_atandi.png' });
  console.log('errors', JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
