import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {resolve, basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync,gzipSync} from 'node:zlib';
import {prepareRelationships} from './prepare-relationships.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(root, 'public/atlas-assets');
const sources = resolve(root, 'public/models');
const referenceLock = JSON.parse(readFileSync(resolve(root,'scripts/reference-lock.json')));
const femaleRef = 'e6743fa18065e2469dfea58f478d7857464d2545';
const osteology = {
  id:'male', title:'Adult male · BodyParts3D + Z-Anatomy', source:'BodyParts3D + Z-Anatomy', version:'4.0', sex:'male',
  url:'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
  license:'CC-BY-SA-4.0', attribution:'BodyParts3D © The Database Center for Life Science (CC BY 4.0), adapted Z-Anatomy head and neck vessels (CC BY-SA 4.0)',
  limitations:'Adult male reference with registered Z-Anatomy vessels. Joins are illustrative and await anatomical review. Coverage and geometric fidelity vary by structure.',
};
const hra = {
  id:'female', title:'Adult female · HRA organ set', source:'Human Reference Atlas', version:'1.5', sex:'female',
  url:'https://doi.org/10.48539/HBM352.BTSQ.586',
  license:'CC-BY-4.0', attribution:'Kristen Browne and Heidi Schlehlein · Human Reference Atlas / HuBMAP',
  limitations:'Reference assembly with selected organs and partial vascular and musculoskeletal coverage. Pregnancy reference is a separate optional layer.',
};
// Pinned HRA export. Preserve source mesh identifiers and vertex data.
const vesselNames=new Map(Object.entries({
 VH_F_placenta_vessels:'Placental vessels',
 VH_F_superior_rectal_vein:'Superior rectal vein',
 VH_F_inferior_mesenteric_vein:'Inferior mesenteric vein',
 VH_F_left_anterior_descending_artery:'Left anterior descending artery (anterior interventricular branch of left coronary artery)',
 VH_F_middle_hepatic_artery_branch_of_left_hepatic_artery:'Middle hepatic artery (branch of left hepatic artery)',
 VH_F_posterior_segmental_right_hepatic_artery:'Posterior segmental branch of right hepatic artery',
 VH_F_anterior_segmental_right_hepatic_artery:'Anterior segmental branch of right hepatic artery',
 VH_F_right_branch_of_portal_vein:'Right branch of portal vein',
 VH_F_left_branch_of_portal_vein:'Left branch of portal vein',
}));
function normalizeHraVessels(atlas){
 for(const part of atlas.parts){
  if(vesselNames.has(part.id)){
   part.name=vesselNames.get(part.id);
   // Use the local HRA concept instead of propagating conflicting source mappings.
   part.conceptId='HRA:'+part.id;
  }
  if(part.system==='cardiac'&&/\b(artery|aorta|pulmonary trunk)\b/i.test(part.name))part.system='arterial';
 }
 for(const c of atlas.concepts){
  if(c.elements.length===1&&vesselNames.has(c.elements[0]))c.name=vesselNames.get(c.elements[0]);
 }
}

const malePartFixes=new Map([
 ['FJ1469',{name:'Right flexor pollicis brevis',concept:'right flexor pollicis brevis'}],
 ['FJ1469M',{name:'Left flexor pollicis brevis',concept:'left flexor pollicis brevis'}],
 ['FJ1735',{name:'Brachium of right superior colliculus',concept:'brachium of right superior colliculus'}],
 ['FJ1736',{name:'Brachium of left superior colliculus',concept:'brachium of left superior colliculus'}],
 ['FJ2754',{name:'Right middle pharyngeal constrictor',concept:'right middle pharyngeal constrictor'}],
 ['FJ2742',{name:'Left middle pharyngeal constrictor',concept:'left middle pharyngeal constrictor'}],
 ['FJ3493',{name:'Right ascending lumbar vein',concept:'right ascending lumbar vein'}],
 ['FJ3589',{name:'Left ascending lumbar vein',concept:'left ascending lumbar vein'}],
 ['FJ2190',{name:'Left perforating femoral vein'}],
]);

