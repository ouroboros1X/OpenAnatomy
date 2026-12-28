import * as T from 'three';
import type {Atlas,Part,View} from './anatomy';
import type {ResolvedClinicalModule} from './clinical-modules';
import {fitCameraBounds} from './camera-math';
import {sectionEquations} from './scene-options';
import {streamGeometry} from './geometry-stream';
import {surfaceTissue,clinicalColorForPart,computeVertexCavity,TISSUE_SRGB} from './tissue-material';

const thumbCache=new Map<string,string>();

function partVertexColors(part:Part,cavity:Float32Array,colorCoded?:boolean):Float32Array {
 const out=new Float32Array(part.vertexCount*3);
 const c=new T.Color(colorCoded?clinicalColorForPart(part):TISSUE_SRGB[surfaceTissue(part)]);
 const rgb:[number,number,number]=[c.r,c.g,c.b];
 for(let i=0;i<part.vertexCount;i++){
  const ao=.38+.74*cavity[i];
  out[i*3]=Math.min(1,rgb[0]*ao);
  out[i*3+1]=Math.min(1,rgb[1]*ao);
  out[i*3+2]=Math.min(1,rgb[2]*ao);
 }
 return out;
}

function viewDirection(view:View):T.Vector3 {
 switch(view){
  case 'front': return new T.Vector3(0,.02,1).normalize();
  case 'back': return new T.Vector3(0,.02,-1).normalize();
  case 'side': return new T.Vector3(1,.02,0).normalize();
  case 'superior': return new T.Vector3(0,1,.005).normalize();
  default: return new T.Vector3(.35,.06,1).normalize();
 }
}

