import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {studyGuide} from '../app/study-guide.ts';

const read=file=>JSON.parse(readFileSync(file,'utf8'));
const models=read('public/atlas-assets/catalog.json').models;
for(const id of ['male','female-study','female']){
 const model=models.find(m=>m.id===id);
 const atlas=read('public'+model.manifest);
 const stats={direct:0,group:0,textbook:0};
 const parts=new Map(atlas.parts.map(p=>[p.id,p]));
 for(const p of atlas.parts){
  const g=studyGuide(p.name,p.system);
  assert.ok(g.definition?.length>=38,p.name);
  assert.doesNotMatch(g.definition,/branching_part_of|UBERON:|FMA:/);
  assert.ok(g.context.length>80,p.name);
  assert.match(g.url,/^https:\/\/openstax\.org\//);
  if(g.reference)assert.equal(new URL(g.reference.url).protocol,'https:');
  stats[g.shared?'group':'direct']++;
  if(g.readings.length)stats.textbook++;
 }
 for(const c of atlas.concepts){
  assert.ok(c.elements.every(id=>parts.has(id)),c.name);
  const g=studyGuide(c.name,parts.get(c.elements[0]).system);
  assert.ok(g.title&&g.context,c.name);
 }
 console.log(id,stats);
}
assert.match(studyGuide('Right ovary','reproductive').definition,/follicles/);
assert.match(studyGuide('Left clavicle','skeletal').readings[0],/Chaurasia/);
assert.match(studyGuide('Right patella','skeletal').readings[0],/Handbook/);
assert.match(studyGuide('Left marginal artery','arterial').definition,/circumflex/);
assert.match(studyGuide('Left uterine artery','arterial').name,/artery/);
assert.doesNotMatch(studyGuide('Left uterine artery','arterial').definition,/follicle/);
assert.equal(studyGuide('Unknown structure','nervous').definition,undefined);
