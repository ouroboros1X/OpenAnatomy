import {useLayoutEffect,useRef} from 'react';
import type {PointerEvent} from 'react';
import type {Annotation} from './workspace-data';

export function downloadLocal(data:Blob,filename:string) {
 const url=URL.createObjectURL(data),link=document.createElement('a');
 link.href=url;link.download=filename;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export function DrawingLayer({active,color,annotations,onStroke}:{active:boolean;color:string;annotations:Annotation[];onStroke:(points:[number,number][])=>void}) {
 const svg=useRef<SVGSVGElement>(null);
 const points=useRef<[number,number][]>([]),line=useRef<SVGPolylineElement>(null),pointer=useRef<number|null>(null);
 const toString=(input:[number,number][])=>input.map(([x,y])=>x*1000+','+y*1000).join(' ');
 const point=(e:PointerEvent<SVGSVGElement>):[number,number]=>{
  const rect=e.currentTarget.getBoundingClientRect();
  const clamp=(v:number)=>Math.max(0,Math.min(1,v));
  return [clamp((e.clientX-rect.left)/rect.width),clamp((e.clientY-rect.top)/rect.height)];
 };
 function clearStroke(surface:SVGSVGElement|null){
  const id=pointer.current;
  pointer.current=null;points.current=[];line.current?.removeAttribute('points');
  if(id!==null&&surface?.hasPointerCapture(id))surface.releasePointerCapture(id);
 }
 useLayoutEffect(()=>{
  const surface=svg.current;
  if(!active){clearStroke(surface);return;}
  return ()=>clearStroke(surface);
 },[active]);
 const strokes=annotations.flatMap(a=>a.kind==='stroke'?[a]:[]);
 if(!active&&!strokes.length)return null;
 return <svg ref={svg} className={'atlas-drawing'+(active?' is-drawing':'')} viewBox="0 0 1000 1000" preserveAspectRatio="none"
  aria-label="Screen-space annotations"
  onPointerDown={e=>{if(!active||e.button!==0||pointer.current!==null)return;pointer.current=e.pointerId;points.current=[point(e)];e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{if(pointer.current!==e.pointerId||points.current.length>=512)return;
   points.current.push(point(e));line.current?.setAttribute('points',toString(points.current));}}
  onPointerUp={e=>{if(pointer.current!==e.pointerId)return;const stroke=points.current;clearStroke(e.currentTarget);if(active)onStroke(stroke);}}
  onPointerCancel={e=>{if(pointer.current===e.pointerId)clearStroke(e.currentTarget);}}
  onLostPointerCapture={e=>{if(pointer.current===e.pointerId)clearStroke(e.currentTarget);}}>
  {strokes.map(a=><polyline key={a.id} points={toString(a.points)} stroke={a.color} vectorEffect="non-scaling-stroke"/>)}
  <polyline ref={line} stroke={color} vectorEffect="non-scaling-stroke"/>
 </svg>;
}
