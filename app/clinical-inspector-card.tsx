import {useMemo,useState} from 'react';
import {Activity,BookMarked,ClipboardList} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Separator} from '@/components/ui/separator';
import type {Part,SystemId} from './anatomy';
import {studyGuide} from './study-guide';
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
 const [readingId,setReadingId]=useState('');
 const selection=useMemo(()=>{
  const byId=new Map(parts.map(p=>[p.id,p]));
  return selectedIds.map(id=>byId.get(id)).filter((p):p is Part=>!!p);
 },[parts,selectedIds]);
 const piece=selection.length>1?selection.find(p=>p.id===readingId):selection[0];
 const label=piece?.name??name;
 const topic=piece?.system??system;
 const guide=studyGuide(label,topic);
 const mixed=!piece&&selection.some(p=>p.system!==system);
 const brief=useMemo(()=>clinicalBriefFor(label,topic),[label,topic]);
 const nearby=useMemo(
  ()=>showNearby?nearbyMeshes(parts,selectedIds,['arterial','venous','nervous'],6):[],
  [showNearby,parts,selectedIds],
 );

 const addStudyCard=()=>{
  try{
   const snap=readStudySnapshot();
   const card=makeFlashcard(
    guide.definition&&!guide.shared?`Describe ${label}.`:`Explain ${guide.title.toLowerCase()} in the context of ${label}.`,
    [guide.definition,guide.context,guide.reference?.title??'OpenStax Anatomy and Physiology 2e, chapter '+guide.chapter].filter(Boolean).join('\n\n'),
    topic,
   );
   saveStudy({...snap.state,flashcards:[card,...snap.state.flashcards]},snap.raw);
   setCardNotice('Flashcard saved to Study.');
  }catch(e){
   setCardNotice(e instanceof Error?e.message:'Could not save flashcard.');
  }
 };

 return <div className="clinical-inspector-card">
  {selection.length>1&&<label className="clinical-block">Study a selected piece
   <select className="w-full min-w-0" value={piece?.id??''} onChange={event=>setReadingId(event.target.value)}>
    <option value="">Selection overview</option>
    {selection.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
   </select>
  </label>}
  <section className="clinical-block highlight" aria-label="Structure anatomy">
   <h4>{label}</h4>
   {guide.shared&&<small>Shared anatomy of this group</small>}
   {guide.definition&&<p>{guide.definition}</p>}
   {guide.reference&&<a className="source-link" href={guide.reference.url} target="_blank" rel="noreferrer">{guide.reference.title}</a>}
   {!guide.definition&&<p>Individual description pending. {mixed?'Choose a piece above to study its anatomy.':'The lesson below covers the wider anatomy.'}</p>}
   {guide.related&&<>
    <h4>Related structure · {guide.related.name}</h4>
    <p>{guide.related.text}</p>
    <a className="source-link" href={guide.related.url} target="_blank" rel="noreferrer">Uberon definition</a>
   </>}
  </section>
  {!mixed&&<div className="clinical-block">
   <h4><Activity size={13}/>{guide.title}</h4>
   <p>{guide.context}</p>
   <a className="source-link" href={guide.url} target="_blank" rel="noreferrer">OpenStax Anatomy and Physiology 2e · Ch. {guide.chapter}</a>
  </div>}
  {guide.readings.length>0&&<div className="clinical-block">
   <h4>Textbook index · PDF pages</h4>
   {guide.readings.map(text=><p key={text}>{text}</p>)}
  </div>}
  {!mixed&&brief.hasEntry&&<details className="clinical-block">
   <summary>Clinical context · {brief.tissueLabel}</summary>
   <p>{brief.landmarks}</p><p>{brief.clinicalSignificance}</p>
   <p>{brief.plainSummary}</p><p>{brief.studentPearl}</p>
  </details>}
  <Separator className="!bg-[var(--ha-border)]"/>
  <div className="clinical-card-actions">
   <Button type="button" variant="outline" size="xs" onClick={()=>setShowNearby(v=>!v)}>
    {showNearby?'Hide nearby vessels & nerves':'Nearby arteries, veins & nerves'}
   </Button>
   <Button type="button" variant="outline" size="xs" onClick={onOpenConsult}><ClipboardList size={12}/> Visit handout</Button>
   <Button type="button" variant="outline" size="xs" disabled={mixed} onClick={addStudyCard}><BookMarked size={12}/> Save flashcard</Button>
  </div>
  {cardNotice&&<p className="clinical-card-notice" role="status">{cardNotice}</p>}
  {showNearby&&<div className="clinical-nearby-list">
   {nearby.length?nearby.map(p=><button type="button" key={p.id} onClick={()=>onPickPart(p.id,true)}>
    <span>{p.name}</span><small>{p.system}</small>
   </button>):<p>No nearby modeled neurovascular meshes within proximity range.</p>}
  </div>}
 </div>;
}
