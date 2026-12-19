import type {Atlas,Clip,Part,SystemId,View} from './anatomy.ts';
import {classifyTissue,TissueKind} from './tissue-material.ts';

export type ModuleRegion='HEAD'|'TRUNK'|'UPPER LIMBS'|'LOWER LIMBS';
export type ClinicalSpecialty='All'|'Neuro & Head'|'Cardiopulmonary'|'Spine & Ortho'|'Viscera & Vascular';

export interface ClinicalModuleSpec {
 id:string;
 group:ModuleRegion;
 title:string;
 subtitle:string;
 taxonomy:string;
 specialty:Exclude<ClinicalSpecialty,'All'>;
 clinicalUse:string;
 view:View;
 colorCoded?:boolean;
 clips?:Clip[];
 select:(part:Part)=>boolean;
}

export interface ResolvedClinicalModule extends ClinicalModuleSpec {
 partIds:string[];
 systems:SystemId[];
 bounds:[number[],number[]];
}

const center=(p:Part):[number,number,number]=>[
 (p.bounds[0][0]+p.bounds[1][0])/2,
 (p.bounds[0][1]+p.bounds[1][1])/2,
 (p.bounds[0][2]+p.bounds[1][2])/2,
];
const isValid=(p:Part)=>p.system!=='pregnancy'&&p.system!=='integumentary';
const isBone=(p:Part)=>{
 const t=classifyTissue(p);
 return t===TissueKind.Bone||t===TissueKind.Enamel;
};
const isBoneOrJoint=(p:Part)=>{
 const t=classifyTissue(p);
 return t===TissueKind.Bone||t===TissueKind.Enamel||t===TissueKind.Connective;
};
const isHead=(p:Part)=>center(p)[1]>=1.505;
const isSkullBone=(p:Part)=>isHead(p)&&isBone(p)&&!/vertebra|atlas|axis/i.test(p.name);
const isTrunk=(p:Part)=>{
 const [cx,cy]=center(p);
 return Math.abs(cx)<=0.22&&cy>=0.72&&cy<=1.53;
};
const isLeftUpper=(p:Part)=>{
 const [cx,cy]=center(p);
 return cx>=0.15&&cy>=0.63&&cy<=1.54;
};
const isLeftHand=(p:Part)=>{
 const [cx,cy]=center(p);
 return cx>=0.19&&cy>=0.63&&cy<=0.90;
};
const isLeftLower=(p:Part)=>{
 const [cx,cy]=center(p);
 return cx>=-0.02&&cy<=0.98;
};
const isLeftFoot=(p:Part)=>{
 const [cx,cy]=center(p);
 return cx>=0&&cy<=0.16;
};

