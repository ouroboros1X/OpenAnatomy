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
// A mesh centroid alone cannot distinguish a hand beside a thigh from the thigh.
const isBone=(p:Part)=>p.system==='skeletal'&&classifyTissue(p)===TissueKind.Bone;
const isMuscle=(p:Part)=>p.system==='muscular'&&classifyTissue(p)===TissueKind.Muscle;
const isConnective=(p:Part)=>['ligaments','connective','joints'].includes(p.system);
const isHead=(p:Part)=>center(p)[1]>=1.505;
const isSkullBone=(p:Part)=>/\b(frontal bone|ethmoid|maxilla|mandible|nasal bone|inferior nasal concha|lacrimal bone|palatine bone|parietal bone|temporal bone|zygomatic bone|occipital bone|sphenoid bone|vomer|tooth)\b/i.test(p.name)&&!/muscle|nerve|artery|vein|ligament|process of/i.test(p.name);
const isSpine=(p:Part)=>p.system==='skeletal'&&/vertebra|^atlas$|^axis$|sacrum|coccyx|intervertebral/i.test(p.name);
const isTrunk=(p:Part)=>{
 const [cx,cy]=center(p);
 return Math.abs(cx)<=0.22&&cy>=0.72&&cy<=1.53;
};
const trunkBone=(p:Part)=>isBone(p)&&/thoracic vertebra|lumbar vertebra|rib\b|sternum|manubrium|xiphoid|hip bone|sacrum|coccyx/i.test(p.name);
const isLeft=(p:Part)=>center(p)[0]>0&&!/\bright\b/i.test(p.name);
const isLeftHand=(p:Part)=>isLeft(p)&&isBone(p)&&/carpal|capitate|hamate|lunate|pisiform|scaphoid|trapezium|trapezoid|triquetral|finger|thumb/i.test(p.name);
const upperBone=(p:Part)=>isLeftHand(p)||(isLeft(p)&&isBone(p)&&/humerus|ulna\b|radius|scapula|clavicle/i.test(p.name));
const upperMuscle=(p:Part)=>isLeft(p)&&isMuscle(p)&&/brachii|brachialis|brachioradialis|pollicis|carpi|indicis|hand|forearm|pronator|supinator|palmaris|deltoid|teres (major|minor)|supraspinatus|infraspinatus|subscapularis|anconeus|digitorum (superficialis|profundus)|extensor digitorum$|extensor digiti minimi$/i.test(p.name);
const isLeftFoot=(p:Part)=>isLeft(p)&&isBone(p)&&/foot|toe|metatarsal|calcaneus|cuboid|talus|cuneiform bone/i.test(p.name);
const lowerBone=(p:Part)=>isLeftFoot(p)||(isLeft(p)&&isBone(p)&&/femur|tibia\b|fibula\b|patella\b/i.test(p.name));
const lowerMuscle=(p:Part)=>isLeft(p)&&isMuscle(p)&&/femoris|vastus|sartorius|gracilis|gluteus|adductor (brevis|longus|magnus|minimus)|pectineus|obturator|piriformis|gemellus|iliacus|semitendinosus|semimembranosus|popliteus|tibialis|fibularis|peroneus|gastrocnemius|soleus|plantaris|hallucis|digitorum (brevis|longus)|foot|fasciae latae/i.test(p.name);
const lowerSupport=(p:Part)=>isLeft(p)&&isConnective(p)&&/knee|leg\b|cruciate|patellar|meniscus|plantar|calcaneal|iliotibial|quadriceps|ankle/i.test(p.name);

