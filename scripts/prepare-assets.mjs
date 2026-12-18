import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {resolve, basename} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {prepareRelationships} from './prepare-relationships.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const output = resolve(root, 'public/atlas-assets');
const sources = resolve(root, 'public/models');
const referenceLock = JSON.parse(readFileSync(resolve(root,'scripts/reference-lock.json')));
const femaleRef = 'e6743fa18065e2469dfea58f478d7857464d2545';
const osteology = {
  id:'male', title:'Adult male · BodyParts3D', source:'BodyParts3D', version:'4.0', sex:'male',
  url:'https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html',
  license:'CC-BY-4.0', attribution:'BodyParts3D, © The Database Center for Life Science',
  limitations:'Adult male reference anatomy. Coverage and geometric fidelity vary by structure.',
};
const hra = {
  id:'female', title:'Adult female · HRA organ set', source:'Human Reference Atlas', version:'1.5', sex:'female',
  url:'https://doi.org/10.48539/HBM352.BTSQ.586',
  license:'CC-BY-4.0', attribution:'Kristen Browne and Heidi Schlehlein · Human Reference Atlas / HuBMAP',
  limitations:'Reference assembly with selected organs and partial musculoskeletal coverage. Pregnancy reference is a separate optional layer.',
};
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
  const known = referenceLock[source.id];
  if (known && digest(rawManifest)!==known[source.id==='female'?'atlas-female.json':'atlas.json']) {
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
    sourceRevision:source.id==='female'?femaleRef:undefined,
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
if (female) models.push(pack(hra,female,historical));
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
