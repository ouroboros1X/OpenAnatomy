import {useMemo,useState} from 'react';
import {Activity,BookMarked,ClipboardList,GraduationCap,Stethoscope} from 'lucide-react';
import type {Part,SystemId} from './anatomy';
import {clinicalBriefFor} from './clinical-briefs';
import {nearbyMeshes} from './exploration';
import {makeFlashcard,readStudySnapshot,saveStudy} from './education';

export type WorkspaceRole='clinical'|'consult'|'student';

export function ClinicalInspectorCard({
 role,
 name,
 system,
 parts,
 selectedIds,
 onPickPart,
 onOpenConsult,
}: {
 role:WorkspaceRole;
 name:string;
 system:SystemId;
 parts:Part[];
 selectedIds:string[];
 onPickPart:(id:string,add?:boolean)=>void;
 onOpenConsult:()=>void;
}) {
 const [showNearby,setShowNearby]=useState(false);
 const [cardNotice,setCardNotice]=useState('');
 const brief=useMemo(()=>clinicalBriefFor(name,system),[name,system]);
 const nearby=useMemo(
  ()=>showNearby?nearbyMeshes(parts,selectedIds,['arterial','venous','nervous'],6):[],
  [showNearby,parts,selectedIds],
 );

 const addStudyCard=()=>{
  try{
   const snap=readStudySnapshot();
   const card=makeFlashcard(
    `${name} — clinical landmarks & high-yield relevance?`,
    `${brief.landmarks}\n\nPearl: ${brief.studentPearl}`,
    system,
   );
   saveStudy({...snap.state,flashcards:[card,...snap.state.flashcards]},snap.raw);
   setCardNotice('Flashcard saved to Study.');
  }catch(e){
   setCardNotice(e instanceof Error?e.message:'Could not save flashcard.');
  }
 };

 return <div className="clinical-inspector-card">
  <div className="clinical-tissue-pill"><Activity size={13}/><span>{brief.tissueLabel}</span></div>
  {role==='consult'?<>
   <div className="clinical-block">
    <h4><Stethoscope size={13}/> Patient-friendly explanation</h4>
    <p>{brief.plainSummary}</p>
   </div>
   <div className="clinical-block">
    <h4>Key landmarks for visit</h4>
    <p>{brief.landmarks}</p>
   </div>
  </>:role==='student'?<>
   <div className="clinical-block highlight">
    <h4><GraduationCap size={13}/> High-yield board pearl</h4>
    <p>{brief.studentPearl}</p>
   </div>
   <div className="clinical-block">
    <h4>Anatomical landmarks</h4>
    <p>{brief.landmarks}</p>
   </div>
   <div className="clinical-block">
    <h4>Clinical correlation</h4>
    <p>{brief.clinicalSignificance}</p>
   </div>
  </>:<>
   <div className="clinical-block highlight">
    <h4><Stethoscope size={13}/> Clinical &amp; surgical significance</h4>
    <p>{brief.clinicalSignificance}</p>
   </div>
   <div className="clinical-block">
    <h4>Anatomical landmarks</h4>
    <p>{brief.landmarks}</p>
   </div>
   <div className="clinical-block">
    <h4>Patient explanation</h4>
    <p>{brief.plainSummary}</p>
   </div>
  </>}
  <div className="clinical-card-actions">
   <button type="button" onClick={()=>setShowNearby(v=>!v)}>
    {showNearby?'Hide nearby vessels & nerves':'Nearby arteries, veins & nerves'}
   </button>
   <button type="button" onClick={onOpenConsult}><ClipboardList size={13}/> Visit handout</button>
   <button type="button" onClick={addStudyCard}><BookMarked size={13}/> Save flashcard</button>
  </div>
  {cardNotice&&<p className="clinical-card-notice" role="status">{cardNotice}</p>}
  {showNearby&&<div className="clinical-nearby-list">
   {nearby.length?nearby.map(p=><button type="button" key={p.id} onClick={()=>onPickPart(p.id,true)}>
    <span>{p.name}</span><small>{p.system}</small>
   </button>):<p>No nearby modeled neurovascular meshes within proximity range.</p>}
  </div>}
 </div>;
}
