import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync} from 'node:crypto';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {pages} from '../site/pages.mjs';
import {startPreview} from './serve-preview.mjs';
import {connect,waitFor} from './browser-benchmark.mjs';
import {verifyArtifactManifest,signManifest,verifyManifestSignature} from './release-integrity.mjs';

const root=resolve(process.env.ATLAS_PREVIEW_DIR??'outputs/phase9');
const resultDirectory=resolve('docs/evidence/phase9');
const site='http://127.0.0.1:41991';
const app='http://127.0.0.1:41992';
const downloads='http://127.0.0.1:41993';
const digest=data=>createHash('sha256').update(data).digest('hex');
const trial=await mkdtemp(join(tmpdir(),'atlas-preview-'));
const servers=[];
let browser,client;
try {
 for(const [service,port] of [['site',41991],['app',41992],['downloads',41993]]) servers.push(await startPreview(service,port));
 await mkdir(resultDirectory,{recursive:true});
 const manifestBytes=await readFile(join(root,'RELEASE_ARTIFACT_MANIFEST.json'));
 const manifest=await verifyArtifactManifest(manifestBytes,join(root,'downloads'));
 const {privateKey,publicKey}=generateKeyPairSync('ed25519');
 const testSignature=signManifest(manifestBytes,privateKey.export({format:'pem',type:'pkcs8'}));
 const trust=publicKey.export({format:'pem',type:'spki'});
 verifyManifestSignature(manifestBytes,testSignature,trust);
 assert.throws(()=>verifyManifestSignature(Buffer.concat([manifestBytes,Buffer.from(' ')]),testSignature,trust),/trusted key/);
 const inventory=JSON.parse(await readFile(join(root,'APP_FILE_INVENTORY.json')));
 assert.equal(digest(JSON.stringify(inventory)),manifest.app.inventorySha256);
 const routes=['/',...Object.keys(pages).map(id=>'/'+id+'/')];
 for(const route of routes) {
  const response=await fetch(site+route);
  assert.equal(response.status,200,route);
  assert.match(response.headers.get('content-security-policy'),/script-src 'none'/);
  assert.match(response.headers.get('x-robots-tag'),/noindex/);
  assert.match(await response.text(),/<main .*id="content"/);
 }
 for(const file of manifest.artifacts) {
  const response=await fetch(downloads+'/'+file.filename,{method:'HEAD'});
  assert.equal(response.status,200);
  assert.equal(Number(response.headers.get('content-length')),file.bytes);
  assert.equal(response.headers.get('content-disposition'),'attachment');
 }
 const deliveredAppFiles=inventory.filter(file=>file.path!=='_headers');
 for(const file of deliveredAppFiles) {
  const response=await fetch(app+'/'+file.path);
  assert.equal(response.status,200,file.path);
  assert.equal(digest(Buffer.from(await response.arrayBuffer())),file.sha256,file.path);
  if(file.path.endsWith('.bin.gz')){
   assert.equal(response.headers.get('content-encoding'),null);
   assert.equal(response.headers.get('content-type'),'application/gzip');
  }
 }
 assert.equal((await fetch(app+'/atlas-assets/nonexistent.bin.gz')).status,404);
 const worker=await fetch(app+'/sw.js',{method:'HEAD'});
 assert.equal(worker.headers.get('service-worker-allowed'),'/');
 assert.match(worker.headers.get('cache-control'),/no-cache/);
 assert.equal((await fetch(app+'/_headers')).status,404);

 browser=spawn(process.env.ATLAS_CHROME??'google-chrome',[
  '--headless','--remote-debugging-port=0','--user-data-dir='+trial,'--no-first-run',
  '--disable-background-networking','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','about:blank'
 ],{stdio:'ignore'});
 const port=await waitFor(async()=>{try{return (await readFile(join(trial,'DevToolsActivePort'),'utf8')).split('\n')[0];}catch{return '';}},'Chrome port',45);
 const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
 client=await connect(tabs.find(tab=>tab.type==='page').webSocketDebuggerUrl);
 const {send,evaluate}=client;
 await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
 const go=async (url,width,height)=>{
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url});
  await waitFor(evaluate,`location.href===${JSON.stringify(url)}&&document.readyState==='complete'`);
 };
 const screenshot=async name=>{
  const shot=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(resultDirectory,name+'.png'),Buffer.from(shot.data,'base64'));
 };
 await go(site+'/',1440,960);
 await waitFor(evaluate,'document.querySelector("figure img")?.naturalWidth>0');
 await screenshot('project-site');
 await go(site+'/downloads/',390,844);
 const phone=await evaluate('({scroll:document.documentElement.scrollWidth,viewport:innerWidth,client:document.documentElement.clientWidth})');
 assert.ok(phone.scroll<=phone.viewport,JSON.stringify(phone));
 assert.equal(await evaluate('document.querySelectorAll("a[href$=\x27.deb\x27], a[href$=\x27.tar.xz\x27]").length'),2);
 await screenshot('phone-downloads');
 const link=await evaluate(`[...document.links].find(link=>link.textContent==='Open the atlas').href`);
 assert.equal(link,app+'/');
 await go(link,1280,800);
 await waitFor(evaluate,`!!document.querySelector('canvas')&&!document.querySelector('.loading')&&!!navigator.serviceWorker.controller`);
 await send('Page.getAppManifest');
 const {installabilityErrors}=await send('Page.getInstallabilityErrors');
 assert.deepEqual(installabilityErrors,[]);
 const button=label=>`[...document.querySelectorAll('button')].find(item=>item.textContent.trim()===${JSON.stringify(label)})`;
 await evaluate(`${button('Quick start')}.click()`);
 await waitFor(evaluate,`!!document.querySelector('dialog[aria-label="Quick start"]')`);
 for(let step=0;step<3;step++) await evaluate(`${button('Next')}.click()`);
 await waitFor(evaluate,'document.querySelector("dialog[aria-label=\x27Quick start\x27]")?.innerText.includes("Use the atlas offline")');
 await screenshot('viewer-quick-start');
 await evaluate(`${button('Finish')}.click()`);
 assert.equal(await evaluate(`localStorage.getItem('human-atlas-guide-v1')`),'done');
 assert.deepEqual(client.exceptions,[]);
 const summary={sourceCommit:manifest.sourceCommit,phase:'local staging',routes:routes.length,
  verifiedApplicationFiles:deliveredAppFiles.length,linuxDownloads:manifest.artifacts.length,integrity:true,
  testSignatureVerified:true,signatureRejectedForChangedManifest:true,productionPreviewSigned:false,
  publicDeployment:false,installability:true,webglCanvas:true,onboarding:true,noExceptions:true};
 await writeFile(join(resultDirectory,'smoke.json'),JSON.stringify(summary,null,2)+'\n');
 console.log(summary);
} finally {
 if(browser&&browser.exitCode===null){
  const exited=once(browser,'exit');
  if(client)void client.send('Browser.close').catch(()=>{});
  if(!await Promise.race([exited.then(()=>true),delay(3000).then(()=>false)])){browser.kill();await exited;}
 }
 client?.close();
 for(const server of servers){server.closeAllConnections();await new Promise(done=>server.close(done));}
 await rm(trial,{recursive:true,force:true,maxRetries:3});
}
