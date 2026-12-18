import type {Chunk} from './anatomy';

export function streamGeometry(
  chunks:Chunk[], integrate:(id:number,buffer:ArrayBuffer)=>()=>void,
  status:(percent:number,error:string)=>void,
) {
  const createWorker=()=>new Worker(new URL('./geometry.worker.ts',import.meta.url),{type:'module'});
  let worker=createWorker();
  const requests = new Map<number,{chunk:number;fresh:boolean}>();
  const loaded = new Map<number,{dispose:()=>void;hiddenSince:number}>();
  const failures = new Map<number,string>();
  let desired:number[] = [], seq=0, closed=false, workerFailure='';
  function publish() {
    const required = desired.reduce((sum,id)=>sum+chunks[id].bytes,0);
    const present = desired.reduce((sum,id)=>sum+(loaded.has(id)?chunks[id].bytes:0),0);
    status(required?Math.round(present/required*100):100,workerFailure||
      desired.map(id=>failures.get(id)).find(Boolean)||'');
  }
  function evict() {
    const hidden = [...loaded].filter(([,record])=>Number.isFinite(record.hiddenSince))
      .sort((a,b)=>a[1].hiddenSince-b[1].hiddenSince);
    let bytes = hidden.reduce((sum,[id])=>sum+chunks[id].bytes,0);
    for (const [id,record] of hidden) {
      if (bytes<=24_000_000) break;
      record.dispose();
      loaded.delete(id);
      bytes-=chunks[id].bytes;
    }
  }
  function pump(fresh=false) {
    if (closed || workerFailure) return;
    const inFlight = new Set([...requests.values()].map(r=>r.chunk));
    for (const id of desired) {
      if (requests.size>=3) break;
      if (loaded.has(id)||inFlight.has(id)||failures.has(id)) continue;
      const request = ++seq;
      requests.set(request,{chunk:id,fresh});
      worker.postMessage({id:request,chunk:chunks[id],fresh});
    }
    publish();
  }
  function bindWorker() {
   worker.onmessage = ({data}:{data:{id:number;buffer?:ArrayBuffer;error?:string;timing?:{resource:string;encoded:number;transfer:number}}}) => {
    const request=requests.get(data.id);
    if (!request||closed) return;
    const id=request.chunk;
    requests.delete(data.id);
    try {
      if (data.error||!data.buffer) throw new Error(data.error||'Missing geometry response.');
      loaded.set(id,{dispose:integrate(id,data.buffer),hiddenSince:Infinity});
      if(data.timing)performance.measure('atlas-geometry-response',{start:0,end:performance.now(),detail:data.timing});
    } catch(error) {
      failures.set(id,error instanceof Error?error.message:'Unable to load geometry.');
    }
    pump();
  };
   worker.onerror = () => {
    workerFailure='The background geometry worker stopped.';
    worker.terminate();
    requests.clear();
    publish();
   };
  }
  bindWorker();
  return {
    update(ids:number[]) {
      desired=ids;
      const wanted=new Set(ids), now=performance.now();
      for (const [i,r] of requests) {
        if (wanted.has(r.chunk)) continue;
        worker.postMessage({id:i,cancel:true});
        requests.delete(i);
      }
      for (const [id,entry] of loaded) {
        entry.hiddenSince=wanted.has(id)?Infinity:Math.min(entry.hiddenSince,now);
      }
      evict();
      pump();
    },
    retry() {
      if(workerFailure){workerFailure='';worker=createWorker();bindWorker();}
      failures.clear();pump(true);
    },
    close() {
      closed=true;
      worker.terminate();
      for (const {dispose} of loaded.values()) dispose();
      loaded.clear();requests.clear();performance.clearMeasures('atlas-geometry-response');
    },
  };
}
