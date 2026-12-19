import {useMemo,useState} from 'react';
import {CheckCircle2,ClipboardList,Crosshair,Download,Eye,FileText,GraduationCap,ShieldCheck,Sparkles,Stethoscope,X} from 'lucide-react';
import type {Atlas,ModelRecord,Part,SystemId} from './anatomy';
import {SYSTEMS} from './anatomy';
import {clinicalBriefFor} from './clinical-briefs';
import {buildSpotterQuestion,CLINICAL_CASES,findCaseParts,type ClinicalCase,type SpotterItem,type SpotterRegion} from './clinical-cases';
import {resolveClinicalModules,type ResolvedClinicalModule} from './clinical-modules';
import {buildPatientHandoutHtml} from './patient-handout';

export type WorkbenchTab='cases'|'practical'|'consult';

interface Props {
 atlas:Atlas|null;
 model?:ModelRecord;
 selectedParts:Part[];
 chosenName?:string;
 initialTab?:WorkbenchTab;
 ghost:boolean;
 colorCoded:boolean;
 onToggleGhost:(v:boolean)=>void;
 onToggleColorCoded:(v:boolean)=>void;
 onInspectCase:(payload:{caseItem:ClinicalCase;module?:ResolvedClinicalModule;targetIds:string[]})=>void;
 onHighlightSpotter:(item:SpotterItem,revealed:boolean)=>void;
 onClearSpotter:()=>void;
 onCaptureSnapshot:(cb:(dataUrl?:string)=>void)=>void;
 onClose:()=>void;
}

const REGIONS:SpotterRegion[]=['All','Head & Skull','Thorax & Heart','Abdomen & Pelvis','Upper Limb','Lower Limb'];

