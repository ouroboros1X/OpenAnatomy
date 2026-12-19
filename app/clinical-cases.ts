import type {Atlas,Part} from './anatomy.ts';
import type {ResolvedClinicalModule} from './clinical-modules.ts';
import {classifyTissue,TissueKind} from './tissue-material.ts';

export interface ClinicalCase {
 id:string;
 specialty:string;
 title:string;
 setting:string;
 presentation:string;
 question:string;
 options:string[];
 answerIndex:number;
 rationale:string;
 moduleId?:string;
 targetPattern:RegExp;
 referenceLabel:string;
 referenceUrl:string;
}

export const CLINICAL_CASES:ClinicalCase[] = [
 {
  id:'pterion-epidural',
  specialty:'Neurosurgery · Emergency Dept',
  title:'Temporal Trauma & Epidural Hematoma',
  setting:'Level 1 Trauma Center · GCS drop after lucid interval',
  presentation:'A 26-year-old cyclist sustains a lateral temporal impact without a helmet. After briefly regaining consciousness, he develops worsening headache, vomiting, and contralateral hemiparesis.',
  question:'Fracture at the pterion most classically tears which vessel overlying the sphenoid, frontal, parietal, and temporal junction?',
  options:[
   'Middle meningeal artery',
   'Superior sagittal venous sinus',
   'Great cerebral vein of Galen',
   'Posterior inferior cerebellar artery',
  ],
  answerIndex:0,
  rationale:'The pterion is the thinnest H-shaped calvarial junction (frontal, parietal, squamous temporal, greater wing of sphenoid). Its internal table grooves accommodate the middle meningeal artery, causing rapid biconvex arterial epidural bleeding.',
  moduleId:'skull-complete',
  targetPattern:/\b(sphenoid|parietal bone|temporal bone|middle meningeal)\b/i,
  referenceLabel:'StatPearls · Epidural Hematoma',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK539818/',
 },
 {
  id:'mandible-ian-block',
  specialty:'OMFS · Primary & Urgent Care',
  title:'Mandibular Anesthesia & Ramus Trauma',
  setting:'Outpatient Procedure Clinic',
  presentation:'Prior to repairing a deep mucosal laceration and extracting a fractured lower third molar, the clinician injects local anesthetic medial to the mandibular ramus near the lingula.',
  question:'Blocking the inferior alveolar nerve within the mandibular foramen also anesthetizes its terminal anterior cutaneous branch exiting at which landmark?',
  options:[
   'Mental foramen',
   'Infraorbital foramen',
   'Supraorbital notch',
   'Stylomastoid foramen',
  ],
  answerIndex:0,
  rationale:'The inferior alveolar nerve (CN V3) enters the mandibular foramen on the medial ramus, supplies all lower teeth, and exits at the mental foramen (below the 2nd premolar) as the mental nerve innervating the chin and lower lip.',
  moduleId:'mandible-dentition',
  targetPattern:/\bmandible\b/i,
  referenceLabel:'StatPearls · Inferior Alveolar Nerve',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK545242/',
 },
 {
  id:'anterior-mi-lad',
  specialty:'Cardiology · ICU',
  title:'Acute Anterior Wall Ischemia',
  setting:'Cardiac Catheterization Consult',
  presentation:'A 61-year-old patient presents to the ED with crushing substernal chest pressure radiating to the left jaw and ECG ST-elevations across leads V1–V4.',
  question:'Occlusion of the coronary vessel coursing in the anterior interventricular sulcus typically threatens the anterior left ventricle and anterior two-thirds of the interventricular septum. Name it:',
  options:[
   'Left anterior descending (anterior interventricular) artery',
   'Posterior descending artery',
   'Great cardiac vein',
   'Right marginal artery',
  ],
  answerIndex:0,
  rationale:'The left anterior descending (LAD) branch of the left main coronary artery descends in the anterior interventricular groove to perfuse the anterior LV wall, apex, and anterior IV septum.',
  moduleId:'cardiopulmonary-vessels',
  targetPattern:/\b(left coronary artery|anterior interventricular|heart)\b/i,
  referenceLabel:'StatPearls · Anterior Myocardial Infarction',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK562234/',
 },
 {
  id:'phrenic-diaphragm-referral',
  specialty:'Pulmonary · Critical Care',
  title:'Subdiaphragmatic Irritation & Shoulder Pain',
  setting:'Hospital Floor Consult',
  presentation:'Six hours following diagnostic laparoscopy, a patient reports sharp pain over the top of the right shoulder despite unremarkable right shoulder range of motion.',
  question:'Diaphragmatic peritoneal irritation refers pain to the supraclavicular C4 dermatome because the motor and central sensory innervation of the diaphragm originates from which spinal roots?',
  options:[
   'C3–C5 (Phrenic nerve)',
   'T1–T4 (Upper intercostal nerves)',
   'C8–T1 (Lower trunk brachial plexus)',
   'T10–T12 (Subcostal nerve)',
  ],
  answerIndex:0,
  rationale:'Cervical somite migration during embryology anchors the phrenic nerve (C3–C5) to the diaphragm, sharing somatic spinal segments with the C4 supraclavicular nerves.',
  moduleId:'cardiopulmonary-vessels',
  targetPattern:/\b(diaphragm|phrenic)\b/i,
  referenceLabel:'StatPearls · Phrenic Nerve',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK513325/',
 },
 {
  id:'lumbar-disc-radiculopathy',
  specialty:'Orthopedic Spine · PM&R',
  title:'Sciatica & Posterolateral Disc Herniation',
  setting:'Spine Clinic Evaluation',
  presentation:'A warehouse worker develops radiating pain down the posterolateral thigh and leg to the dorsum of the great toe, plus weakness of great toe dorsiflexion (extensor hallucis longus).',
  question:'A classic posterolateral L4–L5 intervertebral disc herniation impinges which traversing nerve root within the lateral recess?',
  options:[
   'L5 nerve root',
   'L3 nerve root',
   'L4 nerve root',
   'S2 nerve root',
  ],
  answerIndex:0,
  rationale:'Because lumbar roots exit superiorly beneath the pedicle of the same-numbered vertebra, the L4–L5 disc sits medial to the traversing L5 root prior to its exit below L5.',
  moduleId:'vertebral-column',
  targetPattern:/\b(fourth lumbar vertebra|fifth lumbar vertebra|lumbar vertebra [45]|intervertebral disc)\b/i,
  referenceLabel:'StatPearls · Lumbar Disc Herniation',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK441822/',
 },
 {
  id:'abdominal-quadrant-localization',
  specialty:'General Surgery · Urgent Consult',
  title:'Biliary vs Hepatic Quadrant Orientation',
  setting:'Surgical Pre-Op Patient Discussion',
  presentation:'A 44-year-old patient presents after fatty meals with episodic RUQ pain radiating toward the right scapula and positive Murphy sign on deep inspiration.',
  question:'During hepatobiliary surgery, which triad courses inside the hepatoduodenal ligament at the porta hepatis?',
  options:[
   'Portal vein, proper hepatic artery, common bile duct',
   'Inferior vena cava, celiac trunk, splenic vein',
   'Superior mesenteric artery, renal vein, thoracic duct',
   'Azygos vein, vagus trunk, right ureter',
  ],
  answerIndex:0,
  rationale:'The portal triad (proper hepatic artery anteriorly/left, common bile duct anteriorly/right, and portal vein posteriorly) forms the anterior margin of the epiploic foramen of Winslow.',
  moduleId:'abdomen-viscera',
  targetPattern:/\b(liver|gallbladder|portal vein|hepatic)\b/i,
  referenceLabel:'StatPearls · Biliary Anatomy',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK470479/',
 },
 {
  id:'acl-knee-stability',
  specialty:'Orthopedics · Sports Medicine',
  title:'Pivot-Shift Knee Injury & Instability',
  setting:'Orthopedic Sports Clinic',
  presentation:'A collegiate basketball player planted her foot and twisted, heard a pop, developed rapid hemarthrosis within 2 hours, and shows a positive Lachman test.',
  question:'Which primary restraint prevents excessive anterior translation of the tibia relative to the femoral condyles?',
  options:[
   'Anterior cruciate ligament (ACL)',
   'Posterior cruciate ligament (PCL)',
   'Lateral collateral ligament (FCL)',
   'Patellar tendon',
  ],
  answerIndex:0,
  rationale:'The ACL courses anteromedially from the posteromedial lateral femoral condyle to the anterior intercondylar area of the tibia, resisting anterior tibial translation and internal rotation.',
  moduleId:'lower-limb-ligaments',
  targetPattern:/\b(cruciate ligament|femur|tibia|patella)\b/i,
  referenceLabel:'StatPearls · ACL Injury',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK499848/',
 },
 {
  id:'carotid-bifurcation-stroke',
  specialty:'Vascular Surgery · Neurology',
  title:'Carotid Stenosis & Cerebral Territory',
  setting:'Stroke & Vascular Prevention Clinic',
  presentation:'A 68-year-old patient experiences transient painless monocular vision loss ("curtain descending over one eye", amaurosis fugax) and focal carotid bruit near the upper thyroid cartilage.',
  question:'At roughly C3–C4 (superior border of thyroid cartilage), the common carotid artery divides into internal and external branches. The ophthalmic artery arises from which branch?',
  options:[
   'Internal carotid artery',
   'External carotid artery',
   'Vertebral artery',
   'Thyrocervical trunk',
  ],
  answerIndex:0,
  rationale:'The internal carotid artery gives off no branches in the neck; its first major intracranial branch is the ophthalmic artery, explaining ipsilateral monocular TIA from ICA plaque emboli.',
  moduleId:'head-musculoskeletal',
  targetPattern:/\b(carotid artery|thyroid cartilage)\b/i,
  referenceLabel:'StatPearls · Carotid Artery Anatomy',
  referenceUrl:'https://www.ncbi.nlm.nih.gov/books/NBK535401/',
 },
];

