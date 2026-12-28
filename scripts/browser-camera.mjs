import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {Box3,BufferAttribute,BufferGeometry,DoubleSide,Matrix4,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three';
import {connect,waitFor} from './browser-benchmark.mjs';

const url=new URL(process.argv[2]??'http://127.0.0.1:41997/');
if(url.protocol!=='http:'||url.hostname!=='127.0.0.1')throw Error('Use an isolated local viewer.');
const baseline=process.env.ATLAS_CAMERA_BASELINE==='1';
const samples=process.env.ATLAS_CAMERA_QUICK==='1';
const narrow=process.env.ATLAS_CAMERA_CASE;
const evidence=process.env.ATLAS_EVIDENCE??'docs/evidence/camera';
const assetRoot=process.env.ATLAS_CAMERA_ASSETS??'public';
const output=process.env.ATLAS_CAMERA_OUTPUT??(baseline?'before':'after');
const glFlags=process.env.ATLAS_GL==='software'?['--use-angle=swiftshader','--enable-unsafe-swiftshader']:['--enable-gpu','--use-angle=gl'];
const profile=await mkdtemp(join(tmpdir(),'atlas-camera-test-'));
const chrome=spawn(process.env.ATLAS_CHROME??'google-chrome',[
 '--headless','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,
 '--disable-background-networking','--disable-extensions','--no-first-run','--use-gl=angle',...glFlags,'about:blank',
],{stdio:'ignore'});
let client;

const matrixProbe=`(() => {
 const states=new WeakMap();
 let canvasSequence=0;
 const uniforms=new WeakMap();
 const tracked=new Set(['viewMatrix','projectionMatrix']);
 function state(gl){
   if(!states.has(gl.canvas))states.set(gl.canvas,{id:++canvasSequence,draws:0,matrixTime:0});
   return states.get(gl.canvas);
 }
 for(const {prototype} of [WebGLRenderingContext,WebGL2RenderingContext]){
   const location=prototype.getUniformLocation;
   prototype.getUniformLocation=function(program,name){
    const result=location.call(this,program,name);
    if(result&&tracked.has(name))uniforms.set(result,name);
    return result;
   };
   const matrix=prototype.uniformMatrix4fv;
   prototype.uniformMatrix4fv=function(location,transpose,value,...rest){
     const name=uniforms.get(location);
     if(name&&this.canvas instanceof HTMLCanvasElement){
      const s=state(this),v=Array.from(value).slice(rest[0]??0,(rest[0]??0)+16);
      if(!s[name]||v.some((x,i)=>Math.abs(x-s[name][i])>1e-8))s.matrixTime=performance.now();
      s[name]=v;
     }
     return matrix.call(this,location,transpose,value,...rest);
   };
   for(const name of ['texImage2D','texSubImage2D']){
     const upload=prototype[name];
     prototype[name]=function(...args){
       const data=args[8];
       if(this.canvas instanceof HTMLCanvasElement&&args[0]===this.TEXTURE_2D&&
          data instanceof Float32Array&&data.length>=1024&&data.length%4===0&&
          (name==='texImage2D'?args[4]:args[5])===1){
         state(this).parts=data;
       }
       return upload.apply(this,args);
     };
   }
   const draw=prototype.drawElements;
   prototype.drawElements=function(...args){
     if(this.canvas instanceof HTMLCanvasElement&&this.canvas.isConnected){
       const s=state(this);
       s.draws++;
       s.lastDrawAt=performance.now();
       if(s.wheelEventAt!==undefined&&s.wheelFrameMs===null&&s.matrixTime>=s.wheelEventAt)
        s.wheelFrameMs=s.lastDrawAt-s.wheelEventAt;
     }
     return draw.apply(this,args);
   };
 }
 window.addEventListener('wheel',event=>{
   if(!(event.target instanceof HTMLCanvasElement))return;
   const {target}=event;
   const s=states.get(target);
   if(s){s.wheelEventAt=performance.now();s.wheelFrameMs=null;}
 },{capture:true,passive:true});
 window.cameraEvidence={
   state(index=0){
    const canvas=document.querySelectorAll('.scene canvas')[index],s=states.get(canvas);
    if(!s?.viewMatrix||!s.projectionMatrix||!s?.parts||!s.draws)return null;
    const {x,y,width,height}=canvas.getBoundingClientRect();
    return {view:s.viewMatrix,projection:s.projectionMatrix,parts:Array.from(s.parts),
      id:s.id,canvas:{x,y,width,height},draws:s.draws,lastDrawAt:s.lastDrawAt,matrixTime:s.matrixTime,wheelFrameMs:s.wheelFrameMs};
   },
   ready(index=0){
    const canvas=document.querySelectorAll('.scene canvas')[index],s=states.get(canvas);
    return !!s?.draws&&!!s.parts&&performance.now()-s.matrixTime>160;
   }
 };
})();`;

const {models}=JSON.parse(readFileSync(join(assetRoot,'atlas-assets/catalog.json')));
const atlasCache=new Map(),geometryCache=new Map(),chunks=new Map();
const material=new MeshBasicMaterial({side:DoubleSide});
const wheelTolerance={pixels:1.5,orientationDegrees:.1};

function atlas(id){
 if(!atlasCache.has(id)){
  const model=models.find(m=>m.id===id);
  atlasCache.set(id,JSON.parse(readFileSync(join(assetRoot,model.manifest))));
 }
 return atlasCache.get(id);
}
function geometry(model,index){
 const key=model+':'+index;
 if(!geometryCache.has(key)){
  const data=atlas(model),part=data.parts[index],url=data.chunks[part.chunk].url;
  if(!chunks.has(url))chunks.set(url,Uint8Array.from(readFileSync(join(assetRoot,url))).buffer);
  const bytes=chunks.get(url),shape=new BufferGeometry();
  shape.setAttribute('position',new BufferAttribute(new Float32Array(bytes,part.positions,part.vertexCount*3),3));
  shape.setIndex(new BufferAttribute(new Uint32Array(bytes,part.indices,part.indexCount),1));
  shape.boundingBox=new Box3(new Vector3().fromArray(part.bounds[0]),new Vector3().fromArray(part.bounds[1]));
  geometryCache.set(key,shape);
 }
 return geometryCache.get(key);
}
function project(point,snapshot){
 const ndc=point.clone().applyMatrix4(new Matrix4().fromArray(snapshot.view))
  .applyMatrix4(new Matrix4().fromArray(snapshot.projection));
 const {x,y,width,height}=snapshot.canvas;
 return {x:x+(1+ndc.x)*width/2,y:y+(1-ndc.y)*height/2,z:ndc.z};
}
function unproject(point,snapshot){
 const {x,y,width,height}=snapshot.canvas;
 return new Vector3(2*(point.x-x)/width-1,1-2*(point.y-y)/height,point.z)
  .applyMatrix4(new Matrix4().fromArray(snapshot.projection).invert())
  .applyMatrix4(new Matrix4().fromArray(snapshot.view).invert());
}
function coords(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
function maxChange(a,b){return Math.max(...a.map((value,index)=>Math.abs(value-b[index])));}
function forward(snapshot){return new Vector3(-snapshot.view[2],-snapshot.view[6],-snapshot.view[10]).normalize();}
function origin(snapshot){return new Vector3().setFromMatrixPosition(new Matrix4().fromArray(snapshot.view).invert());}
function angularError(a,b){return forward(a).angleTo(forward(b))*180/Math.PI;}
function visible(model,snapshot){
 return atlas(model).parts.flatMap((part,i)=>snapshot.parts[i*4+3]>.5?[part.id]:[]);
}
function bounds(model,ids,snapshot){
 const selected=new Set(ids);
 const box=new Box3();
 for(const [i,part] of atlas(model).parts.entries()){
  if(!selected.has(part.id))continue;
  const translation=new Vector3().fromArray(snapshot.parts,i*4);
  box.expandByPoint(new Vector3().fromArray(part.bounds[0]).add(translation));
  box.expandByPoint(new Vector3().fromArray(part.bounds[1]).add(translation));
 }
 return box;
}
function projectBounds(box,snapshot){
 const center=project(box.getCenter(new Vector3()),snapshot);
 const points=[];
 for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])
  points.push(project(new Vector3(x,y,z),snapshot));
 return {center,minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x)),
   minY:Math.min(...points.map(p=>p.y)),maxY:Math.max(...points.map(p=>p.y)),depthValid:points.every(p=>Math.abs(p.z)<=1)};
}
function openViewport(canvas,overlays){
 const inset={x:canvas.x+10,y:canvas.y+10,right:canvas.x+canvas.width-10,bottom:canvas.y+canvas.height-10};
 const blockers=overlays.map(rect=>({
  x:Math.max(inset.x,rect.x-6),right:Math.min(inset.right,rect.x+rect.width+6),
  y:Math.max(inset.y,rect.y-6),bottom:Math.min(inset.bottom,rect.y+rect.height+6),
 })).filter(rect=>rect.x<rect.right&&rect.y<rect.bottom);
 const horizontal=[...new Set([inset.x,inset.right,...blockers.flatMap(rect=>[rect.x,rect.right])])].sort((a,b)=>a-b);
 const vertical=[...new Set([inset.y,inset.bottom,...blockers.flatMap(rect=>[rect.y,rect.bottom])])].sort((a,b)=>a-b);
 const middle={x:canvas.x+canvas.width/2,y:canvas.y+canvas.height/2};
 let best=null,area=0,distance=Infinity;
 for(const [i,x] of horizontal.entries())for(const right of horizontal.slice(i+1)){
  for(const [j,y] of vertical.entries())for(const bottom of vertical.slice(j+1)){
   const width=right-x,height=bottom-y,center={x:(x+right)/2,y:(y+bottom)/2};
   const size=width*height,delta=coords(center,middle);
   if(size<area||size===area&&delta>=distance)continue;
   if(blockers.some(box=>x<box.right&&right>box.x&&y<box.bottom&&bottom>box.y))continue;
   best={x,y,width,height,center};area=size;distance=delta;
  }
 }
 return best;
}
function hit(screen,snapshot,model){
 const near=unproject({...screen,z:-1},snapshot),far=unproject({...screen,z:1},snapshot);
 const ray=new Raycaster(near,far.sub(near).normalize());
 const tempBox=new Box3(),offset=new Vector3();
 let nearest;
 const data=atlas(model);
 const overlayPresent=data.parts.some((part,i)=>part.system!=='integumentary'&&snapshot.parts[i*4+3]>.5);
 for(const [i,part] of data.parts.entries()){
  if(snapshot.parts[i*4+3]<.5||(overlayPresent&&part.system==='integumentary'))continue;
  offset.fromArray(snapshot.parts,i*4);
  tempBox.min.fromArray(part.bounds[0]);tempBox.max.fromArray(part.bounds[1]);tempBox.translate(offset);
  if(!ray.ray.intersectsBox(tempBox))continue;
  const mesh=new Mesh(geometry(model,i),material);
  mesh.position.copy(offset);mesh.updateMatrixWorld();
  const surface=ray.intersectObject(mesh,false)[0];
  if(surface&&(!nearest||surface.distance<nearest.distance))nearest={id:part.id,name:part.name,...surface};
 }
 return nearest;
}
function findConcept(name,model='male'){
 const concept=atlas(model).concepts.find(it=>it.name.toLowerCase()===name.toLowerCase()&&it.elements.length);
 assert.ok(concept,'No modeled concept: '+name);
 return concept;
}
function pose(snapshot){
 const {canvas,projection,view,draws}=snapshot;
 return {canvas,projection,view,draws};
}

