import assert from 'node:assert/strict';
import {contrast} from '../app/interface-settings.ts';
import {writeFile,mkdir,readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';

export async function checkPhase3(client,waitFor,profile){
 const {evaluate,send}=client;
 const token=value=>JSON.stringify(value);
 const findButton=(label,root='document')=>`Array.from((${root})?.querySelectorAll('button')??[]).find(b=>b.textContent.trim()===${token(label)}||b.getAttribute('aria-label')===${token(label)})`;
 const click=async(label,root)=>{
  const target=findButton(label,root);
  await waitFor(evaluate,`!!(${target}) && !(${target}).disabled`);
  await evaluate(`(${target}).click()`);
 };
 const check=async(expression)=>waitFor(evaluate,expression,30);
 async function pickSelect(label,value){
  await evaluate(`(() => {
   const label=[...document.querySelectorAll('label')].find(x=>x.childNodes[0]?.textContent.trim()===${token(label)});
   const input=label?.querySelector('select');
   if(!input)throw Error('Select control unavailable');
   input.value=${token(value)};input.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
 }
 async function field(query,value){
  await evaluate(`(() => {
   const input=document.querySelector(${token(query)});
   if(!input)throw Error('Input unavailable');
   const prototype=input instanceof HTMLTextAreaElement?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
   Object.getOwnPropertyDescriptor(prototype,'value').set.call(input,${token(value)});
   input.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
 }
 async function screenshot(name){
  if(!process.env.ATLAS_SCREENSHOTS)return;
  await mkdir(process.env.ATLAS_SCREENSHOTS,{recursive:true});
  const image=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.ATLAS_SCREENSHOTS,name+'.png'),Buffer.from(image.data,'base64'));
 }
 const viewportClick=async(x,y)=>{
  const rect=await evaluate(`(() => {
   const r=document.querySelector('main > .scene canvas, main > .atlas-viewer > .scene canvas').getBoundingClientRect();
   return {x:r.left+r.width*${x},y:r.top+r.height*${y}};
  })()`);
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...rect,button:'left',clickCount:1});
 };
 async function setCheckbox(label){
  await evaluate(`(() => {
   const label=[...document.querySelectorAll('label')].find(x=>x.textContent.trim()===${token(label)});
   if(!label?.querySelector('input'))throw Error('Checkbox not found: '+${token(label)});
   label.querySelector('input').click();
  })()`);
 }
 async function dismiss(){
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await check(`!document.querySelector('.phase2-sheet')`);
 }
 const evidence={};
 const layerCount=await evaluate(`document.querySelector('.panel-foot span')?.textContent`);
 const holdPreview={key:'i',code:'KeyI',windowsVirtualKeyCode:73};
 await send('Input.dispatchKeyEvent',{type:'keyDown',...holdPreview});
 assert.equal(await evaluate(`document.querySelector('.panel-foot span')?.textContent`),layerCount,
  'Isolation preview without a selection must leave anatomy visible');
 await send('Input.dispatchKeyEvent',{type:'keyUp',...holdPreview});
 const open=await evaluate(`document.querySelector('[aria-label="Anatomical navigation"]').getAttribute('aria-pressed')`);
 if(open!=='true')await click('Anatomical navigation');

 await click('regions','document.querySelector(".exploration-panel")');
 await evaluate(`[...document.querySelectorAll('.atlas-group > button')].find(x=>x.textContent.startsWith('Thorax')).click()`);
 await click('Focus group','document.querySelector(".exploration-panel")');
 await check(`document.querySelector('.scene-caption')?.textContent.includes('Thorax')`);
 await click('Remove group','document.querySelector(".exploration-panel")');
 await check(`document.querySelector('.panel-foot')?.textContent.includes('0 pieces visible')`);
 await click('Restore group','document.querySelector(".exploration-panel")');
 await check(`!document.querySelector('.panel-foot')?.textContent.includes('0 pieces visible')`);
 await check(`!document.querySelector('.loading')`);
 await screenshot('phase3-navigation');
 await click('Restore surrounding anatomy','document.querySelector(".exploration-panel")');
 await check(`document.querySelector('.panel-foot span')?.textContent===${token(layerCount)}`);
 await check(`!document.querySelector('.scene-caption')?.textContent.includes('Thorax')`);
 await click('Focus group','document.querySelector(".exploration-panel")');
 await check(`document.querySelector('.scene-caption')?.textContent.includes('Thorax')`);
 await click('Close anatomy navigation');
 evidence.groupNavigation=true;
 evidence.groupIsolationRestore=true;

 await click('Viewer tools');
 await check(`[...document.querySelectorAll('legend')].some(x=>x.textContent==='Section planes')`);
 await pickSelect('Explosion scope','group');
 await click('Explode active scope');
 await check(`document.querySelector('.explode-label output')?.textContent==='80%'`);
 await dismiss();
 await delay(550);
 await screenshot('phase3-exploded-thorax');
 await click('Viewer tools');
 await click('Reassemble anatomy');
 await check(`document.querySelector('.explode-label output')?.textContent==='0%'`);
 await setCheckbox('Oblique');
 await setCheckbox('Show plane grids');
 await click('X-ray opacity');
 await setCheckbox('Keep selected anatomy opaque');
 await dismiss();
 await delay(400);
 await screenshot('phase3-oblique-section');
 evidence.explosionAndSections=true;

 await click('Open workspace');
 await click('notes','document.querySelector(".phase3-workspace")');
 await field('.phase3-workspace fieldset input[maxlength="300"]','Fixture note');
 await click('Add pin');
 await check(`[...document.querySelectorAll('.annotation-row input')].some(x=>x.value==='Fixture note')`);
 await click('Undo annotation');await check(`!document.querySelector('.annotation-row')`);
 await click('Redo annotation');await check(`!!document.querySelector('.annotation-row')`);
 await click('Draw on viewport');
 await check(`!!document.querySelector('.atlas-drawing.is-drawing')&&!document.querySelector('.phase2-sheet')`);
 await delay(260);
 const drawRect=await evaluate(`(() => {const r=document.querySelector('.atlas-drawing').getBoundingClientRect();
  for(const fraction of [.42,.48,.55,.62,.35]) {
   const x=r.left+r.width*fraction,y=r.top+r.height*.24;
   if(document.elementFromPoint(x,y)?.closest('.atlas-drawing'))return {x,y};
  }
  throw Error('The drawing canvas has no reachable test point');})()`);
 await send('Input.dispatchMouseEvent',{type:'mousePressed',...drawRect,button:'left',buttons:1,clickCount:1});
 for(let i=1;i<6;i++)await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:drawRect.x+i*12,y:drawRect.y+i*3,buttons:1});
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:drawRect.x+64,y:drawRect.y+16,button:'left',clickCount:1});
 await check(`!!document.querySelector('.atlas-drawing polyline[points]:not([points=""])')`);
 evidence.annotations=true;
 await click('Open workspace');
 await click('notes','document.querySelector(".phase3-workspace")');
 await click('Draw on viewport');
 await check(`!!document.querySelector('.atlas-drawing.is-drawing')&&!document.querySelector('.phase2-sheet')`);
 await send('Input.dispatchMouseEvent',{type:'mousePressed',...drawRect,button:'left',buttons:1,clickCount:1});
 await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:drawRect.x+35,y:drawRect.y+12,buttons:1});
 await check(`!!document.querySelector('.atlas-drawing polyline:last-child[points]')`);
 for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await check(`!document.querySelector('.atlas-drawing.is-drawing')&&!document.querySelector('.atlas-drawing polyline:last-child[points]')`);
 await send('Input.dispatchMouseEvent',{type:'mouseReleased',...drawRect,button:'left',clickCount:1});
 assert.equal(await evaluate(`document.querySelectorAll('.atlas-drawing polyline[points]').length`),1);
 evidence.canceledDrawingCleared=true;

 await click('Open workspace');
 await click('sessions','document.querySelector(".phase3-workspace")');
 await field('.phase3-workspace textarea','Checkpoint note');
 await click('Save session');
 await check(`document.querySelector('.phase2-notice')?.textContent==='Saved on this device.'`);
 const saved=await evaluate(`JSON.parse(localStorage.getItem('human-atlas-workspaces-v1'))[0].workspace`);
 assert.equal(saved.annotations.length,2);assert.equal(saved.notes,'Checkpoint note');
 assert.equal(saved.appearance.clips[0].axis,'oblique');
 await click('New workspace');
 await click('Open workspace');
 await pickSelect('Saved workspace',saved.id);
 await click('Restore workspace');
 await check(`!document.querySelector('.phase3-workspace') && !!document.querySelector('.atlas-drawing')`);
 await click('Open workspace');
 await click('Export current workspace');
 const exported=await waitFor(async()=>{
  for(const file of await readdir(profile))if(file==='human-atlas-workspace.json')return file;
  return null;
 },'exported file',40);
 const parsed=JSON.parse(await readFile(join(profile,exported),'utf8'));
 assert.equal(parsed.notes,'Checkpoint note');
 const document=await send('DOM.getDocument');
 const {nodeId}=await send('DOM.querySelector',{nodeId:document.root.nodeId,selector:'.phase3-workspace input[type=file]'});
 assert.ok(nodeId,'Workspace import input not found');
 await send('DOM.setFileInputFiles',{nodeId,files:[join(profile,exported)]});
 await check(`!document.querySelector('.phase3-workspace') && !!document.querySelector('.atlas-drawing')`);
 evidence.sessionRoundTrip=true;

 await click('Reset view and layers');
 await check(`!document.querySelector('.loading')`);
 await click('Open workspace');await click('notes','document.querySelector(".phase3-workspace")');await click('Measure distance');
 await check(`!document.querySelector('.phase2-sheet')&&!document.querySelector('.loading')`);
 await delay(550);
 await evaluate(`(() => {
  window.rescuePointerEvents=[];
  for(const type of ['pointerdown','pointerup','pointercancel','lostpointercapture'])
   document.addEventListener(type,e=>window.rescuePointerEvents.push([type,e.target.tagName,e.pointerId,e.button]),true);
 })()`);
 const probes=[.36,.40,.43,.46,.49,.52,.55,.58,.61,.64].flatMap(y=>[.5,.515,.485,.53,.47].map(x=>[x,y]));
 for(const [x,y] of probes){
  if(!await evaluate(`!!document.querySelector('.atlas-task-banner')`))break;
  await viewportClick(x,y);await delay(55);
 }
 try {
  await check(`!document.querySelector('.atlas-task-banner')`);
 } catch (error) {
  console.error('Distance measurement diagnostic',await evaluate(`(() => {
   const rect=document.querySelector('.scene canvas').getBoundingClientRect();
   return {prompt:document.querySelector('.atlas-task-banner')?.innerText,
    pointerEvents:window.rescuePointerEvents.slice(-10), targets:${JSON.stringify(probes)}.map(([x,y])=>document.elementFromPoint(rect.left+x*rect.width,rect.top+y*rect.height)?.classList.value),
    layers:document.querySelector('.panel-foot')?.innerText, sheet:document.querySelector('[data-slot="sheet-content"]')?.innerText.slice(0,100)};
  })()`));
  await screenshot('phase3-measurement-failure');
  throw error;
 }
 await screenshot('phase3-measurement');
 const colors=await evaluate(`(() => {
  const node=[...document.querySelectorAll('.structure-labels span:not([hidden])')].find(e=>e.textContent.includes('scene units'));
  if(!node)return null;
  const style=getComputedStyle(node);
  return [style.color,style.backgroundColor];
 })()`);
 assert.ok(colors,'The distance label was not shown in the viewport');
 const ratio=contrast(...colors.map(color=>'#'+color.match(/\d+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('')));
 assert.ok(ratio>=4.5,`Distance label contrast is ${ratio.toFixed(2)}:1`);
 evidence.measurementContrast=Number(ratio.toFixed(2));
 await click('Open workspace');await click('notes','document.querySelector(".phase3-workspace")');
 await check(`[...document.querySelectorAll('.phase3-workspace li')].some(x=>x.textContent.includes('scene units'))`);
 evidence.measurement=true;
 await click('Clear measurements');
 await check(`![...document.querySelectorAll('.phase3-workspace li')].some(x=>x.textContent.includes('scene units'))`);
 await check(`![...document.querySelectorAll('.structure-labels span:not([hidden])')].some(x=>x.textContent.includes('scene units'))`);
 evidence.measurementCleared=true;
 await click('guided','document.querySelector(".phase3-workspace")');
 await click('Apply step 1');
 await check(`document.querySelector('.scene-caption')?.textContent.includes('Upper limb anatomy')`);
 evidence.draftGuide=true;
 await click('Reset view and layers');
 await click('Open workspace');
 await click('motion','document.querySelector(".phase3-workspace")');
 await click('Play movement');await check(`!![...document.querySelectorAll('.phase3-workspace button')].find(b=>b.textContent==='Pause')`);
 await click('Pause');await click('Reset movement');
 evidence.motionPlayback=true;
 await click('presentation','document.querySelector(".phase3-workspace")');
 await click('Download PNG');
 const imageFile=await waitFor(async()=>{
  for(const file of await readdir(profile))if(file==='human-atlas-viewport.png')return file;
  return null;
 },'downloaded PNG',40);
 const png=await readFile(join(profile,imageFile));
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 evidence.pngBytes=png.length;
 await click('Open comparison');
 await check(`document.querySelectorAll('canvas').length===2 && !document.querySelector('.comparison-controls [role=status]')`);
 await setCheckbox('Follow main camera');
 await click('front view');
 await delay(500);
 await screenshot('phase3-comparison');
 await click('Close compare');
 await check(`document.querySelectorAll('canvas').length===1`);
 evidence.comparison=true;
 return evidence;
}
