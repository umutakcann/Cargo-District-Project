import * as THREE from 'three';
import type { Building } from '../sim/types';
import { FigureBatch, randomLook, type FigurePose } from './figures';
import { GEO, mat } from './models';

/**
 * v2.0 yaşayan şantiye — YALNIZCA GÖRSEL.
 *
 * İşçiler ve ekipman simülasyondan türetilen duruma (aşama, çalışıyor/malzeme bekliyor, bitti) tepki verir; hiçbir
 * animasyon para, malzeme veya ilerleme değiştirmez ve tamamlanmayı tetiklemez (asıl durum sim/city.siteStage,
 * sim/upgrade.upgradeStage ve siteActivity'dedir).
 *
 * Davranış:
 * - İşçiler binanın yol bağlantısından (giriş) gelir, ön bahçedeki kısa koridor üzerinden (iskelet/duvarların içinden
 *   geçmeden) palet ile çalışma noktaları arasında malzeme taşır, çalışma noktasında çekiç/montaj hareketi yapar.
 * - Malzeme bekleniyorsa paletin yanında bekler (kollar aşağıda), vinç ve mikser durur.
 * - İş bitince girişten çıkıp kaybolur.
 * - Küçük yapılarda beton mikseri/el arabası; büyük yapılarda (≥ 6 hücre ya da 3. kademe konut) kule vinç.
 * - Duraklatmada donar; azaltılmış harekette işçiler çalışma noktalarında sabit durur, vinç dönmez.
 */
export type SiteActivity = 'working' | 'waiting';

export interface SiteInfo {
  id: string;
  b: Building;
  /** 1 hazırlık · 2 temel · 3 taşıyıcı · 4 katlar/cephe · 5 son */
  stage: number;
  activity: SiteActivity;
  big: boolean;
  /** konut yükseltmesi (iskele önde) mi yeni bina şantiyesi mi */
  upgrade: boolean;
  /** iskele platformu yüksekliği (yükseltme) */
  deckY: number;
}

interface Frame { cx: number; cz: number; rot: number; W: number; D: number }
type WState = 'arrive' | 'toPallet' | 'carry' | 'work' | 'idle' | 'leave' | 'gone';
interface Worker {
  slot: number;
  site: string;
  st: WState;
  x: number; z: number; y: number; // site yerel koordinatı
  path: { x: number; z: number }[];
  speed: number;
  phase: number;
  t: number; // durum sayacı
  wp: number; // çalışma noktası indeksi
  scale: number;
  heading: number;
  deck: boolean; // iskele üstündeki işçi
}
interface Gear { g: THREE.Group; jib?: THREE.Object3D; hook?: THREE.Object3D; drum?: THREE.Object3D; frame: Frame; sig: string }

export function frameOf(b: Building): Frame {
  let rot = 0;
  if (b.access.y < b.y) rot = Math.PI;
  else if (b.access.x < b.x) rot = -Math.PI / 2;
  else if (b.access.x >= b.x + b.w) rot = Math.PI / 2;
  const side = Math.abs(rot) === Math.PI / 2;
  return { cx: b.x + b.w / 2, cz: b.y + b.h / 2, rot, W: side ? b.h : b.w, D: side ? b.w : b.h };
}

function toWorld(f: Frame, lx: number, lz: number) {
  const c = Math.cos(f.rot), s = Math.sin(f.rot);
  return { x: f.cx + lx * c + lz * s, z: f.cz - lx * s + lz * c };
}

export class SiteCrew {
  readonly root = new THREE.Group();
  private figs: FigureBatch;
  private workers: Worker[] = [];
  private free: number[] = [];
  private gear = new Map<string, Gear>();
  private known = new Map<string, SiteInfo>();
  private rndState: number;
  private pose: FigurePose = { x: 0, y: 0, z: 0, heading: 0, phase: 0, walking: false, arms: 'idle', scale: 1, carry: false };

  constructor(private cap: number, seed: number) {
    this.figs = new FigureBatch(cap);
    this.root.add(this.figs.root);
    this.rndState = (seed ^ 0x51ce) >>> 0;
    for (let i = cap - 1; i >= 0; i--) this.free.push(i);
    for (let i = 0; i < cap; i++) this.figs.setLook(i, randomLook(() => this.rnd(), true));
  }