export const CLINICAL_MODULE_SPECS:ClinicalModuleSpec[] = [
 {
  id:'head-musculoskeletal',group:'HEAD',title:'Head',subtitle:'Muscles and bones',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'three-quarter',
  clinicalUse:'TMJ evaluation, facial trauma orientation, cranial & cervical muscle attachments.',
  select:p=>isSkullBone(p)||(isHead(p)&&isMuscle(p)),
 },
 {
  id:'skull-complete',group:'HEAD',title:'Skull',subtitle:'Osteology & dentition',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'three-quarter',
  clinicalUse:'Neurosurgical craniotomy landmarks, orbital/nasal fractures, dental arch review.',
  select:p=>isValid(p)&&isSkullBone(p),
 },
 {
  id:'skull-colored',group:'HEAD',title:'Skull',subtitle:'Bone color map',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'three-quarter',colorCoded:true,
  clinicalUse:'Pterion suture localization and rapid cranial bone identification for trainees.',
  select:p=>isValid(p)&&isSkullBone(p),
 },
 {
  id:'mandible-dentition',group:'HEAD',title:'Mandible',subtitle:'Jaw & lower dentition',
  taxonomy:'Head · Musculoskeletal system',specialty:'Neuro & Head',view:'front',
  clinicalUse:'OMFS mandible fracture assessment, inferior alveolar block & occlusal review.',
  select:p=>/^mandible$|\blower\b.*\btooth\b/i.test(p.name),
 },
 {
  id:'head-ligaments-cervical',group:'HEAD',title:'Head & Spine',subtitle:'Cervical spine and skull',
  taxonomy:'Head · Craniocervical junction',specialty:'Neuro & Head',view:'side',
  clinicalUse:'C-spine trauma clearing, atlanto-occipital orientation & cranial nerve exits.',
  select:p=>isSkullBone(p)||(isSpine(p)&&/cervical|atlas|axis/i.test(p.name)),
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
  select:p=>trunkBone(p)||(isTrunk(p)&&isMuscle(p)&&/intercostal|oblique|abdominis|diaphragm|pectoralis|serratus|latissimus|thoracis|lumborum/i.test(p.name)),
 },
 {
  id:'trunk-bones',group:'TRUNK',title:'Trunk',subtitle:'Bones',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Chest trauma rib counting, sternoclavicular & pelvic ring osteology.',
  select:p=>trunkBone(p),
 },
 {
  id:'cardiopulmonary-vessels',group:'TRUNK',title:'Cardiopulmonary',subtitle:'Heart, airway & great vessels',
  taxonomy:'Thorax · Cardiothoracic system',specialty:'Cardiopulmonary',view:'three-quarter',
  clinicalUse:'Coronary/valvular patient consults, central line & mediastinal orientation.',
  select:p=>p.system==='cardiac'||(p.system==='respiratory'&&/trachea|bronch|lung|pulmonary/i.test(p.name))||(['arterial','venous'].includes(p.system)&&/pulmonary|coronary|cardiac|ascending aorta|arch of aorta|thoracic aorta|vena cava|brachiocephalic|vein of heart/i.test(p.name)&&center(p)[1]>1.04),
 },
 {
  id:'vertebral-column',group:'TRUNK',title:'Vertebral column',subtitle:'Vertebrae and sacrum',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Radiculopathy counseling, epidural/lumbar puncture levels & spinal stabilization.',
  select:p=>isSpine(p),
 },
 {
  id:'pelvis-osteology',group:'TRUNK',title:'Pelvis',subtitle:'Hip bones and sacrum',
  taxonomy:'Trunk · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Pelvic fracture localization, hip arthroplasty & obstetric inlet orientation.',
  select:p=>isBone(p)&&/hip bone|sacrum|coccyx|ilium|ischium|pubis/i.test(p.name),
 },
 {
  id:'abdomen-viscera',group:'TRUNK',title:'Abdominopelvic organs',subtitle:'GI, hepatobiliary & renal',
  taxonomy:'Trunk · Visceral surgery',specialty:'Viscera & Vascular',view:'front',
  clinicalUse:'Four-quadrant abdominal pain localization, cholecystectomy & renal stone consults.',
  select:p=>isValid(p)&&center(p)[1]>=0.72&&center(p)[1]<=1.28&&['digestive','urinary','endocrine','reproductive','lymphatic'].includes(p.system)&&isTrunk(p),
 },
 {
  id:'upper-limb-musculoskeletal',group:'UPPER LIMBS',title:'Left upper limb',subtitle:'Muscles and bones',
  taxonomy:'Upper Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Rotator cuff exam, biceps/forearm compartments & musculoskeletal rehab consults.',
  select:p=>upperBone(p)||upperMuscle(p),
 },
 {
  id:'upper-limb-bones',group:'UPPER LIMBS',title:'Left upper limb',subtitle:'Bones',
  taxonomy:'Upper Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Clavicle, proximal humerus, supracondylar & distal radius fracture review.',
  select:p=>upperBone(p),
 },
 {
  id:'upper-limb-neurovascular',group:'UPPER LIMBS',title:'Left upper limb',subtitle:'Bones and blood vessels',
  taxonomy:'Upper Limbs · Regional anesthesia',specialty:'Viscera & Vascular',view:'front',
  clinicalUse:'Brachial plexus / axillary block planning & arterial access orientation.',
  select:p=>upperBone(p)||(isLeft(p)&&center(p)[0]>.14&&center(p)[1]>.62&&['arterial','venous','nervous'].includes(p.system)&&/brachial|axillary|cephalic|basilic|radial|ulnar|hand|finger|thumb|carpal|palmar|cubital|median nerve/i.test(p.name)),
 },
 {
  id:'hand-bones',group:'UPPER LIMBS',title:'Left hand',subtitle:'Bones',
  taxonomy:'Upper Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Scaphoid/carpal assessment, metacarpal neck fractures & phalangeal alignment.',
  select:p=>isLeftHand(p),
 },
 {
  id:'lower-limb-musculoskeletal',group:'LOWER LIMBS',title:'Left lower limb',subtitle:'Muscles and bones',
  taxonomy:'Lower Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Quadriceps/hamstring strains, compartment anatomy & orthopedic gait review.',
  select:p=>lowerBone(p)||lowerMuscle(p),
 },
 {
  id:'lower-limb-bones',group:'LOWER LIMBS',title:'Left lower limb',subtitle:'Bones',
  taxonomy:'Lower Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'front',
  clinicalUse:'Femoral neck/hip fracture, tibial plateau & ankle mortise osteology.',
  select:p=>lowerBone(p),
 },
 {
  id:'lower-limb-ligaments',group:'LOWER LIMBS',title:'Left lower limb',subtitle:'Bones and supporting tissues',
  taxonomy:'Lower Limbs · Sports medicine',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Knee cruciate/collateral ligament injuries, Achilles tendon & ankle sprains.',
  select:p=>lowerBone(p)||lowerSupport(p),
 },
 {
  id:'foot-bones',group:'LOWER LIMBS',title:'Left foot',subtitle:'Bones',
  taxonomy:'Lower Limbs · Musculoskeletal system',specialty:'Spine & Ortho',view:'three-quarter',
  clinicalUse:'Lisfranc/metatarsal stress fractures, calcaneus & tarsal arch biomechanics.',
  select:p=>isLeftFoot(p),
 },
];

