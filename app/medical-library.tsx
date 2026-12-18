import {useEffect,useMemo,useRef,useState} from 'react';
import {Pause,Play,RotateCcw,StepBack,StepForward} from 'lucide-react';
import {AnimationTimeline,type AnimationDefinition,type MedicalModule,validateAnimation,validateMedicalModule} from './medical-content';
import {StudioDialog} from './studio-shell';
import {fetchJson} from './atlas-catalog';
import {ContentReview} from './content-review';

const definitions:AnimationDefinition[]=[
 {schema:1,id:'cardiac-cycle',title:'Cardiac cycle',duration:12,loop:true,chapters:[0,6],reducedMotionSummary:'The ventricles alternate between a filling phase and a contraction and ejection phase.',cues:[
  {time:0,chapter:'Ventricular filling · diastole',text:'During diastole the ventricles relax and fill.',targets:[{kind:'phase',target:'diastole'},{kind:'flow',target:'inflow'}]},
  {time:6,chapter:'Contraction · systole',text:'During systole the ventricles contract and eject blood into the arteries.',targets:[{kind:'phase',target:'systole'},{kind:'flow',target:'outflow'}]},
 ]},
 {schema:1,id:'breathing-mechanics',title:'Breathing mechanics',duration:10,loop:true,chapters:[0,5],reducedMotionSummary:'Inspiration includes diaphragm contraction and downward movement. Expiration includes relaxation.',cues:[
  {time:0,chapter:'Inspiration',text:'The diaphragm contracts and moves down as the space in the chest increases.',targets:[{kind:'phase',target:'inspiration'},{kind:'flow',target:'inward'}]},
  {time:5,chapter:'Expiration',text:'The diaphragm relaxes and moves up as the chest space decreases.',targets:[{kind:'phase',target:'expiration'},{kind:'flow',target:'outward'}]},
 ]},
];
function sanitizeModules(input:unknown):MedicalModule[]{
 if(!input||typeof input!=='object'||Array.isArray(input)||(input as {schema?:unknown}).schema!==1||!Array.isArray((input as {modules?:unknown}).modules)||(input as {modules:unknown[]}).modules.length>100)throw Error('Invalid medical catalogue.');
 return (input as {modules:unknown[]}).modules.map(module=>validateMedicalModule({schema:1,module}));
}

export function MedicalLibrary({close,openModule,preferredModuleId,openSearch}:{close:()=>void;openModule:(module:MedicalModule)=>void;preferredModuleId?:string;openSearch:(term:string)=>void}) {
 const [modules,setModules]=useState<MedicalModule[]|null>(null),[error,setError]=useState('');
 useEffect(()=>{
  const abort=new AbortController();
  void fetchJson('/medical-modules.json',512_000,abort.signal).then(sanitizeModules)
   .then(data=>{if(!abort.signal.aborted)setModules(data);})
   .catch(error=>{if(!abort.signal.aborted)setError(String(error.message??error));});
  return()=>abort.abort();
 },[]);
 const preferred=modules?.find(module=>module.id===preferredModuleId);
 if(preferred)return <MedicalLesson module={preferred} onClose={close} openSearch={openSearch}/>;
 return <StudioDialog label="Medical learning" className="medical-library" onClose={close}>
  <div className="medical-library-content"><p className="medical-notice">Educational material · medical review pending</p>
   {error?<p role="alert">{error}</p>:!modules?<p role="status">Loading lessons…</p>:preferredModuleId?<p role="alert">This lesson is unavailable. Choose another available lesson below.</p>:null}
   {modules?.map(module=><article key={module.id}><span>{module.specialty} · Draft</span><h3>{module.title}</h3><p>{module.explanation}</p>
    <button type="button" onClick={()=>openModule(module)}>Open lesson</button><div className="medical-citations">{module.references.map(reference=><a key={reference.id} href={reference.url} target="_blank" rel="noreferrer">{reference.publisher} · {reference.published??'source'}</a>)}</div>
   </article>)}
   <section className="medical-limitations"><h3>Pathology research</h3><p>Asset and review readiness</p>
    <ul><li>Atherosclerosis · no licensed disease geometry verified · no reviewed module</li><li>Asthma · no licensed disease geometry verified · no reviewed module</li><li>Osteoarthritis · no licensed disease geometry verified · no reviewed module</li><li>Herniated disc · no licensed disease geometry verified · no reviewed module</li><li>Kidney stones · no licensed disease geometry verified · no reviewed module</li></ul>
   </section>
  </div>
 </StudioDialog>;
}