export type SpotterRegion='All'|'Head & Skull'|'Thorax & Heart'|'Abdomen & Pelvis'|'Upper Limb'|'Lower Limb';

export interface SpotterItem {
 id:string;
 partId:string;
 conceptName:string;
 system:Part['system'];
 region:SpotterRegion;
 options:string[];
 answer:string;
}

const centerY=(p:Part)=>(p.bounds[0][1]+p.bounds[1][1])/2;
const centerX=(p:Part)=>(p.bounds[0][0]+p.bounds[1][0])/2;

function inferSpotterRegion(p:Part):Exclude<SpotterRegion,'All'> {
 const cy=centerY(p),cx=centerX(p);
 if(cy>=1.49)return 'Head & Skull';
 if(Math.abs(cx)>=0.17&&cy>=0.64&&cy<=1.54)return 'Upper Limb';
 if(cy<=0.92&&!['digestive','urinary','reproductive','endocrine'].includes(p.system))return 'Lower Limb';
 if(cy>=1.14)return 'Thorax & Heart';
 return 'Abdomen & Pelvis';
}

const canonical=(name:string)=>name.replace(/^(left|right)\s+/i,'').trim();

export function buildSpotterQuestion(atlas:Atlas,region:SpotterRegion,excludeIds:Set<string>):SpotterItem|null {
 const candidates=atlas.parts.filter(p=>{
  if(p.system==='pregnancy'||p.system==='integumentary'||p.vertexCount<120)return false;
  if(excludeIds.has(p.id)||!/[a-z]{3}/i.test(p.name)||/tooth|incisor|canine|premolar|molar/i.test(p.name))return false;
  const r=inferSpotterRegion(p);
  return region==='All'||r===region;
 });
 if(candidates.length<4)return null;
 const weighted=candidates.filter(p=>classifyTissue(p)!==TissueKind.Connective||/ligament|cartilage/i.test(p.name));
 const pool=weighted.length>=4?weighted:candidates;
 const target=pool[Math.floor(Math.random()*pool.length)];
 const targetBase=canonical(target.name).toLowerCase();
 const targetRegion=inferSpotterRegion(target);

 const sameGroup=candidates.filter(p=>{
  if(canonical(p.name).toLowerCase()===targetBase)return false;
  return inferSpotterRegion(p)===targetRegion;
 });
 const fallbackPool=(sameGroup.length>=3?sameGroup:candidates).filter(p=>canonical(p.name).toLowerCase()!==targetBase);
 const distractors:string[]=[];
 const usedBases=new Set([targetBase]);
 const shuffled=[...fallbackPool].sort(()=>Math.random()-.5);
 for(const cand of shuffled){
  const b=canonical(cand.name).toLowerCase();
  if(usedBases.has(b))continue;
  usedBases.add(b);
  distractors.push(cand.name);
  if(distractors.length===3)break;
 }
 if(distractors.length<3)return null;
 const options=[target.name,...distractors].sort(()=>Math.random()-.5);
 return {
  id:target.id,
  partId:target.id,
  conceptName:target.name,
  system:target.system,
  region:targetRegion,
  options,
  answer:target.name,
 };
}

export function findCaseParts(atlas:Atlas,pattern:RegExp,module?:ResolvedClinicalModule):string[] {
 const pool=module?.partIds.length?atlas.parts.filter(p=>module.partIds.includes(p.id)):atlas.parts;
 const matches=pool.filter(p=>p.system!=='pregnancy'&&pattern.test(p.name));
 if(matches.length)return matches.slice(0,8).map(p=>p.id);
 return atlas.parts.filter(p=>p.system!=='pregnancy'&&pattern.test(p.name)).slice(0,8).map(p=>p.id);
}
