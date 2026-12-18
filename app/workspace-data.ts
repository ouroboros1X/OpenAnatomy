import {REGIONS,SYSTEMS,type Appearance,type CameraBookmark,type Clip,type SceneState,type Vector3} from './anatomy.ts';

export type Annotation =
 | {id:string;kind:'pin'|'label'|'arrow';part:string;text:string;color:string}
 | {id:string;kind:'stroke';points:[number,number][];text:string;color:string};
export type MeasurementKind='distance'|'angle';
export interface Measurement {id:string;kind:MeasurementKind;points:Vector3[]}
export interface WorkspaceData {
 version:1; id:string; name:string; modelId:string; manifest:string; notes:string;
 state:Pick<SceneState,'visible'|'selected'|'scope'|'isolate'|'region'|'view'|'explode'|'explosion'|'quality'|'orthographic'>;
 appearance:Appearance; camera:CameraBookmark|null;
 annotations:Annotation[]; measurements:Measurement[];
}
export type SavedWorkspace = {kind:'session'|'preset';workspace:WorkspaceData};
export const WORKSPACE_STORAGE='human-atlas-workspaces-v1';
export const MAX_SESSION_BYTES=750_000;

type Fields=Record<string,unknown>;
const get=(value:unknown):Fields=>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Expected a record.');
 return value as Fields;
};
const cap=(value:unknown,max:number,min=0)=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
const numeric=(value:unknown,max:number,min=0)=>{
 if(!cap(value,max,min))throw new Error('A numeric entry is out of range.');
 return value as number;
};
const text=(value:unknown,max:number)=>{
 if(typeof value!=='string'||value.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))throw new Error('Invalid text entry.');
 return value;
};
const flag=(value:unknown)=>value===true;
const token=(value:unknown)=>text(value,160);
const list=(value:unknown,max:number)=>{
 if(!Array.isArray(value)||value.length>max)throw new Error('Too many or invalid list entries.');
 return value as unknown[];
};
const hex=(value:unknown)=>{
 if(typeof value!=='string'||!/^#[a-f\d]{6}$/i.test(value))throw new Error('Invalid color.');
 return value;
};
const vector=(value:unknown):Vector3=>{
 const result=list(value,3).map(n=>numeric(n,100,-100));
 if(result.length!==3)throw new Error('Invalid 3D point.');
 return [result[0],result[1],result[2]];
};
const allowedSystems=new Set<string>(SYSTEMS.map(s=>s.id));
const names=['three-quarter','front','back','side','left','superior','inferior'] as const;
const qualities=['auto','low','balanced','high','ultra'] as const;
function choice<T extends string>(value:unknown,allowed:readonly T[]):T {
 if(!allowed.includes(value as T))throw new Error('Unknown viewer option.');
 return value as T;
}
function memberList(value:unknown,ids?:Set<string>) {
 return [...new Set(list(value,8192).map(token).filter(id=>!ids||ids.has(id)))];
}
export function readCamera(input:unknown):CameraBookmark {
 const c=get(input),position=vector(c.position),target=vector(c.target);
 if(Math.hypot(...position.map((v,i)=>v-target[i]))<.004)throw new Error('Camera position overlaps its target.');
 const bookmark:CameraBookmark={position,target,zoom:numeric(c.zoom,100,.01),orthographic:flag(c.orthographic)};
 if(c.offset!==undefined){
  const offset=list(c.offset,2);
  if(offset.length!==2)throw new Error('Invalid camera viewport offset.');
  bookmark.offset=[numeric(offset[0],1,-1),numeric(offset[1],1,-1)];
 }
 return bookmark;
}

export function validateWorkspace(input:unknown,ids?:Set<string>):WorkspaceData {
 const root=get(input);
 if(root.version!==1)throw new Error('Unsupported workspace version.');
 const id=token(root.id),modelId=token(root.modelId),manifest=token(root.manifest),name=text(root.name,100).trim();
 if(!/^[a-z0-9-]+$/i.test(id)||!/^[a-z0-9-]+$/i.test(modelId)||!name||
    !/^\/atlas-assets\/[a-z0-9-]+\.json$/.test(manifest))throw new Error('Invalid workspace identity.');
 const source=get(root.state),appearance=get(root.appearance);
 const group=appearance.groupOpacity===undefined?undefined:get(appearance.groupOpacity);
 const axes=new Set<Clip['axis']>();
 const clips=list(appearance.clips,4).map(entry=>{
  const c=get(entry),axis=choice(c.axis,['sagittal','coronal','transverse','oblique']);
  if(axes.has(axis))throw new Error('Duplicate section plane.');
  axes.add(axis);
  return {axis,position:numeric(c.position,3,-3),inverted:flag(c.inverted),
   yaw:c.yaw===undefined?undefined:numeric(c.yaw,180,-180),pitch:c.pitch===undefined?undefined:numeric(c.pitch,90,-90),
   thickness:c.thickness===undefined?undefined:numeric(c.thickness,3)};
 });
 const overrides=<T>(value:unknown,read:(v:unknown)=>T,keys?:Set<string>)=>{
  if(value===undefined)return undefined;
  const entries=Object.entries(get(value));
  if(entries.length>8192)throw new Error('Too many appearance overrides.');
  return Object.fromEntries(entries.filter(([key])=>!keys||keys.has(key)).map(([key,value])=>[token(key),read(value)]));
 };
 const explosion=source.explosion===undefined?undefined:get(source.explosion);
 const annotations:Annotation[]=list(root.annotations,100).flatMap<Annotation>(entry=>{
  const a=get(entry),kind=choice(a.kind,['pin','label','arrow','stroke']);
  const common={id:token(a.id),text:text(a.text,300),color:hex(a.color)};
  if(kind==='stroke'){
   const points=list(a.points,512).map(p=>{
    const pair=list(p,2);
    return [numeric(pair[0],1),numeric(pair[1],1)] as [number,number];
   });
   return points.length>=2?[{...common,kind,points}]:[];
  }
  const part=token(a.part);
  return !ids||ids.has(part)?[{...common,kind,part}]:[];
 });
 const measurements=list(root.measurements,30).map(entry=>{
  const m=get(entry),kind=choice(m.kind,['distance','angle']),points=list(m.points,3).map(vector);
  if(points.length!==(kind==='distance'?2:3))throw new Error('Invalid measurement points.');
  return {id:token(m.id),kind,points};
 });
 for(const values of [annotations,measurements])if(new Set(values.map(a=>a.id)).size!==values.length)throw new Error('Duplicate record ID.');
 return {version:1,id,modelId,manifest,name,notes:text(root.notes,4000),
  state:{
   visible:list(source.visible,30).map(v=>choice(v,SYSTEMS.map(s=>s.id))),
   selected:memberList(source.selected,ids),scope:source.scope===undefined?undefined:memberList(source.scope,ids),
   view:choice(source.view,names),quality:source.quality===undefined?undefined:choice(source.quality,qualities),
   region:source.region===undefined?undefined:choice(source.region,REGIONS.map(r=>r.id)),
   isolate:flag(source.isolate),orthographic:flag(source.orthographic),explode:numeric(source.explode,1),
   explosion:explosion?{mode:choice(explosion.mode,['all','group','selected','system']),strength:numeric(explosion.strength,3,.2),
    direction:vector(explosion.direction).map(v=>numeric(v,1,-1)) as Vector3,
    system:explosion.system===undefined?undefined:choice(explosion.system,SYSTEMS.map(s=>s.id))}:undefined,
  },
  appearance:{hidden:memberList(appearance.hidden,ids),opacity:numeric(appearance.opacity,1),color:hex(appearance.color),clips,
   labels:flag(appearance.labels),ghost:flag(appearance.ghost),opaqueSelection:flag(appearance.opaqueSelection),
   planeGuides:flag(appearance.planeGuides),colors:overrides(appearance.colors,hex,ids),
   partOpacity:overrides(appearance.partOpacity,v=>numeric(v,1,.03),ids),
   systemOpacity:overrides(appearance.systemOpacity,v=>numeric(v,1,.03),allowedSystems),
   groupOpacity:group?{ids:memberList(group.ids,ids),alpha:numeric(group.alpha,1,.03)}:undefined},
  camera:root.camera===null?null:readCamera(root.camera),annotations,measurements};
}

export function measurementValue(kind:MeasurementKind,points:Vector3[]) {
 if(kind==='distance'&&points.length===2)return Math.hypot(...points[0].map((n,i)=>n-points[1][i]));
 if(kind!=='angle'||points.length!==3)return undefined;
 const a=points[0].map((n,i)=>n-points[1][i]),b=points[2].map((n,i)=>n-points[1][i]);
 const scale=Math.hypot(...a)*Math.hypot(...b);
 if(scale<1e-12)return undefined;
 const cosine=a.reduce((sum,n,i)=>sum+n*b[i],0)/scale;
 return Math.acos(Math.max(-1,Math.min(1,cosine)))*180/Math.PI;
}
