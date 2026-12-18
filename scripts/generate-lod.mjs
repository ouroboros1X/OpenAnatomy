import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {basename,dirname,resolve} from 'node:path';
import {MeshoptSimplifier} from 'meshoptimizer';

const [manifestPath,output]=process.argv.slice(2);
if(!manifestPath||!output||resolve(dirname(manifestPath))===resolve(output)){
 throw new Error('Usage: node scripts/generate-lod.mjs <packed-atlas.json> <new-output-directory>');
}
const atlas=JSON.parse(readFileSync(manifestPath,'utf8'));
const buffers=atlas.chunks.map(c=>readFileSync(resolve(dirname(manifestPath),basename(c.url))));
const protectedSystems=new Set(['nervous','arterial','venous','skeletal','sensory','ligaments','joints','lymphatic','connective']);
let reduced=0, triCount=0, maxError=0;
await MeshoptSimplifier.ready;
mkdirSync(output);
for(const part of atlas.parts){
 const dimensions=part.bounds[0].map((n,i)=>part.bounds[1][i]-n);
 if(!protectedSystems.has(part.system)&&part.indexCount>=6000&&Math.min(...dimensions)>=.012){
  const b=buffers[part.chunk];
  const indices=new Uint32Array(b.buffer,b.byteOffset+part.indices,part.indexCount);
  const positions=new Float32Array(b.buffer,b.byteOffset+part.positions,part.vertexCount*3);
  const [candidate,error]=MeshoptSimplifier.simplify(indices,positions,3,
   Math.floor(part.indexCount*.8/3)*3,.0005,['LockBorder','ErrorAbsolute']);
  if(candidate.length<indices.length&&candidate.length>=3&&error<=.0005&&candidate.every(index=>index<part.vertexCount)){
   indices.set(candidate);
   part.indexCount=candidate.length;
   reduced++;
   maxError=Math.max(maxError,error);
  }
 }
 triCount+=part.indexCount/3;
}
// Preserve vertices, identifiers and byte offsets. The candidate changes index counts only.
const {chunks}=atlas;
chunks.forEach((c,i)=>writeFileSync(resolve(output,basename(c.url)),buffers[i]));
atlas.chunks=chunks.map(c=>({url:c.url,bytes:c.bytes}));
atlas.triangles=triCount;
atlas.previewLod={method:'meshoptimizer',targetErrorMeters:.0005,observedErrorMeters:maxError,reduced,medicalReview:'pending'};
writeFileSync(resolve(output,'atlas.json'),JSON.stringify(atlas));
console.log(JSON.stringify({reduced,triangles:triCount,maxError,protectedSystems:[...protectedSystems]}));
