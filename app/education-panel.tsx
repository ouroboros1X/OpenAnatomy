import {useEffect,useMemo,useRef,useState} from 'react';
import {Download,Upload} from 'lucide-react';
import {curriculum,emptyStudy,educationStorageKey,readStudySnapshot,makeFlashcard,newStudyId,questionBank,reviewFlashcard,saveStudy,scoreExam,validateQuestionBank,type Question,type PracticeSession,type StudyState} from './education';
import {StudioDialog} from './studio-shell';
import {downloadLocal} from './workspace-panel';
import {ContentReview} from './content-review';

type Tab='learn'|'practice'|'cards'|'notes'|'progress';
const tabs:Tab[]=['learn','practice','cards','notes','progress'];
const sourceLinks:Record<string,{title:string;url:string}>={
 'statpearls-cardiac-cycle':{title:'Physiology, Cardiac Cycle · StatPearls / NCBI Bookshelf',url:'https://www.ncbi.nlm.nih.gov/books/NBK459327/'},
 'nhlbi-breathing':{title:'How the Lungs Work · NHLBI',url:'https://www.nhlbi.nih.gov/health/lungs/breathing-benefits'},
};

const scoring={correct:1,incorrect:0,unanswered:0};
const emptyPractice:PracticeSession={answers:{},submitted:false};
function loadPracticeBank():{questions:Question[];error?:string} {
 try{return {questions:validateQuestionBank(questionBank)};}
 catch(error){return {questions:[],error:error instanceof Error?error.message:'Could not load practice questions.'};}
}

