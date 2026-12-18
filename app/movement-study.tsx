import {useEffect,useRef,useState} from 'react';

const joints=['Elbow','Knee'] as const;
export function MovementStudy(){
 const [joint,setJoint]=useState<typeof joints[number]>('Elbow');
 const [phase,setPhase]=useState(0);
 const [speed,setSpeed]=useState(1);
 const [playing,setPlaying]=useState(false);
 const elapsed=useRef(0);
 useEffect(()=>{
  if(!playing)return;
  let frame=0,last=0;
  const tick=(time:number)=>{
   if(last)elapsed.current=(elapsed.current+Math.min(.08,(time-last)/1000)*speed/3)%1;
   last=time;
   setPhase(elapsed.current);
   frame=requestAnimationFrame(tick);
  };
  frame=requestAnimationFrame(tick);
  return()=>cancelAnimationFrame(frame);
 },[playing,speed]);
 const movement=(1-Math.cos(phase*2*Math.PI))/2;
 const angle=(movement-.1)*1.5;
 const end=[150+65*Math.sin(angle),92+65*Math.cos(angle)];
 return <fieldset><legend>Illustrative joint movement</legend>
  <p>A two-segment hinge schematic. The atlas meshes stay fixed. Playback has no clinical angle or range-of-motion scale.</p>
  <label>Joint example <select value={joint} onChange={e=>{setJoint(e.target.value as typeof joint);setPlaying(false);setPhase(0);elapsed.current=0;}}>
   {joints.map(name=><option key={name}>{name}</option>)}</select></label>
  <svg className="motion-schematic" viewBox="0 0 300 180" role="img" aria-label={joint+' flexion and extension hinge schematic'}>
   <line x1="150" y1="24" x2="150" y2="92" stroke="currentColor" strokeWidth="12" strokeLinecap="round"/>
   <line x1="150" y1="92" x2={end[0]} y2={end[1]} stroke="#19758b" strokeWidth="12" strokeLinecap="round"/>
   <circle cx="150" cy="92" r="9" fill="#fff" stroke="currentColor" strokeWidth="4"/>
   <text x="18" y="94" fill="currentColor">{joint} hinge</text>
   <text x="18" y="153" fill="currentColor">{phase<=.5?'Flexion phase':'Extension phase'}</text>
  </svg>
  <label>Playback position <input type="range" min="0" max="1" step=".01" value={phase}
   onChange={e=>{setPlaying(false);elapsed.current=e.target.valueAsNumber;setPhase(elapsed.current);}}/></label>
  <label>Playback speed <select value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
   <option value=".5">0.5×</option><option value="1">1×</option><option value="2">2×</option></select></label>
  <div className="phase2-buttons"><button onClick={()=>setPlaying(p=>!p)}>{playing?'Pause':'Play movement'}</button>
   <button onClick={()=>{setPlaying(false);elapsed.current=0;setPhase(0);}}>Reset movement</button></div>
 </fieldset>;
}
