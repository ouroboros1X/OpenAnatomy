import {useState} from 'react';
import {StudioDialog} from './studio-shell';

const lessons=[
 {title:'Move through the atlas',body:'Drag to orbit, right-drag to pan, and scroll or pinch to zoom. Use the camera buttons to switch to a known view.'},
 {title:'Find and inspect a structure',body:'Use Search to find a term such as femur. Select a result or tap a visible 3D structure to open its information. Change anatomical systems in the layers panel.'},
 {title:'Dissect and study',body:'The tool dock opens dissection and section views. Hide or restore anatomy as you explore. Open Study for draft practice questions, notes and flashcards.'},
 {title:'Use the atlas offline',body:'In Settings → Storage → Offline library and storage, download the reference pack you need. Export a personal backup to keep your study records. Medical content is educational and medical review is pending.'}
];
export default function QuickStart({close}:{close:()=>void}) {
 const [index,setIndex]=useState(0);
 const step=lessons[index];
 return <StudioDialog label="Quick start" className="atlas-settings" onClose={close}>
  <section className="settings-body">
   <p role="status">Step {index+1} of {lessons.length}</p>
   <h3>{step.title}</h3><p>{step.body}</p>
   <div className="settings-actions">
    <button type="button" onClick={close}>Skip guide</button>
    <button type="button" disabled={index===0} onClick={()=>setIndex(index-1)}>Back</button>
    <button type="button" onClick={()=>index===lessons.length-1?close():setIndex(index+1)}>{index===lessons.length-1?'Finish':'Next'}</button>
   </div>
  </section>
 </StudioDialog>;
}
