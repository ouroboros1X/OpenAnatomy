import {useEffect,useRef,useState} from 'react';
import {publishCamera,subscribeCamera} from './camera-channel';
import * as T from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {createExplosionLayout} from './explosion-layout';
import {chunkPriorities,partVisibility} from './asset-demand';
import {streamGeometry} from './geometry-stream';
import {pixelRatio,sectionEquations,clipNormal} from './scene-options';
import {PointerTap} from './pointer-tap';
import {fitCameraBounds,pointerNdc,zoomAnchorOnTargetPlane,zoomAtAnchor} from './camera-math';
import {clearFramingViewport,framingPanels} from './camera-viewport';
import {SYSTEMS,type Atlas,type SceneState,type CameraBookmark,type Vector3} from './anatomy';
import {surfaceTissue,clinicalColorForPart,computeVertexCavity,formatClinicalLength,TISSUE_SRGB} from './tissue-material';
import type {Annotation,Measurement} from './workspace-data';
import {measurementValue} from './workspace-data';
import {imageFromViewport,type ImageRequest} from './image-export';
interface Tools {
 annotations?:Annotation[];measurements?:Measurement[];previewPoints?:Vector3[];onPoint?:(point:Vector3)=>void;
 exportRequest?:ImageRequest; orientation?:boolean;
 stage?:string;lights?:readonly [number,number,number];reducedMotion?:boolean;
 linkedCamera?:{current:CameraBookmark|null}; onContext?:(id:string,x:number,y:number)=>void;
}
interface Props {atlas:Atlas;state:SceneState;onSelect:(id:string,add?:boolean)=>void;onProgress:(n:number)=>void;onError:(s:string)=>void;cameraBookmark:{current:CameraBookmark|null};retry:number;tools?:Tools}
export default function AnatomyScene({atlas,state,onSelect,onProgress,onError,cameraBookmark,retry,tools}:Props){
 const host=useRef<HTMLDivElement>(null),latest=useRef(state),select=useRef(onSelect),retryRef=useRef(retry),liveTools=useRef(tools);
 const invalidation=useRef<(() => void)|null>(null);
 const rendererUnavailable=useRef(false),previousRetry=useRef(retry);
 const [rendererGeneration,setRendererGeneration]=useState(0);
 latest.current=state;select.current=onSelect;retryRef.current=retry;liveTools.current=tools;
 const linkedCamera=tools?.linkedCamera;
 useEffect(()=>{
  const requested=previousRetry.current!==retry;
  previousRetry.current=retry;
  if(requested&&rendererUnavailable.current)setRendererGeneration(value=>value+1);
  else invalidation.current?.();
 },[state,tools,retry]);
 useEffect(()=>linkedCamera?subscribeCamera(linkedCamera,()=>invalidation.current?.()):undefined,[linkedCamera]);
 useEffect(()=>{
  const el=host.current!;
  let disposed=false,contextUnavailable=false,dirty=true;
  let frame: number|null = null, lastFrameTime: number|undefined;
  let layoutKey='',amount=0;
  function schedule() {
   if (!disposed && !contextUnavailable && !document.hidden && frame===null) {
    frame=requestAnimationFrame(animate);
   }
  }
  function invalidate() {
   dirty=true;
   schedule();
  }
  let lastState:SceneState|null=null;
  let renderer:T.WebGLRenderer;
  rendererUnavailable.current=false;
  try{
   renderer=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'high-performance'});
  }catch{
   rendererUnavailable.current=true;
   onError('This browser could not start the 3D viewer. Enable WebGL and retry.');
   return;
  }
  if(rendererGeneration>0){onProgress(0);onError('');}
  renderer.setPixelRatio(Math.min(devicePixelRatio,innerWidth<768?1.5:2));renderer.setClearColor('#070a10');renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;el.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label','Interactive human anatomy. Drag to orbit, pinch or scroll to zoom, and tap a structure to inspect it.');
  const scene=new T.Scene(), perspective=new T.PerspectiveCamera(34,1,.001,100);
  const orthographic=new T.OrthographicCamera(-1,1,1,-1,.001,100);
  let camera:T.PerspectiveCamera|T.OrthographicCamera=perspective, aspect=1, adaptive=1.5;
  const controls=new OrbitControls(camera,renderer.domElement);
  const surface=renderer.domElement;
  const halfFov=Math.tan(T.MathUtils.degToRad(perspective.fov/2));
  const orthoHalfHeight=(distance:number)=>Math.max(.001,distance*halfFov);
  let frameOffset:[number,number]=[0,0];
  function projection() {
   perspective.aspect=aspect;
   const height=orthoHalfHeight(controls.target.distanceTo(camera.position));
   orthographic.left=-height*aspect;orthographic.right=height*aspect;
   orthographic.top=height;orthographic.bottom=-height;
   const {width,height:canvasHeight}=surface.getBoundingClientRect();
   if(width&&canvasHeight&&(frameOffset[0]||frameOffset[1])){
    camera.setViewOffset(width,canvasHeight,width*frameOffset[0],canvasHeight*frameOffset[1],width,canvasHeight);
   }else camera.clearViewOffset();
   camera.updateMatrixWorld();
  }
  camera.position.set(1.4,1.05,3.6);controls.target.set(0,.85,0);
  controls.enableDamping=true;controls.dampingFactor=.085;controls.minDistance=.008;controls.maxDistance=40;
  controls.minZoom=.05;controls.maxZoom=95;controls.maxPolarAngle=Math.PI/2;
  controls.touches.TWO=null;
  const inputPosition=new T.Vector3(),inputTarget=new T.Vector3(),inputRotation=new T.Quaternion();
  let inputZoom=NaN;
  controls.addEventListener('change',()=>{
   // r159 emits change on every orthographic update, even when the pose is stationary.
   if(inputZoom===camera.zoom&&inputPosition.distanceToSquared(camera.position)<1e-14&&
      inputTarget.distanceToSquared(controls.target)<1e-14&&Math.abs(inputRotation.dot(camera.quaternion))>1-1e-12)return;
   inputZoom=camera.zoom;
   inputPosition.copy(camera.position);inputTarget.copy(controls.target);inputRotation.copy(camera.quaternion);
   invalidate();
  });
  const pmrem=new T.PMREMGenerator(renderer),room=new RoomEnvironment(),env=pmrem.fromScene(room,.04);scene.environment=env.texture;room.dispose();pmrem.dispose();
  const ambient=new T.HemisphereLight(0xf6f9ff,0x3a4354,.74);scene.add(ambient);
  const key=new T.DirectionalLight(0xfffaf2,2.75);key.position.set(-2.2,4.2,3.1);scene.add(key);
  const rim=new T.DirectionalLight(0xd9e8ff,2.25);rim.position.set(2.4,2.1,-3.2);scene.add(rim);
  const shadowSize=64,shadowBytes=new Uint8Array(shadowSize*shadowSize*4);
  for(let y=0;y<shadowSize;y++)for(let x=0;x<shadowSize;x++){
   const dx=(x+.5)/shadowSize*2-1,dy=(y+.5)/shadowSize*2-1,r=Math.hypot(dx,dy);
   const a=Math.max(0,1-r);
   const i=(y*shadowSize+x)*4;
   shadowBytes[i]=shadowBytes[i+1]=shadowBytes[i+2]=0;
   shadowBytes[i+3]=Math.round(a*a*52);
  }
  const shadowTex=new T.DataTexture(shadowBytes,shadowSize,shadowSize,T.RGBAFormat);shadowTex.needsUpdate=true;
  const ground=new T.Mesh(new T.CircleGeometry(1.6,64),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));ground.rotation.x=-Math.PI/2;ground.position.y=-.029;scene.add(ground);
  const platform=new T.Mesh(new T.CylinderGeometry(.68,.7,.028,100),new T.MeshStandardMaterial({color:0xeeeeec,metalness:.12,roughness:.67}));platform.position.y=-.016;scene.add(platform);
  const ring=new T.Mesh(new T.RingGeometry(.63,.632,128),new T.MeshBasicMaterial({color:0x8c969f,transparent:true,opacity:.4,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.001;scene.add(ring);
  const innerRing=new T.Mesh(new T.RingGeometry(.55,.551,128),new T.MeshBasicMaterial({color:0xa4aeb8,transparent:true,opacity:.16,side:T.DoubleSide}));innerRing.rotation.x=-Math.PI/2;innerRing.position.y=.001;scene.add(innerRing);
  const width=T.MathUtils.ceilPowerOfTwo(atlas.parts.length),data=new Float32Array(width*4),partTexture=new T.DataTexture(data,width,1,T.RGBAFormat,T.FloatType);partTexture.needsUpdate=true;
  const selectedData=new Uint8Array(width*4),selectionTexture=new T.DataTexture(selectedData,width,1);selectionTexture.needsUpdate=true;
  const materials:T.MeshStandardMaterial[]=[],pickers:(T.Mesh|undefined)[]=[],centers=atlas.parts.map(p=>new T.Vector3().fromArray(p.bounds[0]).add(new T.Vector3().fromArray(p.bounds[1])).multiplyScalar(.5));
  const offsets:T.Vector3[]=[],bounds=atlas.parts.map(p=>new T.Box3(new T.Vector3().fromArray(p.bounds[0]),new T.Vector3().fromArray(p.bounds[1])));
  let packingWidth=1,packingHeight=1;
  const markerPositions=new Float32Array(atlas.parts.length*3),markerGeometry=new T.BufferGeometry();markerGeometry.setAttribute('position',new T.BufferAttribute(markerPositions,3));
  const markerMaterial=new T.PointsMaterial({color:0x64748b,size:5,sizeAttenuation:false,transparent:true,opacity:.72,depthTest:false});
  markerMaterial.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;');};
  const markers=new T.Points(markerGeometry,markerMaterial);markers.frustumCulled=false;markers.renderOrder=10;markers.visible=false;scene.add(markers);
  const hover=document.createElement('div');hover.className='part-hover';hover.setAttribute('role','tooltip');hover.hidden=true;el.appendChild(hover);
  type Target={index:number;x:number;y:number;left:number;right:number;top:number;bottom:number};let targets:Target[]=[];
  const projected=new T.Vector3();
  const findTarget=(x:number,y:number,radius:number)=>{
   let best=-1,score=Infinity;
   for(const t of targets){const dx=Math.max(t.left-x,0,x-t.right),dy=Math.max(t.top-y,0,y-t.bottom),distance=Math.hypot(dx,dy);if(distance>radius)continue;const candidate=distance+Math.hypot(t.x-x,t.y-y)*.025;if(candidate<score){score=candidate;best=t.index;}}
   return best;
  };
  const batches=new Map<number,{mesh:T.Mesh;blend:T.Mesh;indices:number[]}>();
  const pickMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
  const shaderPlanes = Array.from({length:8},()=>new T.Vector4(0,0,0,1));
  const tint = {value:new T.Color('#69d4c1')}, ghost = {value:0};
  const opacityData=new Uint8Array(width*4),opacityTexture=new T.DataTexture(opacityData,width,1);opacityTexture.needsUpdate=true;
  const guides=new T.Group();scene.add(guides);
  const svgNamespace='http://www.w3.org/2000/svg';
  const rulerLayer=document.createElementNS(svgNamespace,'svg');
  rulerLayer.classList.add('atlas-rulers');rulerLayer.setAttribute('aria-hidden','true');
  el.appendChild(rulerLayer);
  const rulers=new Map<string,SVGLineElement>();
  const overrideColor=new T.Color();
  const labelLayer = document.createElement('div');
  labelLayer.className='structure-labels';
  labelLayer.setAttribute('aria-hidden','true');
  el.appendChild(labelLayer);
  let hoverIndex=-1;
  const partTissues=atlas.parts.map(p=>surfaceTissue(p));
  const partSeeds=atlas.parts.map(p=>{
   let h=2166136261;
   for(let i=0;i<p.id.length;i++){h^=p.id.charCodeAt(i);h=Math.imul(h,16777619);}
   return (h>>>0)%256;
  });
  const partColorMap=atlas.parts.map(p=>clinicalColorForPart(p));
  const linearTissuePalette=TISSUE_SRGB.map(hex=>{const c=new T.Color(hex);return new T.Vector3(c.r,c.g,c.b);});
  const materialFor=(system:string,blend:boolean)=>{
   const m=new T.MeshStandardMaterial({color:SYSTEMS.find(s=>s.id===system)?.color??'#aebbb8',metalness:.06,roughness:.50,side:T.DoubleSide,transparent:blend,depthWrite:!blend});
   m.onBeforeCompile=shader=>{
    shader.uniforms.partState={value:partTexture};shader.uniforms.selectionState={value:selectionTexture};shader.uniforms.stateWidth={value:width};shader.uniforms.atlasPlanes={value:shaderPlanes};shader.uniforms.atlasTint=tint;shader.uniforms.atlasGhost=ghost;shader.uniforms.partOpacity={value:opacityTexture};shader.uniforms.passBlend={value:blend?1:0};shader.uniforms.haTissueLinear={value:linearTissuePalette};
    shader.vertexShader='attribute float partIndex; attribute float partCavity; uniform sampler2D partState; uniform sampler2D selectionState; uniform sampler2D partOpacity; varying float pieceOpacity; uniform float stateWidth; varying float partVisible; varying vec4 partStyle; varying vec3 anatomyPosition; varying float vCavity; varying float vTissue; varying float vTissueSeed;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5); vec4 state = texture2D(partState, stateUv); transformed += state.xyz; anatomyPosition = (modelMatrix * vec4(transformed,1.0)).xyz; partVisible = state.w; partStyle = texture2D(selectionState, stateUv); vec4 opSample = texture2D(partOpacity, stateUv); pieceOpacity = opSample.r; vTissue = floor(opSample.g * 255.0 + 0.5); vTissueSeed = opSample.b; vCavity = partCavity;');
    shader.fragmentShader='uniform vec4 atlasPlanes[8]; uniform vec3 haTissueLinear[19]; uniform float passBlend; varying float pieceOpacity; uniform vec3 atlasTint; uniform float atlasGhost; varying float partVisible; varying vec4 partStyle; varying vec3 anatomyPosition; varying float vCavity; varying float vTissue; varying float vTissueSeed;\nfloat haHash3(vec3 p){p=fract(p*0.3183099+0.1);p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}\nfloat haNoise3(vec3 p){vec3 i=floor(p);vec3 f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(mix(haHash3(i),haHash3(i+vec3(1,0,0)),f.x),mix(haHash3(i+vec3(0,1,0)),haHash3(i+vec3(1,1,0)),f.x),f.y),mix(mix(haHash3(i+vec3(0,0,1)),haHash3(i+vec3(1,0,1)),f.x),mix(haHash3(i+vec3(0,1,1)),haHash3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif (partVisible < 0.5 || (passBlend > 0.5 ? pieceOpacity > 0.996 : pieceOpacity < 0.996)) discard; for (int i=0; i<8; i++) if (dot(atlasPlanes[i],vec4(anatomyPosition,1.0)) < 0.0) discard;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec3 baseTissue = diffuseColor.rgb;\nfor (int ti = 0; ti < 19; ti++) {\n if (abs(vTissue - float(ti)) < 0.5) baseTissue = haTissueLinear[ti];\n}\ndiffuseColor.rgb = baseTissue;\nbool hasOverride = (partStyle.a > 0.1 && partStyle.a < 0.45) || partStyle.a > 0.97;\nif (hasOverride) diffuseColor.rgb = partStyle.rgb;\nfloat microGrain = haNoise3(anatomyPosition * (vTissue < 1.5 ? 210.0 : 95.0));\nif (vTissue < 0.5) diffuseColor.rgb *= mix(0.86, 1.07, microGrain) * (0.96 + 0.08 * vTissueSeed);\nelse if (vTissue > 3.5 && vTissue < 4.5) {\n float fiber = 0.5 + 0.5 * sin(anatomyPosition.y * 260.0 + anatomyPosition.x * 90.0 + microGrain * 5.0);\n diffuseColor.rgb *= mix(0.76, 1.14, fiber);\n}\nfloat cavFloor = vTissue < 1.5 ? 0.28 : (vTissue > 7.5 && vTissue < 17.5 ? 0.40 : 0.46);\ndiffuseColor.rgb *= mix(cavFloor, 1.12, clamp(vCavity, 0.0, 1.0));\nif (!gl_FrontFacing) diffuseColor.rgb *= 0.48;\ndiffuseColor.a *= pieceOpacity;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nif (vTissue > 0.5 && vTissue < 1.5) roughnessFactor = 0.18;\nelse if (vTissue > 1.5 && vTissue < 2.5) roughnessFactor = 0.34;\nelse if (vTissue > 4.5 && vTissue < 17.5) roughnessFactor = 0.26;\nelse if (vTissue > 3.5 && vTissue < 4.5) roughnessFactor = 0.42;\nelse if (vTissue < 0.5) roughnessFactor = clamp(0.46 + (1.0 - vCavity) * 0.24, 0.40, 0.78);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat haNdotV = clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);\nfloat haRim = pow(1.0 - haNdotV, 3.0);\nbool isSel = partStyle.a > 0.72 && partStyle.a <= 0.96;\nbool isHover = partStyle.a >= 0.45 && partStyle.a <= 0.72;\nvec3 rimColor = vTissue > 17.5 ? vec3(0.68, 0.74, 0.80) * 0.22 : (vTissue > 4.5 && vTissue < 5.5 ? vec3(0.55, 0.14, 0.12) * 0.12 : vec3(0.76, 0.72, 0.65) * 0.07);\ntotalEmissiveRadiance += rimColor * haRim;\nif (isSel || isHover) {\n float activeRim = pow(1.0 - haNdotV, 1.9);\n totalEmissiveRadiance += vec3(0.98, 0.94, 0.84) * activeRim * (isSel ? 0.38 : 0.22);\n if (isSel) totalEmissiveRadiance += diffuseColor.rgb * 0.08;\n}');
   };materials.push(m);return m;
  };
  const mats=new Map(SYSTEMS.map(s=>[s.id,[materialFor(s.id,false),materialFor(s.id,true)] as const]));
  const entries=atlas.chunks.map(()=>[] as number[]);
  atlas.parts.forEach((p,i)=>entries[p.chunk].push(i));
  const stream=streamGeometry(atlas.chunks,(ci,buffer)=>{
   const indices=entries[ci], sourceGeometries:T.BufferGeometry[]=[];
   for (const i of indices) {
    const p=atlas.parts[i],g=new T.BufferGeometry();
    const posArr=new Float32Array(buffer,p.positions,p.vertexCount*3);
    const normArr=new Int16Array(buffer,p.normals,p.vertexCount*3);
    const idxArr=new Uint32Array(buffer,p.indices,p.indexCount);
    g.setAttribute('position',new T.BufferAttribute(posArr,3));
    g.setAttribute('normal',new T.BufferAttribute(normArr,3,true));
    g.setIndex(new T.BufferAttribute(idxArr,1));
    g.boundingBox=bounds[i].clone();g.computeBoundingSphere();
    const pick=new T.Mesh(g,pickMaterial);pick.matrixAutoUpdate=false;pickers[i]=pick;
    g.setAttribute('partIndex',new T.BufferAttribute(new Float32Array(p.vertexCount).fill(i),1));
    g.setAttribute('partCavity',new T.BufferAttribute(computeVertexCavity(posArr,normArr,idxArr,p.vertexCount),1));
    sourceGeometries.push(g);
   }
   const geometry=mergeGeometries(sourceGeometries,false);
   if(!geometry) throw new Error('Unable to assemble anatomy geometry.');
   for(const g of sourceGeometries){g.deleteAttribute('partIndex');g.deleteAttribute('partCavity');}
   const [opaqueMaterial,blendMaterial]=mats.get(atlas.parts[indices[0]].system)!;
   const mesh=new T.Mesh(geometry,opaqueMaterial),blend=new T.Mesh(geometry,blendMaterial);
   geometry.computeBoundingBox();
   const center=geometry.boundingBox!.getCenter(new T.Vector3());
   geometry.translate(-center.x,-center.y,-center.z);
   // Keep the anatomy in stage coordinates and give transparent sorting a real batch centroid.
   for(const instance of [mesh,blend]){
    instance.position.copy(center);instance.frustumCulled=false;instance.visible=false;scene.add(instance);
   }
   batches.set(ci,{mesh,blend,indices});
   lastState=null;invalidate();
   return ()=>{
    scene.remove(mesh,blend);geometry.dispose();batches.delete(ci);
    indices.forEach(i=>{pickers[i]?.geometry.dispose();pickers[i]=undefined;});
    lastState=null;invalidate();
   };
  },(percent,error)=>{onProgress(percent);onError(error);});
  let lastDemand='', lastRetry=retryRef.current;
  function checkDemand(s:SceneState) {
   const key=JSON.stringify([s.visible,s.selected,s.region,s.scope,s.isolate,s.appearance?.hidden]);
   if (key!==lastDemand) {
    lastDemand=key;
    stream.update(chunkPriorities(atlas,s));
   }
   if (retryRef.current!==lastRetry) {lastRetry=retryRef.current;stream.retry();}
  }
  interface Transition {
   started:number; from:T.Spherical; to:T.Spherical; start:T.Vector3; end:T.Vector3;
   fromZoom:number; toZoom:number; fromOffset:[number,number]; toOffset:[number,number];
  }
  let transition:Transition|undefined;
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let wheel: {anchor:T.Vector3;x:number;y:number;last:number;remaining:number}|undefined;
  let packingFitInterrupted=false;
  const bookmark=():CameraBookmark=>({position:camera.position.toArray(),target:controls.target.toArray(),
   zoom:camera.zoom,orthographic:camera===orthographic,offset:[...frameOffset]});
  function stopDamping() {
   const position=camera.position.clone(),target=controls.target.clone();
   controls.autoRotate=false;
   controls.enableDamping=false;
   controls.update();
   camera.position.copy(position);controls.target.copy(target);
   controls.enableDamping=true;
   controls.update();camera.updateMatrixWorld();
  }
  function cancelCameraMotion() {
   transition=undefined;wheel=undefined;
  }
  function manualCameraInput() {
   cancelCameraMotion();stopDamping();packingFitInterrupted=true;
   schedule();
  }
  controls.addEventListener('start',manualCameraInput);
  function moveCamera(pose:CameraBookmark,smooth=false) {
   cancelCameraMotion();stopDamping();
   const next=pose.orthographic?orthographic:perspective;
   const target=new T.Vector3().fromArray(pose.target);
   const position=new T.Vector3().fromArray(pose.position);
   const offset=pose.offset??[0,0];
   if(next===camera&&smooth&&!liveTools.current?.reducedMotion&&!reducedMotion.matches){
    const from=new T.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
    const to=new T.Spherical().setFromVector3(position.sub(target));
    to.theta=from.theta+T.MathUtils.euclideanModulo(to.theta-from.theta+Math.PI,2*Math.PI)-Math.PI;
    transition={started:performance.now(),from,to,start:controls.target.clone(),end:target,
     fromZoom:camera.zoom,toZoom:pose.zoom,fromOffset:[...frameOffset],toOffset:offset};
   }else{
    camera=next;controls.object=camera;
    controls.target.copy(target);camera.position.copy(position);
    camera.zoom=pose.zoom;frameOffset=[...offset];
    controls.update();projection();
   }
   invalidate();
  }
  const directions:Record<string,[number,number,number]>={front:[0,.02,1],back:[0,.02,-1],side:[1,.02,0],
   left:[-1,.02,0],superior:[0,1,.005],inferior:[0,-1,.005],'three-quarter':[.35,.06,1]};
  const viewDirection=(view:string)=>new T.Vector3(...(directions[view]??directions['three-quarter'])).normalize();
  function fitBody(view:string,extent=0,smooth=false) {
   const mobile=el.clientWidth<768;
   const normalDistance=mobile?Math.max(4.5,1.8*el.clientHeight/Math.max(160,el.clientHeight-350)/(2*halfFov)):4;
   const reservedHeight=mobile?350:270;
   const availableAspect=Math.max(.35,(el.clientWidth-(mobile?40:340))/Math.max(160,el.clientHeight-reservedHeight));
   const atlasDistance=Math.max(packingHeight,packingWidth/availableAspect)/(2*halfFov)*(el.clientHeight/Math.max(160,el.clientHeight-reservedHeight))*1.08;
   const distance=T.MathUtils.lerp(normalDistance,Math.max(.2,atlasDistance),extent);
   const target=new T.Vector3(extent>.1&&el.clientWidth>767?-packingWidth*.12:0,extent>.1||mobile?.85:.68,0);
   moveCamera({position:target.clone().addScaledVector(viewDirection(extent>.8?'front':view),distance).toArray(),
    target:target.toArray(),zoom:1,orthographic:camera===orthographic},smooth);
  }
  let refitLayout=false;
  const observedPanels=new Set<Element>();
  const panelObserver=new ResizeObserver(()=>{
   refitLayout=true;schedule();
  });
  function panelsForFraming(inspector:boolean) {
   const panels=framingPanels(surface,inspector);
   for(const panel of observedPanels)if(!panels.includes(panel)){panelObserver.unobserve(panel);observedPanels.delete(panel);}
   for(const panel of panels)if(!observedPanels.has(panel)){observedPanels.add(panel);panelObserver.observe(panel);}
   return panels;
  }
  let lastFramingViewport='';
  function fitAnatomy(s:SceneState,visible:boolean,view?:string,smooth=true,layoutOnly=false) {
   const box=new T.Box3(),pieceBox=new T.Box3(),offset=new T.Vector3();
   const include=partVisibility(s),selected=new Set(s.selected);
   atlas.parts.forEach((part,index)=>{
    if(!include(part)||!data[index*4+3]||(!visible&&!selected.has(part.id)))return;
    offset.fromArray(data,index*4);
    pieceBox.copy(bounds[index]).translate(offset);
    if(shaderPlanes.every(({x,y,z,w})=>{
     const {min,max}=pieceBox;
     return x*(x>=0?max.x:min.x)+y*(y>=0?max.y:min.y)+z*(z>=0?max.z:min.z)+w>=0;
    }))box.union(pieceBox);
   });
   if(box.isEmpty())return;
   const panels=panelsForFraming(!!s.inspectorOpen);
   const viewport=clearFramingViewport(surface,panels);
   const layoutKey=Object.values(viewport).map(value=>value.toFixed(1)).join(',');
   if(layoutOnly&&layoutKey===lastFramingViewport)return;
   lastFramingViewport=layoutKey;
   let reference=camera;
   if(view){
    reference=camera.clone();
    const center=box.getCenter(new T.Vector3());
    reference.position.copy(center).add(viewDirection(view));
    reference.lookAt(center);reference.updateMatrixWorld();
   }
   const framing=fitCameraBounds(reference,box,viewport,.78,orthoHalfHeight,controls.minDistance);
   if(framing)moveCamera({position:framing.position.toArray(),target:framing.target.toArray(),zoom:framing.zoom,
    orthographic:camera===orthographic,offset:[framing.offsetX,framing.offsetY]},smooth);
  }
  function resolution() {
   renderer.setPixelRatio(pixelRatio(latest.current.quality,devicePixelRatio,el.clientWidth<768||el.clientHeight<600,adaptive));
   renderer.setSize(el.clientWidth,el.clientHeight);
  }
  const resize=()=>{
   layoutKey='';lastState=null;
   aspect=Math.max(1,el.clientWidth)/Math.max(1,el.clientHeight);
   resolution();projection();refitLayout=true;invalidate();
  };
  const observer=new ResizeObserver(resize);observer.observe(el);
  const transitionEnd=(e:Event)=>{
   if(e.target instanceof Element&&observedPanels.has(e.target)){refitLayout=true;schedule();}
  };
  document.addEventListener('transitionend',transitionEnd,true);
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),tap=new PointerTap(),worldBox=new T.Box3(),hitPoint=new T.Vector3();
  let rayPoint:Vector3|undefined;
  function hitAt(x:number,y:number,radius:number,includeSkin=false) {
   rayPoint=undefined;
   const rect=surface.getBoundingClientRect();
   if(!pointerNdc(x,y,rect,pointer))return -1;
   raycaster.setFromCamera(pointer,camera);
   let nearest=Infinity,found=-1;
   const hasSolid=!includeSkin&&atlas.parts.some((part,i)=>part.system!=='integumentary'&&!!pickers[i]&&data[i*4+3]>.5);
   pickers.forEach((mesh,i)=>{
    if(!mesh||data[i*4+3]<.5||(hasSolid&&atlas.parts[i].system==='integumentary'))return;
    worldBox.copy(bounds[i]).translate(mesh.position);
    if(!raycaster.ray.intersectBox(worldBox,hitPoint))return;
    if(found>=0&&!worldBox.containsPoint(raycaster.ray.origin)&&raycaster.ray.origin.distanceTo(hitPoint)>nearest)return;
    const hit=raycaster.intersectObject(mesh,false).find(({point:p})=>{
     const depth=-hitPoint.copy(p).applyMatrix4(camera.matrixWorldInverse).z;
     return depth>=camera.near&&depth<=camera.far&&shaderPlanes.every(v=>v.x*p.x+v.y*p.y+v.z*p.z+v.w>=0);
    });
    if(hit&&hit.distance<nearest){nearest=hit.distance;found=i;rayPoint=hit.point.toArray() as Vector3;}
   });
   if(found<0&&radius>0&&amount>.45&&!latest.current.appearance?.clips.length){
    const i=findTarget(x-rect.left,y-rect.top,radius);
    if(pickers[i])found=i;
   }
   return found;
  }
  function zoomAnchor(x:number,y:number) {
   const ndc=pointerNdc(x,y,surface.getBoundingClientRect());
   if(!ndc)return null;
   hitAt(x,y,0,true);
   return rayPoint?new T.Vector3().fromArray(rayPoint):zoomAnchorOnTargetPlane(camera,ndc,controls.target);
  }
  const onWheel=(e:WheelEvent)=>{
   if(!controls.enabled||!controls.enableZoom||!Number.isFinite(e.deltaY)||!e.deltaY)return;
   e.preventDefault();e.stopImmediatePropagation();
   if(e.buttons||touches.size)return;
   const now=performance.now();
   if(!wheel||now-wheel.last>180||Math.hypot(e.clientX-wheel.x,e.clientY-wheel.y)>2){
    cancelCameraMotion();stopDamping();packingFitInterrupted=true;
    const anchor=zoomAnchor(e.clientX,e.clientY);
    if(!anchor)return;
    wheel={anchor,x:e.clientX,y:e.clientY,last:now,remaining:0};
   }
   const pixels=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?surface.clientHeight:1);
   wheel.last=now;
   wheel.remaining=T.MathUtils.clamp(wheel.remaining+T.MathUtils.clamp(pixels*.0025,-.7,.7)*controls.zoomSpeed,-1.5,1.5);
   schedule();
  };
  const touches=new Map<number,T.Vector2>();
  let pinch:{anchor:T.Vector3;distance:number;next?:{x:number;y:number;distance:number}}|undefined;
  function touchSpan(){
   if(touches.size!==2)return;
   const [a,b]=touches.values();
   return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:a.distanceTo(b)};
  }
  const pinchDown=(e:PointerEvent)=>{
   if(e.pointerType!=='touch'||!controls.enabled)return;
   touches.set(e.pointerId,new T.Vector2(e.clientX,e.clientY));
   const span=touchSpan();
   if(!span||span.distance<4){pinch=undefined;return;}
   manualCameraInput();
   const anchor=zoomAnchor(span.x,span.y);
   if(anchor)pinch={anchor,distance:span.distance};
  };
  const pinchMove=(e:PointerEvent)=>{
   const touch=touches.get(e.pointerId);
   if(!touch)return;
   touch.set(e.clientX,e.clientY);
   const span=touchSpan();
   if(pinch&&span&&span.distance>=4){pinch.next=span;schedule();}
  };
  function applyPinch(){
   if(!pinch?.next)return;
   const {anchor,distance,next}=pinch;
   pinch.next=undefined;pinch.distance=next.distance;
   const ndc=pointerNdc(next.x,next.y,surface.getBoundingClientRect());
   if(!ndc)return;
   const depth=anchor.clone().project(camera).z;
   const delta=anchor.clone().sub(new T.Vector3(ndc.x,ndc.y,depth).unproject(camera));
   if(![delta.x,delta.y,delta.z].every(Number.isFinite))return;
   camera.position.add(delta);controls.target.add(delta);camera.updateMatrixWorld();
   zoomAtAnchor(camera,controls.target,anchor,(distance/next.distance)**controls.zoomSpeed,controls);
   invalidate();
  }
  const pinchEnd=(e:PointerEvent)=>{
   if(!touches.delete(e.pointerId))return;
   if(e.type==='pointerup'&&controls.enabled)applyPinch();
   pinch=undefined;
  };
  const interruptKeys=(e:KeyboardEvent)=>{
   if(e.key==='Escape'&&(transition||wheel||pinch)){
    cancelCameraMotion();pinch=undefined;schedule();
   }else if(e.currentTarget===surface&&e.key.startsWith('Arrow'))manualCameraInput();
  };
  surface.addEventListener('wheel',onWheel,{capture:true,passive:false});
  surface.addEventListener('pointerdown',pinchDown,true);
  surface.addEventListener('pointermove',pinchMove,true);
  surface.addEventListener('pointerup',pinchEnd,true);
  surface.addEventListener('pointercancel',pinchEnd,true);
  surface.addEventListener('lostpointercapture',pinchEnd,true);
  surface.addEventListener('keydown',interruptKeys,true);
  window.addEventListener('keydown',interruptKeys);
  let lastHover=0;
  const down=(e:PointerEvent)=>{
   hover.hidden=true;
   if(e.button===0)tap.down(e.pointerId,e.clientX,e.clientY,e.pointerType==='touch'?12:5);
  };
  const setHover=(index:number)=>{
   if(index===hoverIndex)return;
   hoverIndex=index;lastState=null;invalidate();
  };
  const move=(e:PointerEvent)=>{
   tap.move(e.pointerId,e.clientX,e.clientY);
   if(e.buttons||e.pointerType==='touch') return;
   if(performance.now()-lastHover<90)return;
   lastHover=performance.now();
   const rect=el.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,index=hitAt(e.clientX,e.clientY,12);
   setHover(index);
   hover.hidden=index<0;renderer.domElement.style.cursor=index<0?'grab':'pointer';
   if(index>=0){hover.textContent=atlas.parts[index].name;hover.style.left=Math.max(8,Math.min(x+14,el.clientWidth-260))+'px';
    hover.style.top=Math.max(8,Math.min(y+18,el.clientHeight-55))+'px';}
  };
  const leave=()=>{hover.hidden=true;setHover(-1);};
  const cancel=(e:PointerEvent)=>tap.cancel(e.pointerId);
  const up=(e:PointerEvent)=>{
   if(!tap.up(e.pointerId,e.clientX,e.clientY))return;
   const found=hitAt(e.clientX,e.clientY,e.pointerType==='touch'?24:16);
   if(liveTools.current?.onPoint){if(rayPoint&&amount<.0001)liveTools.current.onPoint(rayPoint);return;}
   if(found>=0){hover.hidden=true;select.current(atlas.parts[found].id,e.shiftKey);}
  };
  const context=(e:MouseEvent)=>{
   if(liveTools.current?.onPoint){e.preventDefault();return;}
   if(!liveTools.current?.onContext)return;
   const found=hitAt(e.clientX,e.clientY,12);
   if(found<0)return;
   e.preventDefault();liveTools.current.onContext(atlas.parts[found].id,e.clientX,e.clientY);
  };
  renderer.domElement.addEventListener('contextmenu',context);
  renderer.domElement.addEventListener('lostpointercapture',cancel);
  const interrupt=()=>{tap.clear();touches.clear();pinch=undefined;cancelCameraMotion();leave();};
  window.addEventListener('blur',interrupt);
  renderer.domElement.tabIndex=0;
  controls.listenToKeyEvents(renderer.domElement);
  renderer.domElement.addEventListener('pointerleave',leave);
  renderer.domElement.addEventListener('pointerdown',down);renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('pointerup',up);renderer.domElement.addEventListener('pointercancel',cancel);
  let lastExtent=-1,lastQuality:SceneState['quality'],
    lastAppearance:SceneState['appearance'],lastBookmark:SceneState['restoreCamera'],lastTools:Tools|undefined,lastLinked:CameraBookmark|null|undefined,lastExport:ImageRequest|undefined;
  let previousCameraState:SceneState|undefined,preIsolation:CameraBookmark|undefined;
  let preLink:{pose:CameraBookmark;selected:string[];isolated:boolean}|undefined;
  let following=false,framed:'selected'|'visible'|undefined;
  let slow=0,fast=0;
  const overlayItems=new Map<string,HTMLSpanElement>();
  function showOverlay(id:string,kind:string,text:string,x:number,y:number,color?:string){
   let label=overlayItems.get(id);
   if(!label){label=document.createElement('span');label.dataset.overlay=kind;overlayItems.set(id,label);labelLayer.appendChild(label);}
   if(label.textContent!==text)label.textContent=text;
   label.style.left=x+'px';label.style.top=y+'px';label.style.color=color??'';label.hidden=false;
  }
  const clipped=(p:T.Vector3)=>shaderPlanes.some(v=>v.x*p.x+v.y*p.y+v.z*p.z+v.w<0);
  function project(point:T.Vector3) {
   if(clipped(point))return;
   point.project(camera);
   if(point.z < -1||point.z>1||Math.abs(point.x)>.98||Math.abs(point.y)>.98)return;
   return {x:(point.x+1)*el.clientWidth/2,y:(1-point.y)*el.clientHeight/2};
  }
  const compassDirs:[string,T.Vector3][]=[
   ['L',new T.Vector3(1,0,0)],['R',new T.Vector3(-1,0,0)],['S',new T.Vector3(0,1,0)],
   ['I',new T.Vector3(0,-1,0)],['A',new T.Vector3(0,0,1)],['P',new T.Vector3(0,0,-1)],
  ];
  let hasLabels=false;
  function drawLabels(s:SceneState) {
   const options=liveTools.current;
   const now=!!(s.appearance?.labels&&s.selected.length||options?.annotations?.length||
     options?.measurements?.length||options?.previewPoints?.length||options?.orientation);
   if(!hasLabels&&!now)return;
   hasLabels=now;
   for(const el of overlayItems.values())el.hidden=true;
   for(const line of rulers.values())line.style.display='none';
   const occupied:{x:number;y:number}[]=[];
   const anchor=(id:string)=>{
    const i=partIndexById.get(id);
    return i!==undefined&&pickers[i]&&data[i*4+3]>.5?project(centers[i].clone().add(pickers[i]!.position)):null;
   };
   if(s.appearance?.labels&&controls.target.distanceTo(camera.position)<=12){
    for(const id of s.selected.slice(0,12)){
     const point=anchor(id);
     if(!point||occupied.some(p=>Math.abs(p.x-point.x)<155&&Math.abs(p.y-point.y)<25))continue;
     occupied.push(point);showOverlay(id,'label',atlas.parts[partIndexById.get(id)!].name,point.x,point.y);
    }
   }
   for(const note of options?.annotations??[]){
    if(note.kind==='stroke')continue;
    const point=anchor(note.part);
    if(point)showOverlay('note-'+note.id,'note',(note.kind==='arrow'?'→ ':note.kind==='pin'?'● ':'')+note.text,point.x,point.y,note.color);
   }
   if(amount<.0001){
    for(const item of options?.measurements??[]){
     const value=measurementValue(item.kind,item.points);
     const points=item.points.map(p=>project(new T.Vector3().fromArray(p)));
     const anchor=points[item.kind==='angle'?1:0];
     if(anchor&&value!==undefined)showOverlay('measure-'+item.id,'note',
      item.kind==='angle'?value.toFixed(1)+'°':formatClinicalLength(value),anchor.x,anchor.y);
     for(let i=1;i<points.length;i++){
      const start=points[i-1],end=points[i];
      if(!start||!end)continue;
      const key=item.id+'-'+i;
      let line=rulers.get(key);
      if(!line){line=document.createElementNS(svgNamespace,'line');rulers.set(key,line);rulerLayer.appendChild(line);}
      line.setAttribute('x1',String(start.x));line.setAttribute('y1',String(start.y));
      line.setAttribute('x2',String(end.x));line.setAttribute('y2',String(end.y));line.style.display='';
     }
    }
    (options?.previewPoints??[]).forEach((p,i)=>{const point=project(new T.Vector3().fromArray(p));
     if(point)showOverlay('preview-'+i,'note','Point '+(i+1),point.x,point.y);});
   }
   if(options?.orientation){
    const inverse=camera.quaternion.clone().invert();
    const rootX=el.clientWidth/2,rootY=110;
    for(const [id,axis] of compassDirs){
     const dir=axis.clone().applyQuaternion(inverse);
     if(dir.z>-.6&&Math.hypot(dir.x,dir.y)>.2)showOverlay('axis-'+id,'axis',id,rootX+42*dir.x,rootY-42*dir.y);
    }
   }
  }
  function updateTools() {
   rulerLayer.replaceChildren();rulers.clear();
   for(const [id,item] of overlayItems){
    if(id.startsWith('note-')||id.startsWith('measure-')){item.remove();overlayItems.delete(id);}
   }
  }
  const partIndexById=new Map(atlas.parts.map((p,i)=>[p.id,i]));
  let lastStage:string|undefined,lastLights:Tools['lights'];
  function animate(now:number) {
   frame=null;
   if(disposed||contextUnavailable||document.hidden)return;
   const elapsed=lastFrameTime===undefined ? 1/60 : (now-lastFrameTime)/1000;
   const dt=elapsed>.1 ? 1/60 : Math.min(elapsed,.05);
   lastFrameTime=now;
   const s=latest.current;
   const isolated=s.isolate&&!s.previewIsolation;
   const changed=!lastState||lastState.visible!==s.visible||lastState.selected!==s.selected||
    lastState.isolate!==s.isolate||lastState.previewIsolation!==s.previewIsolation||lastState.region!==s.region||lastState.scope!==s.scope||lastState.explosion!==s.explosion||lastState.appearance!==s.appearance||lastState.appearance?.hidden!==s.appearance?.hidden||lastState.appearance?.colors!==s.appearance?.colors||lastState.appearance?.clips!==s.appearance?.clips;
   if(changed)checkDemand(s);
   if(retryRef.current!==lastRetry)checkDemand(s);
   if(lastQuality!==s.quality){lastQuality=s.quality;adaptive=1.5;resolution();dirty=true;}
   if(lastAppearance!==s.appearance||(ghost.value>0)!==!!(s.appearance?.ghost&&s.selected.length)){
    lastAppearance=s.appearance;
    const equations=sectionEquations(s.appearance?.clips??[]);
    for(let i=0;i<shaderPlanes.length;i++)shaderPlanes[i].set(...(equations[i]??[0,0,0,1]));
    for(const g of guides.children.slice()){
     const grid=g as T.GridHelper;guides.remove(grid);grid.dispose();
    }
    if(s.appearance?.planeGuides)for(const clip of s.appearance.clips){
     const normal=new T.Vector3().fromArray(clipNormal(clip));
     const grid=new T.GridHelper(2,20,0x759ca8,0x9fb1b9);
     grid.position.set(0,.85,0).addScaledVector(normal,clip.position-.85*normal.y);
     grid.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal);
     const m=grid.material as T.Material;m.depthWrite=false;m.transparent=true;m.opacity=.5;
     guides.add(grid);
    }
    tint.value.set(s.appearance?.color||'#69d4c1');
    ghost.value=s.appearance?.ghost&&s.selected.length?1:0;
    dirty=true;
   }
   const options=liveTools.current,linked=options?.linkedCamera?.current;
   if(lastTools!==options){lastTools=options;updateTools();dirty=true;}
   if(lastStage!==options?.stage){
    lastStage=options?.stage;
    const stageColor=new T.Color(lastStage??'#070a10');
    const lum=stageColor.r*.2126+stageColor.g*.7152+stageColor.b*.0722;
    const darkStage=lum<.35;
    renderer.setClearColor(stageColor);
    ground.material.opacity=darkStage?.55:.4;
    platform.material.color.copy(stageColor).lerp(new T.Color(darkStage?'#101520':'#ffffff'),darkStage?.42:.72);
    ring.material.color.set(darkStage?'#2d384b':'#8c969f');
    ring.material.opacity=darkStage?.24:.4;
    innerRing.material.color.set(darkStage?'#222c3c':'#a4aeb8');
    innerRing.material.opacity=darkStage?.12:.16;
    dirty=true;
   }
   if(lastLights!==options?.lights){
    lastLights=options?.lights;
    [ambient.intensity,key.intensity,rim.intensity]=lastLights??[.74,2.75,2.25];
    dirty=true;
   }
   controls.enabled=!options?.linkedCamera;
   if(!controls.enabled){wheel=undefined;pinch=undefined;touches.clear();}
   if(previousCameraState?.explode!==s.explode)packingFitInterrupted=false;
   controls.rotateSpeed=s.sensitivity?.rotate??1;controls.zoomSpeed=s.sensitivity?.zoom??1;
   const moving=Math.abs(amount-s.explode)>.0001;
   const settled=!moving&&amount!==s.explode;
   if(settled){amount=s.explode;dirty=true;}
   if(moving){amount=(s.isolate&&!s.previewIsolation)||options?.onPoint||options?.reducedMotion||reducedMotion.matches?s.explode:T.MathUtils.damp(amount,s.explode,8,dt);dirty=true;}
   if(changed||moving||settled||lastExtent<0){
    const selection=new Set(s.selected),visible=partVisibility(s);
    const mode=s.explosion?.mode??'all';
    const scope=new Set(s.scope??[]);
    const explodePart=(p:Atlas['parts'][number])=>mode==='all'||(mode==='selected'&&selection.has(p.id))||
     (mode==='system'&&p.system===s.explosion?.system)||(mode==='group'&&scope.has(p.id));
    const groupOpacityIds=new Set(s.appearance?.groupOpacity?.ids);
    const visibleParts=atlas.parts.filter(p=>visible(p)&&explodePart(p));
    const nextLayoutKey=s.explode>0||amount>0?visibleParts.map(p=>p.id).join(',')+':'+aspect.toFixed(3):'';
    if(nextLayoutKey!==layoutKey){const layout=createExplosionLayout(visibleParts,aspect);packingWidth=layout.width;packingHeight=layout.height;atlas.parts.forEach((p,i)=>{const cell=layout.cells.get(p.id);offsets[i]=cell?new T.Vector3(cell.x,cell.y+.85,0):centers[i].clone();});layoutKey=nextLayoutKey;}

    atlas.parts.forEach((p,i)=>{
     const c=centers[i],destination=offsets[i]??c;let dx=0,dy=0,dz=0;
     if(amount<=.45){const t=amount/.45;const group=SYSTEMS.findIndex(sys=>sys.id===p.system);const angle=group/SYSTEMS.length*Math.PI*2;dx=Math.sin(angle)*t*.48;dy=(c.y-.85)*t*.28;dz=Math.cos(angle)*t*.48;}
     else {const t=(amount-.45)/.55,group=SYSTEMS.findIndex(sys=>sys.id===p.system),angle=group/SYSTEMS.length*Math.PI*2;dx=T.MathUtils.lerp(Math.sin(angle)*.48,destination.x-c.x,t);dy=T.MathUtils.lerp((c.y-.85)*.28,destination.y-c.y,t);dz=T.MathUtils.lerp(Math.cos(angle)*.48,-c.z,t);}
     const strength=s.explosion?.strength??1,direction=s.explosion?.direction??[0,0,0];
     if(explodePart(p)){dx=dx*strength+direction[0]*amount;dy=dy*strength+direction[1]*amount;dz=dz*strength+direction[2]*amount;}
     else dx=dy=dz=0;
     const selected=selection.has(p.id),appearance=s.appearance;
     const integumentaryAlpha=p.system==='integumentary'&&!isolated?.1:1;
     const alpha=selected&&appearance?.opaqueSelection?1:
      integumentaryAlpha*(appearance?.opacity??1)*(appearance?.systemOpacity?.[p.system]??1)*
      (appearance?.partOpacity?.[p.id]??1)*(groupOpacityIds.has(p.id)?appearance?.groupOpacity?.alpha??1:1)*
      (ghost.value&&!selected?.24:1);
     opacityData[i*4]=Math.round(alpha*255);
     opacityData[i*4+1]=partTissues[i];
     opacityData[i*4+2]=partSeeds[i];
     data.set([dx,dy,dz,visible(p)&&opacityData[i*4]>0?1:0],i*4);const color=s.appearance?.colors?.[p.id]??(s.appearance?.colorCoded?partColorMap[i]:undefined);
     if(color){overrideColor.set(color);selectedData.set([overrideColor.r*255,overrideColor.g*255,overrideColor.b*255],i*4);}
     selectedData[i*4+3]=isolated?(color?80:0):selected?(color?255:223):i===hoverIndex?140:color?80:0;
     markerPositions.set(data[i*4+3]>.5&&pickers[i]&&shaderPlanes.every(v=>v.x*(c.x+dx)+v.y*(c.y+dy)+v.z*(c.z+dz)+v.w>=0)?[c.x+dx,c.y+dy,c.z+dz]:[10000,10000,10000],i*3);const mesh=pickers[i];if(mesh){mesh.position.set(dx,dy,dz);mesh.updateMatrix();mesh.updateMatrixWorld(true);}
    });for(const {mesh,blend,indices} of batches.values()){
     mesh.visible=indices.some(i=>data[i*4+3]>.5&&opacityData[i*4]===255);
     blend.visible=indices.some(i=>data[i*4+3]>.5&&opacityData[i*4]<255);
     mesh.frustumCulled=blend.frustumCulled=amount===0;
    }
    opacityTexture.needsUpdate=true;
    partTexture.needsUpdate=true;selectionTexture.needsUpdate=true;markerGeometry.attributes.position.needsUpdate=true;lastState=s;lastExtent=amount;dirty=true;
   }
   // Keep the standing model upright. Isolated anatomy still needs inferior views.
   const freeOrbit=isolated||!!s.scope?.length||s.view==='inferior';
   controls.maxPolarAngle=freeOrbit?Math.PI-.002:Math.PI/2;
   const previous=previousCameraState;
   const wasIsolated=!!previous?.isolate&&!previous?.previewIsolation;
   const entering=isolated&&!wasIsolated;
   const leaving=!isolated&&wasIsolated;
   const presetChanged=!previous||s.view!==previous.view||s.reset!==previous.reset;
   const resetCamera=!!previous&&s.cameraReset!==previous.cameraReset;
   const selectedChanged=previous?.selected!==s.selected||previous?.appearance?.hidden!==s.appearance?.hidden;
   const layoutChanged=refitLayout||s.inspectorOpen!==previous?.inspectorOpen;
   const fitVisible=!!s.fitVisible&&s.fitVisible!==previous?.fitVisible;
   const focusSelected=!!s.focus&&s.focus!==previous?.focus;
   const restoring=!!s.restoreCamera&&s.restoreCamera!==lastBookmark;
   const projectionChanged=!!s.orthographic!==(camera===orthographic);

   if(entering&&previous&&!restoring)preIsolation=bookmark();
   if(options?.linkedCamera){
    if(!following)preLink={pose:bookmark(),selected:s.selected,isolated};
    if(linked&&(!following||linked!==lastLinked)){
     moveCamera({...linked,offset:undefined});
     lastLinked=linked;
    }
   }else if(following&&preLink){
    moveCamera(preLink.pose);
    if(isolated&&(!preLink.isolated||preLink.selected!==s.selected)){
     framed='selected';fitAnatomy(s,false,undefined,false);
    }
    preLink=undefined;
   }else if(restoring&&s.restoreCamera){
    lastBookmark=s.restoreCamera;
    if(resetCamera||!wasIsolated||!isolated)preIsolation=undefined;
    framed=isolated?'selected':undefined;
    moveCamera(s.restoreCamera);
   }else if(resetCamera){
    if(projectionChanged)moveCamera({...bookmark(),orthographic:!!s.orthographic,zoom:1});
    if(!isolated)preIsolation=undefined;
    framed=isolated?'selected':undefined;
    if(isolated)fitAnatomy(s,false,s.view);
    else fitBody(s.view,Math.max(0,(amount-.3)/.7),true);
   }else if(leaving&&!(fitVisible||focusSelected)){
    packingFitInterrupted=true;
    framed=undefined;
    if(preIsolation)moveCamera(preIsolation,true);
    else fitBody(s.view,Math.max(0,(amount-.3)/.7),true);
    preIsolation=undefined;
   }else{
    if(leaving)preIsolation=undefined;
    if(projectionChanged)moveCamera({...bookmark(),orthographic:!!s.orthographic,zoom:1});
    if(isolated&&(entering||selectedChanged||presetChanged||layoutChanged||projectionChanged||focusSelected||fitVisible)){
     framed='selected';
     const onlyLayout=layoutChanged&&!entering&&!selectedChanged&&!presetChanged&&!projectionChanged&&!focusSelected&&!fitVisible;
     const preset=presetChanged&&(!entering||!!previous&&s.view!==previous.view)?s.view:undefined;
     fitAnatomy(s,false,preset,!!previous,onlyLayout);
    }else if(fitVisible||focusSelected){
     framed=fitVisible?'visible':'selected';
     fitAnatomy(s,fitVisible,presetChanged?s.view:undefined,!!previous&&!leaving);
    }else if(presetChanged||(moving&&!s.isolate&&!packingFitInterrupted)){
     framed=undefined;
     fitBody(amount>.5?'front':s.view,Math.max(0,(amount-.3)/.7),!!previous&&!moving);
    }else if(layoutChanged&&framed){
     fitAnatomy(s,framed==='visible',undefined,true,true);
    }
   }
   if(!framed&&observedPanels.size){panelObserver.disconnect();observedPanels.clear();}
   following=!!options?.linkedCamera;
   previousCameraState=s;refitLayout=false;

   if(transition){
    const {started,from,to,start,end,fromZoom,toZoom,fromOffset,toOffset}=transition;
    const elapsed=Math.max(0,now-started);
    const t=T.MathUtils.smoothstep(elapsed,0,340);
    const spherical=new T.Spherical(T.MathUtils.lerp(from.radius,to.radius,t),
     T.MathUtils.lerp(from.phi,to.phi,t),T.MathUtils.lerp(from.theta,to.theta,t));
    controls.target.lerpVectors(start,end,t);
    camera.position.setFromSpherical(spherical).add(controls.target);
    camera.zoom=T.MathUtils.lerp(fromZoom,toZoom,t);
    frameOffset=[T.MathUtils.lerp(fromOffset[0],toOffset[0],t),T.MathUtils.lerp(fromOffset[1],toOffset[1],t)];
    controls.update();projection();dirty=true;
    if(t===1)transition=undefined;
   }
   if(wheel?.remaining){
    const step=options?.reducedMotion||reducedMotion.matches||Math.abs(wheel.remaining)<.001?wheel.remaining:wheel.remaining*(1-Math.exp(-22*dt));
    wheel.remaining-=step;
    if(zoomAtAnchor(camera,controls.target,wheel.anchor,Math.exp(step),controls))dirty=true;
    else wheel.remaining=0;
   }
   applyPinch();
   controls.enableRotate=amount<.8;controls.mouseButtons.LEFT=amount<.8?T.MOUSE.ROTATE:T.MOUSE.PAN;controls.touches.ONE=amount<.8?T.TOUCH.ROTATE:T.TOUCH.PAN;markers.visible=amount>.75;controls.autoRotate=controls.enabled&&s.rotate&&!s.isolate&&amount<.4&&!transition&&!pinch&&(!wheel||performance.now()-wheel.last>180);controls.autoRotateSpeed=.65;controls.update();if(controls.autoRotate)dirty=true;
   // The platform is decorative. Never draw its underside through the feet.
   const showStage=amount<.5&&!s.isolate&&camera.position.y>0&&camera.position.y>controls.target.y;
   ground.visible=platform.visible=ring.visible=innerRing.visible=showStage;
   const capture=options?.exportRequest;
   const exporting=capture&&capture!==lastExport;
   if(dirty||exporting){
    renderer.render(scene,camera);
    publishCamera(cameraBookmark,bookmark());
    drawLabels(s);
    if(exporting){
     lastExport=capture;
     const ratio=renderer.getPixelRatio();
     const scale=Math.min(capture.scale,3500/Math.max(el.clientWidth,el.clientHeight));
     const stage=[ground,platform,ring,innerRing];
     const visibility=stage.map(mesh=>mesh.visible);
     if(capture.transparent){renderer.setClearAlpha(0);stage.forEach(mesh=>{mesh.visible=false;});}
     renderer.setPixelRatio(scale);renderer.render(scene,camera);
     if(capture.labels&&!s.appearance?.labels)drawLabels({...s,appearance:{hidden:[],opacity:1,color:'#69d4c1',clips:[],...s.appearance,labels:true}});
     imageFromViewport(renderer.domElement,labelLayer,rulerLayer,scale,capture,
      (atlas.model?.attribution??atlas.source??'Human Atlas')+' · '+(atlas.model?.license??'See atlas credits'),
      options?.annotations?.flatMap(a=>a.kind==='stroke'?[a]:[])??[]);
     renderer.setPixelRatio(ratio);renderer.setClearAlpha(1);
     stage.forEach((mesh,i)=>{mesh.visible=visibility[i];});renderer.render(scene,camera);drawLabels(s);
    }
    if(controls.autoRotate && (!s.quality||s.quality==='auto')){
     slow=dt>.035?slow+1:0;fast=dt<.018?fast+1:0;
     if(slow>20&&adaptive>.75){adaptive=Math.max(.75,adaptive-.25);slow=0;resolution();}
     if(fast>180&&adaptive<1.5){adaptive=Math.min(1.5,adaptive+.25);fast=0;resolution();}
    }
    targets=[];if(amount>.45){const hasSolid=atlas.parts.some((p,i)=>p.system!=='integumentary'&&data[i*4+3]>.5);atlas.parts.forEach((p,i)=>{if(!pickers[i]||data[i*4+3]<.5||(hasSolid&&p.system==='integumentary'))return;let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;for(let corner=0;corner<8;corner++){projected.set(p.bounds[(corner&1)?1:0][0]+data[i*4],p.bounds[(corner&2)?1:0][1]+data[i*4+1],p.bounds[(corner&4)?1:0][2]+data[i*4+2]).project(camera);const x=(projected.x+1)*el.clientWidth/2,y=(1-projected.y)*el.clientHeight/2;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}projected.copy(centers[i]).add(new T.Vector3(data[i*4],data[i*4+1],data[i*4+2])).project(camera);if(projected.z< -1||projected.z>1)return;targets.push({index:i,x:(projected.x+1)*el.clientWidth/2,y:(1-projected.y)*el.clientHeight/2,left,right,top,bottom});});}dirty=false;}

   if (controls.autoRotate||transition||wheel?.remaining||(s.rotate&&wheel&&performance.now()-wheel.last<=180)||amount!==s.explode) schedule();
  }
  const pauseFrame=()=>{
   if (frame!==null) cancelAnimationFrame(frame);
   frame=null;
   lastFrameTime=undefined;
  };
  const visibilityChanged=()=>{if(document.hidden){interrupt();pauseFrame();}else invalidate();};
  const contextLost=(e:Event)=>{
   e.preventDefault();
   contextUnavailable=true;rendererUnavailable.current=true;
   pauseFrame();
   onError('The graphics context was lost. Waiting for the device to restore it.');
  };
  const contextRestored=()=>{contextUnavailable=false;rendererUnavailable.current=false;onError('');invalidate();};
  invalidation.current=schedule;
  document.addEventListener('visibilitychange',visibilityChanged);
  schedule();
  renderer.domElement.addEventListener('webglcontextlost',contextLost);
  renderer.domElement.addEventListener('webglcontextrestored',contextRestored);
  return()=>{disposed=true;
   invalidation.current=null;
   document.removeEventListener('visibilitychange',visibilityChanged);
   window.removeEventListener('blur',interrupt);
   window.removeEventListener('keydown',interruptKeys);
   document.removeEventListener('transitionend',transitionEnd,true);
   surface.removeEventListener('wheel',onWheel,true);
   surface.removeEventListener('pointerdown',pinchDown,true);
   surface.removeEventListener('pointermove',pinchMove,true);
   surface.removeEventListener('pointerup',pinchEnd,true);
   surface.removeEventListener('pointercancel',pinchEnd,true);
   surface.removeEventListener('lostpointercapture',pinchEnd,true);
   surface.removeEventListener('keydown',interruptKeys,true);
   panelObserver.disconnect();
   pauseFrame();
   renderer.domElement.removeEventListener('webglcontextlost',contextLost);
   renderer.domElement.removeEventListener('webglcontextrestored',contextRestored);
   stream.close();observer.disconnect();controls.dispose();pickMaterial.dispose();rulerLayer.remove();
   for(const g of guides.children)(g as T.GridHelper).dispose();shadowTex.dispose();opacityTexture.dispose();materials.forEach(m=>m.dispose());scene.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});labelLayer.remove();env.dispose();partTexture.dispose();selectionTexture.dispose();markerGeometry.dispose();markerMaterial.dispose();hover.remove();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
 },[atlas,rendererGeneration]);
 return <div className="scene" ref={host}/>;
}
