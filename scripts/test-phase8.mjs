import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {fetchJson,validateAtlas} from '../app/atlas-catalog.ts';
import {curriculum,emptyStudy,educationStorageKey,makeFlashcard,questionBank,readStudySnapshot,reviewFlashcard,saveStudy,validateQuestion} from '../app/education.ts';
import {validateMedicalModule} from '../app/medical-content.ts';

const note={id:'note-1',text:'Existing note',modifiedAt:'2026-12-10T00:00:00.000Z'};
const record = new Map();
const storage={getItem:key=>record.get(key)??null,setItem:(key,value)=>record.set(key,value)};
const old=readStudySnapshot(storage);
const current=saveStudy({...emptyStudy,notes:[note]},old.raw,storage);
assert.throws(()=>saveStudy(emptyStudy,old.raw,storage),/another window/);
assert.deepEqual(readStudySnapshot(storage).state.notes,[note]);
const notes=Array.from({length:3001},(_,i)=>({...note,id:'note-'+i}));
assert.throws(()=>saveStudy({...current.state,notes},current.raw,storage),/Invalid learning data/);
assert.equal(record.get(educationStorageKey),current.raw);
record.set(educationStorageKey,'Incomplete saved record');
assert.equal(readStudySnapshot(storage).raw,'Incomplete saved record');
assert.ok(readStudySnapshot(storage).error);
const card=makeFlashcard('Example question','Example answer','Anatomy');
const advancedCard=reviewFlashcard({...card,interval:3650,repetitions:1000},4,new Date('2026-12-10T00:00:00.000Z'));
assert.equal(advancedCard.interval,3650);
assert.equal(advancedCard.repetitions,1000);

const data=JSON.parse(await readFile('data/medical-modules.json','utf8'));
const references=new Set();
const moduleIds=new Set();
for(const module of data.modules) {
 const checked=validateMedicalModule({schema:1,module});
 assert.equal(checked.review,'draft','Approval requires clinician evidence and an updated publication gate.');
 assert.equal(checked.geometry.length,0);
 assert.ok(!moduleIds.has(checked.id));
 moduleIds.add(checked.id);
 checked.references.forEach(reference=>references.add(reference.id));
}
for(const course of curriculum)for(const lesson of course.lessons) {
 assert.equal(lesson.review,'draft');
 assert.ok(moduleIds.has(lesson.medicalModuleId));
 assert.ok(lesson.references.every(id=>references.has(id)));
}
for(const question of questionBank) {
 const checked=validateQuestion(question);
 assert.equal(checked.review,'draft');
 assert.ok(checked.references.every(id=>references.has(id)));
 assert.equal(new Set(checked.options.map(option=>option.id)).size,checked.options.length);
}

const orig=globalThis.fetch;
const fixture='{"schemaVersion":1}';
const hash=createHash('sha256').update(fixture).digest('hex');
const path='/atlas-assets/sample-'+hash+'.json';
const signal=new AbortController().signal;
try {
 globalThis.fetch=async()=>new Response(fixture);
 assert.deepEqual(await fetchJson(path,128,signal),{schemaVersion:1});
 await assert.rejects(fetchJson(path.replace(hash,'0'.repeat(64)),128,signal),/integrity/);
 await assert.rejects(fetchJson('/medical-modules.json',4,signal),/size limit/);
 globalThis.fetch=async()=>new Response(new Uint8Array([255,254,251]));
 await assert.rejects(fetchJson('/offline-packages.json',128,signal),TypeError);
} finally { globalThis.fetch=orig; }

const catalogue=JSON.parse(await readFile('dist/atlas-assets/catalog.json'));
for (const model of catalogue.models) {
 const atlas=JSON.parse(await readFile('dist'+model.manifest));
 assert.equal(validateAtlas(atlas,model).parts.length,model.parts);
 const copy=structuredClone(atlas);
 copy.parts[0].chunk=-1;
 assert.throws(()=>validateAtlas(copy,model),/geometry record/);
}
const index=await readFile('dist/index.html','utf8');
const entry=/<script[^>]*src="(\/assets\/index-[^"]+\.js)"/.exec(index)?.[1];
assert.ok(entry,'Production entry file is missing');
const gzipBytes=gzipSync(await readFile('dist'+entry)).byteLength;
assert.ok(gzipBytes<=305_000,'Initial app entry grew beyond the 305 kB gzip budget');
console.log('Initial gzip bytes:',gzipBytes);
console.log('Study retention and stale-write protection, flashcard cap, source and draft guards, metadata integrity and input limits passed.');
