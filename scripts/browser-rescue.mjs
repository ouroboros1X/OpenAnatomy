import assert from 'node:assert/strict';
import {contrast} from '../app/interface-settings.ts';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function checkRescue(client,waitFor,profile){
 const {evaluate,send}=client;
 const results={},inventory={};
 const check=expression=>waitFor(evaluate,expression,20);
 const text=(label,selector='button')=>`[...document.querySelectorAll(${JSON.stringify(selector)})].find(e=>e.textContent.trim()===${JSON.stringify(label)})`;
 const query=selector=>`document.querySelector(${JSON.stringify(selector)})`;
 const inspect=async(name)=>{
  inventory[name]=await evaluate(`[...document.querySelectorAll('button,a,input,select,textarea,summary,[role=switch],[role=slider]')].filter(e=>{
   const r=e.getBoundingClientRect();return r.width&&r.height&&!e.closest('[inert],[aria-hidden=true]')&&getComputedStyle(e).visibility==='visible'&&(!document.querySelector('dialog[open]')||e.closest('dialog[open]'));
  }).map(e=>({tag:e.tagName.toLowerCase(),label:e.getAttribute('aria-label')||e.labels?.[0]?.innerText||e.innerText.trim()||e.title||e.getAttribute('placeholder')||null,type:e.getAttribute('type'),disabled:!!e.disabled,href:e.tagName==='A'?e.getAttribute('href'):undefined}))`);
 };
 async function mouse(expression){
  await check(`!!(${expression})`);
  const location=await evaluate(`(()=>{const e=${expression};e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect(),x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;
   const hit=document.elementFromPoint(x,y);return {x,y,reachable:e.contains(hit),hit:hit?.outerHTML.slice(0,180)};})()`);
  assert.ok(location.reachable,`Control blocked: ${expression}; hit ${location.hit}`);
  const {x,y}=location;
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x,y});
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
 }
 const button=label=>mouse(text(label));
 const click=selector=>mouse(query(selector));
 async function key(key,code,modifiers=0){
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,modifiers,windowsVirtualKeyCode:key==='Escape'?27:key.toUpperCase().charCodeAt(0)});
 }
 async function screenshot(name){
  const path=process.env.ATLAS_SCREENSHOTS;
  if(!path)return;
  await mkdir(path,{recursive:true});
  const image=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(path,name+'.png'),Buffer.from(image.data,'base64'));
 }
 const scenario=async(name,run)=>{
  try{results[name]={status:'pass',...(await run())};}
  catch(error){
   const visibleState=await evaluate(`({layers:document.querySelector('.panel-foot')?.innerText,
    sheet:document.querySelector('.phase2-sheet h2')?.innerText,notice:document.querySelector('.phase2-notice')?.innerText})`);
   results[name]={status:'fail',error:error.message,visibleState};
   await screenshot(name+'-failure');
  }
  finally{
   await evaluate(`[...document.querySelectorAll('dialog[open] .studio-dialog-heading button')].reverse().forEach(button=>button.click())`);
   await evaluate(`document.querySelector('[data-slot="sheet-close"]')?.click()`);
   await check(`!document.querySelector('dialog[open],.phase2-sheet')`);
  }
 };
 await inspect('viewer');
 await button('Library');await check(`!!document.querySelector('.atlas-catalog-screen')`);await inspect('library');
 await button('Home');await inspect('home');
 await mouse(text('Explore','.studio-tabs button'));
 await scenario('studyDraft',async()=>{
  await click('[aria-label="Study and practice"]');
  await button('Practice');await inspect('practice');
  await click('.education-question input[type=radio]');
  await click('[aria-label="Close study and practice"]');
  await click('[aria-label="Study and practice"]');await button('Practice');
  assert.equal(await evaluate(`document.querySelector('.education-question input[type=radio]').checked`),true,'Answer lost on dialog reopen');
  await send('Page.reload');
  await check(`!!document.querySelector('.scene canvas')&&!document.querySelector('.loading')`);
  await click('[aria-label="Study and practice"]');await button('Practice');
  assert.equal(await evaluate(`document.querySelector('.education-question input[type=radio]').checked`),true,'Answer lost on page reload');
  await click('.education-question:nth-of-type(2) label:last-of-type input');
  await button('Submit practice');
  await check(`document.querySelector('.education-score')?.textContent.includes('Score: 1/2 · 1 correct · 1 incorrect · 0 unanswered')`);
  await check(`document.querySelectorAll('.education-feedback a').length===2`);
  await check(`document.activeElement?.matches('.education-score')`);
  const colors=await evaluate(`(() => {
   const style=getComputedStyle(document.querySelector('.education-tabs [aria-current=page]'));
   return [style.color,style.backgroundColor];
  })()`);
  const ratio=contrast(...colors.map(color=>'#'+color.match(/\d+/g).slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('')));
  assert.ok(ratio>=4.5,`Active Study tab contrast is ${ratio.toFixed(2)}:1`);
  await screenshot('practice-results');
  await click('[aria-label="Close study and practice"]');
  await click('[aria-label="Study and practice"]');await button('Practice');
  await check(`document.querySelector('.education-score')?.textContent.includes('Score: 1/2')`);
  await button('Try again');
  assert.equal(await evaluate(`document.querySelectorAll('.education-question input:checked').length`),0);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('human-atlas-learning-v1')).attempts.length`),2);
  return {storedAnswers:2,marks:1,maximum:2};
 });
 await scenario('studyRecovery',async()=>{
  const dataKey='human-atlas-learning-v1';
  const working='{ "schema": 1, "attempts": [], "notes": [], "flashcards": [], "bookmarks": [] }';
  await writeFile(join(profile,'study-recovery.json'),working);
  await evaluate(`localStorage.setItem(${JSON.stringify(dataKey)},'{broken json')`);
  await click('[aria-label="Study and practice"]');
  await check(`document.querySelector('.education-panel [role=alert]')?.innerText.includes('could not be opened')`);
  await button('Progress');
  await mouse(text('Backup and restore','summary'));
  const {root}=await send('DOM.getDocument');
  const {nodeId}=await send('DOM.querySelector',{nodeId:root.nodeId,selector:'.education-import input'});
  assert.ok(nodeId);
  const selection=send('DOM.setFileInputFiles',{nodeId,files:[join(profile,'study-recovery.json')]});
  await waitFor(async()=>{
   try{await send('Page.handleJavaScriptDialog',{accept:true});return true;}
   catch(error){if(!error.message.includes('No dialog'))throw error;return false;}
  },'backup-replacement confirmation',20);
  await selection;
  await check(`document.querySelector('.education-message')?.textContent==='Learning backup imported.'`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem(${JSON.stringify(dataKey)})).schema`),1);
 });
 await scenario('studyWriteFailure',async()=>{
  await evaluate(`(() => {
   localStorage.setItem('human-atlas-learning-v1',JSON.stringify({schema:1,attempts:[],notes:[],flashcards:[],bookmarks:[]}));
   window.originalStudyWrite=Storage.prototype.setItem;
   Storage.prototype.setItem=function(key,value){
    if(key==='human-atlas-learning-v1')throw new DOMException('Test storage write failure','QuotaExceededError');
    return window.originalStudyWrite.call(this,key,value);
   };
  })()`);
  try {
   await click('[aria-label="Study and practice"]');
   await button('Practice');
   await click('.education-question input[type=radio]');
   await check(`document.querySelector('.education-question input[type=radio]').checked`);
   await button('Submit practice');
   await check(`document.querySelector('.education-score')?.textContent.includes('Score: 1/2')`);
   await check(`document.querySelector('.education-panel [role=alert]')?.innerText.includes('session is unsaved')`);
   await evaluate(`Storage.prototype.setItem=window.originalStudyWrite`);
   await button('Retry saving result');
   await check(`document.querySelector('.education-message')?.textContent==='Practice results saved on this device.'`);
   const attempts=await evaluate(`JSON.parse(localStorage.getItem('human-atlas-learning-v1')).attempts`);
   assert.equal(attempts.length,1);
   assert.equal(attempts[0].correct,true);
  } finally {await evaluate(`Storage.prototype.setItem=window.originalStudyWrite;delete window.originalStudyWrite`);}
 });
 await scenario('nestedShortcut',async()=>{
  await click('[aria-label="Study and practice"]');
  await check(`!!document.querySelector('.education-dialog[open]')`);
  await key('k','KeyK',2);
  assert.deepEqual(await evaluate(`[...document.querySelectorAll('dialog[open]')].map(d=>d.getAttribute('aria-label'))`),['Study and practice'],'Ctrl+K opened a second modal');
  await key('Escape','Escape');
  await check(`!document.querySelector('dialog[open]')`);
  await key('k','KeyK',2);
  await check(`!!document.querySelector('.atlas-command[open]')`);
  await key('Escape','Escape');
 });
 await scenario('measurementMode',async()=>{
  await click('[aria-label="Measure"]');
  await check(`!!document.querySelector('.atlas-task-banner')`);
  await click('[aria-label="Viewer tools"]');
  await check(`!!document.querySelector('.phase2-controls')`);
  await inspect('viewer tools');
  assert.equal(await evaluate(`!!document.querySelector('.atlas-task-banner')`),false,'Measurement remains armed while changing viewer configuration');
  await key('Escape','Escape');
  await check(`!document.querySelector('.phase2-sheet')`);
  await click('[aria-label="Measure"]');
  await key('Escape','Escape');
  await check(`!document.querySelector('.atlas-task-banner')`);
 });
 await scenario('openNamedLesson',async()=>{
  await click('[aria-label="Study and practice"]');
  await inspect('learn');
  await mouse(`[...document.querySelectorAll('.education-lesson')].find(row=>row.textContent.includes('Breathing mechanics')).querySelector('button')`);
  await check(`!!document.querySelector('dialog[open][aria-label="Breathing mechanics"]')`);
  await click('[aria-label="Play lesson"]');
  await check(`document.querySelector('.timeline-scrubber input').valueAsNumber>0`);
  await click('[aria-label="Pause lesson"]');
  await screenshot('breathing-lesson');
 });
 await scenario('peelRemainingSystem',async()=>{
  await mouse(`document.querySelector('.system-name[title="Show only sensory organs"]')`);
  await click('[aria-label="Viewer tools"]');
  await button('Remove next display layer');
  await check(`document.querySelector('.phase2-notice')?.textContent==='Removed sensory organs.'`);
  await button('Undo');
  await check(`[...document.querySelectorAll('.phase2-controls fieldset p')].some(p=>p.textContent.includes('0 structures removed'))`);
  await key('Escape','Escape');
  await check(`!document.querySelector('.phase2-sheet')&&document.querySelector('.panel-foot').textContent.includes('45 pieces visible')`);
  await click('[aria-label="Reset view and layers"]');
  await check(`!document.querySelector('.loading')`);
 });
 await scenario('restoreEmptyViewport',async()=>{
  await click('[aria-label="Reset view and layers"]');
  await check(`!document.querySelector('.loading')`);
  await click('[aria-label="Viewer tools"]');
  await button('Remove next display layer');
  await key('Escape','Escape');
  await check(`!!document.querySelector('.atlas-empty-viewport')`);
  await button('Show available systems');
  await button('Skeleton');
  await check(`document.querySelector('.panel-foot').textContent.includes('296 pieces visible')`);
  await check(`!document.querySelector('.loading')`);
 });
 await scenario('contextAndHover',async()=>{
  await click('[aria-label="Reset view and layers"]');
  await check(`!document.querySelector('.loading')`);
  const position=await evaluate(`(()=>{const r=document.querySelector('.scene canvas').getBoundingClientRect();
   return {x:r.left+r.width/2,y:r.top+r.height*.25};})()`);
  for(const dy of [0,12,24,36,48,60,72,84,96]){
   const target={...position,y:position.y+dy};
   await send('Input.dispatchMouseEvent',{type:'mouseMoved',...target});
   const match=await waitFor(evaluate,`document.querySelector('.part-hover:not([hidden])')?.textContent`,2).catch(()=>null);
   if(!match)continue;
   for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...target,button:'right',clickCount:1});
   await check(`!!document.querySelector('.atlas-context')`);
   assert.equal(await evaluate(`!!document.querySelector('.detail-sheet')`),false,'Right click also selected anatomy');
   await key('Escape','Escape');
   await check(`!document.querySelector('.atlas-context')`);
   return {structure:match};
  }
  throw Error('No visible geometry hit at the available sample points.');
 });
 await scenario('cameraGestures',async()=>{
  const clip=await evaluate(`(() => {
   const rect=document.querySelector('.scene canvas').getBoundingClientRect();
   return {x:rect.left+rect.width*.4,y:rect.top+rect.height*.2,width:rect.width*.2,height:rect.height*.5,scale:1};
  })()`);
  const center={x:clip.x+clip.width/2,y:clip.y+clip.height/2};
  const frame=async()=>(await send('Page.captureScreenshot',{clip,format:'png'})).data;
  async function expectFrameChange(action){
   const before=await frame();
   const start=await evaluate('performance.now()');
   await action();
   await check(`window.atlasProbe.lastGeometry>=${start}`);
   assert.notEqual(await frame(),before,'Camera input did not change the rendered pixels');
  }
  async function drag(dx,dy,modifiers=0){
   await send('Input.dispatchMouseEvent',{type:'mousePressed',...center,button:'left',buttons:1,modifiers,clickCount:1});
   for(const step of [1,2,3]){
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:center.x+dx*step/3,y:center.y+dy*step/3,buttons:1,modifiers});
   }
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:center.x+dx,y:center.y+dy,button:'left',modifiers,clickCount:1});
  }
  await expectFrameChange(()=>drag(78,25));
  await expectFrameChange(()=>send('Input.dispatchMouseEvent',{type:'mouseWheel',...center,deltaX:0,deltaY:-130}));
  await expectFrameChange(()=>drag(-50,23,8));
  return {orbit:true,wheelZoom:true,shiftDragPan:true};
 });
 await scenario('webglRetry',async()=>{
  const {identifier}=await send('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.blockAtlasWebGL=true;
   const getContext=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(kind,...args){
    return window.blockAtlasWebGL&&kind.includes('webgl')?null:getContext.call(this,kind,...args);
   };
  `});
  try {
   await send('Page.reload');
   await check(`document.querySelector('.loading.error')?.innerText.includes('could not start the 3D viewer')`);
   await evaluate(`window.blockAtlasWebGL=false`);
   await button('Retry');
   await check(`!!document.querySelector('canvas')&&!document.querySelector('.loading')&&!!window.atlasProbe.lastGeometry`);
  } finally {await send('Page.removeScriptToEvaluateOnNewDocument',{identifier});}
 });
 return {results,inventory};
}
