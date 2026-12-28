// Run after prepare:atlas with the pinned Female Atlas public/models directory.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {join,basename} from 'node:path';

const sha=b=>createHash('sha256').update(b).digest('hex');
const read=file=>readFileSync(join(process.argv[2],file));
const raw=read('atlas.json');
if(sha(raw)!=='5fec63b2ebcb76ecd9c33027ed725e8ec0a7a76b756f72681285410072ae5c51')throw Error('Unexpected Female Atlas revision');
const atlas=JSON.parse(raw);
const catalog=JSON.parse(readFileSync('public/atlas-assets/catalog.json'));
const male=JSON.parse(readFileSync('public'+catalog.models.find(m=>m.id==='male').manifest));
const templates=new Map(male.parts.map(p=>['BP3D_'+p.id,p]));
const chunks=atlas.chunks.map(c=>read(basename(c.url)));
const parts=[],segments=[];
let offset=0;
function append(bytes){
 const start=offset;
 const pad=Buffer.alloc((4-bytes.length%4)%4);
 segments.push(bytes,pad);
 offset+=bytes.length+pad.length;
 return start;
}
function include({system,name}){
 if(/testic|peni[sl]|scrot|prostat|sperm|epididym|seminal|deferens|bulbospong|ischiocavern|perineal|cremaster|pudendal/i.test(name))return false;
 if(['skeletal','muscular','connective'].includes(system))return true;
 if(system==='nervous')return /nerve|ganglion/i.test(name)&&!/optic nerve/i.test(name);
 if(['arterial','venous'].includes(system))return /cerebral|cerebellar|basilar artery|vertebral artery|communicating artery|pericallosal|pontine|callosomarginal|central sulcus|precentral sulcus|postcentral sulcus|occipital artery|internal carotid|jugular|dural sinus|sagittal sinus|sigmoid sinus|transverse sinus|straight sinus|venous arch of foot|venous network of hand|scapular|thoracodorsal|lateral thoracic|axillary|brachial|radial|ulnar|palmar|digital|cephalic vein|basilic|cubital|interosseous|carpal|pollicis|femoral|popliteal|tibial|fibular|peroneal|plantar|pedis|saphenous|tarsal|malleolar|genicular|circumflex humeral|profunda|external iliac|common iliac artery/i.test(name)&&!/brachiocephalic/i.test(name);
 return /gingiva|inferior nasal concha/i.test(name);
}
for(const p of atlas.parts){
 const template=templates.get(p.id);
 if(!template||!include(template))continue;
 const {name,system}=template;
 const {id,vertexCount,indexCount}=p;
 const take=(start,n)=>append(chunks[p.chunk].subarray(start,start+n));
 parts.push({id,name,system,conceptId:'study:'+id,vertexCount,indexCount,
  positions:take(p.positions,vertexCount*12),normals:take(p.normals,vertexCount*6),indices:take(p.indices,indexCount*4)});
}
const bytes=Buffer.concat(segments);
writeFileSync('data/female-study/geometry.bin.gz',gzipSync(bytes));
writeFileSync('data/female-study/parts.json',JSON.stringify({sha256:sha(bytes),parts}));
