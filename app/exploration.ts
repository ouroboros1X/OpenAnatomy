import {SYSTEMS,type Atlas,type Concept,type Part,type SystemId} from './anatomy.ts';

export type NavigationKind='systems'|'regions'|'structures'|'organs';
export interface AnatomyGroup {
 id:string; label:string; ids:string[]; concepts:Concept[]; evidence:'display-system'|'source-membership';
}
const regionNames = {
 Head:['head'], Face:['face'], Neck:['neck'], Thorax:['thorax'], Abdomen:['abdomen'], Pelvis:['pelvis'],
 Back:['back of thorax'], 'Upper limbs':['left upper limb','right upper limb'],
 'Lower limbs':['left lower limb','right lower limb','lower limb'],
 Hands:['left hand','right hand'], Feet:['left foot','right foot'],
};
const organNames = {
 Heart:['heart'], Brain:['brain','allen brain'], Lungs:['left lung','right lung','lungs'], Liver:['liver'],
 Kidneys:['left kidney','right kidney','kidney'], Stomach:['stomach'], Pancreas:['pancreas'], Spleen:['spleen'],
 Intestines:['small intestine','large intestine'], Eyes:['left eye','right eye','left eyeball','right eyeball','eyes'],
 Ears:['external ear','middle ear','inner ear'],
};
const structureSystems: [string,SystemId[]][] = [
 ['Bones',['skeletal']],['Muscles',['muscular']],['Arteries',['arterial']],['Veins',['venous']],
 ['Nerves and nervous tissue',['nervous']],['Connective tissues',['connective']],
];
const structureNames = {
 Ligaments:['ligament','anterior cruciate ligament','posterior cruciate ligament','patellar ligament'],
 Tendons:['tendon','calcaneal tendon'], Joints:['joint','knee joint','elbow joint','temporomandibular joint'],
 Cartilage:['cartilage','costal cartilage','laryngeal cartilage','nasal cartilage'],
 Glands:['gland','salivary gland','adrenal gland','lacrimal gland','mammary gland'],
};
const groupId=(kind:string,label:string)=>kind+':'+label.toLowerCase().replace(/[^a-z0-9]+/g,'-');

export function buildExploration(atlas:Atlas) {
 const parts = new Map(atlas.parts.map(p=>[p.id,p]));
 const conceptMap = new Map(atlas.concepts.map(c=>[c.id,c]));
 const names = new Map<string,Concept[]>();
 for(const concept of atlas.concepts){
  if(!concept.elements.some(id=>parts.get(id)?.system!=='pregnancy'))continue;
  const name=concept.name.toLowerCase();
  names.set(name,[...(names.get(name)??[]),concept]);
 }
 const byNames=(kind:string,labels:Record<string,string[]>):AnatomyGroup[]=>
  Object.entries(labels).map(([label,matching])=>{
   const concepts=matching.flatMap(name=>names.get(name)??[]);
   return {id:groupId(kind,label),label,concepts,ids:[...new Set(concepts.flatMap(c=>c.elements).filter(id=>parts.get(id)?.system!=='pregnancy'))],
    evidence:'source-membership'};
  });
 const bySystem=(kind:string,label:string,systems:SystemId[]):AnatomyGroup=>({
  id:groupId(kind,label),label,ids:atlas.parts.filter(p=>p.system!=='pregnancy'&&systems.includes(p.system)).map(p=>p.id),
  concepts:[],evidence:'display-system',
 });
 const organs=byNames('organs',organNames);
 const groups={
  systems:SYSTEMS.filter(s=>s.id!=='pregnancy').map(s=>bySystem('systems',s.name,[s.id])).filter(g=>g.ids.length),
  regions:byNames('regions',regionNames).map(g=>g.label==='Back'?{...g,label:'Back of thorax'}:g),
  structures:[...structureSystems.map(([label,systems])=>bySystem('structures',label,systems)),
   {id:'structures:organs',label:'Named organs',ids:[...new Set(organs.flatMap(g=>g.ids))],
    concepts:organs.flatMap(g=>g.concepts),evidence:'source-membership' as const},...byNames('structures',structureNames)],
  organs,
 };
 return {parts,conceptMap,groups};
}

export interface Relationship {
 sourceId:string; targetId:string; kind:string; reference:string;
 verification:'source-membership'|'source-declared'; review:string;
}
export function readRelationships(input:unknown,atlas:Atlas):Relationship[]{
 const root=input as {version?:number;edges?:unknown[]}|null;
 if(root?.version!==1||!Array.isArray(root.edges)||root.edges.length>5000)throw new Error('Invalid relationship supplement.');
 const ids=new Set(atlas.concepts.map(c=>c.id));
 return root.edges.map(row=>{
  if(!Array.isArray(row)||row.length!==3||!ids.has(row[0])||!ids.has(row[1])||row[0]===row[1]||
   (row[2]!=='is-a'&&row[2]!=='part-of'))throw new Error('Invalid supplemental relationship.');
  return {sourceId:row[0],targetId:row[1],kind:row[2],verification:'source-declared',
   reference:row[2]==='is-a'?'https://doi.org/10.18908/lsdba.nbdc00837-003':'https://doi.org/10.18908/lsdba.nbdc00837-004',
   review:'pending-medical-review'};
 });
}
export function relationshipIndex(atlas:Atlas,supplement:Relationship[]=[]){
 const byId=new Map<string,Relationship[]>();
 const incoming=new Map<string,Relationship[]>();
 const reference=atlas.model?.url??atlas.source??atlas.version;
 function add(edge:Relationship) {
  const edges=byId.get(edge.sourceId)??[];
  edges.push(edge);byId.set(edge.sourceId,edges);
  const back=incoming.get(edge.targetId)??[];
  back.push(edge);incoming.set(edge.targetId,back);
 }
 for(const concept of atlas.concepts){
  for(const part of new Set(concept.elements)) add({
   sourceId:concept.id,targetId:part,kind:'mesh-member',reference,
   verification:'source-membership',review:concept.review??'pending-medical-review',
  });
  for(const edge of concept.relations??[]) add({
   sourceId:concept.id,targetId:edge.target,kind:edge.type,reference:edge.reference??reference,
   verification:'source-declared',review:edge.review??concept.review??'pending-medical-review',
  });
 }
 for(const edge of supplement)add(edge);
 return {byId,incoming};
}

export function nearbyMeshes(parts:Part[], selected:string[], systems:SystemId[], limit=12) {
 const selectedIds=new Set(selected);
 const seeds=parts.filter(p=>selectedIds.has(p.id));
 if(!seeds.length)return [];
 const gap=(a:Part,b:Part)=>a.bounds[0].reduce((sum,n,i)=>{
  const d=Math.max(n-b.bounds[1][i],b.bounds[0][i]-a.bounds[1][i],0);
  return sum+d*d;
 },0);
 return parts.filter(p=>!selectedIds.has(p.id)&&systems.includes(p.system))
  .map(p=>({p,score:seeds.reduce((best,s)=>Math.min(best,gap(s,p)),Infinity)}))
  .sort((a,b)=>a.score-b.score||a.p.id.localeCompare(b.p.id)).slice(0,limit).map(r=>r.p);
}