export function MedicalLesson({module,onClose,openSearch}:{module:MedicalModule;onClose:()=>void;openSearch:(term:string)=>void}) {
 const definition=useMemo(()=>validateAnimation(definitions.find(item=>item.id===module.animationId)),[module]);
 const player=useMemo(()=>new AnimationTimeline(definition),[definition]);
 const [,refresh]=useState(0),[speed,setSpeed]=useState(1);
 const previous=useRef<number|null>(null),frame=useRef(0);
 useEffect(()=>{
  if(!player.playing)return;
  const tick=(now:number)=>{
   const prior=previous.current;previous.current=now;
   if(prior!==null){player.advance(Math.min((now-prior)/1000,.1));refresh(v=>v+1);}
   frame.current=requestAnimationFrame(tick);
  };
  frame.current=requestAnimationFrame(tick);
  return()=>{cancelAnimationFrame(frame.current);previous.current=null;};
 },[player,player.playing]);
 const snapshot=player.snapshot(),phase=snapshot.cue?.targets.find(t=>t.kind==='phase')?.target??'';
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const progress=Math.round(snapshot.progress*100);
 return <StudioDialog label={module.title} className="medical-lesson" onClose={onClose}>
  <div className="medical-lesson-content">
   <p className="medical-notice">Illustrative educational animation · medical review pending</p>
   <p>{module.explanation}</p>
   {reduced&&<p className="medical-static-summary">{definition.reducedMotionSummary}</p>}
   <section className="lesson-stage" aria-label={definition.title+' schematic'}>
    <svg viewBox="0 0 400 210" role="img" aria-label={definition.title+' conceptual diagram'}>
     {module.id==='cardiac-cycle'?<>
      <path d="M198 43 C172 7 114 42 150 93 L200 143 L250 93 C286 42 228 7 202 43Z" fill={phase==='systole'?'#e69797':'#b87c9c'} stroke="currentColor" strokeWidth="3"/>
      <path d={phase==='systole'?'M190 108L112 177M210 108L288 177':'M115 173L184 113M285 173L216 113'} fill="none" stroke="#83c5d2" strokeWidth="7" strokeLinecap="round" className={reduced?'':'flow-path'}/>
      <text x="200" y="192" textAnchor="middle">{phase==='systole'?'Contraction and ejection':'Relaxation and filling'}</text>
     </>:<>
      <path d="M110 94 Q200 35 290 94 L279 163 Q200 197 121 163Z" fill="#f0b1b1" fillOpacity=".72" stroke="currentColor" strokeWidth="3"/>
      <path d={phase==='inspiration'?'M200 148V104':'M200 104V157'} stroke="#b6b2ff" strokeWidth="8" strokeLinecap="round"/>
      <path d={phase==='inspiration'?'M145 108L112 68M255 108L288 68':'M112 68L145 108M288 68L255 108'} stroke="#79bec6" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <text x="200" y="192" textAnchor="middle">Schematic thorax and diaphragm</text>
     </>}
    </svg>
    <strong aria-live="polite">{snapshot.cue?.chapter}</strong>
   </section>
   <p className="lesson-caption" aria-live="polite">{snapshot.cue?.text}</p>
   <div className="timeline-controls">
    <button type="button" aria-label="Restart lesson" onClick={()=>{player.stop();refresh(v=>v+1);}}><RotateCcw size={17}/></button>
    <button type="button" aria-label="Step backward" onClick={()=>{player.step(-1);refresh(v=>v+1);}}><StepBack size={17}/></button>
    <button type="button" aria-label={player.playing?'Pause lesson':'Play lesson'} aria-pressed={player.playing} onClick={()=>{player.playing?player.pause():player.play();refresh(v=>v+1);}}>
     {player.playing?<Pause size={17}/>:<Play size={17}/>}
    </button>
    <button type="button" aria-label="Step forward" onClick={()=>{player.step(1);refresh(v=>v+1);}}><StepForward size={17}/></button>
    <label>Speed <select value={speed} onChange={e=>{const value=Number(e.target.value);player.setSpeed(value);setSpeed(value);}}>
     {[.25,.5,1,1.5,2].map(value=><option key={value} value={value}>{value}×</option>)}</select></label>
   </div>
   <label className="timeline-scrubber">Lesson timeline <input type="range" min="0" max={definition.duration*1000} step="100" value={snapshot.time*1000}
    aria-valuetext={(snapshot.cue?.chapter??'Start')+', '+progress+'%'} onChange={e=>{player.seek(e.target.valueAsNumber/1000);refresh(v=>v+1);}}/>
    <output>{snapshot.cue?.chapter} · {progress}%</output></label>
   <h3>Learning objectives</h3><ul>{module.objectives.map(item=><li key={item}>{item}</li>)}</ul>
   <details><summary>Limits of this visualization</summary><p>{module.limitations}</p></details>
   <ContentReview kind="lesson" id={module.id} version={module.version} title={module.title} references={module.references.map(reference=>reference.id)}/>
   <h3>References</h3><ul className="lesson-references">{module.references.map(reference=><li key={reference.id}><a href={reference.url} target="_blank" rel="noreferrer">{reference.title}</a> · {reference.publisher} · {reference.accessed}</li>)}</ul>
   {module.id==='breathing-mechanics'&&<button type="button" onClick={()=>{onClose();openSearch('diaphragm');}}>Find diaphragm in the atlas</button>}
  </div>
 </StudioDialog>;
}
