export interface AssetFile {
 path: string;
 bytes: number;
 sha256: string;
}
export interface OfflinePackage {
 id: string;
 title: string;
 model: string;
 version: string;
 revision: string;
 source: string;
 license: string;
 review: string;
 limitations: string;
 bytes: number;
 dependencies: string[];
 files: string[];
}
export interface OfflinePlan {
 schema: 1;
 appVersion: string;
 attributionNotice: string;
 packages: OfflinePackage[];
 files: Record<string, AssetFile>;
}
const geometryCache = 'human-atlas-geometry-v1';
const receiptCache = 'human-atlas-package-receipts-v1';
const maxFile = 12_000_000;
const pathPattern = /^\/atlas-assets\/[0-9a-f]{64}\.bin\.gz$/;
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2,'0')).join('');
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const label = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 500;

export function resolvePackages(plan: OfflinePlan, id: string) {
 const visiting = new Set<string>();
 const visited = new Set<string>();
 const order: OfflinePackage[] = [];
 const visit = (key: string) => {
  if (visiting.has(key)) throw Error('Circular offline package dependency.');
  if (visited.has(key)) return;
  const entry = plan.packages.find(item => item.id === key);
  if (!entry) throw Error('Missing offline package dependency: ' + key);
  visiting.add(key);
  entry.dependencies.forEach(visit);
  visiting.delete(key);
  visited.add(key);
  order.push(entry);
 };
 visit(id);
 return order;
}
export function validateOfflinePlan(value: unknown): OfflinePlan {
 if (!object(value) || value.schema !== 1 || !label(value.appVersion) || typeof value.attributionNotice !== 'string' || !value.attributionNotice.length ||
  value.attributionNotice.length>10_000 || !object(value.files) ||
  !Array.isArray(value.packages) || !value.packages.length || value.packages.length > 100) throw Error('Invalid offline catalogue.');
 const paths = Object.keys(value.files);
 if (paths.length > 5000) throw Error('Offline catalogue exceeds its file limit.');
 const files: OfflinePlan['files'] = Object.create(null);
 for (const path of paths) {
  const file = value.files[path];
  if (!pathPattern.test(path) || !object(file) || file.path !== path || typeof file.bytes !== 'number' ||
   !Number.isSafeInteger(file.bytes) || file.bytes <= 0 || file.bytes > maxFile ||
   typeof file.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(file.sha256)) throw Error('Invalid offline asset record.');
  files[path] = {path,bytes:file.bytes,sha256:file.sha256};
 }
 const ids = new Set<string>();
 const packages = value.packages.map(entry => {
  if (!object(entry) || !['id','title','model','version','revision','source','license','review','limitations'].every(key => label(entry[key])) ||
   typeof entry.id !== 'string' || !/^[a-z0-9-]+$/.test(entry.id) || ids.has(entry.id) ||
   typeof entry.revision !== 'string' || !/^[a-f0-9]{24}$/.test(entry.revision) ||
   !Array.isArray(entry.dependencies) || entry.dependencies.length > 25 ||
   !entry.dependencies.every(dep => typeof dep === 'string') || !Array.isArray(entry.files) || !entry.files.length ||
   entry.files.length > paths.length || new Set(entry.files).size !== entry.files.length ||
   !entry.files.every(path => typeof path === 'string' && !!files[path]) ||
   entry.bytes !== entry.files.reduce((sum,path) => sum + files[path].bytes,0)) throw Error('Invalid offline package record.');
  ids.add(entry.id);
  return entry as unknown as OfflinePackage;
 });
 const plan = {schema:1 as const,appVersion:value.appVersion,attributionNotice:value.attributionNotice,files,packages};
 packages.forEach(entry => resolvePackages(plan,entry.id));
 return plan;
}

export const packageFiles = (plan: OfflinePlan, id: string) =>
 [...new Set(resolvePackages(plan,id).flatMap(entry => entry.files))].map(path => plan.files[path]);

