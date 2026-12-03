import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
// paket listesi elle kopyalanmaz: e2e.mjs'deki SUITES dizisinden okunur (yeni paket eklenince test eskimez)
const SUITES = JSON.parse(readFileSync(join(root,'scripts/e2e.mjs'),'utf8').match(/const SUITES = (\[[\s\S]*?\]);/)[1].replace(/'/g,'"').replace(/,\s*\]/,']'));
const ALL = new RegExp(`Paketler \\(${SUITES.length}\\)`);
function fixture(fn) {
 const p = mkdtempSync(join(tmpdir(), 'cargo %20 planner '));
 const run = (...a) => spawnSync(a[0], a.slice(1), { cwd:p, encoding:'utf8' });
 try {
  mkdirSync(join(p,'scripts')); mkdirSync(join(p,'tests/e2e'),{recursive:true});
  copyFileSync(join(root,'scripts/e2e.mjs'),join(p,'scripts/e2e.mjs'));
  for (const s of SUITES) writeFileSync(join(p,'tests/e2e',s+'.py'),'');
  const pkg={dependencies:{example:'^1.0.0'},scripts:{dev:'vite'}};
  writeFileSync(join(p,'package.json'),JSON.stringify(pkg));
  writeFileSync(join(p,'package-lock.json'),'{}');
  assert.equal(run('git','init').status,0); run('git','add','.');
  assert.equal(run('git','-c','user.name=Test','-c','user.email=test@example.invalid','commit','-m','fixture').status,0);
  fn({p,run,pkg,plan:()=>run(process.execPath,'scripts/e2e.mjs','--plan')});
 } finally { rmSync(p,{recursive:true,force:true}); }
}
test('lock-only update selects all suites',()=>fixture(({p,plan})=>{
 writeFileSync(join(p,'package-lock.json'),'{"packages":{"example":{"version":"2.0.0"}}}');
 const r=plan();assert.equal(r.status,0);assert.match(r.stdout,ALL);
}));
for(const version of ['latest','file:../example','npm:other@beta',null]) test('dependency edit '+version,()=>fixture(({p,pkg,plan})=>{
 if(version===null) delete pkg.dependencies.example; else pkg.dependencies.example=version;
 writeFileSync(join(p,'package.json'),JSON.stringify(pkg));assert.match(plan().stdout,ALL);
}));
test('script-only change does not schedule game suites',()=>fixture(({p,pkg,plan})=>{
 pkg.scripts.dev='vite --host';writeFileSync(join(p,'package.json'),JSON.stringify(pkg));assert.match(plan().stdout,/oyunu etkilemiyor/);
}));
test('clean repo and bad base distinguished',()=>fixture(({run,plan})=>{
 assert.match(plan().stdout,/Değişiklik yok/);assert.equal(run(process.execPath,'scripts/e2e.mjs','--plan','--base','absent').status,3);
}));
test('ZIP without Git fails with actionable message',()=>fixture(({p,plan})=>{
 rmSync(join(p,'.git'),{recursive:true,force:true});const r=plan();assert.equal(r.status,3);assert.match(r.stderr,/--all/);
}));