const maleSystemMoves=new Map([
 ...['FJ1409','FJ1409M','FJ1410','FJ1410M','FJ1411','FJ1411M','FJ1438','FJ1438M','FJ1439','FJ1439M','FJ1440','FJ1440M','FJ1504','FJ1504M','FJ1532','FJ1532M','FJ2740','FJ2742','FJ2743','FJ2745','FJ2746','FJ2747','FJ2752','FJ2754','FJ2755','FJ2757','FJ2758','FJ2759'].map(id=>[id,'muscular']),
 ...['FJ1423','FJ1423M','FJ1471','FJ1471M'].map(id=>[id,'connective']),
 ...['FJ1252','FJ1253'].map(id=>[id,'digestive']),
 ...['FJ3265','FJ3371'].map(id=>[id,'skeletal']),
 ...['FJ1730','FJ1731','FJ1752','FJ1755','FJ1767','FJ1803','FJ1814'].map(id=>[id,'nervous']),
 ...['FJ2418','FJ2419','FJ2429','FJ2430','FJ2437'].map(id=>[id,'cardiac']),
 ...['FJ2440','FJ2554','FJ2555','FJ2769','FJ2773','FJ2775','FJ2776','FJ2792','FJ2793','FJ2795','FJ2808'].map(id=>[id,'respiratory']),
]);

const maleRightCleanIds=new Set(['FJ1337','FJ1340','FJ1588','FJ1595','FJ1599','FJ2549','FJ2550','FJ2551']);

function pruneMaleStrayLeftTriangles(part,original){
 // These 8 BodyParts3D right-side meshes carry tiny disconnected contralateral fragments (> +5 mm) with zero bridging faces.
 const src=original[part.chunk];
 const keep=[];
 for(let i=0;i<part.indexCount;i+=3){
  const a=src.readUInt32LE(part.indices+i*4);
  const b=src.readUInt32LE(part.indices+(i+1)*4);
  const c=src.readUInt32LE(part.indices+(i+2)*4);
  if(src.readFloatLE(part.positions+a*12)<=0.005&&src.readFloatLE(part.positions+b*12)<=0.005&&src.readFloatLE(part.positions+c*12)<=0.005){
   keep.push(a,b,c);
  }
 }
 if(!keep.length||keep.length===part.indexCount)return;
 const remap=new Map(),newIdx=[];
 for(const idx of keep){
  let mapped=remap.get(idx);
  if(mapped===undefined){mapped=remap.size;remap.set(idx,mapped);}
  newIdx.push(mapped);
 }
 const vCount=remap.size;
 const out=Buffer.alloc(vCount*12+((vCount*6+3)&~3)+newIdx.length*4);
 let nOff=vCount*12;
 if(nOff%4)nOff+=4-(nOff%4);
 const iOff=nOff+((vCount*6+3)&~3);
 for(const [oldIdx,newV] of remap){
  src.copy(out,newV*12,part.positions+oldIdx*12,part.positions+oldIdx*12+12);
  src.copy(out,nOff+newV*6,part.normals+oldIdx*6,part.normals+oldIdx*6+6);
 }
 for(let i=0;i<newIdx.length;i++)out.writeUInt32LE(newIdx[i],iOff+i*4);
 part.chunk=original.push(out)-1;
 part.positions=0;
 part.normals=nOff;
 part.indices=iOff;
 part.vertexCount=vCount;
 part.indexCount=newIdx.length;
}

function normalizeMaleAtlas(atlas,original){
 for(const part of atlas.parts){
  const fix=malePartFixes.get(part.id);
  if(fix){
   part.name=fix.name;
   if(fix.concept){
    for(const c of atlas.concepts){
     if(c.id===part.conceptId||(c.elements.length===1&&c.elements[0]===part.id))c.name=fix.concept;
    }
   }
  }
  const sys=maleSystemMoves.get(part.id);
  if(sys)part.system=sys;
  if(maleRightCleanIds.has(part.id))pruneMaleStrayLeftTriangles(part,original);
 }
 // FJ2190 sits in the left thigh deep femoral plane; separate it from FMA44885 (right fibular vein).
 const fj2190=atlas.parts.find(p=>p.id==='FJ2190');
 if(fj2190){
  for(const c of atlas.concepts){
   if(c.id==='FMA44885')c.elements=c.elements.filter(e=>e!=='FJ2190');
  }
  fj2190.conceptId='ATLAS:FJ2190';
  if(!atlas.concepts.some(c=>c.id==='ATLAS:FJ2190')){
   atlas.concepts.push({id:'ATLAS:FJ2190',name:'left perforating femoral vein',elements:['FJ2190']});
  }
 }
}