export function EducationPanel({close,openLesson}:{close:()=>void;openLesson:(id:string)=>void}){
 const [snapshot,setSnapshot]=useState(()=>readStudySnapshot()),[tab,setTab]=useState<Tab>('learn');
 const {state}=snapshot;
 const [{questions,error:bankError}]=useState(loadPracticeBank);
 const [unsavedPractice,setUnsavedPractice]=useState<PracticeSession|null>(null);
 const {answers,submitted}=unsavedPractice??state.practice??emptyPractice;
 const [message,setMessage]=useState('');
 const [front,setFront]=useState(''),[back,setBack]=useState(''),[topic,setTopic]=useState('Anatomy'),[note,setNote]=useState('');
 const [reviewId,setReviewId]=useState<string|null>(null);
 const due=useMemo(()=>state.flashcards.filter(card=>Date.parse(card.dueAt)<=Date.now()),[state.flashcards]);
 const reviewCard=due.find(card=>card.id===reviewId)??due[0];
 const score=submitted?scoreExam(questions,answers,scoring):null;
 const scoreSummary=useRef<HTMLParagraphElement>(null);
 useEffect(()=>{
  if(tab==='practice'&&submitted)scoreSummary.current?.focus();
 },[tab,submitted]);
 function persist(next:StudyState,success?:string,replaceUnreadable=false) {
  try {
   if(snapshot.error&&!replaceUnreadable)throw Error(snapshot.error);
   setSnapshot(saveStudy(next,snapshot.raw));
   setMessage(success??'');
   return true;
  } catch(error) {
   setMessage(error instanceof Error ? error.message : 'Could not save study data.');
   return false;
  }
 }
 function updatePractice(practice:PracticeSession,attempts=state.attempts,success?:string){
  const saved=persist({...state,practice,attempts},success);
  setUnsavedPractice(saved?null:practice);
 }
 const recordAttempt=(retry=false)=>{
  if(bankError||(submitted&&!retry))return;
  const now=new Date().toISOString();
  const result=scoreExam(questions,answers,scoring);
  const answered=result.detail.filter(item=>item.status!=='unanswered');
  const attempts=answered.map(item=>({id:newStudyId(),questionId:item.questionId,correct:item.status==='correct',
   selected:answers[item.questionId],answeredAt:now,mode:'practice' as const}));
  updatePractice({answers,submitted:true},[...state.attempts,...attempts],
   attempts.length?'Practice results saved on this device.':'No answers were submitted.');
 };
 const addCard=()=>{
  if(!front.trim()||!back.trim())return;
  const card=makeFlashcard(front,back,topic);
  if(persist({...state,flashcards:[card,...state.flashcards]},'Flashcard saved on this device.')) {
   setFront('');setBack('');
  }
 };
 const rateCard=(rating:1|2|3|4)=>{
  if(!reviewCard)return;
  const changed=reviewFlashcard(reviewCard,rating);
  const next=due.find(card=>card.id!==changed.id);
  if(persist({...state,flashcards:state.flashcards.map(card=>card.id===changed.id?changed:card)},
   next?'Review saved. Continue when ready.':'Review saved. No more cards are due.'))setReviewId(next?.id??null);
 };
 const addNote=()=>{
  if(!note.trim())return;
  const next={id:newStudyId(),text:note.trim(),modifiedAt:new Date().toISOString()};
  if(persist({...state,notes:[next,...state.notes]},'Note saved on this device.'))setNote('');
 };
 const exportData=()=>downloadLocal(new Blob([JSON.stringify(state)],{type:'application/json'}),'human-atlas-learning-backup.json');
 const importData=async(file:File)=>{
  try {
   if(file.size>2_000_000)throw Error('File is larger than the 2 MB limit.');
   const backup:unknown=JSON.parse(await file.text());
   if(!window.confirm('Replace study records on this device with the contents of this backup?'))return;
   if(persist(backup as StudyState,'Learning backup imported.',true))setUnsavedPractice(null);
  } catch(error) {setMessage(error instanceof Error?error.message:'Invalid learning backup.');}
 };
 const answered=state.attempts.length,correct=state.attempts.filter(item=>item.correct).length;
 return <StudioDialog label="Study and practice" className="education-dialog" onClose={close}>
  <div className="education-panel">
   <p className="education-status">Personal study space · saved in this browser · content review pending</p>
   <nav className="education-tabs" aria-label="Study sections">{tabs.map(item=><button key={item} type="button" aria-current={tab===item?'page':undefined} onClick={()=>{setTab(item);setMessage('');}}>{item==='cards'?'Flashcards':item==='progress'?'Progress':item[0].toUpperCase()+item.slice(1)}</button>)}</nav>
   {snapshot.error&&<div role="alert"><p>{snapshot.error}</p>
    {snapshot.raw!==null&&<button type="button" onClick={()=>downloadLocal(new Blob([snapshot.raw!],{type:'application/octet-stream'}),'human-atlas-study-recovery.txt')}>Export original study file</button>}
   </div>}
   {message&&<p role="status" className="education-message">{message}</p>}
   {tab==='practice'&&unsavedPractice&&<p role="alert">This practice session is unsaved. Keep Study open to retain it.</p>}
   {tab==='learn'&&<section className="education-content"><h3>Exploratory curriculum</h3><p>Foundational anatomy and physiology. This small starter collection is not mapped to an accredited curriculum.</p>
    {curriculum.map(course=><article className="education-card" key={course.id}><span>{course.subject} · {course.level} · Draft</span><h4>{course.title}</h4><p>{course.description}</p>{course.lessons.map(lesson=><div className="education-lesson" key={lesson.id}><div><strong>{lesson.title}</strong><p>{lesson.description}</p><small>Medical review pending · {lesson.objectives.join(' ')}</small></div>{lesson.medicalModuleId&&<button type="button" onClick={()=>openLesson(lesson.medicalModuleId!)}>Open lesson</button>}</div>)}</article>)}
   </section>}
   {tab==='practice'&&<section className="education-content"><h3>Practice set</h3>{bankError?<p role="alert">{bankError}</p>:<><p>{questions.length} draft questions · 1 mark for correct, 0 for incorrect or unanswered · no penalty. This is not a validated examination.</p>
    {score&&<p className="education-score" ref={scoreSummary} tabIndex={-1}>Score: {score.marks}/{score.maximum} · {score.correct} correct · {score.incorrect} incorrect · {score.unanswered} unanswered</p>}
    {questions.map((question,index)=><fieldset className="education-question" key={question.id} disabled={submitted}><legend>{index+1}. {question.stem}</legend>{question.options.map(option=><label key={option.id}><input type="radio" name={question.id} value={option.id} checked={answers[question.id]===option.id} onChange={()=>updatePractice({answers:{...answers,[question.id]:option.id},submitted:false})}/>{option.text}</label>)}{submitted&&<div className="education-feedback"><strong>{answers[question.id]===question.answer?'Correct':answers[question.id]?'Review this answer':'Unanswered'}</strong><p>{question.explanation}</p><small>References: {question.references.map((id,i)=><span key={id}>{i>0?' · ':''}{sourceLinks[id]?<a href={sourceLinks[id].url} target="_blank" rel="noreferrer">{sourceLinks[id].title}</a>:id}</span>)} · Pending medical review</small></div>}</fieldset>)}
    {submitted&&questions.map(question=><ContentReview key={question.id} kind="question" id={question.id}
     version={question.version} title={question.stem} references={question.references}/>)}
    {!submitted?<button type="button" onClick={()=>recordAttempt()}>Submit practice</button>:<><button type="button" onClick={()=>updatePractice(emptyPractice)}>Try again</button>{unsavedPractice&&<button type="button" onClick={()=>recordAttempt(true)}>Retry saving result</button>}</>}</>}
   </section>}
   {tab==='cards'&&<section className="education-content"><h3>Flashcards</h3><p>{due.length} due · {state.flashcards.length} total. Review intervals use a simple, transparent local heuristic: Again is due in 10 minutes, Hard in at least a day, Good uses 1 then 6 days, and Easy starts at 4 days. This is an optional revision aid, not a validated learning protocol.</p>
    <form className="education-form" onSubmit={e=>{e.preventDefault();addCard();}}><label>Front<input value={front} maxLength={1500} onChange={e=>setFront(e.target.value)}/></label><label>Back<textarea value={back} maxLength={3000} onChange={e=>setBack(e.target.value)}/></label><label>Topic<input value={topic} maxLength={160} onChange={e=>setTopic(e.target.value)}/></label><button type="submit">Add flashcard</button></form>
    {reviewCard&&<article key={reviewCard.id} className="education-card"><span>Due review · {reviewCard.topic}</span><h4>{reviewCard.front}</h4><details><summary>Reveal answer</summary><p>{reviewCard.back}</p><div className="education-ratings">{(['Again','Hard','Good','Easy'] as const).map((label,index)=><button type="button" key={label} onClick={()=>rateCard((index+1) as 1|2|3|4)}>{label}</button>)}</div></details></article>}
    <h4>Your cards</h4>{state.flashcards.map(card=><article key={card.id} className="education-list-row"><strong>{card.front}</strong><span>{card.topic} · due {new Date(card.dueAt).toLocaleDateString()}</span><button type="button" onClick={()=>persist({...state,flashcards:state.flashcards.filter(item=>item.id!==card.id)})}>Delete</button></article>)}{state.flashcards.length===0&&<p>No flashcards yet.</p>}
   </section>}
   {tab==='notes'&&<section className="education-content"><h3>Private study notes</h3><p>Notes stay in this browser unless you export a backup. Avoid entering identifiable patient information.</p><form className="education-form" onSubmit={e=>{e.preventDefault();addNote();}}><label>New note<textarea value={note} maxLength={5000} onChange={e=>setNote(e.target.value)}/></label><button type="submit">Save note</button></form>{state.notes.map(item=><article className="education-card" key={item.id}><p>{item.text}</p><small>{new Date(item.modifiedAt).toLocaleString()}</small><button type="button" onClick={()=>persist({...state,notes:state.notes.filter(n=>n.id!==item.id)})}>Delete note</button></article>)}</section>}
   {tab==='progress'&&<section className="education-content"><h3>Your progress</h3><div className="education-metrics"><article><strong>{answered}</strong><span>answered</span></article><article><strong>{answered?Math.round(correct/answered*100):0}%</strong><span>personal accuracy</span></article><article><strong>{state.flashcards.length}</strong><span>flashcards</span></article><article><strong>{due.length}</strong><span>cards due</span></article></div><p>Progress is calculated only from this browser's saved practice attempts. It is not compared with other learners.</p><details><summary>Backup and restore</summary><p>Export includes saved answers, notes, and cards. The file may contain personal study information.</p><button type="button" onClick={exportData}><Download size={15}/> Export backup</button><label className="education-import"><Upload size={15}/> Import backup<input type="file" accept="application/json,.json" onChange={e=>{const file=e.target.files?.[0];if(file)void importData(file);e.currentTarget.value='';}}/></label><button type="button" onClick={()=>{if(window.confirm('Clear all local study records? Export a backup first if you need to keep them.')&&persist(emptyStudy,'Local learning data cleared.'))setUnsavedPractice(null);}}>Clear all local learning data</button><small>Storage key: {educationStorageKey} · bounded to 2 MB</small></details></section>}
  </div>
 </StudioDialog>;
}
