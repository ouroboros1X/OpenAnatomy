import {REGIONS, SYSTEMS, type Atlas, type ModelRecord} from './anatomy.ts';

const assetPath = /^\/atlas-assets\/[a-z0-9-]+\.(json|bin)(\.gz)?$/;
const digestPattern = /^[a-f0-9]{64}$/;
const safeSize = (n:number, max:number) => Number.isSafeInteger(n) && n > 0 && n <= max;

export async function fetchJson(url:string, limit:number, signal:AbortSignal) {
  if (!assetPath.test(url) && url!=='/medical-modules.json' && url!=='/offline-packages.json') {
    throw Error('Unexpected atlas asset path.');
  }
  const response=await fetch(url,{signal,redirect:'error'});
  if (!response.ok || !response.body) throw Error('The atlas file could not be loaded.');
  const declared=Number(response.headers.get('Content-Length'));
  if(Number.isFinite(declared) && declared>limit) {
    await response.body.cancel().catch(()=>{});
    throw Error('Atlas file exceeds its size limit.');
  }
  const reader=response.body.getReader();
  const bytes=new Uint8Array(limit);
  let length=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if(done)break;
      if(length+value.byteLength>limit)throw Error('Atlas file exceeds its size limit.');
      bytes.set(value,length);
      length+=value.byteLength;
    }
    const expected=/-([a-f0-9]{64})\.json$/.exec(url)?.[1];
    if(expected) {
      const digest=await crypto.subtle.digest('SHA-256',bytes.subarray(0,length));
      const actual=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');
      if(actual!==expected)throw Error('Atlas metadata failed its integrity check.');
    }
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
  } finally {
    await reader.cancel().catch(()=>{});
  }
}

export function validateCatalog(value:{schemaVersion:number;models:ModelRecord[]}) {
  if (value?.schemaVersion !== 1 || !Array.isArray(value.models) || !value.models.length || value.models.length > 20) {
    throw new Error('Invalid atlas catalogue.');
  }
  const ids = new Set<string>();
  for (const model of value.models) {
    if (typeof model?.id!=='string' || !/^[a-z0-9-]{1,48}$/.test(model.id) || ids.has(model.id) || !model.title || !model.attribution || !model.license ||
        !assetPath.test(model.manifest) || !model.manifest.endsWith('.json') ||
        new URL(model.url).protocol !== 'https:') throw new Error('Invalid model reference.');
    ids.add(model.id);
  }
  return value.models;
}

export function validateAtlas(value:Atlas, model:ModelRecord) {
  if (value?.schemaVersion !== 1 || value.model?.id !== model.id ||
      !Array.isArray(value.chunks) || !Array.isArray(value.parts) || !Array.isArray(value.concepts) ||
      !safeSize(value.chunks?.length,300) || !safeSize(value.parts?.length,8192) ||
      !safeSize(value.concepts?.length,20000) ||
      (value.relationships!==undefined&&!/^\/atlas-assets\/relationships-[a-f0-9]{64}\.json$/.test(value.relationships))) throw new Error('Invalid atlas manifest.');
  const parts = new Set<string>(), concepts = new Set<string>(), chunkSystems=new Map<number,string>();
  for (const chunk of value.chunks) {
    if (!safeSize(chunk.bytes,12_000_000) || !safeSize(chunk.gzipBytes ?? 0,12_000_000) ||
        !digestPattern.test(chunk.sha256 ?? '') || chunk.url !== '/atlas-assets/'+chunk.sha256+'.bin' ||
        chunk.gzip !== chunk.url+'.gz') throw new Error('Invalid geometry bundle.');
  }
  for (const part of value.parts) {
    const chunk = value.chunks[part.chunk];
    const ranges = [[part.positions,part.vertexCount*12],[part.normals,part.vertexCount*6],[part.indices,part.indexCount*4]];
    if (typeof part.id!=='string' || !part.id || part.id.length>180 || parts.has(part.id) || !part.name?.trim() || !chunk ||
        !Number.isSafeInteger(part.chunk) || (chunkSystems.has(part.chunk) && chunkSystems.get(part.chunk)!==part.system) ||
        !SYSTEMS.some(s=>s.id===part.system) || !REGIONS.some(r=>r.id===part.region) ||
        !safeSize(part.vertexCount,850_000) || !safeSize(part.indexCount,3_000_000) || part.indexCount % 3 ||
        ranges.some(([offset,length])=>!Number.isSafeInteger(offset)||offset<0||offset%4||offset+length>chunk.bytes) ||
        part.bounds?.length !== 2 || part.bounds.some(b=>b.length!==3||!b.every(n=>Number.isFinite(n)&&Math.abs(n)<=100)) ||
        part.bounds[0].some((n,i)=>n>part.bounds[1][i])) throw new Error('Invalid anatomy geometry record.');
    parts.add(part.id);
    chunkSystems.set(part.chunk,part.system);
  }
  if(chunkSystems.size!==value.chunks.length)throw Error('Atlas manifest contains an empty geometry bundle.');
  for (const concept of value.concepts) {
    if (!concept.id || concepts.has(concept.id) || !concept.name?.trim() ||
        (concept.aliases!==undefined && (!Array.isArray(concept.aliases)||concept.aliases.length>100||concept.aliases.some(a=>typeof a!=='string'))) ||
        !Array.isArray(concept.elements) || !concept.elements.length || concept.elements.length>parts.size ||
        concept.elements.some(id=>!parts.has(id))) throw new Error('Invalid concept membership.');
    concepts.add(concept.id);
  }
  for(const c of value.concepts){
    if(c.relations!==undefined && (!Array.isArray(c.relations)||c.relations.some(r=>
      !r || !['part-of','is-a','related-to'].includes(r.type)||!concepts.has(r.target)||r.target===c.id))){
      throw new Error('Invalid concept relationship.');
    }
  }
  return value;
}