const femaleNameOverrides=new Map([
 ['VH_F_left_round_ligament_of_uterus','Right round ligament of uterus'],
 ['VH_F_right_round_ligament_of_uterus','Left round ligament of uterus'],
 ['VH_F_pulmonary_vein_R_inf','Right inferior pulmonary vein'],
 ['VH_F_pulmonary_vein_L_inf','Left inferior pulmonary vein'],
 ['VH_F_lumbar_vertebra_6','Transitional lumbar vertebra (L6)'],
 ['VH_F_basal_plate','Basal plate of placenta'],
]);

function formatFemaleMissingName(id){
 if(femaleNameOverrides.has(id))return femaleNameOverrides.get(id);
 let body=id.replace(/^(?:Allen|VH_F)_/,'');
 let prefix='';
 if(/_L$/.test(body)){prefix='Left ';body=body.slice(0,-2);}
 else if(/_R$/.test(body)){prefix='Right ';body=body.slice(0,-2);}
 body=body
  .replace(/_HTH\b/g,' hypothalamus')
  .replace(/_FuGt\b/g,' fusiform gyrus')
  .replace(/_brachium_conjunctivum\b/g,' (brachium conjunctivum)')
  .replace(/_anterior_cruciate_enthesis\b/g,'anterior cruciate ligament enthesis')
  .replace(/_posterior_cruciate_enthesis\b/g,'posterior cruciate ligament enthesis')
  .replace(/_/g,' ')
  .replace(/\s+/g,' ')
  .trim();
 return prefix?prefix+body.charAt(0).toLowerCase()+body.slice(1):body.charAt(0).toUpperCase()+body.slice(1);
}

const femaleSkeletalToConnective=/^VH_F_(?:.*_ligament.*|meniscus_[LR]|.*_enthesis_[LR])$/;

