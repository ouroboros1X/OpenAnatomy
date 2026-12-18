export type ReviewStatus='draft'|'in-review'|'approved'|'rejected';
export type Audience='general'|'student'|'professional';
export type Specialty='cardiology'|'respiratory'|'musculoskeletal'|'gastroenterology'|'renal'|'neurology';
export interface MedicalReference {id:string;title:string;url:string;publisher:string;published?:string;accessed:string}
export interface Translation {locale:string;title:string;summary:string;objectives:string[];status:ReviewStatus}
export interface MedicalModule {
 id:string;version:number;title:string;aliases:string[];specialty:Specialty;system:string;region:string;
 structureIds:string[];objectives:string[];explanation:string;geometry:[];animationId?:string;conditions:string[];
 references:MedicalReference[];license:string;review:ReviewStatus;reviewer?:string;limitations:string;
 audience:Audience[];translations:Translation[];
}
export interface TrackTarget {kind:'caption'|'phase'|'flow'|'opacity';target:string}
export interface AnimationCue {time:number;text:string;chapter?:string;targets:TrackTarget[]}
export interface AnimationDefinition {schema:1;id:string;title:string;duration:number;loop:boolean;chapters:number[];cues:AnimationCue[];reducedMotionSummary:string}
const id=/^[a-z0-9][a-z0-9-]{1,79}$/;
function record(x:unknown):x is Record<string,unknown>{return !!x&&typeof x==='object'&&!Array.isArray(x);}
function text(x:unknown,max=5000):x is string{return typeof x==='string'&&x.length<=max;}
export function validateMedicalModule(x:unknown):MedicalModule {
 if(!record(x)||x.schema!==1)throw Error('Unsupported medical module schema.');
 const m=x.module;
 if(!record(m)||!id.test(String(m.id))||m.version!==1||!text(m.title,180)||!text(m.explanation)||
  !text(m.limitations)||!text(m.system,80)||!text(m.region,80)||!text(m.license,180)||
  !Array.isArray(m.aliases)||m.aliases.some(v=>!text(v,180))||
  !Array.isArray(m.structureIds)||m.structureIds.some(v=>!text(v,180))||
  !Array.isArray(m.objectives)||m.objectives.length>12||m.objectives.some(v=>!text(v,400))||
  !Array.isArray(m.conditions)||m.conditions.some(v=>!id.test(String(v)))||
  !Array.isArray(m.references)||m.references.length>30||m.references.some(r=>!record(r)||!id.test(String(r.id))||!text(r.title,300)||!text(r.url,500)||!/^https:\/\//.test(String(r.url))||!text(r.publisher,120)||!text(r.accessed,20))||
  !Array.isArray(m.audience)||m.audience.some(v=>!['general','student','professional'].includes(String(v)))||
  !Array.isArray(m.translations)||m.translations.some(v=>!record(v)||!text(v.locale,20)||!text(v.title,180)||!text(v.summary)||!Array.isArray(v.objectives)||!['draft','in-review','approved','rejected'].includes(String(v.status)))||
  !['cardiology','respiratory','musculoskeletal','gastroenterology','renal','neurology'].includes(String(m.specialty))||
  !['draft','in-review','approved','rejected'].includes(String(m.review))||!Array.isArray(m.geometry)||m.geometry.length!==0)throw Error('Invalid medical module metadata or unsupported asset reference.');
 return structuredClone(m) as unknown as MedicalModule;
}
export function validateAnimation(x:unknown):AnimationDefinition {
 if(!record(x)||x.schema!==1||!id.test(String(x.id))||!text(x.title,180)||typeof x.duration!=='number'||!Number.isFinite(x.duration)||x.duration<1||x.duration>600||typeof x.loop!=='boolean'||!Array.isArray(x.chapters)||x.chapters.length>32||x.chapters.some(t=>typeof t!=='number'||!Number.isFinite(t)||t<0||t>Number(x.duration))||!Array.isArray(x.cues)||x.cues.length>256||!text(x.reducedMotionSummary,1000))throw Error('Invalid animation definition.');
 let previous=-1;
 for(const cue of x.cues){
  if(!record(cue)||typeof cue.time!=='number'||!Number.isFinite(cue.time)||cue.time<previous||cue.time>x.duration||!text(cue.text,1000)||!Array.isArray(cue.targets)||cue.targets.length>24)throw Error('Invalid timeline cue.');
  previous=cue.time;
  for(const target of cue.targets)if(!record(target)||!['caption','phase','flow','opacity'].includes(String(target.kind))||!text(target.target,120))throw Error('Invalid timeline target.');
 }
 return structuredClone(x) as unknown as AnimationDefinition;
}
export class AnimationTimeline {
 readonly definition:AnimationDefinition;
 time=0;speed=1;playing=false;
 constructor(definition:unknown){this.definition=validateAnimation(definition);}
 seek(seconds:number){if(!Number.isFinite(seconds))throw Error('Timeline position must be finite.');this.time=Math.max(0,Math.min(this.definition.duration,seconds));return this.snapshot();}
 setSpeed(speed:number){if(![.25,.5,1,1.5,2].includes(speed))throw Error('Unsupported playback speed.');this.speed=speed;}
 play(){this.playing=true;}
 pause(){this.playing=false;}
 stop(){this.playing=false;this.time=0;}
 step(direction:-1|1,frameSeconds=1/30){this.pause();return this.seek(this.time+direction*frameSeconds);}
 advance(elapsedSeconds:number){if(!this.playing||!Number.isFinite(elapsedSeconds)||elapsedSeconds<0)return this.snapshot();let next=this.time+elapsedSeconds*this.speed;if(next>=this.definition.duration){if(this.definition.loop)next%=this.definition.duration;else{next=this.definition.duration;this.pause();}}this.time=next;return this.snapshot();}
 snapshot(){let cue:AnimationCue|undefined;for(const entry of this.definition.cues){if(entry.time>this.time)break;cue=entry;}return {time:this.time,duration:this.definition.duration,playing:this.playing,speed:this.speed,cue,progress:this.time/this.definition.duration};}
}
