import {useEffect,useRef,useState} from 'react';
import type {Appearance, Axis, Clip, ExplosionOptions, Quality, SceneState, SystemId, View} from './anatomy';
import {REGIONS} from './anatomy';
import {AXES} from './scene-options';
import type {History} from './dissection';

export const initialAppearance:Appearance = {hidden:[],opacity:1,color:'#69d4c1',clips:[],labels:false};

interface Props {
 initialSection?:string;
 state:SceneState;
 appearance:Appearance;
 systemOptions:{id:SystemId;name:string}[];
 history:History;
 canFocus:boolean;
 canFitVisible:boolean;
 onCameraPreset:(view:View)=>void;
 setState:(change:Partial<SceneState>)=>void;
 setAppearance:(change:Partial<Appearance>)=>void;
 action:(name:'undo'|'redo'|'reset'|'hideSelection'|'hideLayer'|'hideBand'|'showSelection'|'save'|'restore'|'saveCamera'|'restoreCamera'|'peel'|'focusSelection'|'fitVisible'|'resetCamera'|'restoreBodyView',system?:SystemId)=>void;
}
const views:[View,string][]=[
 ['three-quarter','Three-quarter'],['front','Front'],['back','Rear'],['left','Left'],
 ['side','Right'],['superior','Superior'],['inferior','Inferior'],
];

