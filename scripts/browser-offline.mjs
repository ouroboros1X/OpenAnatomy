import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createReadStream} from 'node:fs';
import {mkdir,mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {connect,waitFor} from './browser-benchmark.mjs';
import {checkPhase6} from './browser-phase6.mjs';
import {checkPhase5} from './browser-phase5.mjs';

const out=resolve(process.env.ATLAS_EVIDENCE ?? 'docs/evidence/phase7');
const hostSettings=JSON.parse(await readFile('vercel.json','utf8'));
const securityHeaders=hostSettings.headers.find(entry=>entry.source==='/(.*)').headers;
await mkdir(out,{recursive:true});
const sandbox=await mkdtemp(join(tmpdir(),'atlas-offline-browser-'));
const profile=join(sandbox,'profile');
const root=resolve('dist');
const mime={js:'text/javascript',css:'text/css',json:'application/json',html:'text/html',
 webmanifest:'application/manifest+json',svg:'image/svg+xml',webp:'image/webp',png:'image/png',gz:'application/gzip'};
const port=41974;
const origin='http://127.0.0.1:'+port;
let downloads=0, corruptOnce=false, slow=false, releaseSuffix='';
async function serve() {
 const server=createServer(async (req,res)=>{
  const path=new URL(req.url,origin).pathname;
  const file=resolve(root,'.'+(path==='/'?'/index.html':path));
  try {
   if(!file.startsWith(root+'/'))throw Error();
   const {size}=await stat(file);
   const extension=file.split('.').at(-1);
   res.setHeader('Content-Type',mime[extension]??'application/octet-stream');
   for (const header of securityHeaders) res.setHeader(header.key,header.value);
   res.setHeader('Cache-Control','no-store');
   if(path==='/sw.js'&&releaseSuffix) return res.end((await readFile(file,'utf8')).replace(/("revision":")([a-f0-9]{24})"/, '$1'+releaseSuffix+'"'));
   if(path.endsWith('.bin.gz')) {
    downloads++;
    if(corruptOnce) {
     corruptOnce=false;
     const bytes=await readFile(file);bytes[0]^=1;
     return res.end(bytes);
    }
    if(slow) await delay(450);
   }
   if(res.destroyed)return;
   res.setHeader('Content-Length',size);
   createReadStream(file).pipe(res);
  } catch {res.writeHead(404).end();}
 });
 server.listen(port,'127.0.0.1');
 await once(server,'listening');
 return server;
}
async function stopServing(server) {
 const stopped=once(server,'close');server.close();server.closeAllConnections();
 await stopped;
}
let client, chrome;
async function startBrowser() {
 chrome=spawn(process.env.ATLAS_CHROME??'google-chrome',[
  '--headless','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run',
  '--disable-background-networking','--disable-extensions','--use-gl=angle','--use-angle=swiftshader',
  '--enable-unsafe-swiftshader','about:blank'],{stdio:'ignore'});
 const debugPort=await waitFor(async()=>{
  try {return (await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{return null;}
 },'Chrome debug endpoint',40);
 const tabs=await (await fetch('http://127.0.0.1:'+debugPort+'/json/list')).json();
 client=await connect(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
 await client.send('Page.enable');
 await client.send('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.atlasPolicyViolations=[];
   addEventListener('securitypolicyviolation',event=>window.atlasPolicyViolations.push(event.violatedDirective));
 `});
 await client.send('Network.enable');
 await client.send('Runtime.enable');
 await client.send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await client.send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:sandbox});
 return client;
}
async function stopBrowser(){
 if (!chrome || chrome.exitCode!==null) {client?.close();return;}
 const closed=once(chrome,'exit');
 if (client) void client.send('Browser.close').catch(()=>{});
 const graceful=await Promise.race([closed.then(()=>true),delay(3000).then(()=>false)]);
 client?.close();
 if (!graceful) {
  chrome.kill();
  await closed;
 }
 await rm(join(profile,'DevToolsActivePort'),{force:true});
}
const check=expression=>waitFor(client.evaluate,expression,100);
async function clickText(text,scope='document'){
 const expression=`Array.from((${scope})?.querySelectorAll('button')??[]).find(b=>b.textContent.trim()===${JSON.stringify(text)}&&!b.disabled)`;
 await check(`!!(${expression})`);
 await client.evaluate(`${expression}.click()`);
}
async function openOffline(){
 await client.evaluate(`document.querySelector('[aria-label="Settings"]').click()`);
 await clickText('Storage');
 await clickText('Offline library and storage');
 await check(`document.querySelector('.offline-panel')?.innerText.includes('Adult male skeleton')`);
}
async function capture(name){
 const result=await client.send('Page.captureScreenshot',{format:'png'});
 await writeFile(join(out,name+'.png'),Buffer.from(result.data,'base64'));
}
const ready='document.querySelector("canvas") && !document.querySelector(".loading") && performance.getEntriesByName("atlas-geometry-response","measure").length >= 5';
const available=`[...document.querySelectorAll('.offline-package')].find(e=>e.querySelector('h4').textContent==='Adult male skeleton')?.innerText.includes('Available offline')`;
let server;
try {
 server=await serve();
 const started=performance.now();
 await startBrowser();
 await client.send('Page.navigate',{url:origin+'/'});
 await check(ready);
 await check('!!navigator.serviceWorker.controller');
 const coldMs=performance.now()-started;
 const contextExtension=await client.evaluate(`(() => {
  const gl=document.querySelector('canvas').getContext('webgl2');
  const extension=gl?.getExtension('WEBGL_lose_context');
  if(!extension)return false;
  window.atlasTestContext=extension;
  extension.loseContext();
  return true;
 })()`);
 if (contextExtension) {
  await check(`document.querySelector('.loading.error')?.innerText.includes('graphics context was lost')`);
  await delay(250);
  await client.evaluate('window.atlasTestContext.restoreContext()');
  await check(`!document.querySelector('.loading.error') && !document.querySelector('canvas').getContext('webgl2').isContextLost()`);
 }
 const manifest=await client.send('Page.getAppManifest');
 assert.equal(JSON.parse(manifest.data).display,'standalone');
 const installability=await client.send('Page.getInstallabilityErrors');
 assert.deepEqual(installability.installabilityErrors,[]);
 let installProbe='Installability passed; OS integration was not invoked';
 try {
  await client.send('PWA.install',{manifestId:origin+'/',installUrlOrBundleUrl:origin+'/'});
  installProbe='Chrome PWA.install completed';
 } catch(error) {installProbe+=' ('+error.message+')';}
 await openOffline();
 const installStart=performance.now();
 slow=true;
 await clickText('Download Adult male skeleton');
 await check(`caches.open('human-atlas-geometry-v1').then(cache=>cache.keys()).then(keys=>keys.length>0)`);
 await clickText('Pause download');
 await check(`document.querySelector('.offline-panel [role=alert]')?.innerText.includes('paused')`);
 const checkpoint=await client.evaluate(`caches.open('human-atlas-geometry-v1').then(cache=>cache.keys()).then(keys=>keys.length)`);
 assert.ok(checkpoint>=1&&checkpoint<5, String(checkpoint));
 assert.equal(await client.evaluate(available),false);
 corruptOnce=true;
 await clickText('Resume Adult male skeleton');
 await check(`document.querySelector('.offline-panel [role=alert]')?.innerText.includes('Integrity check failed')`);
 assert.equal(await client.evaluate(available),false);
 slow=false;
 const beforeResume=downloads;
 await clickText('Download Adult male skeleton');
 await check(available);
 assert.equal(downloads-beforeResume,5-checkpoint);
 assert.equal(await client.evaluate(`caches.open('human-atlas-geometry-v1').then(cache=>cache.keys()).then(keys=>keys.length)`),5);
 const packageMs=performance.now()-installStart;
 const downloadStart=performance.now();
 await clickText('Download Adult male · BodyParts3D');
 await check(`[...document.querySelectorAll('.offline-package')].some(e=>e.querySelector('h4').textContent==='Adult male · BodyParts3D'&&e.innerText.includes('Available offline'))`);
 const fullDownloadMs=performance.now()-downloadStart;
 await clickText('Download Adult female · HRA organ set');
 await check(`[...document.querySelectorAll('.offline-package')].some(e=>e.querySelector('h4').textContent==='Adult female · HRA organ set'&&e.innerText.includes('Available offline'))`);
 await clickText('Remove',`[...document.querySelectorAll('.offline-package')].find(e=>e.querySelector('h4').textContent==='Adult male skeleton')`);
 await clickText('Confirm removal');
 await check(`document.querySelector('.offline-panel [role=alert]')?.innerText.includes('first')`);
 await capture('downloads');
 await clickText('Export package',`[...document.querySelectorAll('.offline-package')].find(e=>e.querySelector('h4').textContent==='Adult male skeleton')`);
 const archive=join(sandbox,'male-skeleton.atlaspack');
 await waitFor(async()=>{try{return (await stat(archive)).size>0;}catch{return false;}},'package export',50);
 await client.evaluate(`document.querySelector('[aria-label="Close offline library and storage"]').click()`);
 await checkPhase6(client,waitFor);
 const persistedNote=`JSON.parse(localStorage.getItem('human-atlas-learning-v1')??'{}').notes?.some(note=>note.text==='A private local revision note.')`;
 assert.ok(await client.evaluate(persistedNote),'Note was missing before browser restart');
 // Stage a new worker and verify the current app remains in control.
 releaseSuffix='111111111111111111111111';
 await client.evaluate(`navigator.serviceWorker.getRegistration().then(reg=>reg.update()).then(()=>true)`);
 await check(`navigator.serviceWorker.getRegistration().then(reg=>reg.waiting?.state==='installed')`);
 assert.ok(await client.evaluate('!!navigator.serviceWorker.controller'));
 await stopBrowser();
 await stopServing(server);
 server=undefined;
 await assert.rejects(fetch(origin),/fetch failed/);
 await startBrowser();
 const offlineStart=performance.now();
 await client.send('Page.navigate',{url:origin+'/'});
 await check(ready);
 const offlineMs=performance.now()-offlineStart;
 assert.ok(await client.evaluate(persistedNote),'Note was missing after browser restart');
 await client.evaluate(`document.querySelector('[aria-label="Search anatomy"]').click()`);
 await check(`!!document.querySelector('[aria-label="Search named anatomical structures"]')`);
 await client.send('Input.insertText',{text:'femur'});
 await check(`[...document.querySelectorAll('.search-result-name')].some(e=>e.textContent.toLowerCase().includes('femur'))`);
 await client.evaluate(`[...document.querySelectorAll('.search-result-name')].find(e=>e.textContent.toLowerCase().includes('femur')).click()`);
 await check(`document.querySelector('.detail-sheet .structure-title')?.textContent.toLowerCase().includes('femur')`);
 await capture('offline-anatomy');
 await client.evaluate(`(() => {
  const select=document.querySelector('[aria-label="Anatomical model"]');
  select.value='female';
  select.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
 await check(`document.querySelector('.viewport-identification')?.innerText.includes('888') && !document.querySelector('.loading')`);
 const plan=JSON.parse(await readFile(join(root,'offline-packages.json'),'utf8'));
 const femaleFiles=plan.packages.find(pkg=>pkg.id==='female-reference').files;
 await check(`performance.getEntriesByName('atlas-geometry-response','measure').some(e=>${JSON.stringify(femaleFiles)}.includes(e.detail.resource))`);
 await capture('offline-female');
 await client.evaluate(`document.querySelector('[data-slot="sheet-close"]')?.click()`);
 await checkPhase5(client,waitFor);
 const lessonReview='document.querySelector(".medical-lesson .atlas-review")';
 await check(`!!(${lessonReview})`);
 await client.evaluate(`(${lessonReview}).querySelector('summary').click()`);
 await client.evaluate(`(${lessonReview}).querySelector('textarea').focus()`);
 await client.send('Input.insertText',{text:'Confirm phase terminology before publication.'});
 await clickText('Download review feedback',lessonReview);
 const reviewFile=join(sandbox,'cardiac-cycle-review.json');
 await waitFor(async()=>{try{return (await stat(reviewFile)).size>0;}catch{return false;}},'medical feedback export',50);
 const review=JSON.parse(await readFile(reviewFile,'utf8'));
 assert.equal(review.status,'unverified-feedback');
 assert.equal(review.version,1);
 await client.evaluate(`document.querySelector('[aria-label="Close cardiac cycle"]')?.click()`);
 await client.evaluate(`document.querySelector('[aria-label="Study and practice"]').click()`);
 await clickText('Notes', 'document.querySelector(".education-dialog")');
 await check(`document.querySelector('.education-content')?.innerText.includes('A private local revision note.')`);
 await capture('offline-notes');
 await clickText('Practice');
 await check(`document.querySelector('.education-score')?.textContent.includes('1/2')`);
 await clickText('Try again');
 await clickText('Submit practice');
 await check(`document.querySelector('.education-score')?.textContent.includes('0/2')`);
 await client.evaluate(`document.querySelector('[aria-label="Close study and practice"]').click()`);
 await openOffline();
 const maleScope=`[...document.querySelectorAll('.offline-package')].find(e=>e.querySelector('h4').textContent==='Adult male · BodyParts3D')`;
 await clickText('Remove',maleScope);
 await clickText('Confirm removal',maleScope);
 await check(`(${maleScope}).innerText.includes('Available to download')`);
 assert.ok(await client.evaluate(available));
 await clickText('Remove',`[...document.querySelectorAll('.offline-package')].find(e=>e.querySelector('h4').textContent==='Adult male skeleton')`);
 await clickText('Confirm removal');
 await check(`!(${available})`);
 assert.equal(await client.evaluate(`caches.open('human-atlas-geometry-v1').then(cache=>cache.keys()).then(keys=>keys.length)`),33);
 const {root:page}=await client.send('DOM.getDocument');
 const {nodeId}=await client.send('DOM.querySelector',{nodeId:page.nodeId,selector:'input[accept=".atlaspack"]'});
 assert.ok(nodeId);
 await client.send('DOM.setFileInputFiles',{nodeId,files:[archive]});
 await check(available);
 // Export and then restore an actual local note via the browser's file input.
 await clickText('Export personal backup');
 const personal=join(sandbox,'human-atlas-personal-backup.json');
 await waitFor(async()=>{try{return (await stat(personal)).size>0;}catch{return false;}},'personal backup file',50);
 const stored=JSON.parse(await readFile(personal,'utf8'));
 assert.ok(stored.records['human-atlas-learning-v1'].notes.some(note=>note.text==='A private local revision note.'));
 await client.evaluate(`localStorage.removeItem('human-atlas-learning-v1')`);
 const {root:backupPage}=await client.send('DOM.getDocument');
 const {nodeId:inputId}=await client.send('DOM.querySelector',{nodeId:backupPage.nodeId,selector:'input[accept="application/json,.json"]'});
 await client.send('DOM.setFileInputFiles',{nodeId:inputId,files:[personal]});
 await clickText('Restore selected data and reload');
 await check(`JSON.parse(localStorage.getItem('human-atlas-learning-v1')??'{}').notes?.some(note=>note.text==='A private local revision note.')`);
 const exceptions=client.exceptions;
 const networkOrigins=[...new Set(client.network.flatMap(entry=>entry.url?[new URL(entry.url).origin]:[]))];
 assert.deepEqual(networkOrigins,[origin]);
 const policyViolations=await client.evaluate('window.atlasPolicyViolations');
 assert.deepEqual(policyViolations,[]);
 assert.deepEqual(exceptions,[]);
 const evidence={coldMs,offlineMs,packageMs,fullDownloadMs,checkpoint,installProbe,originStopped:true,offlineSearchAndPicking:true,offlineFemaleLoad:true,contextRecovery:contextExtension,
  offlineLessons:true,notesAfterRestart:true,packageRoundTripAndRemoval:true,personalBackupRoundTrip:true,offlinePractice:true,feedbackExport:true,workerUpdateWaited:true,networkOrigins,policyViolations,exceptions};
 await writeFile(join(out,'browser.json'),JSON.stringify(evidence,null,2)+'\n');
 console.log(evidence);
} finally {
 await stopBrowser();
 if(server)await stopServing(server);
 await rm(sandbox,{recursive:true,force:true,maxRetries:3,retryDelay:50});
}
