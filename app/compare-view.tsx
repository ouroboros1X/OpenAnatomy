import {useEffect,useMemo,useRef,useState} from 'react';
import {SYSTEMS,explanation,type Atlas,type CameraBookmark,type ModelRecord,type SceneState,type SystemId} from './anatomy';
import {fetchJson,validateAtlas} from './atlas-catalog';
import AnatomyScene from './scene';

export function CompareView({models,primary,linkedCamera,onClose,presentation}:{
 presentation:{stage:string;lights:readonly [number,number,number];reducedMotion:boolean};
 models:ModelRecord[];primary:string;linkedCamera:{current:CameraBookmark|null};onClose:()=>void;
}) {
 const modelList=models.filter(m=>m.id!==primary);
 const [id,setId]=useState(modelList[0]?.id??primary);
 const [linked,setLinked]=useState(false),[atlas,setAtlas]=useState<Atlas|null>(null);
 const [progress,setProgress]=useState(0),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 const [manifestRetry,setManifestRetry]=useState(0);
 const [system,setSystem]=useState<SystemId>('skeletal');
 const [selected,setSelected]=useState<string[]>([]);
 const [isolate,setIsolate]=useState(false);
 const camera=useRef<CameraBookmark|null>(null);
 const model=models.find(record=>record.id===id);
 useEffect(()=>{
  if(!model)return;
  const controller=new AbortController();
  setAtlas(null);setError('');setProgress(0);setSelected([]);setIsolate(false);
  fetchJson(model.manifest,5_000_000,controller.signal).then(data=>validateAtlas(data,model)).then(setAtlas)
   .catch(error=>{if(error.name!=='AbortError')setError(error.message);});
  return()=>controller.abort();
 },[model,manifestRetry]);
 const renderState=useMemo<SceneState>(()=>({visible:[system],selected,isolate,view:'three-quarter',
  rotate:false,explode:0,reset:0,quality:'balanced'}),[system,selected,isolate]);
 const tools=useMemo(()=>({linkedCamera:linked?linkedCamera:undefined,orientation:false,...presentation}),[linked,linkedCamera,presentation.stage,presentation.lights,presentation.reducedMotion]);
 const systems=atlas?SYSTEMS.filter(s=>s.id!=='pregnancy'&&atlas.parts.some(p=>p.system===s.id)):SYSTEMS.filter(s=>s.id!=='pregnancy');
 const picked=atlas?.parts.find(p=>p.id===selected[0]);
 const pickedSystem=picked?SYSTEMS.find(s=>s.id===picked.system):undefined;
 const pickedOverview=picked?explanation(picked.name,picked.system):'';
 return <section className="atlas-comparison" aria-label="Comparison viewport">
  {atlas&&<AnatomyScene atlas={atlas} state={renderState} cameraBookmark={camera} onProgress={setProgress}
   onError={setError} onSelect={part=>setSelected([part])} retry={retry} tools={tools}/>}
  <header className="comparison-controls glass">
   <h2>Compare anatomy</h2>
   <p className="comparison-primary">Main view · {models.find(item=>item.id===primary)?.title}</p>
   <label>Reference <select aria-label="Comparison model" value={id} onChange={e=>setId(e.target.value)}>
    {models.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
   </select></label>
   <label>System <select aria-label="Comparison system" value={system} onChange={e=>{setSystem(e.target.value as SystemId);setSelected([]);setIsolate(false);}}>
    {systems.map(item=><option value={item.id} key={item.id}>{item.name}</option>)}
   </select></label>
   <label><input type="checkbox" checked={linked} onChange={e=>setLinked(e.target.checked)}/> Follow main camera</label>
   <button onClick={onClose}>Close compare</button>
   {picked&&<div className="comparison-detail"><p>{picked.name} <button aria-pressed={isolate} onClick={()=>setIsolate(v=>!v)}>{isolate?'Show context':'Isolate'}</button></p><p className="comparison-primary">{pickedSystem?.name??picked.system} · {picked.conceptId}</p>{pickedOverview&&<p className="comparison-primary">{pickedOverview}</p>}</div>}
   {error?<p role="alert">{error} <button onClick={()=>atlas?setRetry(n=>n+1):setManifestRetry(n=>n+1)}>Retry comparison</button></p>:
    progress<100?<p role="status">Loading comparison · {progress}%</p>:null}
  </header>
 </section>;
}
