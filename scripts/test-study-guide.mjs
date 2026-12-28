import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studyGuide} from '../app/study-guide.ts';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const lessons=read('app/individual-lessons.json');
const descriptions=new Map();
for(const [key,[text]] of Object.entries(lessons)){
 const [system,name]=key.split('|');
 const guide=studyGuide(name,system);
 assert.equal(guide.definition,text,key);
 assert.ok(text.length>=95,key);
 assert.equal(new URL(guide.reference.url).protocol,'https:');
 // The reference packs use both digits and English ordinals for the same vertebra.
 if(!/vertebra [0-9]+$/.test(name)){
  assert.ok(!descriptions.has(text),key+' repeats '+descriptions.get(text));
  descriptions.set(text,key);
 }
}
assert.match(studyGuide('Left superior lingular bronchus','respiratory').definition,/S4/);
assert.match(studyGuide('Right superior segmental bronchus','respiratory').definition,/S6/);
assert.match(studyGuide('Right main bronchus','respiratory').definition,/wider/);
assert.match(studyGuide('Anterior papillary muscle of left ventricle','cardiac').definition,/mitral/);
assert.match(studyGuide('Anterior papillary muscle of right ventricle','cardiac').definition,/tricuspid/);
const models=read('public/atlas-assets/catalog.json').models;
for(const id of ['male','female-study','female']){
 const model=models.find(m=>m.id===id);
 const atlas=read('public'+model.manifest);
 const stats={total:0,individual:0,textbook:0};
 const parts=new Map(atlas.parts.map(p=>[p.id,p]));
 for(const p of atlas.parts){
  const g=studyGuide(p.name,p.system);
  assert.ok(g.definition?.length>=38,p.name);
  assert.doesNotMatch(g.definition,/branching_part_of|UBERON:|FMA:/);
  assert.match(g.review,/^(Unverified|Source checked) · clinical review pending$/);
  assert.ok(g.context.length>80,p.name);
  assert.match(g.url,/^https:\/\/openstax\.org\//);
  if(g.reference)assert.equal(new URL(g.reference.url).protocol,'https:');
  stats.total++;
  if(g.reference?.title.startsWith('Further reading · '))stats.individual++;
  if(g.readings.length)stats.textbook++;
 }
 for(const c of atlas.concepts){
  assert.ok(c.elements.every(id=>parts.has(id)),c.name);
  const g=studyGuide(c.name,parts.get(c.elements[0]).system);
  assert.ok(g.title&&g.context,c.name);
 }
 assert.equal(stats.individual,{'male':1218,'female-study':790,'female':298}[id]);
 console.log(id,stats);
}
assert.match(studyGuide('Right ovary','reproductive').definition,/follicles/);
assert.match(studyGuide('Left clavicle','skeletal').readings[0],/Chaurasia/);
assert.match(studyGuide('Right patella','skeletal').readings[0],/Handbook/);
assert.match(studyGuide('Left marginal artery','arterial').definition,/circumflex/);
assert.match(studyGuide('Left uterine artery','arterial').name,/artery/);
assert.doesNotMatch(studyGuide('Left uterine artery','arterial').definition,/follicle/);
assert.equal(studyGuide('Unknown structure','nervous').definition,undefined);

assert.match(studyGuide('Left testicular vein','venous').definition,/left renal vein/);
assert.match(studyGuide('Right testicular vein','venous').definition,/inferior vena cava directly/);
assert.match(studyGuide('Left suprarenal vein','venous').definition,/left renal vein/);
assert.equal(studyGuide('Gallbladder','digestive').chapter,23);
assert.equal(studyGuide('Ileocecal valve','digestive').chapter,23);
assert.equal(studyGuide('Left adrenal gland','endocrine').chapter,17);
assert.equal(studyGuide('Pulmonary valve','cardiac').chapter,19);
assert.equal(studyGuide('Flexor retinaculum of wrist','connective').chapter,4);
