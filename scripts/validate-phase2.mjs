import {resolveClinicalModules} from '../app/clinical-modules.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {classifyTissue,surfaceTissue,clinicalColorForPart,TissueKind} from '../app/tissue-material.ts';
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
 const views=resolveClinicalModules(atlas);
 const partsById=new Map(atlas.parts.map(p=>[p.id,p]));
 const viewParts=id=>views.find(view=>view.id===id)?.partIds.map(key=>partsById.get(key));
 for(const view of views){
  const ids=new Set(view.partIds);
  const visible=partVisibility({visible:view.systems,scope:view.partIds,selected:[],isolate:false});
  assert.deepEqual(atlas.parts.filter(visible).map(p=>p.id),view.partIds,view.id);
  assert.equal(ids.size,view.partIds.length);
  for(const part of viewParts(view.id)){
   if(view.group.endsWith('LIMBS'))assert.doesNotMatch(part.name,/\bright\b/i);
   if(view.group==='LOWER LIMBS')assert.doesNotMatch(part.name,/finger|thumb|hand|wrist|carpal|uterus|ovary|perineal|forearm|sacrum/i);
   if(view.id.endsWith('-bones')||view.id==='pelvis-osteology')assert.equal(part.system,'skeletal',part.name);
   if(view.id.startsWith('skull-'))assert.doesNotMatch(part.name,/vertebra|hyoid|artery|vein/i);
  }
 }
 if(model.id==='female-study'){
  const hra=JSON.parse(fs.readFileSync('public'+catalog.models.find(m=>m.id==='female').manifest));
  const cache=new Map();
  function geometry(a,p){
   const file='public'+a.chunks[p.chunk].url;
   if(!cache.has(file))cache.set(file,fs.readFileSync(file));
   const b=cache.get(file);
   return [b.subarray(p.positions,p.positions+p.vertexCount*12),b.subarray(p.normals,p.normals+p.vertexCount*6),b.subarray(p.indices,p.indices+p.indexCount*4)];
  }
  for(const p of hra.parts.filter(p=>['reproductive','pregnancy','integumentary'].includes(p.system)&&p.id!=='VH_F_skin')){
   const kept=partsById.get(p.id);
   assert.equal(kept.name,p.name);
   assert.deepEqual(geometry(atlas,kept),geometry(hra,p),p.name);
  }
  for(const p of atlas.parts)assert.doesNotMatch(p.name,/testicular|penis|penile|scrotal|prostate|spermatic/i);
  assert.equal(model.coverage.skeletal,catalog.models.find(m=>m.id==='male').coverage.skeletal);
 }
 if(model.id==='male'||model.id==='female-study'){
  assert.equal(viewParts('hand-bones').length,27);
  assert.ok(viewParts('hand-bones').some(p=>p.name==='Left trapezoid'));
  assert.ok(viewParts('lower-limb-bones').some(p=>p.name==='Left femur'));
  assert.deepEqual(viewParts('skull-complete'),viewParts('skull-colored'));
 }else if(model.id==='female'){
  assert.equal(viewParts('pelvis-osteology'),undefined);
  assert.equal(viewParts('skull-complete'),undefined);
  assert.ok(viewParts('lower-limb-ligaments').some(p=>/cruciate ligament/i.test(p.name)));
 }
 console.log(model.id,views.length,'regional selections verified');
 for(const p of atlas.parts){
  if(p.system==='arterial')assert.doesNotMatch(p.name,/\bveins?\b/i);
  if(p.system==='venous')assert.doesNotMatch(p.name,/\bartery\b/i);
  if(p.system==='cardiac')assert.doesNotMatch(p.name,/\b(artery|aorta|pulmonary trunk)\b/i);
  assert.notEqual(p.name.trim(),'-','Unnamed anatomical mesh '+p.id);
  if(p.system==='skeletal'){
   assert.doesNotMatch(p.name,/\b(fibularis|tibialis|subscapularis|levator scapulae|iliotibial tract|gingiva|ligament|meniscus|cricoid|thyroid cartilage|arytenoid cartilage|corniculate cartilage|cuneiform cartilage)\b/i,'Misclassified skeletal part '+p.id+': '+p.name);
  }
 }
 if(model.id==='male'){
  const midX=p=>(p.bounds[0][0]+p.bounds[1][0])/2;
  assert.ok(midX(atlas.parts.find(p=>p.id==='FJ1469'))<0,'FJ1469 Right flexor pollicis brevis X');
  assert.ok(midX(atlas.parts.find(p=>p.id==='FJ1469M'))>0,'FJ1469M Left flexor pollicis brevis X');
  assert.ok(midX(atlas.parts.find(p=>p.id==='FJ2190'))>0,'FJ2190 Left perforating femoral vein X');
  assert.ok(midX(atlas.parts.find(p=>p.id==='FJ3493'))<0,'FJ3493 Right ascending lumbar vein X');
  assert.ok(midX(atlas.parts.find(p=>p.id==='FJ3589'))>0,'FJ3589 Left ascending lumbar vein X');
  assert.equal(atlas.parts.find(p=>p.id==='FJ1730').system,'nervous','Cerebral ventricle in nervous');
  assert.equal(atlas.parts.find(p=>p.id==='FJ2418').system,'cardiac','Cardiac papillary muscle in cardiac');
  assert.equal(atlas.parts.find(p=>p.id==='FJ1438').system,'muscular','Tensor fasciae latae in muscular');
  assert.equal(atlas.parts.find(p=>p.id==='FJ3265').system,'skeletal','Lacrimal bone in skeletal');
  assert.equal(atlas.parts.find(p=>p.id==='FJ1471').system,'connective','Flexor retinaculum in connective');
  assert.ok(atlas.parts.find(p=>p.id==='FJ1595').bounds[1][0]<=0.005,'Right sternocleidomastoid pure right side');
  assert.ok(atlas.parts.find(p=>p.id==='FJ1337').bounds[1][0]<=0.005,'Right choroid pure right eye');
 }
 const artery=atlas.parts.find(p=>/^left pulmonary artery$/i.test(p.name));
 const vein=atlas.parts.find(p=>/^left superior pulmonary vein$/i.test(p.name));
 assert.equal(classifyTissue(artery),TissueKind.Arterial);
 assert.equal(classifyTissue(vein),TissueKind.Venous);
 assert.equal(surfaceTissue(artery),surfaceTissue(atlas.parts.find(p=>/^superior vena cava$/i.test(p.name))));
 assert.equal(surfaceTissue(vein),surfaceTissue(atlas.parts.find(p=>/^ascending aorta$/i.test(p.name))));
 assert.notEqual(surfaceTissue(artery),surfaceTissue(vein));
 assert.equal(clinicalColorForPart(artery),'#c9332d');
 assert.equal(clinicalColorForPart(vein),'#376fa3');
 if(model.id==='female'){
  const midX=p=>(p.bounds[0][0]+p.bounds[1][0])/2;
  assert.ok(midX(atlas.parts.find(p=>p.id==='Allen_putamen_L'))>midX(atlas.parts.find(p=>p.id==='Allen_putamen_R')),'Allen brain L/R orientation');
  assert.ok(atlas.parts.filter(p=>p.id.startsWith('Allen_')).every(p=>p.system==='nervous'),'Allen brain in nervous system');
  const pvR=atlas.parts.find(p=>p.id==='VH_F_pulmonary_vein_R_inf');
  const pvL=atlas.parts.find(p=>p.id==='VH_F_pulmonary_vein_L_inf');
  assert.match(pvR.name,/^Right inferior pulmonary vein$/i);
  assert.match(pvL.name,/^Left inferior pulmonary vein$/i);
  assert.ok(midX(pvR)<0&&midX(pvL)>0);
  const rlLeft=atlas.parts.find(p=>p.name==='Left round ligament of uterus');
  const rlRight=atlas.parts.find(p=>p.name==='Right round ligament of uterus');
  assert.ok(midX(rlLeft)>0&&midX(rlRight)<0,'Female round ligament L/R orientation');
  for(const id of ['VH_F_superior_rectal_vein','VH_F_inferior_mesenteric_vein','VH_F_left_anterior_descending_artery']){
   const p=atlas.parts.find(p=>p.id===id);
   assert.equal(atlas.concepts.find(c=>c.id===p.conceptId)?.name,p.name);
   assert.match(p.name,id.endsWith('vein')?/vein$/:/left coronary artery/);
  }
 }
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