try{
 const debug=await waitFor(async()=>{
  if(chrome.exitCode!==null)throw Error('Chrome exited before starting.');
  try{return Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]);}catch{return null;}
 },'the disposable Chrome profile',60);
 const tabs=await (await fetch('http://127.0.0.1:'+debug+'/json/list')).json();
 client=await connect(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
 const {evaluate,send}=client;
 const observed={renderer:null,url:url.href,zoom:[],isolation:[],regressions:[]};
 const failures=[];
 const check=(expr,attempts=36)=>waitFor(evaluate,expr,attempts);
 const button=(label,scope='document')=>`Array.from((${scope}).querySelectorAll('button')).find(b=>b.textContent.trim()===${JSON.stringify(label)}||b.getAttribute('aria-label')===${JSON.stringify(label)})`;
 const locator=selector=>`document.querySelector(${JSON.stringify(selector)})`;
 async function mouse(expression){
  await check(`!!(${expression})`);
  await evaluate(`(${expression})?.scrollIntoView({block:'nearest'})`);
  const point=await check(`(() => {
    const e=${expression};if(!e||e.disabled)return null;
    const r=e.getBoundingClientRect(),p={x:(r.left+r.right)/2,y:(r.top+r.bottom)/2};
    return e.contains(document.elementFromPoint(p.x,p.y))?p:null;
  })()`,12);
  const {x,y}=point;
  for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1});
 }
 async function keys(key,code,windowsVirtualKeyCode,modifiers=0){
  for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode,modifiers});
 }
 async function frame(index=0,previous){
  const later=previous?`&& (s.id!==${previous.id}||s.draws>${previous.draws})`:'';
  // A quiet interval alone can fall between frames on a busy renderer. Allow the
  // full camera animation duration to elapse after an action before sampling.
  const earliest=previous?await evaluate('performance.now()+360'):0;
  const snapshot=await check(`(() => {
   if(performance.now()<${earliest}||!window.cameraEvidence?.ready(${index}))return null;
   const s=window.cameraEvidence.state(${index});
   return s ${later}?s:null;
  })()`,64);
  assert.ok(snapshot.view.every(Number.isFinite)&&snapshot.projection.every(Number.isFinite),'A renderer matrix is missing or invalid.');
  return snapshot;
 }
 const changed=(previous,index=0)=>frame(index,previous);
 async function ready(previous){
  await check(`!!document.querySelector('.scene canvas')&&!document.querySelector('.loading')`,100);
  return frame(0,previous);
 }
 async function cameraButton(label){
  const before=await ready();
  await mouse(button(label));
  return ready(before);
 }
 async function screenshot(name){
  const image=await send('Page.captureScreenshot',{format:'png'});
  await writeFile(join(evidence,output+'-'+name+'.png'),Buffer.from(image.data,'base64'));
 }
 async function viewport(width,height,deviceScaleFactor=1,mobile=false){
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor,mobile});
 }
 async function drag(from,dx,dy,modifiers=0){
  await send('Input.dispatchMouseEvent',{type:'mousePressed',...from,button:'left',buttons:1,clickCount:1,modifiers});
  for(const i of [1,2,3])await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:from.x+i*dx/3,y:from.y+i*dy/3,buttons:1,modifiers});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:from.x+dx,y:from.y+dy,button:'left',clickCount:1,modifiers});
 }
 async function available(point,viewIndex){
  return evaluate(`document.elementFromPoint(${point.x},${point.y})===document.querySelectorAll('.scene canvas')[${viewIndex}]`);
 }
 async function anchor(snapshot,model,ids,index){
  const selected=new Set(ids),projected=projectBounds(bounds(model,ids,snapshot),snapshot);
  const spanX=(projected.maxX-projected.minX)/2,spanY=(projected.maxY-projected.minY)/2;
  for(const row of [0,-.35,.35,-.68,.68,-.89,.89])for(const column of [0,-.35,.35,-.68,.68,-.89,.89]){
   const point={x:Math.round(projected.center.x+spanX*column),y:Math.round(projected.center.y+spanY*row)};
   if(!await available(point,index))continue;
   const found=hit(point,snapshot,model);
   if(found&&selected.has(found.id))return {point,found};
  }
  return null;
 }
 async function select(name,model='male'){
  const before=await ready();
  const concept=findConcept(name,model);
  await mouse(button('Search anatomy'));
  const input=locator('[aria-label="Search named anatomical structures"]');
  await check(`!!(${input})`);
  await evaluate(`(${input}).focus()`);
  await keys('a','KeyA',65,2);
  await send('Input.insertText',{text:concept.name});
  const result=`Array.from(document.querySelectorAll('.search-result-name')).find(item=>item.textContent.toLowerCase()===${JSON.stringify(concept.name.toLowerCase())})`;
  await mouse(result);
  await check(`document.querySelector('.detail-sheet .structure-title')?.textContent?.toLowerCase()===${JSON.stringify(concept.name.toLowerCase())}`);
  await ready(before);
  return concept;
 }
 async function setProjection(orthographic){
  const original=await ready();
  await mouse(button('Viewer tools'));
  const toggle=`Array.from(document.querySelectorAll('.phase2-controls label')).find(e=>e.textContent.includes('Orthographic projection'))?.querySelector('input')`;
  if(await evaluate(`(${toggle})?.checked`)!==orthographic)await mouse(toggle);
  await keys('Escape','Escape',27);
  await check(`!document.querySelector('.phase2-sheet')`);
  const snapped=await changed(original);
  assert.equal(snapped.projection[15]===1,orthographic,'Projection did not switch.');
 }
 const round=n=>Number(n.toFixed(4));
 async function zoomCase(label,model,ids,snapshot,index=0){
  const surface=await anchor(snapshot,model,ids,index);
  if(!surface)throw Error('No reachable visible ray intersection for '+label);
  return zoomAt(label,snapshot,surface.point,surface.found.point,index,surface.found.name);
 }
 async function zoomAt(label,original,screen,world,index=0,part='target-depth plane'){
  const result={label,part,anchor:world.toArray(),projection:original.projection[15]===1?'orthographic':'perspective',viewport:original.canvas,outcomes:[]};
  let current=original;
  const initialPixel=project(world,original);
  for(const deltaY of [-100,100]){
   const started=Date.now();
   await send('Input.dispatchMouseEvent',{type:'mouseWheel',...screen,deltaX:0,deltaY});
   const next=await changed(current,index);
   const drift=coords(initialPixel,project(world,next));
   const matrixDelta=Math.max(maxChange(current.view,next.view),maxChange(current.projection,next.projection));
   result.outcomes.push({deltaY,pixelDrift:round(drift),orientationDegrees:round(angularError(current,next)),
    matrixDelta:round(matrixDelta),firstChangedRenderMs:next.wheelFrameMs===null||next.wheelFrameMs===undefined?null:round(next.wheelFrameMs),settledObservationMs:Date.now()-started});
   current=next;
  }
  result.pass=result.outcomes.every(entry=>entry.pixelDrift<=wheelTolerance.pixels&&entry.orientationDegrees<=wheelTolerance.orientationDegrees&&entry.matrixDelta>.0001);
  result.tolerance=wheelTolerance;
  observed.zoom.push(result);
  if(!result.pass)failures.push('Cursor anchor: '+label);
  return result;
 }
 async function isolateCase(names,model='male',motion=true,{recordScreenshot=false,selectionIds,resizeDuring=false}={}){
  const selections=selectionIds??(await select(names[0],model)).elements;
  const scope='document.querySelector(".detail-sheet")';
  if(motion){
   const raw=await frame();
   const target=bounds(model,selections,raw).getCenter(new Vector3());
   const center=project(target,raw);
   if(await available(center,0)){
    const {x,y}=center;
    await drag({x,y},70,35);
    await changed(raw);
   }
  }
  const before=await ready();
  const subject=narrow==='vascular'?model:'foot';
  if(recordScreenshot)await screenshot(subject+'-before-isolate');
  await mouse(button('Isolate structure',scope));
  await check(`!!document.querySelector('.detail-sheet.is-isolated')`);
  const isolated=await changed(before);
  if(recordScreenshot)await screenshot(subject+'-isolated');
  const selectedBounds=bounds(model,selections,isolated),center=selectedBounds.getCenter(new Vector3());
  const projected=projectBounds(selectedBounds,isolated);
  const overlays=await evaluate(`[...document.querySelectorAll(
   '.detail-sheet,.layers-panel,.exploration-panel,.reference-panel,.view-controls,.viewport-identification,.top-actions,.bottom-dock,.atlas-tool-dock,.atlas-workbar'
  )].flatMap(element=>{
   const {x,y,width,height}=element.getBoundingClientRect();
   if(!width||!height||getComputedStyle(element).visibility==='hidden')return [];
   return [{panel:element.className,x,y,width,height}];
  })`);
  const overlapping=overlays.filter(rect=>projected.minX<rect.x+rect.width&&projected.maxX>rect.x&&
   projected.minY<rect.y+rect.height&&projected.maxY>rect.y);
  const principal=project(origin(isolated).addScaledVector(forward(isolated),1),isolated);
  const free=openViewport(isolated.canvas,overlays);
  const projectedBoxCenter={x:(projected.minX+projected.maxX)/2,y:(projected.minY+projected.maxY)/2};
  const fitMetrics=free?{available:free,projectedBoxCenterToFreeCenterPixels:round(coords(projectedBoxCenter,free.center)),
   maximumOccupancy:round(Math.max((projected.maxX-projected.minX)/free.width,(projected.maxY-projected.minY)/free.height))}:null;
  const isolatedIds=visible(model,isolated),restoredOriginal=visible(model,before);
  const targetDistance=center.clone().sub(origin(isolated)).cross(forward(isolated)).length();
  const geometryDelta=maxChange(before.parts.filter((_,i)=>i%4!==3),isolated.parts.filter((_,i)=>i%4!==3));
  const result={names,startingViewDirection:forward(before).toArray(),selectedCount:selections.length,renderedVisibleCount:isolatedIds.length,preIsolationVisibleCount:restoredOriginal.length,
   cameraRotationDegrees:round(angularError(before,isolated)),screenBounds:projected,canvas:isolated.canvas,overlappingPanels:overlapping.map(rect=>rect.panel),
   projectedCenterToPrincipalPixels:round(coords(projected.center,principal)),freeRectangle:fitMetrics,
   centerToForwardRayWorld:round(targetDistance),geometryTranslationDelta:round(geometryDelta),
   insideCanvas:projected.depthValid&&projected.minX>=isolated.canvas.x+5&&projected.maxX<=isolated.canvas.x+isolated.canvas.width-5&&
    projected.minY>=isolated.canvas.y+5&&projected.maxY<=isolated.canvas.y+isolated.canvas.height-5,
   isolatedOnly:isolatedIds.length===selections.length&&isolatedIds.every(id=>selections.includes(id))};
  if(motion&&await available(projected.center,0)){
   const {x,y}=projected.center;
   await drag({x,y},48,24);
   const rotated=await changed(isolated);
   result.orbitAngleDegrees=round(angularError(isolated,rotated));
   result.orbitCenterDriftPixels=round(coords(projected.center,project(center,rotated)));
  }
  if(!samples&&names.length===1&&['heart','brain','vertebral column','left optic nerve','dorsal carpal branch of left radial artery'].includes(names[0])){
   await scenario('isolated zoom '+names[0],async()=>{await zoomCase(names[0],model,selections,await frame());});
  }
  if(!samples&&names.length===1&&names[0]==='left first metatarsal bone'&&await available(projected.center,0)){
   const beforePan=await frame();
   const {x,y}=projected.center;
   await drag({x,y},18,16,8);
   const panned=await changed(beforePan);
   const panPixels=coords(project(center,beforePan),project(center,panned));
   result.pan={pixels:round(panPixels),orientationDegrees:round(angularError(beforePan,panned))};
  }
  if(resizeDuring){
   const originalSize=await evaluate(`({width:innerWidth,height:innerHeight,dpr:devicePixelRatio})`);
   const old=await frame();
   await viewport(1100,770,originalSize.dpr);
   const resized=await changed(old);
   const area=projectBounds(bounds(model,selections,resized),resized);
   result.resizedWhileIsolated={insideCanvas:area.minX>=resized.canvas.x&&area.maxX<=resized.canvas.x+resized.canvas.width&&
    area.minY>=resized.canvas.y&&area.maxY<=resized.canvas.y+resized.canvas.height,viewport:resized.canvas};
   await viewport(originalSize.width,originalSize.height,originalSize.dpr);
   await changed(resized);
  }
  const beforeRestore=await frame();
  await mouse(button('Show surrounding anatomy',scope));
  await check(`document.querySelector('.detail-sheet:not(.is-isolated) .primary-action')?.textContent.includes('Isolate structure')`);
  await check(`(() => {
   const values=window.cameraEvidence.state()?.parts;
   return !!values&&values.filter((value,i)=>i%4===3&&value>.5).length===${restoredOriginal.length};
  })()`);
  const restored=await changed(beforeRestore);
  if(recordScreenshot)await screenshot(subject+'-restored');
  const restoredVisible=visible(model,restored);
  result.restoration={viewMaxDelta:round(maxChange(before.view,restored.view)),
    projectionMaxDelta:round(maxChange(before.projection,restored.projection)),restoredVisibleCount:restoredVisible.length,
    visibilityRestored:restoredOriginal.length===restoredVisible.length&&restoredOriginal.every(id=>restoredVisible.includes(id))};
  result.pass=result.insideCanvas&&(!recordScreenshot||(narrow==='vascular'?result.startingViewDirection[2]<-.5:result.startingViewDirection[2]>.5))&&
   (!resizeDuring||result.resizedWhileIsolated?.insideCanvas)&&!overlapping.length&&result.isolatedOnly&&geometryDelta<=1e-7&&targetDistance<=.002&&
   result.projectedCenterToPrincipalPixels<=1.5&&fitMetrics?.projectedBoxCenterToFreeCenterPixels<=3&&fitMetrics.maximumOccupancy<=.84&&(!result.pan||result.pan.pixels>=5&&result.pan.orientationDegrees<=.1)&&
   result.cameraRotationDegrees<=.5&&(!motion||result.orbitCenterDriftPixels<=1.5)&&
   result.restoration.viewMaxDelta<=.002&&result.restoration.projectionMaxDelta<=.002&&result.restoration.visibilityRestored;
  observed.isolation.push(result);
  if(!result.pass)failures.push('Isolation or restoration: '+names.join(' + '));
  await mouse(locator('.detail-sheet [data-slot="sheet-close"]'));
  await check(`!document.querySelector('.detail-sheet')`);
  return result;
 }
 async function scenario(name,action){
  if(narrow&&name!==narrow&&!name.startsWith('isolated zoom '))return;
  console.error('Camera test:',name);
  try{await action();}
  catch(error){
   failures.push(name+': '+error.message);
   const diagnostic=await evaluate(`(() => {
    const state=window.cameraEvidence?.state();
    return {loading:document.querySelector('.loading')?.innerText,now:performance.now(),
     lastDrawAt:state?.lastDrawAt,matrixTime:state?.matrixTime,draws:state?.draws,
     settings:document.querySelector('.phase2-sheet')?.innerText.slice(0,150),lost:document.querySelector('.scene canvas')?.getContext('webgl2')?.isContextLost()};
   })()`).catch(()=>null);
   observed.regressions.push({name,error:error.message,diagnostic});
   if(await evaluate(`!!document.querySelector('.search-panel,[role="dialog"],dialog[open]')`)){
    await evaluate(`document.querySelector('[aria-label="Close search"]')?.click()`);
    await keys('Escape','Escape',27);
    await evaluate(`document.querySelector('.detail-sheet [data-slot="sheet-close"]')?.click()`);
   }
   if(await evaluate(`!!document.querySelector('.atlas-comparison')`))
    await evaluate(`(${button('Close compare')})?.click()`);
  }
 }
 await mkdir(evidence,{recursive:true});
 await send('Page.enable');
 await send('Runtime.enable');
 await send('Network.enable');
 await viewport(1440,900);
 await send('Page.addScriptToEvaluateOnNewDocument',{source:matrixProbe});
 await send('Page.navigate',{url:url.href});
 const initial=await ready();
 const idle=await evaluate(`new Promise(resolve=>{
  const initial=window.cameraEvidence.state().draws,start=performance.now();
  function tick(){
   if(performance.now()-start>=240)resolve(window.cameraEvidence.state().draws-initial);
   else requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
 })`);
 observed.regressions.push({name:'idle render on demand',intervalMs:240,draws:idle});
 if(idle!==0)failures.push('Stationary viewer continued drawing.');
 observed.renderer=await evaluate(`(() => {const gl=document.querySelector('.scene canvas').getContext('webgl2');const x=gl?.getExtension('WEBGL_debug_renderer_info');return x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):gl?.getParameter(gl.RENDERER);})()`);
 observed.initial=pose(initial);
 for(const name of samples?['left third metacarpal bone']:['frontal bone','left third metacarpal bone','right third metacarpal bone','left first metatarsal bone','right first metatarsal bone']){
  await scenario(name,async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   await cameraButton('front view');
   const current=await ready();
   await zoomCase(name,'male',findConcept(name).elements,current);
  });
 }
 await cameraButton('Reset view and layers');
 await ready();
 if(narrow==='vascular')await scenario('vascular',async()=>{
  await cameraButton('front view');
  await isolateCase(['Head and neck vessels'],'male',false,{recordScreenshot:true});
  await isolateCase(['Left external carotid artery'],'male',false);
  const model=locator('[aria-label="Anatomical model"]');
  await evaluate(`(${model}).focus()`);
  await keys('End','End',35);
  await check(`window.cameraEvidence.state(0)?.parts.length===4096`,80);
  await cameraButton('front view');
  await isolateCase(['Reference blood vessels'],'female',false,{recordScreenshot:true});
 });
 await scenario('posterior foot',async()=>{
  await cameraButton('back view');
  await ready();
  await isolateCase(['left first metatarsal bone'],'male',true,{recordScreenshot:true});
 });
 if(!samples){
  for(const name of ['left femur','left third metacarpal bone','middle phalanx of left index finger','skull','heart','left kidney','left lung','brain','vertebral column','left optic nerve','dorsal carpal branch of left radial artery','abductor digiti minimi of left hand','skeletal system']){
   await scenario('isolate '+name,async()=>{await isolateCase([name]);});
  }
  await scenario('multi-selection',async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   await cameraButton('front view');
   const names=['left femur','right femur'],selectionIds=[];
   for(const [index,name] of names.entries()){
    const sample=await anchor(await ready(),'male',findConcept(name).elements,0);
    assert.ok(sample,'No visible femur surface for Shift selection.');
    for(const type of ['mousePressed','mouseReleased'])
     await send('Input.dispatchMouseEvent',{type,...sample.point,button:'left',clickCount:1,modifiers:index?8:0});
    await check(`document.querySelector('.detail-sheet .structure-title')?.textContent===${JSON.stringify(sample.found.name)}`);
    selectionIds.push(sample.found.id);
   }
   await isolateCase(names,'male',true,{selectionIds});
  });
  await scenario('orthographic zoom',async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   await cameraButton('front view');
   await setProjection(true);
   const idleDraws=await evaluate(`new Promise(resolve=>{
    const start=performance.now(),draws=window.cameraEvidence.state().draws;
    function sample(){
     if(performance.now()-start>=240)resolve(window.cameraEvidence.state().draws-draws);
     else requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
   })`);
   observed.regressions.push({name:'orthographic idle render on demand',intervalMs:240,draws:idleDraws});
   assert.equal(idleDraws,0,'Stationary orthographic view kept rendering.');
   await zoomCase('orthographic left hand','male',findConcept('left third metacarpal bone').elements,await ready());
   await isolateCase(['left first metatarsal bone']);
   await setProjection(false);
  });
  await scenario('background plane',async()=>{
   await cameraButton('Reset view and layers');
   const current=await ready(),{x,y,width,height}=current.canvas;
   const point={x:Math.round(x+width*.42),y:Math.round(y+height*.24)};
   assert.ok(await available(point,0)&&!hit(point,current,'male'),'Background test pixel is occluded.');
   const camPos=origin(current),look=forward(current);
   const defaultTarget=new Vector3(0,.68,0);
   const expectedDepth=defaultTarget.sub(camPos).dot(look);
   const near=unproject({...point,z:-1},current),dir=unproject({...point,z:1},current).sub(near).normalize();
   const world=near.clone().addScaledVector(dir,(expectedDepth-near.clone().sub(camPos).dot(look))/dir.dot(look));
   await zoomAt('background target plane',current,point,world);
  });
  await scenario('resized panels and DPR',async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   const originalWidth=await evaluate(`document.querySelector('.layers-panel').getBoundingClientRect().width`);
   await mouse(button('Settings'));
   await mouse(button('Workspace','document.querySelector(".atlas-settings")'));
   const sliders=['Navigation panel width','Information panel width'];
   for(const name of sliders){
    const target=`Array.from(document.querySelectorAll('.atlas-settings label')).find(e=>e.textContent.includes(${JSON.stringify(name)}))?.querySelector('input')`;
    await evaluate(`(${target})?.focus()`);
    await keys('End','End',35);
    await check(`(${target})?.value===(${target})?.max`);
   }
   await keys('Escape','Escape',27);
   await check(`!document.querySelector('.atlas-settings')`);
   const actualWidth=await evaluate(`document.querySelector('.layers-panel').getBoundingClientRect().width`);
   assert.ok(actualWidth>originalWidth+15,'Navigation panel did not resize.');
   await viewport(1220,860,2);
   await ready();
   await cameraButton('front view');
   await zoomCase('resized panels at DPR 2','male',findConcept('frontal bone').elements,await ready());
   assert.equal(await evaluate('devicePixelRatio'),2);
   await isolateCase(['left first metatarsal bone'],'male',true,{resizeDuring:true});
   await viewport(1440,900);
   observed.regressions.push({name:'resized panels and DPR',beforeWidth:originalWidth,afterWidth:actualWidth,devicePixelRatio:2});
  });
  await scenario('compare',async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   await mouse(button('Compare'));
   await check(`document.querySelectorAll('.scene canvas').length===2&&!document.querySelector('.comparison-controls [role="status"]')`,80);
   const primary=await frame(0),reference=await frame(1);
   const femur=findConcept('Left femur','female');
   const test=await zoomCase('reference viewport','female',femur.elements,reference,1);
   const unchanged=await frame(0);
   assert.ok(maxChange(primary.view,unchanged.view)<=.0001&&maxChange(primary.projection,unchanged.projection)<=.0001,
    'Independent reference zoom changed the primary camera.');
   const target=await anchor(await frame(1),'female',femur.elements,1);
   assert.ok(target,'Reference selection is not reachable.');
   for(const type of ['mousePressed','mouseReleased'])await send('Input.dispatchMouseEvent',{type,...target.point,button:'left',clickCount:1});
   await check(`!!(${button('Isolate','document.querySelector(".comparison-controls")')})`);
   const before=await frame(1);
   await mouse(button('Isolate','document.querySelector(".comparison-controls")'));
   const isolated=await changed(before,1);
   const selected=visible('female',isolated);
   assert.deepEqual(selected,[target.found.id],'Reference isolate changed the wrong geometry.');
   const projected=projectBounds(bounds('female',selected,isolated),isolated);
   assert.ok(projected.minX>=isolated.canvas.x&&projected.maxX<=isolated.canvas.x+isolated.canvas.width&&
    projected.minY>=isolated.canvas.y&&projected.maxY<=isolated.canvas.y+isolated.canvas.height,'Reference isolate is clipped offscreen.');
   await mouse(button('Show context','document.querySelector(".comparison-controls")'));
   const restored=await changed(isolated,1);
   const restoreDelta=maxChange(before.view,restored.view);
   if(restoreDelta>.002)failures.push('Reference isolation did not restore prior camera');
   const linked=`Array.from(document.querySelectorAll('.comparison-controls label')).find(e=>e.textContent.includes('Follow main camera')).querySelector('input')`;
   await mouse(linked);
   const linkedStart=await frame(1);
   const mainStart=await frame(0);
   const center={x:mainStart.canvas.x+mainStart.canvas.width*.5,y:mainStart.canvas.y+mainStart.canvas.height*.32};
   await drag(center,42,26);
   const mainFinish=await changed(mainStart,0);
   const linkedFinish=await changed(linkedStart,1);
   const linkedDelta=maxChange(mainFinish.view,linkedFinish.view);
   assert.ok(linkedDelta<=.002,'Linked comparison camera diverged from the main camera.');
   await mouse(linked);
   const independentAgain=await changed(linkedFinish,1);
   const unlinkDelta=maxChange(independentAgain.view,restored.view);
   assert.ok(unlinkDelta<=.002,'Unlinking lost the independent reference camera.');
   await mouse(button('Close compare'));
   await check(`document.querySelectorAll('.scene canvas').length===1`);
   observed.regressions.push({name:'compare',independent:true,anchorPassed:test.pass,restoreViewMaxDelta:round(restoreDelta),linkedViewMaxDelta:round(linkedDelta),unlinkViewMaxDelta:round(unlinkDelta)});
  });
  await scenario('touch pinch',async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   await cameraButton('front view');
   const previous=await ready();
   const surface=await anchor(previous,'male',findConcept('left third metacarpal bone').elements,0);
   assert.ok(surface,'Touch midpoint has no visible hand surface.');
   await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
   try{
    const {x,y}=surface.point;
    assert.ok(await available({x:x-45,y},0)&&await available({x:x+45,y},0),'A touch contact would be over a viewer control.');
    const contacts=radius=>[{x:x-radius,y,id:1},{x:x+radius,y,id:2}];
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:contacts(22)});
    for(const radius of [27,34,43])
     await send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:contacts(radius)});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    const after=await changed(previous);
    const drift=coords(project(surface.found.point,previous),project(surface.found.point,after));
    observed.regressions.push({name:'touch pinch',midpoint:surface.point,mesh:surface.found.name,
     driftPixels:round(drift),orientationDegrees:round(angularError(previous,after))});
    assert.ok(drift<=2&&angularError(previous,after)<=.05,'Touch midpoint lost its anatomy anchor.');
   }finally{await send('Emulation.setTouchEmulationEnabled',{enabled:false});}
  });
  await scenario('camera actions and panel scroll',async()=>{
   await viewport(1280,720);
   await cameraButton('Reset view and layers');
   const original=await ready();
   const scroll=await evaluate(`(() => {
    const panel=document.querySelector('.layers-panel .system-list'),r=panel.getBoundingClientRect();
    return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};
   })()`);
   await send('Input.dispatchMouseEvent',{type:'mouseWheel',...scroll,deltaX:0,deltaY:130});
   await check(`document.querySelector('.layers-panel .system-list').scrollTop>0`);
   const unchanged=await frame();
   assert.ok(maxChange(original.view,unchanged.view)<=.0001&&maxChange(original.projection,unchanged.projection)<=.0001,
    'Scrolling over the systems panel moved the viewer camera.');
   await mouse(button('Viewer tools'));
   const controls='document.querySelector(".phase2-controls")';
   await check(`(${button('Focus selection',controls)})?.disabled`);
   const fit=button('Fit visible anatomy',controls);
   await mouse(fit);
   await changed(unchanged);
   await mouse(locator('.phase2-sheet [data-slot="sheet-close"]'));
   await check(`!document.querySelector('.phase2-sheet')`);
   const fitted=await frame();
   assert.deepEqual(visible('male',fitted),visible('male',original),'Fit visible changed the visible structures.');
   assert.ok(maxChange(fitted.view,original.view)>.01,'Fit visible did not change the starting view.');
   await mouse(button('Viewer tools'));
   await mouse(button('Reset camera',controls));
   await changed(fitted);
   await mouse(locator('.phase2-sheet [data-slot="sheet-close"]'));
   await check(`!document.querySelector('.phase2-sheet')`);
   const restored=await frame();
   assert.ok(maxChange(original.view,restored.view)<=.002,'Reset camera did not return to the preset pose.');
   await viewport(1440,900);
   observed.regressions.push({name:'camera actions and panel scroll',fitVisible:true,resetCamera:true,panelScrollDetached:true,noSelectionFocusDisabled:true});
  });
  await scenario('model switch',async()=>{
   await cameraButton('Reset view and layers');
   await ready();
   const model=locator('[aria-label="Anatomical model"]');
   await evaluate(`(${model}).focus()`);
   await keys('End','End',35);
   await check(`(${model}).value==='female'`);
   await check(`window.cameraEvidence.state(0)?.parts.length===4096`,80);
   const female=await ready();
   assert.ok(visible('female',female).length>0,'Female model showed no geometry.');
   await isolateCase(['Left femur'],'female');
   for(const vessel of ['Superior rectal vein','Inferior mesenteric vein','Left anterior descending artery (anterior interventricular branch of left coronary artery)','left pulmonary artery']){
    await isolateCase([vessel],'female');
   }
   await evaluate(`(${model}).focus()`);
   await keys('Home','Home',36);
   await check(`(${model}).value==='male'`);
   await check(`window.cameraEvidence.state(0)?.parts.length===16384`,80);
   const male=await ready();
   assert.equal(visible('male',male).length,269,'Switching model left stale selection or visibility.');
   observed.regressions.push({name:'model switch',roundTrip:true});
  });
  await scenario('fullscreen',async()=>{
   const initial=await ready();
   await mouse(button('Open workspace'));
   await mouse(button('Start presentation mode'));
   await mouse(button('Toggle full screen'));
   await check(`!!document.fullscreenElement`);
   const full=await ready(initial);
   await zoomCase('fullscreen hand','male',findConcept('left third metacarpal bone').elements,full);
   await mouse(button('Toggle full screen'));
   await check(`!document.fullscreenElement`);
   const presented=await ready();
   await mouse(button('Exit presentation','document.querySelector(".presentation-actions")'));
   // The DOM updates before ResizeObserver submits the resized GPU frame.
   const windowed=await ready(presented);
   assert.deepEqual(windowed.canvas,initial.canvas,'Windowed canvas dimensions did not recover.');
   const target=await anchor(windowed,'male',findConcept('left third metacarpal bone').elements,0);
   assert.ok(target,'The hand could not be targeted after restoring the window.');
   await zoomAt('hand after returning from fullscreen',windowed,target.point,target.found.point,0,target.found.name);
  });

 }
 observed.exceptions=client.exceptions;
 observed.failures=failures;
 await writeFile(join(evidence,output+'.json'),JSON.stringify(observed,null,2)+'\n');
 console.log(JSON.stringify({renderer:observed.renderer,zoom:observed.zoom.length,isolation:observed.isolation.length,failures}));
 if(!baseline&&(failures.length||client.exceptions.length))process.exitCode=1;
}finally{
 client?.close();
 chrome.kill();
 await delay(300);
 await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:200});
}
