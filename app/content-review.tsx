import {useState} from 'react';
import {downloadLocal} from './workspace-panel';

const decisions=[
 'Changes required','Incorrect','Insufficient evidence','Missing reference','Missing geometry',
 'Pending review','Recommend withdrawal','Recommend approval'
] as const;

export function ContentReview({kind,id,version,title,references}:{
 kind:'lesson'|'question';
 id:string;
 version:number;
 title:string;
 references:string[];
}) {
 const [decision,setDecision]=useState<typeof decisions[number]>('Changes required');
 const [note,setNote]=useState('');
 const [reviewer,setReviewer]=useState('');
 const [qualification,setQualification]=useState('');
 const [exported,setExported]=useState(false);
 return <details className="atlas-review">
  <summary>Record medical review feedback</summary>
  <p>Reviewing {title}, version {version}. Feedback exports locally for the maintainers to verify.</p>
  <label>Recommendation <select value={decision} onChange={event=>setDecision(decisions[event.target.selectedIndex])}>
   {decisions.map(item=><option key={item}>{item}</option>)}
  </select></label>
  <label>Claim, correction, or limitation <textarea maxLength={2000} value={note} onChange={event=>setNote(event.target.value)} required/></label>
  <label>Reviewer name (optional) <input maxLength={120} value={reviewer} onChange={event=>setReviewer(event.target.value)}/></label>
  <label>Relevant qualification (optional) <input maxLength={160} value={qualification} onChange={event=>setQualification(event.target.value)}/></label>
  <button type="button" disabled={!note.trim()} onClick={()=>{
   const review={
    schema:1,kind,id,version,title,referenceIds:references,
    recommendation:decision,comment:note.trim(),recordedAt:new Date().toISOString(),
    reviewer:reviewer.trim()||undefined,qualification:qualification.trim()||undefined,
    status:'unverified-feedback'
   };
   downloadLocal(new Blob([JSON.stringify(review,null,2)],{type:'application/json'}),id+'-review.json');
   setExported(true);
  }}>Download review feedback</button>
  {exported&&<p role="status">Feedback file prepared. Publication status still requires maintainer verification.</p>}
 </details>;
}
