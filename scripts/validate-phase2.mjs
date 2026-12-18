import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {indexAtlas} from '../app/local-search.ts';
import {chunkPriorities,partVisibility} from '../app/asset-demand.ts';
import {dissect,emptyHistory} from '../app/dissection.ts';
import {validateAtlas,validateCatalog} from '../app/atlas-catalog.ts';
import {planeEquation,pixelRatio} from '../app/scene-options.ts';

const catalog=JSON.parse(fs.readFileSync('public/atlas-assets/catalog.json'));
assert.equal(catalog.schemaVersion,1);
validateCatalog(catalog);
assert.ok(catalog.models.length>=1);
for(const model of catalog.models){
 const atlas=JSON.parse(fs.readFileSync('public'+model.manifest));
 assert.equal(atlas.parts.length,model.parts);
 assert.equal(validateAtlas(atlas,model),atlas);
 assert.throws(()=>validateAtlas({...atlas,parts:[{...atlas.parts[0],positions:13}]},model),/geometry record/);
 assert.throws(()=>validateAtlas({...atlas,chunks:[{...atlas.chunks[0],url:'https://example.org/geometry.bin'}]},model),/geometry bundle/);

 assert.equal(new Set(atlas.parts.map(p=>p.stableId)).size,atlas.parts.length);
 assert.equal(new Set(atlas.concepts.map(p=>p.stableId)).size,atlas.concepts.length);
 const partIds=new Set(atlas.parts.map(p=>p.id));
 for(const c of atlas.concepts)assert.ok(c.elements.every(id=>partIds.has(id)));
 for(const chunk of atlas.chunks){
  assert.match(chunk.url,/^\/atlas-assets\/[a-f0-9]{64}\.bin$/);
  const buffer=fs.readFileSync('public'+chunk.url), gzip=fs.readFileSync('public'+chunk.gzip);
  assert.equal(buffer.length,chunk.bytes);
  assert.equal(gzip.length,chunk.gzipBytes);
  assert.equal(createHash('sha256').update(buffer).digest('hex'),chunk.sha256);
  assert.equal(Buffer.compare(gunzipSync(gzip),buffer),0);
 }
 const defaults={visible:['skeletal'],selected:[],isolate:false};
 const demand=chunkPriorities(atlas,defaults);
 assert.ok(demand.length<atlas.chunks.length);
 assert.equal(new Set(demand).size,demand.length);
 const visible=atlas.parts.find(p=>p.system==='skeletal');
 const reduced=chunkPriorities(atlas,{...defaults,region:visible.region});
 assert.ok(reduced.length>0&&reduced.length<demand.length);
 const search=indexAtlas(atlas);
 const probe=model.id==='female'?'uterus':'femur';
 if(model.id==='male'||model.id==='female'){
  const result=search(probe)[0];
  assert.ok(result.name.toLowerCase().includes(probe));
  assert.equal(search(result.id)[0].id,result.id);
  assert.ok(search(probe.slice(0,-1)+'x').length);
 }
 const hidden={...defaults,appearance:{hidden:[visible.id]}};
 assert.equal(partVisibility(hidden)(visible),false);
 const selected={...defaults,selected:[visible.id],isolate:true};
 assert.deepEqual(chunkPriorities(atlas,selected),[visible.chunk]);
 console.log(model.id+': integrity, ID uniqueness, membership, local search, priority demand, regional filtering and visibility passed.');
}
const h1=dissect(emptyHistory,{type:'hide',ids:['x','y']});
const h2=dissect(h1,{type:'show',ids:['x']});
assert.deepEqual(h2.hidden,['y']);
assert.deepEqual(dissect(h2,{type:'undo'}).hidden,['x','y']);
assert.deepEqual(dissect(dissect(h2,{type:'undo'}),{type:'redo'}).hidden,['y']);
assert.deepEqual(dissect(h2,{type:'reset'}).hidden,[]);
assert.deepEqual(planeEquation({axis:'transverse',position:.8,inverted:true}),[0,-1,0,.8]);
assert.deepEqual(planeEquation({axis:'sagittal',position:.2,inverted:false}),[1,0,0,-.2]);
assert.equal(pixelRatio('low',2,false,1.5),.75);
assert.equal(pixelRatio('auto',2,true,1),1);
console.log('Dissection history, clip configuration and quality passed.');