const receiptPath = (entry: OfflinePackage) => '/.atlas-installed/' + entry.id + '/' + entry.revision;
const lockName = 'human-atlas-package-write-v1';
function locked<T>(action: () => Promise<T>) {
 if (!navigator.locks) throw Error('This browser cannot safely coordinate offline downloads.');
 return navigator.locks.request(lockName, action);
}
async function verifyBytes(file: AssetFile, data: ArrayBuffer) {
 if (data.byteLength !== file.bytes || hex(await crypto.subtle.digest('SHA-256',data)) !== file.sha256) {
  throw Error('Integrity check failed for an anatomy file.');
 }
}
async function readDownload(response: Response, file: AssetFile, progress: (bytes: number) => void) {
 if (!response.ok || !response.body) throw Error('Anatomy download failed. Retry when connected.');
 const bytes = new Uint8Array(file.bytes);
 const reader = response.body.getReader();
 let offset = 0;
 try {
  for (;;) {
   const {done,value} = await reader.read();
   if (done) break;
   if (offset + value.byteLength > bytes.byteLength) throw Error('Anatomy file exceeded its expected size.');
   bytes.set(value,offset);
   offset += value.byteLength;
   progress(offset);
  }
 } finally {
  await reader.cancel().catch(()=>{});
 }
 if (offset !== file.bytes) throw Error('Anatomy download ended early. Retry to resume.');
 await verifyBytes(file,bytes.buffer);
 return bytes;
}
export async function offlineStatus(plan: OfflinePlan) {
 const [assets,receipts] = await Promise.all([caches.open(geometryCache),caches.open(receiptCache)]);
 const present = new Set((await assets.keys()).map(request=>new URL(request.url).pathname));
 const marked = new Set((await receipts.keys()).map(request=>new URL(request.url).pathname));
 const installed = new Set(plan.packages.filter(entry=>resolvePackages(plan,entry.id).every(
  dep=>marked.has(receiptPath(dep)) && dep.files.every(path=>present.has(path)))).map(entry=>entry.id));
 let bytes = 0;
 for (const path of present) {
  bytes += Number((await assets.match(path))?.headers.get('Content-Length')) || 0;
 }
 return {installed, bytes};
}
export async function installPackage(plan: OfflinePlan, id: string, signal: AbortSignal,
 progress: (done:number,total:number) => void, readFile?: (file:AssetFile)=>Promise<ArrayBuffer>) {
 return locked(async () => {
  const entries = resolvePackages(plan,id);
  const files = packageFiles(plan,id);
  const total = files.reduce((sum,file)=>sum+file.bytes,0);
  const [assets,receipts] = await Promise.all([caches.open(geometryCache),caches.open(receiptCache)]);
  let done = 0;
  for (const file of files) {
   signal.throwIfAborted();
   const cached = await assets.match(file.path);
   let valid = false;
   if (cached) {
    try { await verifyBytes(file, await cached.arrayBuffer()); valid = true; } catch { /* Replace unreadable files. */ }
   }
   const imported = readFile ? await readFile(file) : undefined;
   if (imported) await verifyBytes(file,imported);
   if (!valid) {
    const bytes = imported ?? await readDownload(await fetch(file.path,{cache:'no-store',credentials:'omit',redirect:'error',signal}),file,partial=>progress(done+partial,total));
    signal.throwIfAborted();
    await assets.put(file.path,new Response(bytes,{headers:{'Content-Type':'application/gzip','Content-Length':String(file.bytes)}}));
   }
   done += file.bytes;
   progress(done,total);
  }
  signal.throwIfAborted();
  for (const entry of entries) {
   await receipts.put(receiptPath(entry),new Response(JSON.stringify(entry.files)));
  }
 });
}
export async function verifyPackage(plan: OfflinePlan,id: string) {
 const assets = await caches.open(geometryCache);
 for (const file of packageFiles(plan,id)) {
  const data = await assets.match(file.path);
  if (!data) throw Error('A required anatomy file is missing. Download the package again when connected.');
  await verifyBytes(file,await data.arrayBuffer());
 }
}
async function pruneAssets() {
 const [assets,receipts] = await Promise.all([caches.open(geometryCache),caches.open(receiptCache)]);
 const referenced = new Set<string>();
 for (const request of await receipts.keys()) {
  const list: unknown = await (await receipts.match(request))?.json();
  if (!Array.isArray(list) || !list.every(path => typeof path === 'string' && pathPattern.test(path))) throw Error('Unable to read installed package inventory.');
  list.forEach(path=>referenced.add(path));
 }
 for (const request of await assets.keys()) {
  if (!referenced.has(new URL(request.url).pathname)) await assets.delete(request);
 }
}
export async function clearUnusedAssets() {
 return locked(pruneAssets);
}
export async function removePackage(plan: OfflinePlan,id: string) {
 return locked(async () => {
  const {installed} = await offlineStatus(plan);
  const dependents = plan.packages.filter(entry=>entry.id!==id && installed.has(entry.id) &&
   resolvePackages(plan,entry.id).some(dep=>dep.id===id));
  if (dependents.length) throw Error('Remove ' + dependents.map(entry=>entry.title).join(', ') + ' first.');
  const receipts = await caches.open(receiptCache);
  for (const request of await receipts.keys()) {
   if (new URL(request.url).pathname.startsWith('/.atlas-installed/'+id+'/')) await receipts.delete(request);
  }
  await pruneAssets();
 });
}

const archiveMagic = 'Human Atlas package 1\n';
function archiveHeader(plan: OfflinePlan,entry: OfflinePackage) {
 const notice=JSON.stringify({source:entry.source,license:entry.license,review:entry.review,
  limitations:entry.limitations,attribution:plan.attributionNotice});
 return archiveMagic + entry.id + '\n' + entry.revision + '\n' + notice + '\n';
}
export async function exportPackage(plan: OfflinePlan,id: string) {
 const entry = resolvePackages(plan,id).at(-1)!;
 const cache = await caches.open(geometryCache);
 const chunks: BlobPart[] = [archiveHeader(plan,entry)];
 for (const file of packageFiles(plan,id)) {
  const response = await cache.match(file.path);
  if (!response) throw Error('A required anatomy file is missing.');
  const bytes = await response.arrayBuffer();
  await verifyBytes(file,bytes);
  chunks.push(bytes);
 }
 return new Blob(chunks,{type:'application/octet-stream'});
}
export async function importPackage(plan: OfflinePlan,file: File,signal: AbortSignal,progress: (done:number,total:number)=>void) {
 const header = await file.slice(0,140).text();
 const [,id,revision] = header.split('\n',3);
 if (!id || !revision || !header.startsWith(archiveMagic + id + '\n' + revision + '\n')) throw Error('Invalid anatomy package file.');
 const entry = resolvePackages(plan,id).at(-1)!;
 if (entry.revision !== revision) throw Error('This anatomy package belongs to a different atlas release.');
 const expectedHeader=archiveHeader(plan,entry);
 let offset=new TextEncoder().encode(expectedHeader).length;
 if (await file.slice(0,offset).text()!==expectedHeader) throw Error('The package attribution or provenance record has changed.');
 const offsets = new Map<string,number>();
 for (const asset of packageFiles(plan,id)) {
  offsets.set(asset.path,offset);
  offset += asset.bytes;
 }
 if (offset !== file.size) throw Error('The anatomy package is incomplete or has unexpected data.');
 await installPackage(plan,id,signal,progress,asset=>{
  const start = offsets.get(asset.path)!;
  return file.slice(start,start+asset.bytes).arrayBuffer();
 });
}
