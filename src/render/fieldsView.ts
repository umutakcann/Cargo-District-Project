/**
 * 3.33 · Oyuncu tarlalarının görünümü: dört evre (filizlenme, büyüme, olgunlaşma, hasat hazırlığı) ürüne göre;
 * hasatta traktör üç geçişte tarlayı biçer, biçilen hücrelerde anız ve balya/kasa kalır.
 * Ekinler örnek (instanced) kutu/koni/küre ile; tarla değişmedikçe yeniden kurulmaz. Traktör her karede yalnız konum alır.
 */
import * as THREE from 'three';
import { GEO, mat } from './models';
import { CROPS, FIELD_SIZE, fieldStage, harvestProgress, type CropId, type FieldPlot } from '../sim/fields';

const SOIL = 0x7b5a3c, FURROW = 0x664a31;
const STUBBLE = 0xd6c08a;
type Inst = { geo: THREE.BufferGeometry; color: number; list: THREE.Matrix4[] };

const cone = new THREE.ConeGeometry(0.5, 1, 5);
const blob = new THREE.IcosahedronGeometry(0.5, 0);
const disc = new THREE.CylinderGeometry(0.5, 0.5, 1, 10);

export class FieldsView {
  readonly group = new THREE.Group();
  private sig = '';
  private tractors: THREE.Object3D[] = [];
  private tractorProto: THREE.Group | null = null;
  constructor(private lite: () => boolean) { this.group.name = 'player-fields'; }

  update(fields: FieldPlot[], time: number) {
    const lite = this.lite();
    const sig = fields.map(f => {
      const p = harvestProgress(f, time);
      return `${f.id}:${f.crop}:${f.x},${f.y}:${fieldStage(f, time)}:${p == null ? '-' : Math.floor(p * 9)}`;
    }).join('|') + (lite ? 'L' : 'H');
    if (sig !== this.sig) { this.sig = sig; this.rebuild(fields, time, lite); }
    // traktörler: üç geçiş (her hücre sırası bir geçiş), yön değiştirerek
    let i = 0;
    for (const f of fields) {
      const p = harvestProgress(f, time); if (p == null) continue;
      const t = this.tractors[i++]; if (!t) continue;
      const pass = Math.min(FIELD_SIZE - 1, Math.floor(p * FIELD_SIZE)), q = p * FIELD_SIZE - pass;
      const dir = pass % 2 === 0 ? 1 : -1;
      t.position.set(f.x + (dir > 0 ? q : 1 - q) * FIELD_SIZE, 0.03, f.y + pass + 0.5);
      t.rotation.y = dir > 0 ? 0 : Math.PI;
    }
  }

