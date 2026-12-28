import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {resolvePackages,validateOfflinePlan,packageFiles} from '../app/offline-packages.ts';
import {validatePersonalBackup,restorePersonalBackup,encodePersonalBackup,decodePersonalBackup} from '../app/personal-backup.ts';

const plan=validateOfflinePlan(JSON.parse(await readFile('dist/offline-packages.json')));
assert.deepEqual(resolvePackages(plan,'male-reference').map(pkg=>pkg.id),['male-skeleton','male-reference']);
const catalog=JSON.parse(await readFile('dist/atlas-assets/catalog.json'));
for(const id of ['male','female-study','female']){
 const model=catalog.models.find(m=>m.id===id);
 const atlas=JSON.parse(await readFile('dist'+model.manifest));
 assert.ok(atlas.chunks.length>0);
 assert.deepEqual(packageFiles(plan,id+'-reference').map(f=>f.path).sort(),atlas.chunks.map(c=>c.gzip).sort());
}
const cycle=structuredClone(plan);
cycle.packages.find(pkg=>pkg.id==='male-skeleton').dependencies=['male-reference'];
assert.throws(()=>validateOfflinePlan(cycle),/Circular/);
const missing=structuredClone(plan);
missing.packages.find(pkg=>pkg.id==='male-skeleton').dependencies=['missing'];
assert.throws(()=>validateOfflinePlan(missing),/Missing/);
const unsafe=structuredClone(plan);
unsafe.files['/arbitrary-script.js']=Object.values(unsafe.files)[0];
assert.throws(()=>validateOfflinePlan(unsafe),/asset record/);
const sha=data=>createHash('sha256').update(data).digest('hex');
let compressed=0,raw=0;
for(const asset of Object.values(plan.files)) {
 const bytes=await readFile('dist'+asset.path);
 const decoded=gunzipSync(bytes);
 assert.equal(bytes.length,asset.bytes);
 assert.equal(sha(bytes),asset.sha256);
 assert.equal(sha(decoded),asset.path.match(/[a-f0-9]{64}/)[0]);
 compressed+=bytes.length;raw+=decoded.length;
}
const theme='human-atlas-interface-v1',recent='human-atlas-recent-v1';
const backup=validatePersonalBackup({schema:1,kind:'human-atlas-personal',records:{[theme]:{theme:'Clinical White'},[recent]:[]}});
assert.throws(()=>validatePersonalBackup({...backup,records:{unexpected:'data'}}));
const plaintext=await encodePersonalBackup(backup);
assert.deepEqual(await decodePersonalBackup(plaintext),backup);
const password='strong test password';
const sealed=await encodePersonalBackup(backup,password);
assert.deepEqual(await decodePersonalBackup(sealed,password),backup);
await assert.rejects(decodePersonalBackup(sealed,'incorrect password'),/decrypt/);
const tampered=JSON.parse(await sealed.text());tampered.ciphertext=(tampered.ciphertext[0]==='A'?'B':'A')+tampered.ciphertext.slice(1);
await assert.rejects(decodePersonalBackup(new Blob([JSON.stringify(tampered)]),password),/decrypt/);
const journal=new Map([[theme,'original']]);
const storage={getItem:key=>journal.get(key)??null,removeItem:key=>journal.delete(key),setItem(key,value) {
 if(key===recent) throw Error('quota');
 journal.set(key,value);
}};
assert.throws(()=>restorePersonalBackup(backup,[theme,recent],storage),/previous data/);
assert.equal(journal.get(theme),'original');
console.log(JSON.stringify({packageCount:plan.packages.length,geometryFiles:Object.keys(plan.files).length,compressed,raw,
 dependencyChecks:true,backupRoundTrip:true,wrongPasswordAndTamperingRejected:true,restoreRollback:true}));
