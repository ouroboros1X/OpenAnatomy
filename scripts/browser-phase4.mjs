import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

export async function checkPhase4(client,waitFor,profile) {
 const {send,evaluate}=client;
 const find=(label,scope='document')=>`[...(${scope}).querySelectorAll('button')].find(el=>el.textContent.trim()===${JSON.stringify(label)}||el.getAttribute('aria-label')===${JSON.stringify(label)})`;
 const click=async(label,scope)=>{
  const button=find(label,scope);
  await waitFor(evaluate,`!!(${button}) && !(${button}).disabled`,35);
  await evaluate(`(${button}).click()`);
 };
 const check=expression=>waitFor(evaluate,expression,35);
 const capture=async name=>{
  if(!process.env.ATLAS_SCREENSHOTS)return;
  await delay(250);
  const image=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.ATLAS_SCREENSHOTS,name+'.png'),Buffer.from(image.data,'base64'));
 };
 const useKey=async(key,code,windowsVirtualKeyCode,modifiers=0)=>{
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode,modifiers});
 };
 const pick=async(name,value)=>{
  const target=`[...document.querySelectorAll('.settings-body label')].find(el=>el.firstElementChild?.textContent===${JSON.stringify(name)})`;
  await check(`!!(${target})?.querySelector('select')`);
  await evaluate(`(() => {
  const label=${target};
  const select=label.querySelector('select');
  select.value=${JSON.stringify(value)};
  select.dispatchEvent(new Event('change',{bubbles:true}));
 })()`);
 };
 const evidence={layouts:[],themes:[]};
 await capture('after-desktop');
 await click('Home');await check(`document.querySelector('.atlas-intro img')?.naturalWidth>0`);
 await capture('after-home');
 await click('Library');await check(`document.querySelectorAll('.library-title option').length===3`);
 await check(`!!document.querySelector('.module-card')&&!document.querySelector('.role-switcher')`);
 await click('Find a structure','document.querySelector(".library-sections")');
 await click('compact library view');await check(`!!document.querySelector('.catalog-results.catalog-compact')`);
 await click('grid library view');
 await capture('after-library');
 await useKey('k','KeyK',75,2);
 await check(`document.activeElement?.getAttribute('aria-label')==='Search commands and anatomy'`);
 await send('Input.insertText',{text:'femur'});
 await check(`[...document.querySelectorAll('[role=option]')].some(el=>el.textContent.toLowerCase().includes('femur'))`);
 await capture('after-command');
 await useKey('Enter','Enter',13);
 await check(`document.querySelector('.detail-sheet .structure-title')?.textContent.toLowerCase().includes('femur')`);
 await click('Bookmark structure');await check(`!!document.querySelector('.bookmark-control[aria-pressed=true]')`);
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.detail-sheet .primary-action')).color`),'rgb(255, 255, 255)');
 assert.equal(await evaluate(`getComputedStyle(document.querySelector('.detail-sheet .structure-description')).color`),'rgb(73, 97, 110)');
 await capture('after-inspector');
 const title=await evaluate(`document.querySelector('.detail-sheet .structure-title').textContent`);
 await click('Home');await click(title,'document.querySelectorAll(".workspace-list")[1]');
 await check(`document.querySelector('.detail-sheet .structure-title')?.textContent===${JSON.stringify(title)}`);
 evidence.libraryAndBookmark=title;
 await click('Reset view and layers');
 await click('Settings');
 await capture('after-settings');
 for(const name of ['OLED Black','Arctic Light','Ocean Glass','Clinical White','Midnight Blue','Rose Quartz','Sepia Study','High Contrast','System','Obsidian']){
  await pick('Theme',name);
  const applied=await check(`document.documentElement.dataset.atlasTheme===${JSON.stringify(name==='System'?'Paper & Brass':name)}&&document.documentElement.dataset.atlasTheme`);
  evidence.themes.push([name,applied]);
  if(name==='High Contrast'||name==='Arctic Light')await capture('theme-'+name.toLowerCase().split(' ').join('-'));
 }
 await click('Workspace','document.querySelector(".settings-layout")');
 await pick('Workspace layout','Professional');
 await check(`document.querySelector('.atlas-tool-dock')?.dataset.vertical==='true'`);
 await evaluate(`(() => {
  const input=[...document.querySelectorAll('.settings-body label')].find(label=>label.firstElementChild?.textContent==='Information panel width').querySelector('input');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'300');
  input.dispatchEvent(new Event('input',{bubbles:true}));
 })()`);
 await check(`getComputedStyle(document.querySelector('.reference-panel')).width==='300px'`);
 await click('Save custom workspace');
 await click('Reset workspace layout');
 await check(`document.querySelector('.atlas-tool-dock')?.dataset.vertical==='false'`);
 await pick('Workspace layout','Custom');
 await check(`document.querySelector('.atlas-tool-dock')?.dataset.vertical==='true'&&getComputedStyle(document.querySelector('.reference-panel')).width==='300px'`);
 evidence.customLayout=true;
 await click('Reset workspace layout');
 await click('Graphics');
 await pick('Viewport background','Graphite');
 await pick('Viewport lighting','Soft');
 await check(`JSON.parse(localStorage.getItem('human-atlas-interface-v1')).stage==='Graphite'`);
 await click('Close settings');
 await capture('after-graphite');
 await click('Settings');await click('Storage');
 await send('Page.setDownloadBehavior',{behavior:'allow',downloadPath:profile});
 await click('Export theme');
 const themeFile=join(profile,'human-atlas-theme.json');
 const blob=await waitFor(async()=>readFile(themeFile,'utf8').catch(()=>null),'theme file',45);
 assert.equal(JSON.parse(blob).theme.stage,'Graphite');
 const document=await send('DOM.getDocument');
 const {nodeId}=await send('DOM.querySelector',{nodeId:document.root.nodeId,selector:'input[aria-label="Import theme JSON"]'});
 const testTheme=join(profile,'test-theme.json');
 await writeFile(testTheme,JSON.stringify({schema:1,theme:{theme:'Custom',name:'Fixture',accent:'url(https://invalid.example)',surface:'#ffffff',blur:10000,unsafe:'<img src=x>'}}));
 await send('DOM.setFileInputFiles',{nodeId,files:[testTheme]});
 await check(`document.querySelector('.setting-message')?.textContent==='Theme imported.'`);
 const saved=await evaluate(`JSON.parse(localStorage.getItem('human-atlas-interface-v1'))`);
 assert.equal(saved.accent,'#086962');assert.equal(saved.blur,20);assert.equal(saved.unsafe,undefined);assert.equal(saved.theme,'Custom');
 evidence.safeThemeRoundTrip=true;
 await useKey('Escape','Escape',27);
 await check(`!document.querySelector('dialog[open]')`);
 await check(`document.activeElement?.getAttribute('aria-label')==='Settings'`);
 await click('Settings');await pick('Theme','Obsidian');
 await useKey('Escape','Escape',27);
 await click('Cross-section');
 await check(`document.querySelector('.phase2-controls')?.contains(document.activeElement)`);
 await capture('after-section');
 await useKey('Escape','Escape',27);
 await check(`!document.querySelector('.phase2-controls')`);
 for(const [name,width,height,mobile] of [['desktop-wide',1920,1080,false],['desktop-compact',1024,768,false],['tablet',768,1024,true],['phone',390,844,true],['small-phone',320,568,true],['landscape-phone',844,390,true]]){
  const started=await evaluate('performance.now()');
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile});
  await check(`innerWidth===${width}&&innerHeight===${height}&&window.atlasProbe.lastGeometry>=${started}`);
  await delay(350);
  const layout=await evaluate(`(() => {
   const inside=(el)=>{const r=el.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5};
   const collision=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
   const rect=selector=>document.querySelector(selector).getBoundingClientRect();
   const tools=rect('.atlas-tool-dock'),explode=rect('.bottom-dock'),workspace=rect('.atlas-workbar'),camera=rect('.view-controls'),select=rect('.phase2-model select'),actions=rect('.top-actions');
   const rectData=r=>({left:r.left,top:r.top,right:r.right,bottom:r.bottom});
   return {viewport:[innerWidth,innerHeight],canvasInside:inside(document.querySelector('canvas')),dockInside:inside(document.querySelector('.bottom-dock')),headerInside:[...document.querySelectorAll('.studio-header button')].every(inside),dockOverlap:collision(tools,explode)||collision(tools,workspace)||collision(tools,camera)||collision(select,actions)||collision(camera,actions),overlaps:{toolsExplode:collision(tools,explode),toolsWorkspace:collision(tools,workspace),toolsCamera:collision(tools,camera),selectActions:collision(select,actions),cameraActions:collision(camera,actions)},overflow:document.documentElement.scrollWidth>innerWidth,rects:{tools:rectData(tools),explode:rectData(explode),workspace:rectData(workspace),camera:rectData(camera),select:rectData(select),actions:rectData(actions)}};
  })()`);
  assert.deepEqual(layout.viewport,[width,height],name);
  assert.ok(layout.canvasInside&&layout.dockInside&&layout.headerInside&&!layout.overflow&&!layout.dockOverlap,JSON.stringify({name,...layout}));
  evidence.layouts.push({name,...layout});
  if(name==='landscape-phone'){
   await capture('after-landscape-resize');
   const refit=await evaluate('performance.now()');
   await click('three-quarter view');
   await check(`window.atlasProbe.lastGeometry>=${refit}`);
   await delay(450);
   if(process.env.ATLAS_LANDSCAPE_DIAGNOSTIC==='1')await capture('after-landscape-refit');
   const start=await evaluate('performance.now()');
   await click('front view');
   await check(`window.atlasProbe.lastGeometry>=${start}`);
   await delay(450);
  }
  if(name==='tablet'||name==='phone'||name==='small-phone'||name==='landscape-phone')await capture('after-'+name);
 }
 await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
 await send('Network.emulateNetworkConditions',{offline:false,latency:1000,downloadThroughput:524288,uploadThroughput:524288});
 await send('Page.reload',{ignoreCache:true});
 await check(`!!document.querySelector('.loading [role=progressbar],.loading progress')`);
 await capture('after-loading');
 await send('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
 await send('Network.setBlockedURLs',{urls:['*atlas-assets/catalog.json*']});
 await send('Page.reload',{ignoreCache:true});
 await check(`!!document.querySelector('.loading.error button')`);
 await capture('after-error');
 await send('Network.setBlockedURLs',{urls:[]});
 await click('Retry');
 await waitFor(evaluate,`!!document.querySelector('canvas')&&!document.querySelector('.loading')`);
 evidence.loadingAndRetry=true;
 return evidence;
}