export function ViewerControls({initialSection,state,appearance,systemOptions,history,canFocus,canFitVisible,onCameraPreset,setState,setAppearance,action}:Props) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
   if(!initialSection)return;
   const target=[...host.current!.querySelectorAll('legend')].find(item=>item.textContent===initialSection);
   target?.scrollIntoView({block:'start'});
   target?.parentElement?.querySelector<HTMLElement>('input,button,select')?.focus({preventScroll:true});
  },[initialSection]);
  const [opacitySystem,setOpacitySystem]=useState<SystemId>(systemOptions[0]?.id??'skeletal');
  const explosion=state.explosion??{mode:'all',strength:1,direction:[0,0,0],system:'skeletal'};
  const updateExplosion=(change:Partial<ExplosionOptions>)=>setState({explosion:{...explosion,...change}});
  const changeClip = (axis:Axis,change:Partial<Clip>)=>{
    setAppearance({clips:appearance.clips.map(clip=>clip.axis===axis?{...clip,...change}:clip)});
  };
  return <div ref={host} className="phase2-controls">
   <fieldset><legend>Camera</legend>
    <label>View <select aria-label="Camera preset" value={state.view} onChange={e=>onCameraPreset(e.target.value as View)}>
     {views.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></label>
    <label><input type="checkbox" checked={!!state.orthographic} onChange={e=>setState({orthographic:e.target.checked})}/> Orthographic projection</label>
    <label>Rotation sensitivity <input type="range" min=".25" max="2" step=".25" value={state.sensitivity?.rotate??1}
      onChange={e=>setState({sensitivity:{rotate:e.target.valueAsNumber,zoom:state.sensitivity?.zoom??1}})}/></label>
    <label>Zoom sensitivity <input type="range" min=".25" max="2" step=".25" value={state.sensitivity?.zoom??1}
      onChange={e=>setState({sensitivity:{zoom:e.target.valueAsNumber,rotate:state.sensitivity?.rotate??1}})}/></label>
    <div className="phase2-buttons">
     <button type="button" onClick={()=>action('saveCamera')}>Save camera</button>
     <button type="button" onClick={()=>action('restoreCamera')}>Restore camera</button>
     <button type="button" disabled={!canFocus} onClick={()=>action('focusSelection')}>Focus selection</button>
     <button type="button" disabled={!canFitVisible} onClick={()=>action('fitVisible')}>Fit visible anatomy</button>
     <button type="button" onClick={()=>action('resetCamera')}>Reset camera</button>
    </div>
   </fieldset>
   <fieldset><legend>Display</legend>
    <label>Quality <select value={state.quality??'auto'} onChange={e=>setState({quality:e.target.value as Quality})}>
     <option value="auto">Automatic</option><option value="low">Low</option><option value="balanced">Balanced</option>
     <option value="high">High</option><option value="ultra">Ultra</option>
    </select></label>
    <label>Geometry band <select value={state.region??''} onChange={e=>setState({region:(e.target.value||undefined) as SceneState['region']})}>
     <option value="">Entire body</option>{REGIONS.map(r=><option value={r.id} key={r.id}>{r.name}</option>)}</select></label>
    <label>Opacity <input type="range" min=".12" max="1" step=".04" value={appearance.opacity}
     onChange={e=>setAppearance({opacity:e.target.valueAsNumber})}/></label>
    <label>Opacity system <select value={opacitySystem} onChange={e=>setOpacitySystem(e.target.value as SystemId)}>
     {systemOptions.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
    </select></label>
    <label>System opacity <input type="range" min=".04" max="1" step=".04" value={appearance.systemOpacity?.[opacitySystem]??1}
     onChange={e=>setAppearance({systemOpacity:{...appearance.systemOpacity,[opacitySystem]:e.target.valueAsNumber}})}/></label>
    <label>Selected opacity <input type="range" min=".04" max="1" step=".04" disabled={!state.selected.length}
     value={appearance.partOpacity?.[state.selected[0]]??1}
     onChange={e=>{const alpha=e.target.valueAsNumber;setAppearance({partOpacity:{...appearance.partOpacity,
      ...Object.fromEntries(state.selected.map(id=>[id,alpha]))},opaqueSelection:false});}}/></label>
    <label>Group opacity <input type="range" min=".04" max="1" step=".04" disabled={!state.scope?.length}
      value={appearance.groupOpacity?.alpha??1}
      onChange={e=>setAppearance({groupOpacity:{ids:state.scope??[],alpha:e.target.valueAsNumber}})}/></label>
    <label><input type="checkbox" checked={!!appearance.opaqueSelection}
     onChange={e=>setAppearance({opaqueSelection:e.target.checked})}/> Keep selected anatomy opaque</label>
    <label>Selection color <input type="color" value={appearance.color} onChange={e=>setAppearance({color:e.target.value})}/></label>
    <label><input type="checkbox" checked={appearance.labels} onChange={e=>setAppearance({labels:e.target.checked})}/> Label selected structures</label>
    <div className="phase2-buttons">
     <button type="button" onClick={()=>setAppearance({opacity:.28,ghost:false})}>X-ray opacity</button>
     <button type="button" aria-pressed={!!appearance.ghost} onClick={()=>setAppearance({ghost:!appearance.ghost,opacity:1})}>Ghost surroundings</button>
     <button type="button" aria-pressed={!!appearance.colorCoded} onClick={()=>setAppearance({colorCoded:!appearance.colorCoded})}>Color-coded bones &amp; regions</button>
     <small>{appearance.colorCoded?'Vessel key · Red arteries, blue veins. Colors indicate vessel type.':'Vessel tint · Lighter red for oxygen-rich blood, darker red for oxygen-poor blood. Illustrative only.'}</small>
     <button type="button" disabled={!state.selected.length}
      onClick={()=>setAppearance({colors:{...appearance.colors,...Object.fromEntries(state.selected.map(id=>[id,appearance.color]))}})}>Color selected structures</button>
     <button type="button" onClick={()=>setAppearance({opacity:1,color:initialAppearance.color,colors:{},colorCoded:false,ghost:false,groupOpacity:undefined,partOpacity:{},systemOpacity:{},opaqueSelection:false})}>Reset materials</button>
    </div>
   </fieldset>
   <fieldset><legend>Exploded views</legend>
    <label>Explosion scope <select value={explosion.mode} onChange={e=>updateExplosion({mode:e.target.value as ExplosionOptions['mode']})}>
     <option value="all">Visible anatomy</option><option value="selected" disabled={!state.selected.length}>Selection</option>
     <option value="system">System</option><option value="group" disabled={!state.scope?.length}>Active source group</option>
    </select></label>
    {explosion.mode==='system'&&<label>Explosion system <select value={explosion.system} onChange={e=>updateExplosion({system:e.target.value as SystemId})}>
     {systemOptions.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
    </select></label>}
    <label>Explosion distance <input type="range" min=".2" max="2.5" step=".1" value={explosion.strength} onChange={e=>updateExplosion({strength:e.target.valueAsNumber})}/></label>
    <label>Explosion direction <select value={JSON.stringify(explosion.direction)} onChange={e=>updateExplosion({direction:JSON.parse(e.target.value)})}>
     {[['[0,0,0]','Radial'],['[0,1,0]','Superior'],['[0,-1,0]','Inferior'],['[1,0,0]','Leftward'],['[-1,0,0]','Rightward'],['[0,0,1]','Anterior'],['[0,0,-1]','Posterior']].map(([direction,label])=><option key={direction} value={direction}>{label}</option>)}
    </select></label>
    <div className="phase2-buttons"><button onClick={()=>setState({explode:.8,rotate:false})}>Explode active scope</button>
     <button onClick={()=>setState({explode:0})}>Reassemble anatomy</button></div>
   </fieldset>
   <fieldset><legend>Dissection</legend>
    <div className="phase2-buttons">
     <button type="button" disabled={!state.selected.length} onClick={()=>action('hideSelection')}>Hide selection</button>
     <button type="button" disabled={!state.selected.length} onClick={()=>action('showSelection')}>Show selection</button>
     <button type="button" disabled={!history.past.length} onClick={()=>action('undo')}>Undo</button>
     <button type="button" disabled={!history.future.length} onClick={()=>action('redo')}>Redo</button>
     <button type="button" onClick={()=>action('reset')}>Restore all removed structures</button>
     <button type="button" onClick={()=>action('peel')}>Remove next display layer</button>
     <button type="button" onClick={()=>action('restoreBodyView')}>Restore body view</button>
     <button type="button" onClick={()=>action('save')}>Save dissection</button>
     <button type="button" onClick={()=>action('restore')}>Restore saved dissection</button>
     <button type="button" disabled={!state.region} onClick={()=>action('hideBand')}>Remove current band</button>
    </div>
    <label>Remove system <select value="" onChange={e=>action('hideLayer',e.target.value as SystemId)}>
     <option value="" disabled>Select a system</option>
     {systemOptions.map(option=><option key={option.id} value={option.id}>{option.name}</option>)}
    </select></label>
    <p>{history.hidden.length.toLocaleString()} structures removed · {history.past.length} undo steps</p>
   </fieldset>
   <fieldset><legend>Section planes</legend>
    <label><input type="checkbox" checked={!!appearance.planeGuides} onChange={e=>setAppearance({planeGuides:e.target.checked})}/> Show plane grids</label>
    <div className="phase2-buttons">
     <button onClick={()=>setAppearance({clips:[{axis:'sagittal',position:0,inverted:false}]})}>Midsagittal</button>
     <button onClick={()=>setAppearance({clips:[{axis:'sagittal',position:.08,inverted:false}]})}>Parasagittal</button>
     <button onClick={()=>setAppearance({clips:[{axis:'transverse',position:.85,inverted:false,thickness:.08}]})}>Transverse slab</button>
    </div>
    {AXES.map(axis=>{
     const clip=appearance.clips.find(p=>p.axis===axis);
     return <div key={axis} className="phase2-plane">
      <label><input type="checkbox" checked={!!clip} onChange={e=>setAppearance({
       clips:e.target.checked?[...appearance.clips,{axis,position:axis==='transverse'?.85:0,inverted:false}]:
        appearance.clips.filter(p=>p.axis!==axis),
      })}/> {axis[0].toUpperCase()+axis.slice(1)}</label>
      {clip&&<>
       <label>Position (m) <input type="range" min={axis==='transverse'?0:-.95} max={axis==='transverse'?1.9:.95}
        step=".01" value={clip.position} onChange={e=>changeClip(axis,{position:e.target.valueAsNumber})}/></label>
       {!clip.inverted&&<label>Section thickness <input type="range" min="0" max=".7" step=".01" value={clip.thickness??0}
        onChange={e=>changeClip(axis,{thickness:e.target.valueAsNumber})}/></label>}
       {axis==='oblique'&&<>
        <label>Oblique yaw <input type="range" min="-180" max="180" step="1" value={clip.yaw??0} onChange={e=>changeClip(axis,{yaw:e.target.valueAsNumber})}/></label>
        <label>Oblique pitch <input type="range" min="-90" max="90" step="1" value={clip.pitch??0} onChange={e=>changeClip(axis,{pitch:e.target.valueAsNumber})}/></label>
       </>}
       <label><input type="checkbox" checked={clip.inverted} onChange={e=>changeClip(axis,{inverted:e.target.checked})}/> Invert {axis}</label>
      </>}
     </div>;
    })}
    <div className="phase2-buttons"><button type="button" onClick={()=>setAppearance({clips:[]})}>Reset planes</button></div>
   </fieldset>
  </div>;
}
