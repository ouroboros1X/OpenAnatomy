import {useState} from 'react';
import type {ModelRecord} from './anatomy';
import {downloadLocal} from './workspace-panel';

export function ReviewExport({model,ids,label}:{model:ModelRecord;ids:string[];label:string}){
 const [kind,setKind]=useState('label'),[note,setNote]=useState('');
 return <details className="atlas-review"><summary>Record a review issue</summary>
  <label>Issue <select value={kind} onChange={e=>setKind(e.target.value)}>
   <option value="label">Incorrect label</option><option value="missing">Missing structure</option>
   <option value="relationship">Incorrect relationship</option><option value="geometry">Geometry problem</option>
   <option value="description">Misleading explanation</option><option value="motion">Motion problem</option>
  </select></label>
  <label>Reviewer note <textarea value={note} maxLength={1500} onChange={e=>setNote(e.target.value)}/></label>
  <button disabled={!note.trim()} onClick={()=>{
   const record={version:1,status:'pending-medical-review',model:model.id,datasetVersion:model.version,release:model.manifest,
    reference:model.url,structures:ids,label,issue:kind,note:note.trim()};
   downloadLocal(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}),'human-atlas-review.json');
  }}>Download review issue</button>
 </details>;
}
