import {useMemo,useState} from 'react';
import {Activity,BookMarked,ClipboardList,Stethoscope} from 'lucide-react';
import {Badge} from '@/components/ui/badge';
import {Button} from '@/components/ui/button';
import {Separator} from '@/components/ui/separator';
import type {Part,SystemId} from './anatomy';
import {structureNote} from './structure-notes';
import {clinicalBriefFor} from './clinical-briefs';
import {nearbyMeshes} from './exploration';
import {makeFlashcard,readStudySnapshot,saveStudy} from './education';


export function ClinicalInspectorCard({
 name,
 system,
 parts,
 selectedIds,
 onPickPart,
 onOpenConsult,
}: {
 name:string;
 system:SystemId;
 parts:Part[];
 selectedIds:string[];
 onPickPart:(id:string,add?:boolean)=>void;
 onOpenConsult:()=>void;
}) {
 const [showNearby,setShowNearby]=useState(false);
 const [cardNotice,setCardNotice]=useState('');
 const note=structureNote(name);
 const brief=useMemo(()=>clinicalBriefFor(name,system),[name,system]);
 const nearby=useMemo(
  ()=>showNearby?nearbyMeshes(parts,selectedIds,['arterial','venous','nervous'],6):[],
  [showNearby,parts,selectedIds],
 );

 const addStudyCard=()=>{
  try{
   const snap=readStudySnapshot();
   const card=makeFlashcard(
    note?`Describe ${name}.`:`${name} — clinical landmarks & high-yield relevance?`,
    note?note.text:`${brief.landmarks}\n\nPearl: ${brief.studentPearl}`,
    system,
   );
   saveStudy({...snap.state,flashcards:[card,...snap.state.flashcards]},snap.raw);
   setCardNotice('Flashcard saved to Study.');
  }catch(e){
   setCardNotice(e instanceof Error?e.message:'Could not save flashcard.');
  }
 };

 return <div className="clinical-inspector-card">
  <div className="flex items-center justify-between gap-2">
   <Badge variant="outline" className="clinical-tissue-pill !border-[var(--ha-border)] !bg-[var(--ha-surface)] !text-[var(--ha-link)]">
    <Activity size={12}/><span>{brief.tissueLabel}</span>
   </Badge>
  </div>

   {note&&<section className="clinical-block highlight" aria-label="Structure anatomy">
    <h4>Structure and function</h4>
    <p>{note.text}</p>
    <a className="source-link" href={note.url} target="_blank" rel="noreferrer">{note.title}</a>
    {note.reading&&<p>Further reading · {note.reading}</p>}
   </section>}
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
  <details className="clinical-block">
   <summary>Study note</summary><p>{brief.studentPearl}</p>
  </details>
  <Separator className="!bg-[var(--ha-border)]"/>
  <div className="clinical-card-actions">
   <Button type="button" variant="outline" size="xs" onClick={()=>setShowNearby(v=>!v)}>
    {showNearby?'Hide nearby vessels & nerves':'Nearby arteries, veins & nerves'}
   </Button>
   <Button type="button" variant="outline" size="xs" onClick={onOpenConsult}><ClipboardList size={12}/> Visit handout</Button>
   <Button type="button" variant="outline" size="xs" onClick={addStudyCard}><BookMarked size={12}/> Save flashcard</Button>
  </div>
  {cardNotice&&<p className="clinical-card-notice" role="status">{cardNotice}</p>}
  {showNearby&&<div className="clinical-nearby-list">
   {nearby.length?nearby.map(p=><button type="button" key={p.id} onClick={()=>onPickPart(p.id,true)}>
    <span>{p.name}</span><small>{p.system}</small>
   </button>):<p>No nearby modeled neurovascular meshes within proximity range.</p>}
  </div>}
 </div>;
}
