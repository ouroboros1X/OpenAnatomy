import type {Chunk} from './anatomy';

const active = new Map<number,AbortController>();
async function bounded(stream:ReadableStream<Uint8Array>, limit:number) {
  const reader = stream.getReader(), result = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const {value,done} = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) throw new Error('Geometry exceeds its size limit.');
      result.set(value,size);
      size += value.byteLength;
    }
    return result.subarray(0,size);
  } finally {
    await reader.cancel().catch(()=>{});
  }
}
async function decode(chunk:Chunk, signal:AbortSignal, fresh:boolean) {
  const url = '/atlas-assets/' + chunk.sha256 + '.bin';
  if (!/^[a-f0-9]{64}$/.test(chunk.sha256 ?? '') || url !== chunk.url ||
      chunk.bytes <= 0 || chunk.bytes > 12_000_000) throw new Error('Unexpected geometry URL.');
  const compressed = chunk.gzip === url+'.gz' && typeof DecompressionStream !== 'undefined';
  const path = compressed ? url+'.gz' : url;
  const response = await fetch(path, {signal,redirect:'error',cache:fresh?'reload':'default'});
  if (!response.ok || !response.body) throw new Error('Geometry download failed.');
  const payload = await bounded(response.body,Math.max(chunk.bytes,compressed ? chunk.gzipBytes ?? 0 : 0));
  const decoded = compressed && payload[0]===31 && payload[1]===139
    ? await bounded(new Blob([payload]).stream().pipeThrough(new DecompressionStream('gzip')),chunk.bytes)
    : payload;
  if (decoded.byteLength !== chunk.bytes) throw new Error('Geometry size does not match the manifest.');
  const buffer = decoded.buffer.slice(decoded.byteOffset,decoded.byteOffset+decoded.byteLength);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256',buffer));
  if (Array.from(hash,n=>n.toString(16).padStart(2,'0')).join('') !== chunk.sha256) {
    throw new Error('Geometry hash does not match the manifest.');
  }
  const timing=performance.getEntriesByName(new URL(path,self.location.href).href,'resource').at(-1) as PerformanceResourceTiming|undefined;
  return {buffer,timing:timing?{resource:path,encoded:timing.encodedBodySize,transfer:timing.transferSize}:null};
}
self.onmessage = async ({data}:{data:{id:number; chunk?:Chunk; cancel?:boolean; fresh?:boolean}}) => {
  if (data.cancel) {
    active.get(data.id)?.abort();
    return;
  }
  if (!data.chunk) return;
  const controller = new AbortController();
  active.set(data.id,controller);
  try {
    const {buffer,timing} = await decode(data.chunk,controller.signal,!!data.fresh);
    if (!controller.signal.aborted) self.postMessage({id:data.id,buffer,timing},{transfer:[buffer]});
  } catch(error) {
    if (!controller.signal.aborted) self.postMessage({id:data.id,error:error instanceof Error?error.message:'Unable to decode geometry.'});
  } finally {
    active.delete(data.id);
  }
};
