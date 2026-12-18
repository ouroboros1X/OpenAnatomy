import type {AnatomyGroup,buildExploration} from './exploration';
const definitions=[
 ['Upper limb anatomy','regions:upper-limbs'],['Lower limb anatomy','regions:lower-limbs'],
 ['Thoracic anatomy','regions:thorax'],['Abdominal anatomy','regions:abdomen'],
 ['Head and neck anatomy','regions:head','regions:neck'],['Brain anatomy','organs:brain'],
 ['Vertebral column','source:vertebral column'],['Pelvic anatomy','regions:pelvis'],
];
export interface Guide {
 title:string; objective:string; group:AnatomyGroup; review:'draft'; reference:string;
 steps:{text:string;view:'three-quarter'|'front'|'side';limit?:number}[];
}
export function draftGuides(index:ReturnType<typeof buildExploration>,reference:string):Guide[]{
 const candidates=Object.values(index.groups).flat();
 return definitions.flatMap(([title,...ids])=>{
  const resolved=ids.flatMap(id=>{
   if(id.startsWith('source:')){
    const concepts=[...index.conceptMap.values()].filter(c=>c.name.toLowerCase()===id.slice(7));
    return [{id,label:title,ids:concepts.flatMap(c=>c.elements),concepts,evidence:'source-membership' as const}];
   }
   return candidates.filter(g=>g.id===id);
  });
  const pieces=[...new Set(resolved.flatMap(g=>g.ids))];
  if(!pieces.length)return [];
  return [{title,objective:'Inspect the shapes and positions included in this source-defined group.',
   group:{id:ids[0],label:title,ids:pieces,concepts:resolved.flatMap(g=>g.concepts),evidence:'source-membership'},
   review:'draft',reference,steps:[
    {text:'Inspect the complete available group from the front.',view:'front'},
    {text:'Switch to a side view to compare the modeled pieces.',view:'side'},
    {text:'Focus an included structure and inspect its source label.',view:'three-quarter',limit:1},
   ]}];
 });
}