  private rnd() {
    let t = (this.rndState = (this.rndState + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Görünen işçi sayısı (test/rapor için) */
  get visibleWorkers() {
    return this.workers.filter((w) => w.st !== 'gone').length;
  }
  workersAt(id: string) {
    return this.workers.filter((w) => w.site === id && w.st !== 'gone').map((w) => w.st);
  }
  gearOf(id: string) {
    const g = this.gear.get(id);
    return g ? { crane: !!g.jib, mixer: !!g.drum, jibRot: g.jib?.rotation.y ?? 0, drumRot: g.drum?.rotation.x ?? 0 } : null;
  }

  /** Şantiyeler değişti (bina eşitlemesinden sonra). Bitenlerin işçileri girişten ayrılır. */
  sync(sites: SiteInfo[]) {
    const alive = new Set(sites.map((s) => s.id));
    for (const s of sites) {
      const prev = this.known.get(s.id);
      this.known.set(s.id, s);
      const want = Math.min(s.big ? 3 : 2, this.free.length + this.workers.filter((w) => w.site === s.id && w.st !== 'leave' && w.st !== 'gone').length);
      let have = this.workers.filter((w) => w.site === s.id && w.st !== 'leave' && w.st !== 'gone').length;
      while (have < want && this.free.length) { this.spawn(s, have); have++; }
      this.syncGear(s, prev);
    }
    for (const [id] of this.known) {
      if (alive.has(id)) continue;
      this.known.delete(id);
      for (const w of this.workers) if (w.site === id && w.st !== 'leave' && w.st !== 'gone') this.leave(w);
      const g = this.gear.get(id);
      if (g) { this.root.remove(g.g); g.g.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry !== GEO.box && m.geometry !== GEO.cyl) m.geometry.dispose(); }); this.gear.delete(id); }
    }
  }

  private spawn(s: SiteInfo, k: number) {
    const slot = this.free.pop()!;
    const f = frameOf(s.b);
    const gate = { x: 0, z: f.D / 2 + 0.45 }; // yol bağlantısı (giriş önü)
    const w: Worker = {
      slot, site: s.id, st: 'arrive', x: gate.x + (k - 1) * 0.08, z: gate.z, y: 0, path: [], speed: 0.32 + this.rnd() * 0.08,
      phase: this.rnd() * 6, t: 0, wp: k, scale: 0.01, heading: 0, deck: s.upgrade && k === 0,
    };
    w.path = this.route(s, w, { x: 0, z: f.D / 2 - 0.08 }, this.workPoint(s, w));
    this.workers.push(w);
  }

  private leave(w: Worker) {
    const s = this.known.get(w.site);
    const D = s ? frameOf(s.b).D : 2;
    w.st = 'leave';
    w.y = 0;
    w.path = [{ x: w.x, z: Math.max(w.z, D * 0.32) }, { x: 0, z: D / 2 - 0.05 }, { x: 0, z: D / 2 + 0.5 }];
  }

  /** Ön bahçe koridoru: iskelet/duvar önü (z ≥ D·0,3) — yapının içinden geçmeyen kısa güzergâh. */
  private corridorZ(s: SiteInfo) {
    const f = frameOf(s.b);
    return s.upgrade ? f.D * 0.2 + 0.18 : Math.min(f.D / 2 - 0.16, f.D * 0.2 + 0.2);
  }
  private pallet(s: SiteInfo) {
    const f = frameOf(s.b);
    return s.upgrade ? { x: -f.W * 0.3, z: f.D / 2 - 0.28 } : { x: f.W / 2 - 0.3, z: f.D / 2 - 0.34 };
  }
  private workPoint(s: SiteInfo, w: Worker) {
    const f = frameOf(s.b);
    const xs = [-f.W * 0.22, f.W * 0.12, -f.W * 0.02];
    const front = s.upgrade ? f.D * 0.2 + 0.1 : f.D * 0.2 + 0.08;
    return { x: xs[w.wp % xs.length], z: front };
  }
  private route(s: SiteInfo, w: Worker, from: { x: number; z: number }, to: { x: number; z: number }) {
    const cz = this.corridorZ(s);
    void w;
    return [{ x: from.x, z: Math.max(from.z, cz) }, { x: to.x, z: Math.max(to.z, cz) }, to];
  }

