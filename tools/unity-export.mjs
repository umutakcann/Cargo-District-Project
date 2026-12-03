// people.json -> Unity: Yayalar.bytes (ham ikili) + <ad>.jpg. Kullanım: node tools/unity-export.mjs src/assets/people.json <çıkış klasörü>
import fs from 'fs';
const R = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const out = process.argv[3];
const parts = [];
const i32 = (v) => { const b = Buffer.alloc(4); b.writeInt32LE(v); parts.push(b); };
const f32 = (v) => { const b = Buffer.alloc(4); b.writeFloatLE(v); parts.push(b); };
const raw = (b64) => { const b = Buffer.from(b64, 'base64'); i32(b.length); parts.push(b); const pad = (4 - (b.length % 4)) % 4; if (pad) parts.push(Buffer.alloc(pad)); };
parts.push(Buffer.from('CDP1'));
i32(R.walkFrames); i32(R.idleFrames); i32(R.characters.length);
for (const c of R.characters) {
  const nm = Buffer.from(c.name.padEnd(12, ' ').slice(0, 12)); parts.push(nm);
  f32(c.height ?? 1); i32(c.vertices); i32(c.joints); i32(c.welded);
  for (const a of [0, 1, 2]) f32(c.bounds.min[a]); for (const a of [0, 1, 2]) f32(c.bounds.max[a]);
  raw(c.positions); raw(c.uvs); raw(c.joints4); raw(c.weights4); raw(c.weld); raw(c.indices); raw(c.matrices);
  const m = /^data:image\/\w+;base64,(.*)$/.exec(c.texture);
  fs.writeFileSync(`${out}/${c.name}.jpg`, Buffer.from(m[1], 'base64'));
}
fs.writeFileSync(`${out}/Yayalar.bytes`, Buffer.concat(parts));