  private rebuild(fields: FieldPlot[], time: number, lite: boolean) {
    for (const c of [...this.group.children]) { this.group.remove(c); if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose(); }
    this.tractors = [];
    const buckets = new Map<string, Inst>();
    const add = (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0) => {
      const key = `${geo.uuid}:${color}`;
      let b = buckets.get(key); if (!b) { b = { geo, color, list: [] }; buckets.set(key, b); }
      b.list.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(sx, sy, sz)));
    };
    for (const f of fields) {
      const stage = fieldStage(f, time), p = harvestProgress(f, time);
      const cut = (cx: number, cz: number) => {
        if (p == null) return false;
        const row = Math.floor(cz - f.y), done = p * FIELD_SIZE;
        if (row < Math.floor(done)) return true;
        if (row > Math.floor(done)) return false;
        const q = done - row, u = (cx - f.x) / FIELD_SIZE;
        return row % 2 === 0 ? u < q : u > 1 - q;
      };
      // toprak ve sürüm izleri (olgun tarlada da kenarda görünür)
      add(GEO.box, SOIL, f.x + 1.5, 0.012, f.y + 1.5, FIELD_SIZE - 0.06, 0.024, FIELD_SIZE - 0.06);
      const rows = lite ? 4 : 6;
      for (let r = 0; r < rows; r++) add(GEO.box, FURROW, f.x + 1.5, 0.026, f.y + (r + 0.5) * FIELD_SIZE / rows, FIELD_SIZE - 0.16, 0.006, 0.07);
      this.plants(f.crop, stage, f, rows, lite, cut, add);
      if (p != null) {
        // traktör
        const t = this.tractor().clone(); t.name = 'tractor';
        this.group.add(t); this.tractors.push(t);
      }
    }
    for (const b of buckets.values()) {
      const im = new THREE.InstancedMesh(b.geo, mat(b.color, { rough: 0.95 }), b.list.length);
      b.list.forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = !lite && b.geo !== GEO.box; im.receiveShadow = true;
      im.computeBoundingSphere();
      this.group.add(im);
    }
  }

  private plants(crop: CropId, stage: number, f: FieldPlot, rows: number, lite: boolean, cut: (x: number, z: number) => boolean,
    add: (geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry?: number, rx?: number) => void) {
    const perRow = lite ? 6 : 9;
    const jitter = (i: number, k: number) => (((i * 73 + k * 151 + f.x * 31 + f.y * 17) % 97) / 97 - 0.5) * 0.12;
    if (crop === 'olive') {
      // zeytinlik: 3×3 ağaç (evreye göre boy), olgunda koyu meyve, hasatta altta ağ ve kasalar
      for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
        const x = f.x + 0.5 + i, z = f.y + 0.5 + k;
        if (stage === 0) { for (const o of [-0.2, 0.2]) add(cone, 0x7fbf4a, x + o, 0.07, z + o * 0.5, 0.07, 0.1, 0.07); continue; }
        const s = stage === 1 ? 0.55 : 0.85;
        add(GEO.cyl6, 0x6b5440, x, 0.16 * s, z, 0.08 * s, 0.32 * s, 0.08 * s);
        add(blob, 0x8ea374, x, 0.42 * s, z, 0.62 * s, 0.42 * s, 0.62 * s, i + k);
        if (stage >= 2) for (let d = 0; d < (lite ? 3 : 6); d++) {
          const a = d * 1.05 + i;
          add(blob, stage === 3 ? 0x3c2747 : 0x5e6b3a, x + Math.cos(a) * 0.22 * s, 0.4 * s + (d % 2) * 0.08, z + Math.sin(a) * 0.22 * s, 0.06, 0.06, 0.06);
        }
        if (stage === 3) {
          add(GEO.box, 0x5e7c46, x, 0.03, z, 0.8, 0.008, 0.8); // toplama ağı
          if (cut(x, z)) add(GEO.box, 0x9b6b3f, x + 0.3, 0.07, z + 0.3, 0.2, 0.12, 0.14); // kasa
        }
      }
      return;
    }
    for (let r = 0; r < rows; r++) for (let i = 0; i < perRow; i++) {
      const x = f.x + (i + 0.5) * FIELD_SIZE / perRow + jitter(r, i), z = f.y + (r + 0.5) * FIELD_SIZE / rows;
      if (cut(x, z)) {
        add(GEO.box, STUBBLE, x, 0.04, z, 0.18, 0.03, 0.1);
        if ((crop === 'wheat' || crop === 'sunflower') && i % 4 === 1 && r % 2 === 0) add(GEO.box, 0xe0bf55, x, 0.09, z, 0.26, 0.14, 0.18); // balya
        if (crop === 'corn' && i % 4 === 1 && r % 2 === 0) add(GEO.box, 0xe7c24a, x, 0.06, z, 0.22, 0.06, 0.12); // koçan yığını
        continue;
      }
      if (stage === 0) { add(cone, 0x86c44c, x, 0.06, z, 0.06, 0.08, 0.06); continue; }
      if (crop === 'wheat') {
        const c = stage === 1 ? 0x6fb043 : stage === 2 ? 0xd7b24a : 0xe2bd54;
        const h = stage === 1 ? 0.14 : 0.24;
        add(GEO.box, c, x, 0.03 + h / 2, z, 0.3, h, 0.16);
      } else if (crop === 'corn') {
        const h = stage === 1 ? 0.2 : 0.46;
        add(GEO.box, stage === 3 ? 0xa9a253 : 0x62953a, x, 0.03 + h / 2, z, 0.07, h, 0.07);
        add(blob, stage === 3 ? 0xb3aa5a : 0x6fa443, x, 0.03 + h * 0.55, z, 0.24, h * 0.45, 0.16);
        if (stage >= 2) add(GEO.box, 0xe3c35a, x, 0.05 + h, z, 0.05, 0.08, 0.05); // püskül
      } else {
        // ayçiçeği
        const h = stage === 1 ? 0.2 : 0.4;
        add(GEO.box, 0x5f9538, x, 0.03 + h / 2, z, 0.05, h, 0.05);
        add(blob, 0x5d9a3a, x, 0.03 + h * 0.45, z, 0.2, 0.12, 0.2);
        if (stage >= 2) {
          const droop = stage === 3 ? 0.9 : 0.35;
          add(disc, stage === 3 ? 0x8a6a2a : 0xf2c230, x + 0.03, 0.06 + h, z, 0.2, 0.025, 0.2, 0, Math.PI / 2 - droop);
          add(disc, 0x6b4a22, x + 0.045, 0.06 + h, z, 0.1, 0.03, 0.1, 0, Math.PI / 2 - droop);
        }
      }
    }
  }

  /** Genel amaçlı tarla traktörü (özgün renkler; marka görünümü yok). Ön yön +X. */
  private tractor() {
    if (this.tractorProto) return this.tractorProto;
    const g = new THREE.Group();
    const body = mat(0xd8532c, { rough: 0.6 }), dark = mat(0x23303a, { rough: 0.7 }), tyre = mat(0x1d1f22, { rough: 0.9 }), hub = mat(0xe2b33a, { rough: 0.5 }), glass = mat(0x9ed3e0, { rough: 0.2 });
    const box = (m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number) => { const o = new THREE.Mesh(GEO.box, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; g.add(o); };
    box(body, 0.1, 0.17, 0, 0.3, 0.12, 0.15);   // motor kaputu
    box(dark, 0.26, 0.15, 0, 0.03, 0.1, 0.13);  // ızgara
    box(body, -0.08, 0.16, 0, 0.14, 0.1, 0.2);  // gövde/çamurluk
    box(glass, -0.08, 0.3, 0, 0.13, 0.15, 0.17); // kabin camı
    box(dark, -0.08, 0.385, 0, 0.17, 0.025, 0.21); // tavan
    box(dark, 0.18, 0.3, 0.04, 0.02, 0.14, 0.02); // egzoz
    const wheel = (x: number, z: number, r: number, w: number) => {
      const t = new THREE.Mesh(GEO.cyl, tyre); t.rotation.x = Math.PI / 2; t.position.set(x, r, z); t.scale.set(r * 2, w, r * 2); t.castShadow = true; g.add(t);
      const h = new THREE.Mesh(GEO.cyl, hub); h.rotation.x = Math.PI / 2; h.position.set(x, r, z + Math.sign(z) * (w / 2 + 0.002)); h.scale.set(r, 0.01, r); g.add(h);
    };
    wheel(-0.1, 0.13, 0.12, 0.07); wheel(-0.1, -0.13, 0.12, 0.07);
    wheel(0.17, 0.1, 0.07, 0.05); wheel(0.17, -0.1, 0.07, 0.05);
    box(dark, -0.27, 0.06, 0, 0.1, 0.03, 0.4); // arkadaki biçer/çeki tablası
    g.scale.setScalar(1.5);
    this.tractorProto = g;
    return g;
  }
}

export const cropColor = (c: CropId) => ({ wheat: '#d7b24a', corn: '#62953a', sunflower: '#f2c230', olive: '#8ea374' })[c];
export const cropDef = CROPS;