export const CLINICAL_MODULE_SPECS:ClinicalModuleSpec[] = [
 {
  id:'head-musculoskeletal',group:'HEAD',title:'Head',subtitle:'Muscles and bones',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'three-quarter',
  clinicalUse:'TMJ evaluation, facial trauma orientation, cranial & cervical muscle attachments.',
  select:p=>isValid(p)&&isHead(p)&&(isBoneOrJoint(p)||classifyTissue(p)===TissueKind.Muscle||classifyTissue(p)===TissueKind.Mucosa),
 },
 {
  id:'skull-complete',group:'HEAD',title:'Skull',subtitle:'Osteology & dentition',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'three-quarter',
  clinicalUse:'Neurosurgical craniotomy landmarks, orbital/nasal fractures, dental arch review.',
  select:p=>isValid(p)&&isSkullBone(p),
 },
 {
  id:'skull-colored',group:'HEAD',title:'Skull',subtitle:'Colored',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'three-quarter',colorCoded:true,
  clinicalUse:'Pterion suture localization and rapid cranial bone identification for trainees.',
  select:p=>isValid(p)&&isSkullBone(p),
 },
 {
  id:'mandible-dentition',group:'HEAD',title:'Mandible',subtitle:'Jaw & lower dentition',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'front',
  clinicalUse:'OMFS mandible fracture assessment, inferior alveolar block & occlusal review.',
  select:p=>isValid(p)&&isHead(p)&&(/\bmandible\b/i.test(p.name)||/\blower\b.*\b(tooth|incisor|canine|premolar|molar|gingiva)\b/i.test(p.name)||/\bhyoid\b/i.test(p.name)),
 },
 {
  id:'head-ligaments-cervical',group:'HEAD',title:'Head & Spine',subtitle:'Ligaments, C1–C7 & cranium',
  taxonomy:'Head · Craniocervical junction',specialty:'Neuro & Head',view:'side',
  clinicalUse:'C-spine trauma clearing, atlanto-occipital orientation & cranial nerve exits.',
  select:p=>isValid(p)&&(isSkullBone(p)||(center(p)[1]>=1.36&&(classifyTissue(p)===TissueKind.Connective||/vertebra|atlas|axis/i.test(p.name)))),
 },
 {
  id:'skull-cranial-base',group:'HEAD',title:'Skull',subtitle:'Cranial base',
  taxonomy:'Head · Skull base neurosurgery',specialty:'Neuro & Head',view:'superior',
  clips:[{axis:'transverse',position:1.625,inverted:true}],
  clinicalUse:'Anterior, middle & posterior cranial fossae view for skull-base procedures.',
  select:p=>isValid(p)&&isSkullBone(p),
 },
 {
  id:'trunk-musculoskeletal',group:'TRUNK',title:'Trunk',subtitle:'Muscles and bones',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Thoracoabdominal wall musculature, rib cage landmarks & core stabilization.',
  select:p=>isValid(p)&&isTrunk(p)&&(isBoneOrJoint(p)||classifyTissue(p)===TissueKind.Muscle),
 },
 {
  id:'trunk-bones',group:'TRUNK',title:'Trunk',subtitle:'Bones',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Chest trauma rib counting, sternoclavicular & pelvic ring osteology.',
  select:p=>isValid(p)&&isTrunk(p)&&isBone(p),
 },
 {
  id:'cardiopulmonary-vessels',group:'TRUNK',title:'Cardiopulmonary',subtitle:'Heart, airway & great vessels',
  taxonomy:'Thorax · Cardiothoracic system',specialty:'Cardiopulmonary',view:'three-quarter',
  clinicalUse:'Coronary/valvular patient consults, central line & mediastinal orientation.',
  select:p=>isValid(p)&&center(p)[1]>=1.12&&center(p)[1]<=1.52&&['cardiac','respiratory','arterial','venous'].includes(p.system)&&isTrunk(p),
 },
 {
  id:'vertebral-column',group:'TRUNK',title:'Vertebral column',subtitle:'Cervical to sacrum',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Radiculopathy counseling, epidural/lumbar puncture levels & spinal stabilization.',
  select:p=>isValid(p)&&/vertebra|atlas|axis|sacrum|coccyx|intervertebral/i.test(p.name)&&!/artery|vein|nerve/i.test(p.name),
 },
 {
  id:'pelvis-osteology',group:'TRUNK',title:'Pelvis',subtitle:'Pelvic ring & sacrum',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Pelvic fracture localization, hip arthroplasty & obstetric inlet orientation.',
  select:p=>isValid(p)&&isBoneOrJoint(p)&&/hip bone|sacrum|coccyx|ilium|ischium|pubis|pelvis/i.test(p.name),
 },
 {
  id:'abdomen-viscera',group:'TRUNK',title:'Abdominopelvic organs',subtitle:'GI, hepatobiliary & renal',
  taxonomy:'Trunk · Visceral surgery',specialty:'Viscera & Vascular',view:'front',
  clinicalUse:'Four-quadrant abdominal pain localization, cholecystectomy & renal stone consults.',
  select:p=>isValid(p)&&center(p)[1]>=0.72&&center(p)[1]<=1.28&&['digestive','urinary','endocrine','reproductive','lymphatic'].includes(p.system)&&isTrunk(p),
 },
 {
  id:'upper-limb-musculoskeletal',group:'UPPER LIMBS',title:'Upper limb',subtitle:'Muscles and bones',
  taxonomy:'Upper Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Rotator cuff exam, biceps/forearm compartments & musculoskeletal rehab consults.',
  select:p=>isValid(p)&&isLeftUpper(p)&&(isBoneOrJoint(p)||classifyTissue(p)===TissueKind.Muscle),
 },
 {
  id:'upper-limb-bones',group:'UPPER LIMBS',title:'Upper limb',subtitle:'Bones',
  taxonomy:'Upper Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Clavicle, proximal humerus, supracondylar & distal radius fracture review.',
  select:p=>isValid(p)&&isLeftUpper(p)&&isBone(p),
 },
 {
  id:'upper-limb-neurovascular',group:'UPPER LIMBS',title:'Upper limb',subtitle:'Nerves, vessels & bone',
  taxonomy:'Upper Limbs · Regional anesthesia',specialty:'Viscera & Vascular',view:'front',
  clinicalUse:'Brachial plexus / axillary block planning & arterial access orientation.',
  select:p=>isValid(p)&&isLeftUpper(p)&&(isBone(p)||['arterial','venous','nervous'].includes(p.system)),
 },
 {
  id:'hand-bones',group:'UPPER LIMBS',title:'Hand',subtitle:'Bones',
  taxonomy:'Upper Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Scaphoid/carpal assessment, metacarpal neck fractures & phalangeal alignment.',
  select:p=>isValid(p)&&isLeftHand(p)&&isBoneOrJoint(p),
 },
 {
  id:'lower-limb-musculoskeletal',group:'LOWER LIMBS',title:'Lower limb',subtitle:'Muscles and bones',
  taxonomy:'Lower Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Quadriceps/hamstring strains, compartment anatomy & orthopedic gait review.',
  select:p=>isValid(p)&&isLeftLower(p)&&(isBoneOrJoint(p)||classifyTissue(p)===TissueKind.Muscle),
 },
 {
  id:'lower-limb-bones',group:'LOWER LIMBS',title:'Lower limb',subtitle:'Bones',
  taxonomy:'Lower Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Femoral neck/hip fracture, tibial plateau & ankle mortise osteology.',
  select:p=>isValid(p)&&isLeftLower(p)&&isBone(p),
 },
 {
  id:'lower-limb-ligaments',group:'LOWER LIMBS',title:'Lower limb',subtitle:'Ligaments and bones',
  taxonomy:'Lower Limbs · Sports medicine',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Knee cruciate/collateral ligament injuries, Achilles tendon & ankle sprains.',
  select:p=>isValid(p)&&isLeftLower(p)&&isBoneOrJoint(p),
 },
 {
  id:'foot-bones',group:'LOWER LIMBS',title:'Foot',subtitle:'Bones',
  taxonomy:'Lower Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Lisfranc/metatarsal stress fractures, calcaneus & tarsal arch biomechanics.',
  select:p=>isValid(p)&&isLeftFoot(p)&&isBoneOrJoint(p),
 },
];

export function resolveClinicalModules(atlas:Atlas):ResolvedClinicalModule[] {
 const resolved:ResolvedClinicalModule[]=[];
 for(const spec of CLINICAL_MODULE_SPECS){
  const matching=atlas.parts.filter(spec.select);
  if(matching.length<(spec.id==='mandible-dentition'||spec.id==='pelvis-osteology'?1:4))continue;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const sys=new Set<SystemId>();
  for(const p of matching){
   sys.add(p.system);
   for(let i=0;i<3;i++){min[i]=Math.min(min[i],p.bounds[0][i]);max[i]=Math.max(max[i],p.bounds[1][i]);}
  }
  resolved.push({...spec,partIds:matching.map(p=>p.id),systems:[...sys],bounds:[min,max]});
 }
 return resolved;
}