  private syncGear(s: SiteInfo, prev: SiteInfo | undefined) {
    const f = frameOf(s.b);
    const wantCrane = s.big && s.stage >= 3;
    const wantMixer = !s.big && s.stage >= 2 && s.stage <= 3;
    const sig = `${wantCrane ? 'c' : ''}${wantMixer ? 'm' : ''}${f.cx},${f.cz},${f.rot},${s.upgrade ? 'u' : ''}`;
    const cur = this.gear.get(s.id);
    if (cur?.sig === sig) return;
    void prev;
    if (cur) this.root.remove(cur.g);
    const g = new THREE.Group();
    const out: Gear = { g, frame: f, sig };
    const yellow = mat(0xe2b33a);
    const add = (c: THREE.Material, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: THREE.Object3D = g) => {
      const m = new THREE.Mesh(GEO.box, c);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      m.castShadow = true;
      parent.add(m);
      return m;
    };
    if (wantCrane) {
      // kule vinç: arka köşede direk, dönen bom, araba ve kanca
      const mx = -f.W / 2 + 0.22, mz = -f.D / 2 + 0.25;
      const H = s.upgrade ? 1.7 : 1.5;
      add(yellow, 0.07, H, 0.07, mx, H / 2, mz);
      add(mat(0x6b6f75), 0.2, 0.05, 0.2, mx, 0.025, mz);
      const jib = new THREE.Group();
      jib.position.set(mx, H, mz);
      add(yellow, 1.25, 0.05, 0.06, 0.45, 0, 0, jib);
      add(mat(0x5a5f66), 0.18, 0.1, 0.12, -0.24, -0.02, 0, jib); // karşı ağırlık
      add(mat(0x3a4048), 0.08, 0.07, 0.08, 0, 0.04, 0, jib); // kabin
      const hook = new THREE.Group();
      hook.position.set(0.7, 0, 0);
      const rope = add(mat(0x333333), 0.008, 1, 0.008, 0, -0.5, 0, hook);
      rope.name = 'rope';
      const load = add(mat(0xc08a55), 0.12, 0.07, 0.12, 0, -1, 0, hook);
      load.name = 'load';
      jib.add(hook);
      g.add(jib);
      out.jib = jib;
      out.hook = hook;
    } else if (wantMixer) {
      const mx = f.W / 2 - 0.35, mz = -f.D / 2 + 0.3;
      add(mat(0x4a4f54), 0.42, 0.06, 0.18, mx, 0.06, mz);
      add(yellow, 0.12, 0.13, 0.17, mx + 0.16, 0.13, mz);
      for (const dx of [-0.14, 0.12]) for (const dz of [-0.09, 0.09]) {
        const wh = new THREE.Mesh(GEO.cyl, mat(0x222222));
        wh.scale.set(0.07, 0.03, 0.07);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(mx + dx, 0.035, mz + dz);
        g.add(wh);
      }
      const drumHolder = new THREE.Group();
      drumHolder.position.set(mx - 0.05, 0.19, mz);
      drumHolder.rotation.z = Math.PI / 2 - 0.35;
      const drum = new THREE.Group();
      const body = new THREE.Mesh(GEO.cyl, mat(0xd8dcdc));
      body.scale.set(0.18, 0.26, 0.18);
      drum.add(body);
      const stripe = new THREE.Mesh(GEO.box, mat(0xd94f3d));
      stripe.scale.set(0.19, 0.04, 0.03);
      stripe.position.set(0, 0.05, 0.08);
      drum.add(stripe);
      drumHolder.add(drum);
      g.add(drumHolder);
      out.drum = drum;
    }
    // el arabası (küçük yapılar)
    if (!s.big && s.stage >= 1) {
      const p = this.pallet(s);
      add(mat(0x2f6f9f), 0.14, 0.05, 0.09, p.x - 0.22, 0.06, p.z);
      add(mat(0x333333), 0.03, 0.03, 0.03, p.x - 0.3, 0.02, p.z);
    }
    g.position.set(f.cx, 0, f.cz);
    g.rotation.y = f.rot;
    this.root.add(g);
    this.gear.set(s.id, out);
  }

  update(dt: number, rate: number, still: boolean, time: number) {
    const step = dt * rate;
    const poseOut = this.pose;
    let n = 0;
    const used = new Set<number>();
    // ekipman
    for (const [id, gr] of this.gear) {
      const s = this.known.get(id);
      const working = s?.activity === 'working';
      if (gr.jib && working && !still) {
        gr.jib.rotation.y += step * 0.25;
        const k = 0.5 + 0.5 * Math.sin(time * 0.6);
        const len = 0.35 + k * 0.9;
        const rope = gr.hook!.getObjectByName('rope')!, load = gr.hook!.getObjectByName('load')!;
        rope.scale.y = len;
        rope.position.y = -len / 2;
        load.position.y = -len - 0.03;
      }
      if (gr.drum && working && !still) gr.drum.rotation.y += step * 2.2;
    }
    for (const w of this.workers) {
      if (w.st === 'gone') continue;
      const s = this.known.get(w.site);
      if (step > 0) this.think(w, s, step, still);
      if ((w.st as WState) === 'gone') continue;
      const f = s ? frameOf(s.b) : null;
      const fr = f ?? this.lastFrame.get(w.site);
      if (!fr) { w.st = 'gone'; continue; }
      this.lastFrame.set(w.site, fr);
      const p = toWorld(fr, w.x, w.z);
      const walking = !still && w.path.length > 0 && w.st !== 'work' && w.st !== 'idle';
      poseOut.x = p.x; poseOut.z = p.z; poseOut.y = w.y;
      poseOut.heading = w.heading - fr.rot;
      poseOut.phase = w.phase;
      poseOut.walking = walking;
      poseOut.arms = w.st === 'carry' ? 'carry' : w.st === 'work' && !still ? 'hammer' : w.st === 'idle' || w.st === 'work' ? 'idle' : 'swing';
      poseOut.carry = w.st === 'carry';
      poseOut.scale = w.scale;
      this.figs.setPose(w.slot, poseOut);
      used.add(w.slot);
      n++;
    }
    // boş yuvalar gizli (ölçek 0)
    for (let i = 0; i < this.cap; i++) if (!used.has(i)) { poseOut.scale = 0; poseOut.carry = false; this.figs.setPose(i, poseOut); }
    this.figs.setCount(n ? this.cap : 0);
    this.figs.commit();
    // biten işçilerin yuvaları geri verilir
    for (let i = this.workers.length - 1; i >= 0; i--) if (this.workers[i].st === 'gone') { this.free.push(this.workers[i].slot); this.workers.splice(i, 1); }
  }
  private lastFrame = new Map<string, Frame>();