function normalizeFemaleAtlas(atlas,original){
 normalizeHraVessels(atlas);
 const cranialMidX=-0.00565;
 // Mirror Allen brain geometry across cranial sagittal midline so _L is +X and _R is -X cleanly.
 const allenParts=atlas.parts.filter(p=>p.id.startsWith('Allen_'));
 const allenBuffers=new Map();
 for(const p of allenParts){
  if(!allenBuffers.has(p.chunk))allenBuffers.set(p.chunk,Buffer.from(original[p.chunk]));
  const buf=allenBuffers.get(p.chunk);
  for(let i=0;i<p.vertexCount;i++){
   const off=p.positions+i*12;
   buf.writeFloatLE(2*cranialMidX-buf.readFloatLE(off),off);
   const noff=p.normals+i*6;
   buf.writeInt16LE(Math.max(-32767,Math.min(32767,-buf.readInt16LE(noff))),noff);
  }
  for(let i=0;i<p.indexCount;i+=3){
   const o1=p.indices+(i+1)*4,o2=p.indices+(i+2)*4;
   const b=buf.readUInt32LE(o1),c=buf.readUInt32LE(o2);
   buf.writeUInt32LE(c,o1);
   buf.writeUInt32LE(b,o2);
  }
 }
 for(const [idx,buf] of allenBuffers)original[idx]=buf;

 for(const part of atlas.parts){
  if(femaleNameOverrides.has(part.id))part.name=femaleNameOverrides.get(part.id);
  else if(!part.name||part.name.trim()==='-')part.name=formatFemaleMissingName(part.id);
  if(part.id.startsWith('Allen_')&&part.system==='sensory')part.system='nervous';
  if(part.system==='skeletal'&&femaleSkeletalToConnective.test(part.id))part.system='connective';
  if(part.system==='muscular'&&/^VH_F_tendon_of_quadriceps_femoris_[LR]$/.test(part.id))part.system='connective';
 }
 for(const c of atlas.concepts){
  if(c.elements.length===1){
   const eid=c.elements[0];
   if(femaleNameOverrides.has(eid))c.name=femaleNameOverrides.get(eid);
   else if(!c.name||c.name.trim()==='-')c.name=formatFemaleMissingName(eid);
  }
 }
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const region = part => {
  const center = (part.bounds[0][1] + part.bounds[1][1]) / 2;
  return center >= 1.4 ? 'upper' : center >= 1 ? 'upper-middle' : center >= .72 ? 'lower-middle' : 'lower';
};

function unpack(buffer, part) {
  for (const [field, size] of [['positions',12], ['normals',6], ['indices',4]]) {
    const length = (field === 'indices' ? part.indexCount : part.vertexCount) * size;
    if (!Number.isSafeInteger(part[field]) || part[field] < 0 || part[field] % 4 || part[field] + length > buffer.length) {
      throw new Error('Invalid buffer range for ' + part.id + ': ' + field);
    }
  }
  if (!Number.isSafeInteger(part.vertexCount) || part.vertexCount < 3 ||
      !Number.isSafeInteger(part.indexCount) || part.indexCount < 3 || part.indexCount % 3) {
    throw new Error('Invalid mesh counts for ' + part.id);
  }
  const start = buffer.byteOffset;
  const positions = new Float32Array(buffer.buffer, start + part.positions, part.vertexCount * 3);
  const indices = new Uint32Array(buffer.buffer, start + part.indices, part.indexCount);
  const bounds = [[Infinity,Infinity,Infinity],[-Infinity,-Infinity,-Infinity]];
  for (let i = 0; i < positions.length; i++) {
    const x = positions[i], axis = i % 3;
    if (!Number.isFinite(x)) throw new Error('Nonfinite coordinate for ' + part.id);
    bounds[0][axis] = Math.min(bounds[0][axis], x);
    bounds[1][axis] = Math.max(bounds[1][axis], x);
  }
  for (const index of indices) if (index >= part.vertexCount) throw new Error('Index outside ' + part.id);
  return {bounds, positions:buffer.subarray(part.positions,part.positions + positions.byteLength),
    normals:buffer.subarray(part.normals,part.normals + part.vertexCount * 6),
    indices:buffer.subarray(part.indices,part.indices + indices.byteLength)};
}

function pack(source, rawManifest, readChunk) {
  const baseId=source.id==='female-study'?'female':source.id;
  const known = referenceLock[baseId];
  if (known && digest(rawManifest)!==known[baseId==='female'?'atlas-female.json':'atlas.json']) {
    throw new Error('Reference manifest hash mismatch: '+source.id);
  }
  const atlas = JSON.parse(rawManifest);
  if (!Array.isArray(atlas.parts)||!atlas.parts.length||atlas.parts.length>8192||
      !Array.isArray(atlas.chunks)||atlas.chunks.length>8192||
      !Array.isArray(atlas.concepts)||!atlas.concepts.length||atlas.concepts.length>20000) {
    throw new Error('Unsupported source inventory size');
  }
  const original = atlas.chunks.map(chunk => {
    if (!/^[a-z0-9-]+\.bin$/.test(basename(chunk.url))) throw new Error('Invalid source chunk name');
    if (!Number.isSafeInteger(chunk.bytes)||chunk.bytes<=0||chunk.bytes>12_000_000) throw new Error('Unexpected source size');
    const buffer = readChunk(basename(chunk.url));
    if (known&&digest(buffer)!==known[basename(chunk.url)]) throw new Error('Reference chunk hash mismatch: '+chunk.url);
    if (buffer.length !== chunk.bytes) throw new Error('Invalid source size: ' + chunk.url);
    return buffer;
  });
  if(source.id==='male')normalizeMaleAtlas(atlas,original);
  if(baseId==='female')normalizeFemaleAtlas(atlas,original);
  if(source.id==='male'||baseId==='female'){
    const prefix=resolve(root,'data/vascular',baseId);
    const full=JSON.parse(readFileSync(prefix+'.json','utf8'));
    const bytes=readFileSync(prefix+'.bin');
    if(digest(bytes)!==full.sha256)throw Error('Reference vessel digest mismatch');
    const chunk=original.push(bytes)-1;
    const byId=new Map(atlas.parts.map(p=>[p.id,p]));
    for(const [key,record] of Object.entries(full.parts)){
      const p=byId.get(key);
      if(!p||!['arterial','venous','pregnancy'].includes(p.system))throw Error('Invalid reference vessel '+key);
      Object.assign(p,record,{chunk});
    }
  }
  if(source.id==='male'){
    const extension=JSON.parse(readFileSync(resolve(root,'data/vascular/neck.json'),'utf8'));
    const bytes=readFileSync(resolve(root,'data/vascular/neck.bin'));
    if(digest(bytes)!==extension.sha256)throw Error('Neck vessel digest mismatch');
    const chunk=original.push(bytes)-1;
    for(const part of extension.parts){
      if(part.extendsMesh){
        const parent=atlas.parts.find(p=>p.id===part.extendsMesh);
        if(!parent||parent.system!==part.system)throw Error('Invalid vessel extension');
        for(const c of atlas.concepts)if(c.elements.includes(parent.id))c.elements.push(part.id);
      }
      atlas.parts.push({...part,chunk});
      atlas.concepts.push({id:part.conceptId,name:part.name,elements:[part.id]});
    }
  }
  if(source.id==='male'){
    const vessels=atlas.parts.filter(p=>['arterial','venous'].includes(p.system)&&
      (p.id.startsWith('ZA-')||p.bounds[1][1]>1.47||/common carotid|internal jugular|subclavian (artery|vein)|brachiocephalic (artery|vein)|arch of aorta/i.test(p.name)));
    atlas.concepts.push({id:'atlas:head-neck-vessels',name:'Head and neck vessels',elements:vessels.map(p=>p.id)});
  }
  if(source.id==='female-study'){
    // Use one musculoskeletal frame. The HRA skin and joint segments fit a different body.
    atlas.parts=atlas.parts.filter(p=>!['skeletal','muscular','connective'].includes(p.system)&&p.id!=='VH_F_skin');
    const retained=new Set(atlas.parts.map(p=>p.id));
    atlas.concepts=atlas.concepts.map(c=>({...c,elements:c.elements.filter(id=>retained.has(id))})).filter(c=>c.elements.length);
    const dir=resolve(root,'data/female-study');
    const study=JSON.parse(readFileSync(resolve(dir,'parts.json')));
    const bytes=gunzipSync(readFileSync(resolve(dir,'geometry.bin.gz')));
    if(digest(bytes)!==study.sha256)throw Error('Female study geometry digest mismatch');
    const chunk=original.push(bytes)-1;
    for(const part of study.parts){
      atlas.parts.push({...part,chunk});
      atlas.concepts.push({id:part.conceptId,name:part.name,elements:[part.id]});
    }
    atlas.version=source.version;
  }
  if(baseId==='female'){
    atlas.concepts.push({id:'atlas:reference-vessels',name:'Reference blood vessels',elements:atlas.parts.filter(p=>['arterial','venous'].includes(p.system)).map(p=>p.id)});
  }
  const groups = new Map(), ids = new Set(), duplicates = [], fingerprints = new Map();
  const parts = atlas.parts.map(part => {
    if (typeof part.id !== 'string' || !part.id || ids.has(part.id) || !part.name?.trim() || !/^[a-z-]+$/.test(part.system)) {
      throw new Error('Invalid or duplicate mesh ID: ' + part.id);
    }
    ids.add(part.id);
    if (!original[part.chunk]) throw new Error('Missing source buffer for ' + part.id);
    const data = unpack(original[part.chunk], part);
    const fingerprint = createHash('sha256').update(data.positions).update(data.indices).digest('hex');
    if (fingerprints.has(fingerprint)) duplicates.push([fingerprints.get(fingerprint),part.id]);
    else fingerprints.set(fingerprint, part.id);
    const next = {...part, bounds:data.bounds, region:region({...part,bounds:data.bounds}), stableId:source.id + ':mesh:' + part.id};
    const key = next.system + '/' + next.region;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({next,data});
    return next;
  });
  const conceptIds = new Set();
  const concepts = atlas.concepts.map(concept => {
    if (!concept.id || conceptIds.has(concept.id) || !concept.name?.trim() ||
      !Array.isArray(concept.elements) || !concept.elements.length || concept.elements.some(id => !ids.has(id))) {
      throw new Error('Invalid or unresolved concept: ' + concept.id);
    }
    conceptIds.add(concept.id);
    return {...concept, stableId:source.id + ':concept:' + concept.id};
  });
  const membership=new Set(concepts.flatMap(c=>c.elements));
  const chunks = [];
  for (const entries of groups.values()) {
    let segments = [], size = 0;
    const flush = () => {
      if (!size) return;
      const bytes = Buffer.concat(segments, size), sha256 = digest(bytes);
      const gzip = gzipSync(bytes, {level:6});
      const name = sha256 + '.bin';
      const url = '/atlas-assets/' + name;
      writeFileSync(resolve(output, name), bytes);
      writeFileSync(resolve(output, name + '.gz'), gzip);
      chunks.push({url, gzip:url+'.gz', bytes:size, gzipBytes:gzip.length, sha256});
      segments = [];
      size = 0;
    };
    const append = segment => {
      const start = (size + 3) & ~3;
      if (start !== size) segments.push(Buffer.alloc(start - size));
      segments.push(segment);
      size = start + segment.length;
      return start;
    };
    for (const {next,data} of entries) {
      if (size + data.positions.length + data.normals.length + data.indices.length > 3_000_000) flush();
      next.chunk = chunks.length;
      next.positions = append(data.positions);
      next.normals = append(data.normals);
      next.indices = append(data.indices);
    }
    flush();
  }
  if(chunks.length>300) throw new Error('Too many packaged geometry bundles');
  const generated = {schemaVersion:1, model:source, version:atlas.version, sex:source.sex, source:source.source,
    scope:source.limitations, parts, concepts, chunks,
    relationships:source.id==='male'?prepareRelationships(root,output,concepts):undefined, triangles:parts.reduce((n,p)=>n+p.indexCount/3,0)};
  const manifest = Buffer.from(JSON.stringify(generated));
  const name = source.id + '-' + digest(manifest) + '.json';
  writeFileSync(resolve(output, name), manifest);
  const coverage = Object.fromEntries([...new Set(parts.map(p=>p.system))].map(system =>
    [system,parts.filter(p=>p.system===system).length]));
  return {...source, manifest:'/atlas-assets/' + name, parts:parts.length, concepts:concepts.length,
    triangles:generated.triangles, rawBytes:chunks.reduce((n,c)=>n+c.bytes,0),
    compressedBytes:chunks.reduce((n,c)=>n+c.gzipBytes,0), chunks:chunks.length, duplicates,
    coverage, meshReviewStatus:'automatically-validated', medicalReviewStatus:'pending-medical-review',
    unmappedMeshConcepts:parts.filter(p=>!conceptIds.has(p.conceptId)).length,
    sourceRevision:baseId==='female'?femaleRef:undefined,
    meshesWithoutConceptMembership:parts.filter(p=>!membership.has(p.id)).length,
    manifestInputSha256:digest(rawManifest), inputSha256:original.map(digest)};
}

mkdirSync(output,{recursive:true});
const models = [pack(osteology,readFileSync(resolve(sources,'atlas.json')),name=>readFileSync(resolve(sources,name)))];
function historical(name) {
  try {
    return readFileSync(resolve(root,'.atlas-source/female/public/models',name));
  } catch(error) {
    if (error.code !== 'ENOENT') throw error;
    return execFileSync('git',['show',femaleRef+':public/models/'+name],{cwd:root,maxBuffer:10_000_000});
  }
}
let female;
try {
  female = historical('atlas-female.json');
} catch {
  console.warn('Female reference unavailable. Include the pinned upstream commit or restore its cached source files.');
}
if (female) {
  const study={...hra,id:'female-study',title:'Adult female · Whole-body study',
    source:'Human Reference Atlas + Female Atlas (adapted BodyParts3D)',version:'1.5 + b0a20fa',
    url:'https://github.com/HiMahendraBeniwal/female-atlas/tree/b0a20fa3a009ca5f6bfa07b7479312e04c862af2',
    attribution:hra.attribution+' · BodyParts3D © DBCLS, adapted by Mahendra Beniwal',
    limitations:'Hybrid study model. HRA organs and adapted BodyParts3D geometry may overlap or leave gaps. Vessels are incomplete. Awaiting anatomical review.'};
  models.push(pack(study,female,historical),pack({...hra,title:'Female HRA · Organ reference'},female,historical));
}
const extra = process.argv[2] || process.env.ATLAS_EXTRA_SOURCE;
if (extra) {
  const config = JSON.parse(readFileSync(resolve(extra,'source.json')));
  if (!/^[a-z0-9-]+$/.test(config.id) || models.some(m=>m.id===config.id) ||
      !['CC-BY-4.0','CC-BY-SA-4.0','CC0-1.0'].includes(config.license) ||
      !config.attribution?.trim() || !config.title?.trim() || !config.version?.trim() ||
      !config.source?.trim() || !config.limitations?.trim() || new URL(config.url).protocol!=='https:') {
    throw new Error('Supply a unique model ID and reviewed provenance in source.json');
  }
  models.push(pack(config,readFileSync(resolve(extra,'atlas.json')),name=>readFileSync(resolve(extra,name))));
}
const temporaryCatalog=resolve(output,'catalog-'+process.pid+'.tmp');
writeFileSync(temporaryCatalog,JSON.stringify({schemaVersion:1,models},null,2));
renameSync(temporaryCatalog,resolve(output,'catalog.json'));
console.log(models.map(({id,parts,chunks,compressedBytes})=>({id,parts,chunks,compressedBytes})));