export function resolveClinicalModules(atlas:Atlas):ResolvedClinicalModule[] {
 const resolved:ResolvedClinicalModule[]=[];
 for(const spec of CLINICAL_MODULE_SPECS){
  const matching=atlas.parts.filter(spec.select);
  if(matching.length<(spec.id==='mandible-dentition'||spec.id==='pelvis-osteology'?1:4))continue;
  const has=(pattern:RegExp)=>matching.some(p=>pattern.test(p.name));
  if(spec.id.endsWith('musculoskeletal')&&(!matching.some(isMuscle)||!matching.some(isBone)))continue;
  if(spec.id==='head-ligaments-cervical'&&!matching.some(isSkullBone))continue;
  if(spec.id==='pelvis-osteology'&&!has(/hip bone|ilium/i))continue;
  if(spec.id==='upper-limb-neurovascular'&&!matching.some(p=>p.system==='arterial'))continue;
  if(spec.id==='lower-limb-ligaments'&&!matching.some(lowerSupport))continue;
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  const sys=new Set<SystemId>();
  for(const p of matching){
   sys.add(p.system);
   for(let i=0;i<3;i++){min[i]=Math.min(min[i],p.bounds[0][i]);max[i]=Math.max(max[i],p.bounds[1][i]);}
  }
  const partial=atlas.model?.id==='female';
  const subtitle=partial?({
   'trunk-bones':'Thoracic and lumbar vertebrae, sacrum and coccyx',
   'lower-limb-musculoskeletal':'Rectus femoris and selected bones',
   'lower-limb-bones':'Femur, patella, tibia and fibula',
   'lower-limb-ligaments':'Knee and supporting tissues',
   'cardiopulmonary-vessels':'Heart, lungs and selected vessels',
  } as Record<string,string>)[spec.id]??spec.subtitle:spec.subtitle;
  resolved.push({...spec,subtitle,partIds:matching.map(p=>p.id),systems:[...sys],bounds:[min,max]});
 }
 return resolved;
}