  private walk(w: Worker, step: number) {
    let left = w.speed * step;
    while (left > 0 && w.path.length) {
      const t = w.path[0];
      const dx = t.x - w.x, dz = t.z - w.z, d = Math.hypot(dx, dz);
      if (d < 1e-4) { w.path.shift(); continue; }
      w.heading = Math.atan2(dz, dx);
      const mv = Math.min(d, left);
      w.x += (dx / d) * mv;
      w.z += (dz / d) * mv;
      left -= mv;
      if (mv >= d) w.path.shift();
    }
    w.phase += step * 11;
    return w.path.length === 0;
  }

  private think(w: Worker, s: SiteInfo | undefined, step: number, still: boolean) {
    w.t += step;
    if (w.st === 'leave') {
      w.scale = Math.min(1, w.scale + step * 2);
      if (this.walk(w, still ? 99 : step)) { w.scale -= step * 2.5; if (w.scale <= 0.02 || still) w.st = 'gone'; }
      return;
    }
    if (!s) { this.leave(w); return; }
    w.scale = Math.min(1, w.scale + step * 2);
    const f = frameOf(s.b);
    const wp = this.workPoint(s, w);
    const deckWorker = w.deck && s.upgrade;
    if (still) {
      // azaltılmış hareket: çalışma noktasında sabit (bekleniyorsa paletin yanında)
      const p = s.activity === 'working' ? wp : this.pallet(s);
      w.x = p.x + (w.wp - 1) * 0.1; w.z = s.activity === 'working' ? p.z : p.z - 0.12;
      w.y = deckWorker && s.activity === 'working' ? s.deckY : 0;
      w.path = [];
      w.heading = -Math.PI / 2;
      w.st = s.activity === 'working' ? 'work' : 'idle';
      w.scale = 1;
      return;
    }
    switch (w.st) {
      case 'arrive':
        if (this.walk(w, step)) { w.st = s.activity === 'working' ? 'work' : 'idle'; w.t = 0; if (deckWorker) w.y = s.deckY; }
        break;
      case 'work':
        w.heading = -Math.PI / 2; // yapıya dönük (yerel -Z)
        w.phase += step * 7;
        if (s.activity !== 'working') { w.y = 0; w.st = 'idle'; w.t = 0; const pl = this.pallet(s); w.path = this.route(s, w, { x: w.x, z: w.z }, { x: pl.x + (w.wp - 1) * 0.12, z: pl.z - 0.14 }); break; }
        if (!deckWorker && w.t > 2.5 + (w.wp % 2)) { w.st = 'toPallet'; w.t = 0; const pl = this.pallet(s); w.path = this.route(s, w, { x: w.x, z: w.z }, pl); }
        break;
      case 'toPallet':
        if (this.walk(w, step)) { w.st = 'carry'; w.t = 0; w.path = this.route(s, w, this.pallet(s), wp); }
        break;
      case 'carry':
        if (this.walk(w, step * 0.85)) { w.st = 'work'; w.t = 0; }
        break;
      case 'idle':
        if (w.path.length) { this.walk(w, step); break; }
        w.heading = Math.PI / 2 + Math.sin(w.t * 0.4 + w.wp) * 0.6; // etrafa bakınır
        if (s.activity === 'working') { w.st = 'arrive'; w.path = this.route(s, w, { x: w.x, z: w.z }, wp); }
        break;
    }
    void f;
  }

  dispose() {
    this.figs.dispose();
    for (const g of this.gear.values()) this.root.remove(g.g);
    this.gear.clear();
  }
}