export function ClinicalWorkbench({
 atlas,
 model,
 selectedParts,
 chosenName,
 initialTab='cases',
 ghost,
 colorCoded,
 onToggleGhost,
 onToggleColorCoded,
 onInspectCase,
 onHighlightSpotter,
 onClearSpotter,
 onCaptureSnapshot,
 onClose,
}:Props) {
 const [tab,setTab]=useState<WorkbenchTab>(initialTab);
 const [caseAnswers,setCaseAnswers]=useState<Record<string,number>>({});
 const [spotRegion,setSpotRegion]=useState<SpotterRegion>('Head & Skull');
 const [seenSpotters,setSeenSpotters]=useState<Set<string>>(()=>new Set());
 const [spotter,setSpotter]=useState<SpotterItem|null>(null);
 const [spotPick,setSpotPick]=useState<string|null>(null);
 const [spotScore,setSpotScore]=useState({attempted:0,correct:0});
 const [consultNote,setConsultNote]=useState('');
 const [consultBusy,setConsultBusy]=useState(false);

 const modules=useMemo(()=>atlas?resolveClinicalModules(atlas):[],[atlas]);
 const activePart=selectedParts[0];
 const activeSystem:SystemId=activePart?.system??'skeletal';
 const brief=useMemo(()=>activePart?clinicalBriefFor(chosenName||activePart.name,activeSystem):null,[activePart,chosenName,activeSystem]);

 const startNextSpotter=(region=spotRegion)=>{
  if(!atlas)return;
  const next=buildSpotterQuestion(atlas,region,seenSpotters)??buildSpotterQuestion(atlas,region,new Set());
  if(!next)return;
  setSeenSpotters(prev=>new Set([...prev,next.partId]));
  setSpotter(next);
  setSpotPick(null);
  onHighlightSpotter(next,false);
 };

 const answerSpotter=(choice:string)=>{
  if(!spotter||spotPick!==null)return;
  setSpotPick(choice);
  setSpotScore(s=>({attempted:s.attempted+1,correct:s.correct+(choice===spotter.answer?1:0)}));
  onHighlightSpotter(spotter,true);
 };

 const exportHandout=(printAfter=false)=>{
  if(!activePart||!brief)return;
  setConsultBusy(true);
  onCaptureSnapshot(snapshotUrl=>{
   setConsultBusy(false);
   const systemName=SYSTEMS.find(s=>s.id===activeSystem)?.name??activeSystem;
   const html=buildPatientHandoutHtml({
    structureName:chosenName||activePart.name,
    systemName,
    tissueLabel:brief.tissueLabel,
    plainSummary:brief.plainSummary,
    landmarks:brief.landmarks,
    visitNote:consultNote,
    snapshotUrl,
    modelTitle:model?.title,
   });
   const blob=new Blob([html],{type:'text/html;charset=utf-8'});
   const url=URL.createObjectURL(blob);
   if(printAfter){
    const w=window.open(url,'_blank','noopener,noreferrer');
    if(w){w.addEventListener('load',()=>{try{w.print();}catch{/* optional */}},{once:true});}
   }else{
    const a=document.createElement('a');
    a.href=url;
    a.download=`${(chosenName||activePart.name).toLowerCase().replace(/[^a-z0-9]+/g,'-')}-visit-summary.html`;
    a.click();
   }
   setTimeout(()=>URL.revokeObjectURL(url),4000);
  });
 };

 return <aside className="clinical-workbench glass" aria-label="US Hospital clinical and student workbench">
  <header className="workbench-head">
   <div>
    <span className="workbench-badge"><ShieldCheck size={12}/> Local-only · Zero PHI</span>
    <h2>Clinical &amp; Study Workbench</h2>
   </div>
   <button type="button" className="workbench-close" aria-label="Close clinical workbench" onClick={()=>{onClearSpotter();onClose();}}><X size={18}/></button>
  </header>

  <nav className="workbench-tabs" aria-label="Workbench modes">
   <button type="button" aria-pressed={tab==='cases'} onClick={()=>{onClearSpotter();setTab('cases');}}><Stethoscope size={14}/> Clinical Cases</button>
   <button type="button" aria-pressed={tab==='practical'} onClick={()=>setTab('practical')}><GraduationCap size={14}/> 3D Practical</button>
   <button type="button" aria-pressed={tab==='consult'} onClick={()=>{onClearSpotter();setTab('consult');}}><ClipboardList size={14}/> Patient Consult</button>
  </nav>

  <div className="workbench-body">
   {tab==='cases'&&<div className="workbench-cases">
    <p className="workbench-intro">US hospital clinical correlations &amp; USMLE clerkship vignettes. Click <strong>Inspect in 3D</strong> to isolate and orbit the exact anatomical structure.</p>
    {CLINICAL_CASES.map(c=>{
     const picked=caseAnswers[c.id];
     const answered=picked!==undefined;
     return <article className="case-card" key={c.id}>
      <span className="case-specialty">{c.specialty}</span>
      <h3>{c.title}</h3>
      <small className="case-setting">{c.setting}</small>
      <p className="case-vignette">{c.presentation}</p>
      <p className="case-question">{c.question}</p>
      <div className="case-options">
       {c.options.map((opt,idx)=>{
        const cls=answered?(idx===c.answerIndex?'is-correct':idx===picked?'is-wrong':''):'';
        return <button key={opt} type="button" className={cls} disabled={answered}
         onClick={()=>setCaseAnswers(prev=>({...prev,[c.id]:idx}))}>{opt}</button>;
       })}
      </div>
      {answered&&<div className="case-rationale">
       <strong>{picked===c.answerIndex?'Correct clinical correlation':'Review anatomy correlation'}</strong>
       <p>{c.rationale}</p>
       <a href={c.referenceUrl} target="_blank" rel="noreferrer">{c.referenceLabel}</a>
      </div>}
      <div className="case-actions">
       <button type="button" className="workbench-primary" disabled={!atlas} onClick={()=>{
        if(!atlas)return;
        const mod=modules.find(m=>m.id===c.moduleId);
        const targetIds=findCaseParts(atlas,c.targetPattern,mod);
        onInspectCase({caseItem:c,module:mod,targetIds});
       }}><Crosshair size={14}/> Inspect in 3D</button>
      </div>
     </article>;
    })}
   </div>}

   {tab==='practical'&&<div className="workbench-practical">
    <div className="practical-controls">
     <label>Body region
      <select value={spotRegion} onChange={e=>{const next=e.target.value as SpotterRegion;setSpotRegion(next);setSpotter(null);setSpotPick(null);}}>
       {REGIONS.map(r=><option key={r} value={r}>{r}</option>)}
      </select>
     </label>
     <div className="practical-score"><span>Score</span><strong>{spotScore.correct}/{spotScore.attempted}</strong></div>
    </div>
    {!spotter?<div className="practical-empty">
     <GraduationCap size={28}/>
     <h3>Interactive 3D Anatomy Spotter</h3>
     <p>Isolates and frames real structures from {spotRegion} while hiding names in the HUD—just like a US medical school gross anatomy practical.</p>
     <button type="button" className="workbench-primary" disabled={!atlas} onClick={()=>startNextSpotter(spotRegion)}>Start 3D practical question</button>
    </div>:<article className="spotter-card">
     <span className="case-specialty">{spotter.region} · Pin Identification</span>
     <h3>Identify the highlighted 3D structure</h3>
     <p className="workbench-intro">Drag or scroll in the 3D viewport beside this panel to examine surrounding landmarks before answering.</p>
     <div className="case-options">
      {spotter.options.map(opt=>{
       const answered=spotPick!==null;
       const cls=answered?(opt===spotter.answer?'is-correct':opt===spotPick?'is-wrong':''):'';
       return <button key={opt} type="button" className={cls} disabled={answered} onClick={()=>answerSpotter(opt)}>{opt}</button>;
      })}
     </div>
     {spotPick!==null&&<div className="case-rationale">
      <strong><CheckCircle2 size={14}/> {spotPick===spotter.answer?'Correct':'Answer: '+spotter.answer}</strong>
      {(()=>{const b=clinicalBriefFor(spotter.answer,spotter.system);return <><p>{b.plainSummary}</p><small><strong>High-yield pearl:</strong> {b.studentPearl}</small></>;})()}
     </div>}
     <div className="case-actions">
      <button type="button" className="workbench-primary" onClick={()=>startNextSpotter(spotRegion)}>Next 3D structure</button>
      <button type="button" onClick={()=>{setSpotter(null);setSpotPick(null);onClearSpotter();}}>Exit practical</button>
     </div>
    </article>}
   </div>}

   {tab==='consult'&&<div className="workbench-consult">
    <div className="consult-toggles">
     <button type="button" aria-pressed={ghost} onClick={()=>onToggleGhost(!ghost)}><Eye size={14}/> X-Ray Ghost Body</button>
     <button type="button" aria-pressed={colorCoded} onClick={()=>onToggleColorCoded(!colorCoded)}><Sparkles size={14}/> Differentiated Colors</button>
    </div>
    {activePart&&brief?<>
     <article className="consult-card">
      <span className="case-specialty">{brief.tissueLabel}</span>
      <h3>{chosenName||activePart.name}</h3>
      <p><strong>Plain-language patient summary:</strong> {brief.plainSummary}</p>
      <p><strong>Clinical landmarks:</strong> {brief.landmarks}</p>
      <p><strong>Clinical context:</strong> {brief.clinicalSignificance}</p>
     </article>
     <label className="consult-notes">Care-team visual explanation note (offline · avoid patient identifiers)
      <textarea rows={3} maxLength={800} value={consultNote} onChange={e=>setConsultNote(e.target.value)}
       placeholder="Example: Highlighted C4–C5 disc space and nearby spinal nerve root prior to physical therapy / surgical review."/>
     </label>
     <div className="case-actions">
      <button type="button" className="workbench-primary" disabled={consultBusy} onClick={()=>exportHandout(false)}><Download size={14}/> {consultBusy?'Preparing…':'Download Patient Handout'}</button>
      <button type="button" disabled={consultBusy} onClick={()=>exportHandout(true)}><FileText size={14}/> Print Visit Sheet</button>
     </div>
    </>:<div className="practical-empty">
     <Stethoscope size={28}/>
     <h3>Select any structure in 3D</h3>
     <p>Tap an organ, bone, vessel, or joint in the 3D viewer to generate plain-language patient explanations, surgical landmarks, and an offline visual handout.</p>
    </div>}
    <p className="consult-disclaimer">US Clinical Governance: Educational &amp; bedside counseling aid only. Not cleared as a diagnostic PACS/DICOM device. Zero cloud transmission or PHI retention.</p>
   </div>}
  </div>
 </aside>;
}
