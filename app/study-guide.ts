import index from './study-index.json' with {type:'json'};
import {structureNote} from './structure-notes.ts';
import {focusFor} from './anatomy-focus.ts';
import {lessonFor} from './study-context.ts';
import type {SystemId} from './anatomy.ts';

type Entry={term?:string[];upper?:number;general?:number};
const entries:Record<string,Entry>=index;

function lookup(name:string){
 const full=name.toLowerCase().trim().replace(/\s+/g,' ');
 const base=full.replace(/^(left|right) /,'');
 const row=Object.hasOwn(entries,full)?entries[full]:undefined;
 const common=Object.hasOwn(entries,base)?entries[base]:undefined;
 return {...common,...row};
}

export function studyGuide(name:string,system:SystemId){
 const note=structureNote(name);
 const row=lookup(name);
 const [chapter,title,context]=lessonFor(name,system);
 const focus=focusFor(name,system);
 const definition=note?.text??(!focus?.shared?focus?.text:undefined)??row.term?.[1]??focus?.text;
 const shared=!note&&!row.term&&!!focus?.shared;
 const reference=note??(row.term&&definition===row.term[1]?{
  title:'Uberon · '+row.term[0],
  url:'https://purl.obolibrary.org/obo/'+row.term[0].replace(':','_')
 }:undefined);
 const readings=note?.reading?[note.reading]:[
  row.upper&&'B.D. Chaurasia, Upper Limb and Thorax, PDF p. '+row.upper,
  row.general&&'B.D. Chaurasia, Handbook of General Anatomy, 4th ed., PDF p. '+row.general,
 ].filter((s):s is string=>typeof s==='string');
 // Only use a parent named explicitly by the label. No spatial inference.
 const parent=name.split(/\bof (?:the )?/i).slice(1).join('of ').trim();
 const related=!definition&&parent?lookup(parent).term:undefined;
 return {name,shared,definition,reference,readings,chapter,title,context,
  related:related?{name:parent,text:related[1],url:'https://purl.obolibrary.org/obo/'+related[0].replace(':','_')}:undefined,
  url:'https://openstax.org/books/anatomy-and-physiology-2e/pages/'+chapter+'-chapter-review'};
}
