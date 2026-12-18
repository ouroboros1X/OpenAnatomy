import {useEffect,useRef,useState} from 'react';
import type {Part} from './anatomy';
import type {AnatomyGroup,NavigationKind} from './exploration';
import {nearbyMeshes} from './exploration';

interface Props {
 groups:Record<NavigationKind,AnatomyGroup[]>;
 parts:Map<string,Part>;
 selected:string[];
 hidden:ReadonlySet<string>;
 onPick:(id:string,add?:boolean)=>void;
 onExplore:(group:AnatomyGroup)=>void;
 onRemove:(ids:string[])=>void;
 onRestore:(ids:string[])=>void;
 onExitIsolation?:()=>void;
 onShowDetails?:()=>void;
 onDismiss:()=>void;
}
const categories:NavigationKind[]=['systems','regions','structures','organs'];
export function ExplorationPanel({groups,parts,selected,hidden,onPick,onExplore,onRemove,onRestore,onExitIsolation,onShowDetails,onDismiss}:Props) {
 const [kind,setKind]=useState<NavigationKind>('systems');
 const [filter,setFilter]=useState('');
 const [expanded,setExpanded]=useState<string|null>(null);
 const [nearby,setNearby]=useState<Part[]>([]);
 const selectedPart=selected.length===1?parts.get(selected[0]):undefined;
 const list=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
  if(!selectedPart)return;
  const group=groups.systems.find(g=>g.ids.includes(selectedPart.id));
  if(group){
   setKind('systems');setExpanded(group.id);setFilter('');setNearby([]);
  }
 },[selectedPart,groups]);
 useEffect(()=>{
  if(expanded){list.current?.scrollIntoView({block:'nearest'});}
 },[expanded,selectedPart]);
 const term=filter.trim().toLowerCase();
 return <section className="exploration-panel glass" aria-label="Anatomical navigation">
  <header><h2>Explore anatomy</h2><button aria-label="Close anatomy navigation" onClick={onDismiss}>Close</button></header>
  <nav className="phase2-buttons" aria-label="Anatomy classifications">
   {categories.map(id=><button key={id} aria-pressed={kind===id} onClick={()=>{setKind(id);setExpanded(null);setNearby([]);}}>{id}</button>)}
  </nav>
  {(onExitIsolation||onShowDetails)&&<div className="phase2-buttons">{onExitIsolation&&<button type="button" onClick={onExitIsolation}>Restore surrounding anatomy</button>}{onShowDetails&&<button type="button" onClick={onShowDetails}>Structure details</button>}</div>}
  <label className="workspace-field">Filter structures <input type="search" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
  {selectedPart&&<p>Selected · {selectedPart.name}</p>}
  {groups[kind].map(group=>{
   const matches=group.ids.filter(id=>!term||parts.get(id)?.name.toLowerCase().includes(term));
   if(term&&!group.label.toLowerCase().includes(term)&&!matches.length)return null;
   const open=expanded===group.id;
   const canExplore=open&&group.ids.some(id=>!hidden.has(id));
   return <div key={group.id} className="atlas-group">
    <button type="button" aria-expanded={open} onClick={()=>{setExpanded(open?null:group.id);setNearby([]);}}>
     {group.label} <span>{term?matches.length:group.ids.length}</span>
    </button>
    {open&&<div className="atlas-group-body">
     {!!group.ids.length?<><div className="phase2-buttons">
      <button disabled={!canExplore} onClick={()=>onExplore(group)}>{kind==='organs'?'Explore organ':'Focus group'}</button>
      <button onClick={()=>onRemove(group.ids)}>Remove group</button>
      <button onClick={()=>onRestore(group.ids)}>Restore group</button>
      {kind==='organs'&&<button onClick={()=>setNearby(nearbyMeshes([...parts.values()],group.ids,['arterial','venous','nervous']))}>Nearby modeled nerves and vessels</button>}
     </div>
     {!canExplore&&<p>Restore a hidden member to explore this group.</p>}
     {group.concepts.length>0&&<p>{group.concepts.map(c=>c.id).join(' · ')}</p>}
     {nearby.length>0&&<div className="atlas-piece-list"><p>Sorted by bounding-box proximity</p>
      {nearby.map(p=><button key={p.id} onClick={()=>onPick(p.id,true)}>{p.name}</button>)}</div>}
     <div className="atlas-piece-list">
      {selectedPart&&matches.includes(selectedPart.id)&&!matches.slice(0,120).includes(selectedPart.id)&&
       <button ref={list} aria-current onClick={()=>onPick(selectedPart.id)}>{selectedPart.name}</button>}
      {matches.slice(0,120).map(id=><button key={id} ref={selectedPart?.id===id?list:undefined}
       aria-current={selectedPart?.id===id} onClick={e=>onPick(id,e.shiftKey)}>{parts.get(id)?.name}</button>)}
     </div>{matches.length>120&&<p>Filter to see the other {matches.length-120} members.</p>}</>:
      <p>No source-backed group in this model.</p>}
    </div>}
   </div>;
  })}
 </section>;
}
