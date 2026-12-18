export type Difficulty='beginner'|'student'|'advanced'|'professional';
export type Review='draft'|'in-review'|'approved'|'rejected';
export interface CourseLesson {id:string;title:string;description:string;objectives:string[];medicalModuleId?:string;references:string[];review:Review;difficulty:Difficulty[]}
export interface Course {id:string;title:string;subject:string;description:string;level:string;lessons:CourseLesson[];curriculumStatus:'exploratory'|'mapped'|'reviewed';}
export interface Question {id:string;type:'single-choice';stem:string;options:{id:string;text:string}[];answer:string;explanation:string;topic:string;difficulty:Difficulty;objective:string;structureIds:string[];references:string[];review:Review;estimatedSeconds:number;version:1}
export const curriculum:Course[]=[
 {id:'anatomy-foundations',title:'Anatomy foundations',subject:'Anatomy',description:'An exploratory collection drawn from current source-backed anatomy and physiology learning modules.',level:'Foundational',curriculumStatus:'exploratory',lessons:[
  {id:'cardiac-cycle',title:'Cardiac cycle',description:'A conceptual introduction to ventricular filling and ejection.',objectives:['Distinguish diastole from systole.'],medicalModuleId:'cardiac-cycle',references:['statpearls-cardiac-cycle'],review:'draft',difficulty:['beginner','student']},
  {id:'breathing-mechanics',title:'Breathing mechanics',description:'A schematic view of inspiration and expiration.',objectives:['Describe diaphragm movement during inspiration.'],medicalModuleId:'breathing-mechanics',references:['nhlbi-breathing'],review:'draft',difficulty:['beginner','student']},
 ]},
];
export const questionBank:Question[]=[
 {id:'cardiac-cycle-diastole-001',type:'single-choice',stem:'In the cited educational overview, what happens to the ventricles during diastole?',options:[{id:'a',text:'They relax and fill.'},{id:'b',text:'They contract and eject blood.'},{id:'c',text:'They stop receiving blood permanently.'},{id:'d',text:'The pulmonary arteries close for the entire phase.'}],answer:'a',explanation:'Diastole includes ventricular relaxation and filling. This question is a short educational summary and remains pending medical review.',topic:'Cardiac cycle',difficulty:'beginner',objective:'Distinguish ventricular filling from ejection.',structureIds:[],references:['statpearls-cardiac-cycle'],review:'draft',estimatedSeconds:30,version:1},
 {id:'breathing-inspiration-001',type:'single-choice',stem:'According to the linked NHLBI overview, what does the diaphragm do during inspiration?',options:[{id:'a',text:'Contracts and moves downward.'},{id:'b',text:'Relaxes and moves upward.'},{id:'c',text:'Closes the trachea.'},{id:'d',text:'Compresses the lungs directly.'}],answer:'a',explanation:'The NHLBI describes diaphragm contraction and downward movement during breathing in. This question remains pending medical review.',topic:'Breathing mechanics',difficulty:'beginner',objective:'Describe diaphragm movement during inspiration.',structureIds:[],references:['nhlbi-breathing'],review:'draft',estimatedSeconds:30,version:1},
];
export interface Attempt {id:string;questionId:string;correct:boolean;selected:string;answeredAt:string;mode:'practice'|'exam'}
export interface Flashcard {id:string;front:string;back:string;topic:string;structureIds:string[];references:string[];review:Review;createdAt:string;modifiedAt:string;dueAt:string;interval:number;ease:number;repetitions:number}
export interface PracticeSession {answers:Record<string,string>;submitted:boolean}
export interface StudyState {schema:1;practice?:PracticeSession;attempts:Attempt[];flashcards:Flashcard[];notes:{id:string;text:string;modifiedAt:string}[];bookmarks:string[]}
const STORAGE='human-atlas-learning-v1', MAX_BYTES=2_000_000,MAX_ITEMS=3000;
export const emptyStudy:StudyState={schema:1,attempts:[],flashcards:[],notes:[],bookmarks:[]};
function text(x:unknown,max:number):x is string{return typeof x==='string'&&x.length<=max;}
function byteLength(value:string){return new TextEncoder().encode(value).byteLength;}
export function newStudyId(){return typeof crypto!=='undefined'&&typeof crypto.randomUUID==='function'?crypto.randomUUID():'id-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,14);}
export function validateQuestion(x:unknown):Question{
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Question must be an object.');
 const q=x as Record<string,unknown>;
 if(!/^[a-z0-9-]{3,100}$/.test(String(q.id))||q.version!==1||q.type!=='single-choice'||!text(q.stem,1000)||!Array.isArray(q.options)||q.options.length<2||q.options.length>8||q.options.some(o=>!o||typeof o!=='object'||!text((o as {id?:unknown}).id,40)||!text((o as {text?:unknown}).text,300))||!q.options.some(o=>(o as {id:string}).id===q.answer)||!text(q.explanation,3000)||!text(q.topic,160)||!['beginner','student','advanced','professional'].includes(String(q.difficulty))||!text(q.objective,500)||!Array.isArray(q.structureIds)||q.structureIds.length>30||q.structureIds.some(id=>!text(id,180))||!Array.isArray(q.references)||q.references.some(id=>!text(id,120))||!['draft','in-review','approved','rejected'].includes(String(q.review))||typeof q.estimatedSeconds!=='number'||q.estimatedSeconds<5||q.estimatedSeconds>1800)throw Error('Invalid question record.');
 const options=q.options as Question['options'];
 if(typeof q.id!=='string'||!q.stem.trim()||!Number.isFinite(q.estimatedSeconds)||
  options.some(option=>!option.id.trim()||!option.text.trim())||new Set(options.map(option=>option.id)).size!==options.length)
  throw Error('Invalid or duplicate question options.');
 return structuredClone(q) as unknown as Question;
}
export function validateQuestionBank(input:unknown):Question[]{
 if(!Array.isArray(input)||!input.length)throw Error('No practice questions are available.');
 const questions=input.map(validateQuestion);
 if(new Set(questions.map(question=>question.id)).size!==questions.length)throw Error('The practice set has duplicate question IDs.');
 return questions;
}
function validatePractice(value:unknown):PracticeSession {
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid practice session.');
 const {answers,submitted}=value as Partial<PracticeSession>;
 if(typeof submitted!=='boolean'||!answers||typeof answers!=='object'||Array.isArray(answers))throw Error('Invalid practice session.');
 const entries=Object.entries(answers);
 if(entries.length>MAX_ITEMS||entries.some(([id,answer])=>!/^[a-z0-9-]{3,100}$/.test(id)||!text(answer,40)||!answer.trim()))
  throw Error('Invalid practice answers.');
 return {answers:Object.fromEntries(entries),submitted};
}

function validFlashcard(x:unknown):x is Flashcard{
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const c=x as Record<string,unknown>;
 return /^[a-z0-9-]{3,100}$/.test(String(c.id))&&text(c.front,1500)&&!!c.front.trim()&&text(c.back,3000)&&!!c.back.trim()&&text(c.topic,160)&&Array.isArray(c.structureIds)&&c.structureIds.length<=30&&c.structureIds.every(id=>text(id,180))&&Array.isArray(c.references)&&c.references.length<=30&&c.references.every(id=>text(id,120))&&['draft','in-review','approved','rejected'].includes(String(c.review))&&[c.createdAt,c.modifiedAt,c.dueAt].every(v=>typeof v==='string'&&Number.isFinite(Date.parse(v)))&&Number.isFinite(c.interval)&&Number(c.interval)>=0&&Number(c.interval)<=3650&&Number.isFinite(c.ease)&&Number(c.ease)>=1.3&&Number(c.ease)<=3&&Number.isInteger(c.repetitions)&&Number(c.repetitions)>=0&&Number(c.repetitions)<=1000;
}
export function validateStudyState(x:unknown):StudyState{
 if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid learning data.');
 const s=x as Record<string,unknown>;
 if(s.schema!==1||!Array.isArray(s.attempts)||!Array.isArray(s.flashcards)||!Array.isArray(s.notes)||!Array.isArray(s.bookmarks)||s.attempts.length>MAX_ITEMS||s.flashcards.length>MAX_ITEMS||s.notes.length>MAX_ITEMS||s.bookmarks.length>MAX_ITEMS)throw Error('Invalid learning data.');
 const attempts=s.attempts.map(a=>{
  if(!a||typeof a!=='object'||!text((a as Attempt).id,100)||!text((a as Attempt).questionId,100)||typeof (a as Attempt).correct!=='boolean'||!text((a as Attempt).selected,40)||!Number.isFinite(Date.parse((a as Attempt).answeredAt))||!['practice','exam'].includes((a as Attempt).mode))throw Error('Invalid answer history.');
  return structuredClone(a) as Attempt;
 });
 const cards=s.flashcards.filter(validFlashcard);
 if(cards.length!==s.flashcards.length)throw Error('Invalid flashcard.');
 const notes=s.notes.map(n=>{
  if(!n||typeof n!=='object'||!text((n as StudyState['notes'][number]).id,100)||!text((n as StudyState['notes'][number]).text,5000)||!Number.isFinite(Date.parse((n as StudyState['notes'][number]).modifiedAt)))throw Error('Invalid study note.');
  return structuredClone(n) as StudyState['notes'][number];
 });
 if(s.bookmarks.some(id=>!text(id,160)))throw Error('Invalid study bookmark.');
 const state:StudyState={schema:1,attempts,flashcards:cards,notes,bookmarks:[...new Set(s.bookmarks as string[])]};
 if(s.practice!==undefined)state.practice=validatePractice(s.practice);
 return state;
}
export interface StudySnapshot { state:StudyState; raw:string|null; error?:string }

export function readStudySnapshot(storage?:Storage):StudySnapshot {
 let raw:string|null=null;
 try {
  raw=(storage??localStorage).getItem(STORAGE);
  if(raw===null)return {state:emptyStudy,raw};
  if(byteLength(raw)>MAX_BYTES)throw Error('Study data is too large.');
  return {state:validateStudyState(JSON.parse(raw)),raw};
 } catch {
  return {state:emptyStudy,raw,error:'Saved study data could not be opened. Export the original file before restoring a working backup.'};
 }
}

export function saveStudy(state:StudyState,expectedRaw?:string|null,storage?:Storage):StudySnapshot {
 const checked=validateStudyState(state);
 const serialized=JSON.stringify(checked);
 if(byteLength(serialized)>MAX_BYTES)throw Error('Local learning storage limit reached. Export a backup and remove older records.');
 const target=storage??localStorage;
 if(expectedRaw!==undefined && target.getItem(STORAGE)!==expectedRaw) {
  throw Error('Study data changed in another window. Reopen Study to load the latest records.');
 }
 target.setItem(STORAGE,serialized);
 return {state:checked,raw:serialized};
}
export function scoreExam(questions:Question[],answers:Record<string,string>,policy:{correct:number;incorrect:number;unanswered:number}){
 if(!Number.isFinite(policy.correct)||!Number.isFinite(policy.incorrect)||!Number.isFinite(policy.unanswered)||[policy.correct,policy.incorrect,policy.unanswered].some(x=>x<0||x>100))throw Error('Invalid scoring policy.');
 const detail=questions.map(question=>({questionId:question.id,selected:answers[question.id]??'',status:!answers[question.id]?'unanswered':answers[question.id]===question.answer?'correct':'incorrect',marks:!answers[question.id]?policy.unanswered:answers[question.id]===question.answer?policy.correct:policy.incorrect}));
 return {detail,marks:detail.reduce((n,x)=>n+x.marks,0),maximum:questions.length*policy.correct,correct:detail.filter(x=>x.status==='correct').length,incorrect:detail.filter(x=>x.status==='incorrect').length,unanswered:detail.filter(x=>x.status==='unanswered').length};
}
export function reviewFlashcard(card:Flashcard,rating:1|2|3|4,now=new Date()):Flashcard{
 let repetitions=card.repetitions,interval=card.interval,ease=card.ease;
 if(rating===1){repetitions=0;interval=10/1440;}
 else if(rating===2){repetitions=Math.max(1,repetitions);interval=Math.max(1,interval*1.2);}
 else{repetitions++;interval=rating===4?(repetitions===1?4:repetitions===2?8:Math.round(interval*ease*1.3)):(repetitions===1?1:repetitions===2?6:Math.round(interval*ease));ease=Math.max(1.3,Math.min(3,ease+.1-(5-rating)*(.08+(5-rating)*.02)));}
 interval=Math.min(interval,3650);
 repetitions=Math.min(repetitions,1000);
 const due=new Date(now.getTime()+interval*86400000);
 return {...card,repetitions,interval,ease,dueAt:due.toISOString(),modifiedAt:now.toISOString()};
}
export function makeFlashcard(front:string,back:string,topic:string,now=new Date()):Flashcard{
 return {id:newStudyId(),front:front.trim(),back:back.trim(),topic:topic.trim(),structureIds:[],references:[],review:'draft',createdAt:now.toISOString(),modifiedAt:now.toISOString(),dueAt:now.toISOString(),interval:0,ease:2.5,repetitions:0};
}
export const educationStorageKey=STORAGE;