export function renderModuleThumbnails(
 atlasKey:string,
 atlas:Atlas,
 modules:ResolvedClinicalModule[],
 onThumbnail:(moduleId:string,url:string)=>void,
):()=>void {
 const pending=new Map<string,ResolvedClinicalModule>();
 for(const m of modules){
  const cached=thumbCache.get(atlasKey+':'+m.id);
  if(cached)onThumbnail(m.id,cached);
  else pending.set(m.id,m);
 }
 if(!pending.size)return()=>{};

 let renderer:T.WebGLRenderer;
 try{
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'low-power'});
 }catch{
  return()=>{};
 }
 const width=420,height=315;
 renderer.setSize(width,height,false);
 // Read a completed GPU frame before disposing the per-module geometry.
 const pixels=new Uint8Array(width*height*4);
 const preview=document.createElement('canvas');
 preview.width=width;preview.height=height;
 const context=preview.getContext('2d');
 if(!context){renderer.dispose();return()=>{};}
 const frame=context.createImageData(width,height);
 renderer.setClearColor('#112a35');
 renderer.outputColorSpace=T.SRGBColorSpace;
 renderer.toneMapping=T.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.18;
 renderer.localClippingEnabled=true;

 const scene=new T.Scene();
 scene.add(new T.HemisphereLight(0xf6f9ff,0x2c3442,.85));
 const key=new T.DirectionalLight(0xfffaf2,2.6);key.position.set(-2,4,3);scene.add(key);
 const rim=new T.DirectionalLight(0xd9e8ff,2.1);rim.position.set(2.2,2,-3);scene.add(rim);
 const camera=new T.PerspectiveCamera(34,240/180,.001,100);

 const partMap=new Map<string,Part>(atlas.parts.map(p=>[p.id,p]));
 const moduleChunks=new Map<string,number[]>();
 const chunkPriority:number[]=[];
 const chunkSeen=new Set<number>();
 for(const m of pending.values()){
  const req=new Set<number>();
  for(const id of m.partIds){
   const part=partMap.get(id);
   if(part){
    req.add(part.chunk);
    if(!chunkSeen.has(part.chunk)){chunkSeen.add(part.chunk);chunkPriority.push(part.chunk);}
   }
  }
  moduleChunks.set(m.id,[...req]);
 }

 const buffers=new Map<number,ArrayBuffer>();
 let closed=false,timer:number|null=null;
 const baseMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.06,roughness:.44,side:T.DoubleSide});
 const clippedMat=new T.MeshStandardMaterial({vertexColors:true,metalness:.06,roughness:.44,side:T.DoubleSide});

 function renderModule(mod:ResolvedClinicalModule){
  const group=new T.Group();
  const planes=mod.clips?.length?sectionEquations(mod.clips).map(([x,y,z,w])=>new T.Plane(new T.Vector3(x,y,z),w)):[];
  clippedMat.clippingPlanes=planes;
  const mat=planes.length?clippedMat:baseMat;
  const geos:T.BufferGeometry[]=[];
  for(const pid of mod.partIds){
   const p=partMap.get(pid),buf=p?buffers.get(p.chunk):undefined;
   if(!p||!buf)continue;
   const pos=new Float32Array(buf,p.positions,p.vertexCount*3);
   const norm=new Int16Array(buf,p.normals,p.vertexCount*3);
   const idx=new Uint32Array(buf,p.indices,p.indexCount);
   const cav=computeVertexCavity(pos,norm,idx,p.vertexCount);
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.BufferAttribute(pos,3));
   g.setAttribute('normal',new T.BufferAttribute(norm,3,true));
   g.setIndex(new T.BufferAttribute(idx,1));
   g.setAttribute('color',new T.BufferAttribute(partVertexColors(p,cav,mod.colorCoded),3));
   geos.push(g);
   group.add(new T.Mesh(g,mat));
  }
  if(!geos.length)return;
  scene.add(group);
  const box=new T.Box3(new T.Vector3(...mod.bounds[0]),new T.Vector3(...mod.bounds[1]));
  const center=box.getCenter(new T.Vector3());
  const dir=viewDirection(mod.view);
  camera.position.copy(center).addScaledVector(dir,2);
  camera.lookAt(center);
  camera.updateMatrixWorld();
  const fit=fitCameraBounds(camera,box,{width:240,height:180},.86);
  if(fit){camera.position.copy(fit.position);camera.lookAt(fit.target);camera.updateMatrixWorld();}
  renderer.render(scene,camera);
  try{
   const gl=renderer.getContext();
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const stride=width*4;
   for(let row=0;row<height;row++){
    frame.data.set(pixels.subarray(row*stride,(row+1)*stride),(height-row-1)*stride);
   }
   context!.putImageData(frame,0,0);
   const url=preview.toDataURL('image/webp',.9);
   thumbCache.set(atlasKey+':'+mod.id,url);
   onThumbnail(mod.id,url);
  }catch{/* software headless canvas might disallow export */}
  scene.remove(group);
  for(const g of geos)g.dispose();
 }

 function tryRenderBatch(){
  timer=null;
  if(closed)return;
  const started=performance.now();
  for(const [id,mod] of pending){
   const needed=moduleChunks.get(id)??[];
   if(!needed.every(ci=>buffers.has(ci)))continue;
   pending.delete(id);
   renderModule(mod);
   if(performance.now()-started>24&&pending.size){timer=window.setTimeout(tryRenderBatch,8);return;}
  }
  if(!pending.size)finish();
 }

 function finish(){
  if(closed)return;
  closed=true;
  if(timer!==null)clearTimeout(timer);
  stream.close();
  baseMat.dispose();clippedMat.dispose();
  renderer.dispose();
 }

 const stream=streamGeometry(atlas.chunks,(ci,buf)=>{
  buffers.set(ci,buf);
  if(timer===null&&pending.size)timer=window.setTimeout(tryRenderBatch,0);
  return()=>{buffers.delete(ci);};
 },()=>{});
 stream.update(chunkPriority);

 return()=>{
  if(timer!==null)clearTimeout(timer);
  if(!closed){closed=true;stream.close();baseMat.dispose();clippedMat.dispose();renderer.dispose();}
 };
}
