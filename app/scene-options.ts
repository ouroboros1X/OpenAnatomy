import type {Axis, Clip, Quality, Vector3} from './anatomy';

export const AXES:Axis[] = ['sagittal','coronal','transverse','oblique'];
export type Equation=[number,number,number,number];
export function clipNormal(clip:Clip):Vector3 {
 if(clip.axis==='oblique'){
  const yaw=(clip.yaw??0)*Math.PI/180,pitch=(clip.pitch??0)*Math.PI/180;
  return [Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),Math.sin(yaw)*Math.cos(pitch)];
 }
 if(clip.axis==='sagittal')return [1,0,0];
 if(clip.axis==='transverse')return [0,1,0];
 return [0,0,1];
}
export function planeEquation(clip:Clip):Equation {
 const sign=clip.inverted?-1:1;
 const [x,y,z]=clipNormal(clip);
 return [x?x*sign:0,y?y*sign:0,z?z*sign:0,-clip.position*sign];
}

export function sectionEquations(clips:Clip[]):Equation[] {
 return clips.flatMap(clip=>{
  if(!clip.thickness||clip.inverted)return [planeEquation(clip)];
  return [
   planeEquation({...clip,position:clip.position-clip.thickness/2}),
   planeEquation({...clip,position:clip.position+clip.thickness/2,inverted:true}),
  ];
 }).slice(0,8);
}

// A plane can rule out an entire mesh using the positive corner of its bounds.
export function boundsMayPassSections(bounds:[number[],number[]],equations:Equation[]) {
 const [min,max]=bounds;
 return equations.every(([x,y,z,w])=>
  x*(x>=0?max[0]:min[0])+y*(y>=0?max[1]:min[1])+z*(z>=0?max[2]:min[2])+w>=0);
}

export function pixelRatio(quality:Quality|undefined,dpr:number,compact:boolean,adaptive:number) {
  return Math.min(dpr,quality==='low'?.75:quality==='balanced'?1:quality==='high'?1.5:
    quality==='ultra'?2:Math.min(compact?1.25:1.5,adaptive));
}
