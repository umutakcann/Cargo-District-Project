// Rebuild derivative from the user's original untextured Tripo GLB. Original is never modified.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';
const src=fs.readFileSync(process.argv[2]);
const jsonSize=src.readUInt32LE(12),gltf=JSON.parse(src.toString('utf8',20,20+jsonSize));
const bin=20+jsonSize+8;
function read(id,Type){const a=gltf.accessors[id],v=gltf.bufferViews[a.bufferView];const count=a.count*({VEC3:3,SCALAR:1}[a.type]);const start=bin+(v.byteOffset||0)+(a.byteOffset||0);return new Type(src.buffer.slice(src.byteOffset+start,src.byteOffset+start+count*Type.BYTES_PER_ELEMENT));}
const primitive=gltf.meshes[0].primitives[0];const positions=read(primitive.attributes.POSITION,Float32Array),indices=read(primitive.indices,Uint32Array);
await MeshoptSimplifier.ready;
const [simple,error]=MeshoptSimplifier.simplify(indices,positions,3,18000*3,.02,['Prune']);
const remap=new Map(),p=[],idx=[];
for(const old of simple){if(!remap.has(old)){remap.set(old,remap.size);for(let j=0;j<3;j++)p.push(+positions[old*3+j].toFixed(5));}idx.push(remap.get(old));}
const out={sourceSha256:crypto.createHash('sha256').update(src).digest('hex'),sourceTriangles:indices.length/3,triangles:idx.length/3,error,positions:p,indices:idx};
fs.writeFileSync('src/assets/forklift.json',JSON.stringify(out));
console.log({triangles:out.triangles,vertices:p.length/3,error,bytes:fs.statSync('src/assets/forklift.json').size});
