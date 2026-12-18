import {useLayoutEffect,useRef,useState} from 'react';
import type {ChangeEvent,PointerEvent} from 'react';
import {MAX_SESSION_BYTES,measurementValue,type Annotation,type Measurement,type MeasurementKind,type SavedWorkspace,type WorkspaceData} from './workspace-data';
import type {Guide} from './guided';
import type {ImageRequest} from './image-export';
import type {ModelRecord} from './anatomy';
import {MovementStudy} from './movement-study';

export function downloadLocal(data:Blob,filename:string) {
 const url=URL.createObjectURL(data),link=document.createElement('a');
 link.href=url;link.download=filename;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
interface Props {
 sessions:SavedWorkspace[];selectedName?:string;selectedPart?:string;notes:string;annotations:Annotation[];
 measurements:Measurement[];guides:Guide[];model?:ModelRecord;
 showAnnotations:boolean;showMeasurements:boolean;orientation:boolean;
 action:(action:'save'|'preset'|'new'|'load'|'duplicate'|'rename'|'delete'|'export',name?:string,id?:string)=>void;
 onImport:(value:unknown)=>void; onError:(message:string)=>void;onNotes:(value:string)=>void;
 onAdd:(kind:'pin'|'label'|'arrow'|'stroke',text:string,color:string)=>void;
 onEdit:(id:string,text:string)=>void;onDelete:(id:string)=>void;onHistory:(action:'undo'|'redo')=>void;
 annotationHistory:{undo:boolean;redo:boolean};
 onMeasure:(kind:MeasurementKind)=>void;onClearMeasures:()=>void;
 onToggle:(kind:'annotations'|'measurements'|'orientation',value:boolean)=>void;
 onGuide:(guide:Guide,step:number)=>void;
 onCapture:(payload:Omit<ImageRequest,'done'>)=>void;onCompare:()=>void;
}

export function WorkspacePanel(p:Props) {
 const [tab,setTab]=useState<'sessions'|'notes'|'guided'|'motion'|'presentation'>('sessions');
 const [name,setName]=useState(p.selectedName||'Anatomy session');
 const [chosen,setChosen]=useState('');
 const [annotation,setAnnotation]=useState('');
 const [color,setColor]=useState('#17596b');
 const [scale,setScale]=useState(1);
 const [transparent,setTransparent]=useState(false);
 const [imageLabels,setImageLabels]=useState(false);
 const [imageNotes,setImageNotes]=useState(false);
 const [imageOrientation,setImageOrientation]=useState(false);
 const [guideIndex,setGuideIndex]=useState(0),[step,setStep]=useState(0);
 const guide=p.guides[guideIndex]??p.guides[0];
 const importFile=async (event:ChangeEvent<HTMLInputElement>)=>{
  const file=event.currentTarget.files?.[0];event.currentTarget.value='';
  if(!file)return;
  try{
   if(file.size>MAX_SESSION_BYTES)throw new Error('Workspace file exceeds 750 KB.');
   p.onImport(JSON.parse(await file.text()));
  }catch(error){p.onError(error instanceof Error?error.message:'Unable to import workspace.');}
 };
 return <div className="phase2-controls phase3-workspace">
  <nav className="phase2-buttons" aria-label="Workspace sections">
   {(['sessions','notes','guided','motion','presentation'] as const).map(id=><button key={id} aria-pressed={id===tab} onClick={()=>setTab(id)}>{id}</button>)}
  </nav>
  {tab==='sessions'&&<>
   <fieldset><legend>Local workspaces</legend>
    <label>Name <input value={name} maxLength={100} onChange={e=>setName(e.target.value)}/></label>
    <div className="phase2-buttons">
     <button onClick={()=>p.action('new')}>New workspace</button>
     <button disabled={!name.trim()} onClick={()=>p.action('save',name)}>Save session</button>
     <button disabled={!name.trim()} onClick={()=>p.action('preset',name)}>Save as preset</button>
     <button onClick={()=>p.action('export',name)}>Export current workspace</button>
    </div>
    <label>Import workspace <input type="file" accept=".json,application/json" onChange={importFile}/></label>
   </fieldset>
   <fieldset><legend>Saved sessions and presets</legend>
    <label>Saved workspace <select value={chosen} onChange={e=>setChosen(e.target.value)}>
     <option value="">Select a saved item</option>
     {p.sessions.map(({kind,workspace})=><option key={workspace.id} value={workspace.id}>{workspace.name} · {kind}</option>)}
    </select></label>
    <div className="phase2-buttons">
     <button disabled={!chosen} onClick={()=>p.action('load',undefined,chosen)}>Restore workspace</button>
     <button disabled={!chosen} onClick={()=>p.action('duplicate',undefined,chosen)}>Duplicate workspace</button>
     <button disabled={!chosen||!name.trim()} onClick={()=>p.action('rename',name,chosen)}>Rename workspace</button>
     <button disabled={!chosen} onClick={()=>{p.action('delete',undefined,chosen);setChosen('');}}>Delete saved workspace</button>
    </div>
   </fieldset>
   <label className="workspace-field">Session notes <textarea value={p.notes} maxLength={4000} onChange={e=>p.onNotes(e.target.value)}/></label>
   <p>Notes remain on this device unless you export a workspace. Keep patient details out of notes and annotations.</p>
  </>}
  {tab==='notes'&&<>
   <fieldset><legend>Annotations</legend>
    <p>{p.selectedPart?'Anchor · '+p.selectedPart:'Select a structure to anchor a note.'}</p>
    <label>Text <input value={annotation} maxLength={300} onChange={e=>setAnnotation(e.target.value)}/></label>
    <label>Color <input type="color" value={color} onChange={e=>setColor(e.target.value)}/></label>
    <div className="phase2-buttons">
     {(['pin','label','arrow'] as const).map(kind=><button key={kind} disabled={!p.selectedPart||!annotation.trim()} onClick={()=>{p.onAdd(kind,annotation.trim(),color);setAnnotation('');}}>Add {kind}</button>)}
     <button onClick={()=>p.onAdd('stroke','',color)}>Draw on viewport</button>
     <button disabled={!p.annotationHistory.undo} onClick={()=>p.onHistory('undo')}>Undo annotation</button>
     <button disabled={!p.annotationHistory.redo} onClick={()=>p.onHistory('redo')}>Redo annotation</button>
    </div>
    <label><input type="checkbox" checked={p.showAnnotations} onChange={e=>p.onToggle('annotations',e.target.checked)}/> Show annotations</label>
    {p.annotations.map((a,i)=><div className="annotation-row" key={a.id}>
     <span>{i+1} · {a.kind}</span>
     {a.kind!=='stroke'&&<input aria-label={'Edit annotation '+(i+1)} defaultValue={a.text} maxLength={300} onBlur={e=>{
      const next=e.target.value.trim();if(next&&next!==a.text)p.onEdit(a.id,next);
     }}/>}
     <button aria-label={'Delete annotation '+(i+1)} onClick={()=>p.onDelete(a.id)}>Delete</button>
    </div>)}
   </fieldset>
   <fieldset><legend>Measurements</legend>
    <div className="phase2-buttons"><button onClick={()=>p.onMeasure('distance')}>Measure distance</button>
     <button onClick={()=>p.onMeasure('angle')}>Measure angle</button><button onClick={p.onClearMeasures}>Clear measurements</button></div>
    <label><input type="checkbox" checked={p.showMeasurements} onChange={e=>p.onToggle('measurements',e.target.checked)}/> Show measurements</label>
    <p>Distances are displayed in scene units. Measurement pauses when anatomy is exploded.</p>
    <ol>{p.measurements.map(m=>{
     const value=measurementValue(m.kind,m.points);
     return <li key={m.id}>{value===undefined?'Degenerate angle':m.kind==='angle'?value.toFixed(1)+'°':value.toFixed(3)+' scene units'}</li>;
    })}</ol>
   </fieldset>
  </>}
  {tab==='guided'&&<fieldset><legend>Draft anatomy guides</legend>
   {!guide?<p>No source-backed guides for this model.</p>:<>
    <label>Module <select value={guideIndex} onChange={e=>{setGuideIndex(Number(e.target.value));setStep(0);}}>
     {p.guides.map((item,i)=><option key={item.title} value={i}>{item.title}</option>)}
    </select></label>
    <p>Draft educational material · medical review pending</p><p>{guide.objective}</p>
    <p>{guide.steps[step]?.text}</p>
    <div className="phase2-buttons">
     <button disabled={step===0} onClick={()=>{setStep(step-1);p.onGuide(guide,step-1);}}>Previous step</button>
     <button onClick={()=>p.onGuide(guide,step)}>Apply step {step+1}</button>
     <button disabled={step>=guide.steps.length-1} onClick={()=>{setStep(step+1);p.onGuide(guide,step+1);}}>Next step</button>
    </div>
    <a href={guide.reference} target="_blank" rel="noreferrer">Source reference</a>
   </>}
  </fieldset>}
  {tab==='motion'&&<MovementStudy/>}
  {tab==='presentation'&&<>
   <fieldset><legend>Viewport image</legend>
    <label>Image resolution <select value={scale} onChange={e=>setScale(Number(e.target.value))}>
     <option value={1}>Viewport size</option><option value={1.5}>1.5× viewport</option><option value={2}>2× viewport</option>
    </select></label>
    <label><input type="checkbox" checked={transparent} onChange={e=>setTransparent(e.target.checked)}/> Transparent background</label>
    <label><input type="checkbox" checked={imageLabels} onChange={e=>setImageLabels(e.target.checked)}/> Include visible structure labels</label>
    <label><input type="checkbox" checked={imageNotes} onChange={e=>setImageNotes(e.target.checked)}/> Include visible annotations and measurements</label>
    <label><input type="checkbox" checked={imageOrientation} onChange={e=>setImageOrientation(e.target.checked)}/> Include orientation indicator</label>
    <div className="phase2-buttons"><button onClick={()=>p.onCapture({scale,transparent,labels:imageLabels,annotations:imageNotes,orientation:imageOrientation})}>Download PNG</button>
     <button onClick={()=>{const toggle=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
      void toggle.catch(()=>p.onError('Fullscreen is unavailable in this browser.'));}}>Toggle fullscreen</button></div>
   </fieldset>
   <fieldset><legend>Compare models</legend>
    <label><input type="checkbox" checked={p.orientation} onChange={e=>p.onToggle('orientation',e.target.checked)}/> Show orientation indicator</label>
    <div className="phase2-buttons"><button disabled={!p.model} onClick={p.onCompare}>Open comparison</button></div>
   </fieldset>
  </>}
 </div>;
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
