// SOS-1 kanıtı (3.36.0): fotoğraf modu (arayüz gizli, simülasyon duruyor, saat ve çerçeve, PNG) + Günün Rotası paylaşım metni.
// Kullanım: node tools/kanit/sos1_photo_share.cjs <html> <çıkış>
// Test kısayolları: öğretici ve rehber kapatılır; kurulum (depo + ilk yol) ui2_card.cjs ile aynı adımlarla yapılır;
// günlük oturumun sonu sim.state.time ileri alınarak getirilir; tarayıcıda navigator.share yok, pano yazımı yakalanır.
const L = require('./lib.cjs'); const fs = require('fs');
(async () => {
  const [html, OUT] = process.argv.slice(2); fs.mkdirSync(OUT, { recursive: true });
  const report = {};
  for (const [tag, vp] of [['390p', { width: 390, height: 844 }], ['896', { width: 896, height: 414 }]]) {
    const { b, ctx, pg, errs } = await L.open(html, { viewport: vp, dpr: 2, keepGuide: false });
    const r = report[tag] = {};
    await pg.locator('[data-test=menu-new]').tap({ force: true });
    for (let k = 0; k < 120; k++) { if (await pg.evaluate("!!(window.__cd && __cd.ui.screen==='game' && __cd.renderer.frameNo>2)")) break;
      const cont = pg.getByText('Dikeyde devam et'); if (await cont.count()) await cont.first().tap({ force: true }).catch(() => {}); else if (k % 5 === 4) await pg.locator('[data-test=menu-new]').tap({ force: true }).catch(() => {}); await pg.waitForTimeout(1000); }
    await pg.evaluate(() => { __cd.ui.guideIntro = null; __cd.bump(); }); await pg.waitForTimeout(300);
    await pg.locator('[data-test=founding-focus]').first().tap({ force: true }); await pg.waitForTimeout(500);
    await pg.locator('[data-test=confirm-place]').tap({ force: true }); await pg.waitForTimeout(500);
    await pg.evaluate(() => { const s = __cd.sim; s.state.tutorial.active = false; s.state.tutorial.completed = true; s.state.chapter.flags.push('guideOff'); __cd.ui.cards = []; for (let i = 0; i < 300; i++) s.step(); __cd.renderer.cam.zoomTo(9); __cd.bump(); });
    await pg.waitForTimeout(800);
    await pg.screenshot({ path: `${OUT}/${tag}_00_oyun.png` });
    // giriş: duraklat menüsü → Fotoğraf modu
    await pg.evaluate(() => __cd.openPause()); await pg.waitForTimeout(400);
    await pg.locator('[data-test=pause-photo]').tap(); await pg.waitForTimeout(800);
    const state = () => pg.evaluate(() => ({ photo: !!__cd.ui.photo, hudHidden: getComputedStyle(document.querySelector('.city-hud')).display === 'none',
      labelsHidden: getComputedStyle(document.querySelector('.world-overlay')).display === 'none', simRunning: __cd.simRunning, time: __cd.sim.state.time, previewHour: __cd.renderer.previewHour }));
    r.open = await state();
    await pg.waitForTimeout(1500); r.timeAfter1500ms = (await state()).time; r.simPaused = r.timeAfter1500ms === r.open.time;
    r.targets = await pg.evaluate(() => [...document.querySelectorAll('.photo-mode button')].map((e) => { const q = e.getBoundingClientRect(); return [e.dataset.test, Math.round(q.width), Math.round(q.height)]; }));
    r.minTarget = Math.min(...r.targets.map((t) => Math.min(t[1], t[2])));
    await pg.screenshot({ path: `${OUT}/${tag}_01_foto_modu.png` });
    // harita sürüklenebilir mi (kap katmanı dokunmayı geçirmeli)
    const cam0 = await pg.evaluate(() => JSON.stringify(__cd.renderer.cam.target ?? __cd.renderer.cam.center ?? null));
    const c = { x: vp.width / 2, y: vp.height * 0.4 };
    await pg.mouse.move(c.x, c.y); await pg.mouse.down(); await pg.mouse.move(c.x - 80, c.y + 40, { steps: 8 }); await pg.mouse.up(); await pg.waitForTimeout(400);
    r.mapDragged = cam0 !== await pg.evaluate(() => JSON.stringify(__cd.renderer.cam.target ?? __cd.renderer.cam.center ?? null));
    // haritaya dokunmak seçim yapmamalı
    await pg.mouse.click(c.x, c.y); await pg.waitForTimeout(300); r.selectionAfterTap = await pg.evaluate(() => __cd.ui.selection);
    // saatler
    for (const h of ['night', 'evening', 'morning']) { await pg.locator(`[data-test=photo-hour-${h}]`).tap(); await pg.waitForTimeout(700); await pg.screenshot({ path: `${OUT}/${tag}_02_saat_${h}.png` }); }
    r.previewHourMorning = (await state()).previewHour;
    // çerçeveler ve çekim
    r.shots = {};
    for (const f of ['polaroid', 'postcard', 'none']) {
      await pg.locator(`[data-test=photo-frame-${f}]`).tap(); await pg.locator('[data-test=photo-shoot]').tap();
      await pg.waitForSelector('[data-test=photo-preview]', { timeout: 20000 }); await pg.waitForTimeout(300);
      const img = await pg.evaluate(() => { const i = document.querySelector('[data-test=photo-img]'); return { w: i.naturalWidth, h: i.naturalHeight }; });
      await pg.screenshot({ path: `${OUT}/${tag}_03_onizleme_${f}.png` });
      const [dl] = await Promise.all([pg.waitForEvent('download', { timeout: 10000 }).catch(() => null), pg.locator('[data-test=photo-save]').tap()]);
      let file = null; if (dl) { file = `${OUT}/${tag}_04_cikti_${f}.png`; await dl.saveAs(file); }
      const png = file ? fs.readFileSync(file) : null;
      r.shots[f] = { img, download: dl?.suggestedFilename() ?? null, pngSig: png ? png.slice(1, 4).toString() === 'PNG' : false, pngW: png ? png.readUInt32BE(16) : 0, pngH: png ? png.readUInt32BE(20) : 0,
        kb: png ? Math.round(png.length / 1024) : 0, note: await pg.locator('[data-test=photo-note]').textContent() };
      await pg.locator('[data-test=photo-again]').tap(); await pg.waitForTimeout(300);
    }
    // çıkış: her şey geri gelir
    await pg.locator('[data-test=photo-close]').tap(); await pg.waitForTimeout(1500);
    r.closed = await state(); r.simResumed = r.closed.time > r.open.time;
    await pg.screenshot({ path: `${OUT}/${tag}_05_cikis.png` });
    // Günün Rotası paylaşımı (yalnız dikeyde)
    if (tag === '390p') {
      await pg.evaluate(() => { window.__copied = null; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied = t; } } }); });
      await pg.evaluate(() => __cd.toMainMenu(true)); await pg.waitForTimeout(800);
      await pg.locator('[data-test=menu-daily]').tap(); await pg.waitForSelector('[data-test=daily-begin]', { timeout: 60000 }); await pg.locator('[data-test=daily-begin]').tap();
      await pg.evaluate(() => { const s = __cd.sim, d = __cd.ui.daily; s.state.progress.totalDeliveries += 3; s.state.progress.failedContracts += 1; s.state.cash += 900;
        for (let i = 0; i < 200000 && !(s.state.time >= d.endTime && s.state.day > d.day); i++) s.step(); __cd.tickDaily(); __cd.bump(); });
      await pg.waitForSelector('[data-test=daily-share]', { timeout: 20000 });
      r.navigatorShare = await pg.evaluate(() => typeof navigator.share);
      await pg.locator('[data-test=daily-share]').tap(); await pg.waitForTimeout(500);
      r.shareText = await pg.evaluate(() => window.__copied); r.shareNote = await pg.locator('[data-test=daily-share-note]').textContent().catch(() => null);
      await pg.screenshot({ path: `${OUT}/${tag}_06_gunun_rotasi_paylas.png` });
    }
    r.errors = errs; console.log(tag, JSON.stringify(r)); await b.close();
  }
  fs.writeFileSync(`${OUT}/sos1_rapor.json`, JSON.stringify(report, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
