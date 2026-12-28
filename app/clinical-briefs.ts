import type {SystemId} from './anatomy.ts';
import {classifyTissue,TISSUE_LABELS} from './tissue-material.ts';

export interface ClinicalBrief {
 hasEntry?:boolean;
 tissueLabel:string;
 plainSummary:string;
 landmarks:string;
 clinicalSignificance:string;
 studentPearl:string;
}

interface Entry {
 match:RegExp;
 plainSummary:string;
 landmarks:string;
 clinicalSignificance:string;
 studentPearl:string;
}

const ENTRIES:Entry[] = [
 {
  match:/\bfrontal bone\b/i,
  plainSummary:'The forehead bone that forms the upper roof of the eye sockets and shields the frontal lobes of the brain.',
  landmarks:'Glabella, supraorbital notch/foramen (CN V1 & supraorbital vessels), coronal suture with parietal bones.',
  clinicalSignificance:'Common site in blunt craniofacial trauma, frontal sinus fractures, and pterional neurosurgical approaches.',
  studentPearl:'Forms the anterior cranial fossa roof and meets parietal bones along the coronal suture.',
 },
 {
  match:/\bparietal bone\b/i,
  plainSummary:'Pair of curved bones forming the upper and side roof of the skull vault.',
  landmarks:'Sagittal suture (midline), coronal suture (anterior), lambdoid suture (posterior), temporal lines, pterion.',
  clinicalSignificance:'Parietal fractures crossing the pterion or squamous border risk tearing the underlying middle meningeal artery (epidural hematoma).',
  studentPearl:'Four-bone pterion junction: frontal, parietal, greater wing of sphenoid, squamous temporal.',
 },
 {
  match:/\btemporal bone\b/i,
  plainSummary:'Lower lateral skull bone housing the ear canal, balance organs, and jaw joint socket.',
  landmarks:'Zygomatic process, external acoustic meatus, mastoid process, styloid process, mandibular fossa (TMJ), petrous part.',
  clinicalSignificance:'Basilar/petrous temporal fractures can present with Battle sign (mastoid ecchymosis), hemotympanum, and CN VII/VIII deficits.',
  studentPearl:'Internal acoustic meatus transmits CN VII and VIII; stylomastoid foramen exits CN VII motor fibers.',
 },
 {
  match:/\boccipital bone\b/i,
  plainSummary:'Rear and base bone of the skull surrounding the opening where the spinal cord connects to the brain.',
  landmarks:'Foramen magnum, occipital condyles (articulate with C1 atlas), external occipital protuberance, internal venous sinus grooves.',
  clinicalSignificance:'Atlanto-occipital stability evaluation in high-energy C-spine trauma and posterior fossa craniotomy landmarks.',
  studentPearl:'Hypoglossal canal lies anterolateral to foramen magnum and transmits CN XII.',
 },
 {
  match:/\bsphenoid\b/i,
  plainSummary:'Butterfly-shaped central bone at the base of the skull connecting the face and cranium around the pituitary gland.',
  landmarks:'Sella turcica (hypophyseal fossa), optic canal, superior orbital fissure, foramina rotundum/ovale/spinosum.',
  clinicalSignificance:'Key endoscopic transsphenoidal pituitary corridor; cavernous sinus surrounds the sphenoid body laterally.',
  studentPearl:'V1 passes via superior orbital fissure, V2 via foramen rotundum, V3 via foramen ovale; middle meningeal artery enters foramen spinosum.',
 },
 {
  match:/\bethmoid\b/i,
  plainSummary:'Delicate spongy bone between the eyes that forms the roof of the nose and inner eye socket wall.',
  landmarks:'Crista galli, cribriform plate (CN I olfactory rootlets), perpendicular plate (nasal septum), superior/middle nasal conchae.',
  clinicalSignificance:'Cribriform plate fractures cause CSF rhinorrhea and anosmia; thin lamina papyracea borders ethmoid sinus infections.',
  studentPearl:'Transmits olfactory nerve fibers (CN I) through cribriform plate foramina directly into anterior cranial fossa.',
 },
 {
  match:/\bmaxilla\b/i,
  plainSummary:'Upper jawbone holding the upper teeth and shaping the cheeks, roof of the mouth, and lower eye rim.',
  landmarks:'Infraorbital foramen (CN V2), alveolar process, palatine process, frontal process, maxillary sinus.',
  clinicalSignificance:'Evaluated in Le Fort I–III midface fractures, odontogenic maxillary sinusitis, and infraorbital nerve blocks.',
  studentPearl:'Infraorbital nerve (terminal CN V2 branch) exits the infraorbital foramen to innervate lower eyelid, cheek, and upper lip.',
 },
 {
  match:/\bmandible\b/i,
  plainSummary:'The hinged lower jawbone carrying the lower teeth and enabling chewing and speech.',
  landmarks:'Condylar process (TMJ), coronoid process, mandibular foramen (medial ramus), mental foramen (CN V3), angle & symphysis.',
  clinicalSignificance:'Ring-like geometry often causes bilateral fractures in trauma; mandibular foramen targets inferior alveolar nerve anesthesia.',
  studentPearl:'Mental nerve exits below 2nd premolar; medial pterygoid & masseter insert on mandibular angle.',
 },
 {
  match:/\bzygomatic\b/i,
  plainSummary:'The cheekbone forming the prominence of the cheek and outer rim of the eye socket.',
  landmarks:'Frontal process, temporal process (zygomatic arch with temporal bone), maxillary border, zygomaticofacial foramen.',
  clinicalSignificance:'Zygomaticomaxillary complex ("tripod") fractures affect orbital volume and cause cheek numbness via infraorbital nerve injury.',
  studentPearl:'Masseter muscle originates along the inferior border of the zygomatic arch.',
 },
 {
  match:/\b(tooth|incisor|canine|premolar|molar)\b/i,
  plainSummary:'Calcified tooth anchored in the alveolar socket, covered by protective enamel for biting and grinding food.',
  landmarks:'Crown (enamel), cervical neck at gingiva, alveolar root socket, periodontal ligament, pulp neurovascular canal.',
  clinicalSignificance:'Periapical infections of upper molars can track into the maxillary sinus; lower molars can involve submandibular fascial spaces.',
  studentPearl:'Upper dentition supplied by CN V2 (superior alveolar branches); lower dentition by CN V3 (inferior alveolar nerve).',
 },
 {
  match:/\bhyoid\b/i,
  plainSummary:'A U-shaped floating bone in the upper neck that supports the tongue and voice box during swallowing.',
  landmarks:'Body, greater & lesser horns suspended by stylohyoid ligament and suprahyoid/infrahyoid muscles.',
  clinicalSignificance:'Only bone without direct bony articulation; anterior neck trauma evaluation checks laryngeal & hyoid integrity.',
  studentPearl:'Lies at C3 vertebral level; serves as key muscular anchor for swallowing and floor of mouth elevation.',
 },
 {
  match:/\b(cervical|atlas|axis|vertebral bone [12])\b/i,
  plainSummary:'Upper neck vertebrae supporting head movement while protecting the cervical spinal cord and brainstem transition.',
  landmarks:'Vertebral body, bifid spinous processes, transverse foramina (vertebral arteries C1–C6), odontoid dens on C2.',
  clinicalSignificance:'NEXUS/Canadian C-Spine trauma clearance focuses on C1–C2 stability; C5–C7 disc herniation compresses exiting nerve roots.',
  studentPearl:'Spinal nerves C1–C7 exit ABOVE their corresponding vertebrae; C8 exits below C7 and above T1.',
 },
 {
  match:/\b(thoracic|lumbar)\s+vertebra|intervertebral\b/i,
  plainSummary:'Load-bearing spinal bones separated by cushioned discs that protect the spinal cord and spinal nerve roots.',
  landmarks:'Vertebral body, pedicles, lamina, spinous/transverse processes, intervertebral foramen, costal facets (thoracic).',
  clinicalSignificance:'Posterolateral lumbar disc herniation at L4–L5 typically impinges the traversing L5 nerve root; midline L3/L4/L5 guides lumbar puncture.',
  studentPearl:'Adult spinal cord (conus medullaris) ends near L1–L2; lumbar puncture safely targets L3–L4 or L4–L5.',
 },
 {
  match:/\b(hip bone|sacrum|coccyx|pelvis|ilium|ischium|pubis)\b/i,
  plainSummary:'Basin-shaped ring of bones transferring weight from the spine to the legs and shielding bladder and pelvic organs.',
  landmarks:'Iliac crest (L4 level), ASIS, ischial spine (pudendal landmark), pubic symphysis, acetabulum, sacral foramina.',
  clinicalSignificance:'Pelvic ring disruptions carry high venous retroperitoneal bleeding risk; acetabular orientation guides total hip arthroplasty.',
  studentPearl:'Iliac crest aligns with L4 spinous process; pudendal nerve block targets the ischial spine via sacrospinous ligament.',
 },
 {
  match:/\bfemur\b/i,
  plainSummary:'Longest and strongest thigh bone linking the hip socket down to the knee joint.',
  landmarks:'Femoral head/neck, greater & lesser trochanters, intertrochanteric crest, linea aspera, medial/lateral condyles.',
  clinicalSignificance:'Femoral neck fractures jeopardize medial femoral circumflex arterial supply to the femoral head (avascular necrosis risk).',
  studentPearl:'Medial femoral circumflex artery supplies most of the femoral head blood flow in adults.',
 },
 {
  match:/\b(rib|sternum|manubrium|xiphoid)\b/i,
  plainSummary:'Protective chest cage of breastbone and curved ribs shielding the heart and lungs while expanding during breathing.',
  landmarks:'Sternal angle (Louis, T4–T5 level, 2nd rib), costal margin, subcostal groove (VAN bundle along inferior rib border).',
  clinicalSignificance:'Thoracentesis and chest tubes are placed JUST ABOVE the superior rib border to avoid the intercostal vein, artery, and nerve.',
  studentPearl:'Sternal angle marks the 2nd costal cartilage, carina (tracheal bifurcation), and aortic arch transition at T4–T5.',
 },
 {
  match:/\bheart|atrium|ventricle|pericard|coronary\b/i,
  plainSummary:'Four-chambered muscular pump circulating oxygen-poor blood to the lungs and oxygen-rich blood to the entire body.',
  landmarks:'Right/left ventricles, atria, anterior interventricular sulcus (LAD artery), coronary sinus, aortic & mitral valve planes.',
  clinicalSignificance:'Left anterior descending (LAD) occlusion causes anterior wall ischemia/infarction; pericardial fluid accumulation leads to tamponade.',
  studentPearl:'Right coronary artery supplies SA node (~60%) and AV node (~85–90%, right-dominant circulation).',
 },
 {
  match:/\blung|bronch|trachea\b/i,
  plainSummary:'Airways and spongy breathing organs that move oxygen into the bloodstream and remove carbon dioxide.',
  landmarks:'Tracheal rings, carina (T4–T5), right 3 lobes vs left 2 lobes + lingula, oblique & horizontal fissures, pulmonary hilum.',
  clinicalSignificance:'Wider, more vertical right main bronchus makes it the most common site for aspirated foreign bodies and right-mainstem intubation.',
  studentPearl:'Right main bronchus sits steeper and wider; needle thoracostomy targets 2nd ICS midclavicular or 4th–5th anterior axillary.',
 },
 {
  match:/\bdiaphragm\b/i,
  plainSummary:'Dome-shaped breathing muscle separating the chest cavity from the abdomen that flattens down when you inhale.',
  landmarks:'Central tendon, muscular crura, caval opening (T8), esophageal hiatus (T10), aortic hiatus (T12).',
  clinicalSignificance:'Innervated by C3–C5 phrenic nerve; diaphragmatic irritation can present as referred ipsilateral shoulder pain (C4 dermatome).',
  studentPearl:'"C3, 4, 5 keeps the diaphragm alive." Caval T8, Esophageal T10, Aortic T12.',
 },
 {
  match:/\bliver\b/i,
  plainSummary:'Large vital organ under the right lower ribs that filters blood, makes bile for digestion, and manufactures clotting proteins.',
  landmarks:'Right/left lobes, falciform ligament, porta hepatis (hepatic artery, portal vein, common bile duct), gallbladder fossa.',
  clinicalSignificance:'Right upper quadrant palpation below costal margin; portal hypertension enlarges collateral portocaval pathways.',
  studentPearl:'Pringle maneuver compresses the hepatoduodenal ligament containing hepatic artery proper, portal vein, and common bile duct.',
 },
 {
  match:/\bkidney|ureter|urinary bladder\b/i,
  plainSummary:'Bean-shaped blood filters and urinary tract that clear waste and regulate fluids, salts, and blood pressure.',
  landmarks:'Renal hilum (vein anterior, artery middle, pelvis posterior), costovertebral angle (CVA), ureteropelvic/UVJ constrictions.',
  clinicalSignificance:'Kidney stones lodge at UPJ, pelvic brim, or UVJ; flank/CVA tenderness indicates pyelonephritis or obstructive uropathy.',
  studentPearl:'V-A-P anterior-to-posterior at renal hilum; left renal vein crosses anterior to aorta beneath SMA (nutcracker syndrome).',
 },
 {
  match:/\bbrain|cerebr|cerebell|brainstem|pons|medulla\b/i,
  plainSummary:'Control center inside the skull coordinating thought, sensation, movement, balance, and vital automatic functions.',
  landmarks:'Frontal/parietal/temporal/occipital lobes, central & lateral sulci, circle of Willis, brainstem & cerebellum.',
  clinicalSignificance:'ACA affects contralateral leg > arm; MCA affects contralateral face/arm & Broca/Wernicke speech in dominant hemisphere.',
  studentPearl:'Internal capsule carries corticospinal/sensory fibers; lacunar infarcts cause pure motor or sensory strokes.',
 },
 {
  match:/\bcarotid|aorta|coronary|iliac artery|femoral artery|brachial artery\b/i,
  plainSummary:'High-pressure blood vessel carrying oxygenated blood from the heart to downstream organs and limbs.',
  landmarks:'Pulse palpation points, bifurcation levels (carotid bifurcation at C3–C4 / thyroid cartilage), major branch origins.',
  clinicalSignificance:'Carotid stenosis screening in TIA/stroke; arterial access and graft sizing require millimeter luminal orientation.',
  studentPearl:'Carotid sinus (glossopharyngeal CN IX baroreceptor) sits at internal carotid origin at C4.',
 },
 {
  match:/\b(ligament|tendon|cartilage|meniscus|capsule)\b/i,
  plainSummary:'Tough fibrous connective tissue anchoring bones at joints, transmitting muscle pull, or cushioning joint surfaces.',
  landmarks:'Origin/insertion entheses, intra-articular stabilizers (ACL/PCL/menisci), periarticular capsules.',
  clinicalSignificance:'Common orthopedic injury structures evaluated with physical stress testing (Lachman, McMurray) and MRI.',
  studentPearl:'ACL resists anterior tibial translation; PCL resists posterior tibial translation.',
 },
];

export function clinicalBriefFor(name:string,system:SystemId):ClinicalBrief {
 const tissueLabel=TISSUE_LABELS[classifyTissue({name,system})];
 const lower=name.toLowerCase();
 if(lower==='head and neck vessels'||lower==='reference blood vessels')return {
  tissueLabel:'Arteries and veins',
  plainSummary:lower==='head and neck vessels'?'Selected head and neck vessels from BodyParts3D and Z-Anatomy. The neck joins are approximate.':'Selected Human Reference Atlas vessels. Many branches in the neck and limbs are absent.',
  landmarks:'Search for a named vessel to inspect its individual course. Some vessels end at the boundary of the available data.',
  clinicalSignificance:'Educational reference only. Branching and junctions have not been clinically verified. Unsuitable for procedural planning.',
  studentPearl:'The color-coded view distinguishes arteries from veins. The default tint illustrates blood oxygenation.',
 };
 if(system==='arterial'||system==='venous')return {
  tissueLabel,
  plainSummary:system==='arterial'?'Arteries carry blood away from the heart.':'Veins return blood toward the heart.',
  landmarks:'Use surrounding anatomy to inspect the course. Gaps and nearby surfaces do not establish a connection.',
  clinicalSignificance:'Reference geometry varies in completeness. Do not use this model for procedural measurements.',
  studentPearl:'Pulmonary arteries carry oxygen-poor blood to the lungs. Pulmonary veins return oxygen-rich blood to the heart.',
 };
 for(const entry of ENTRIES){
  if(entry.match.test(lower)){
   return {
    hasEntry:!(/cervical/.test(lower)&&!lower.includes('vertebra'))&&!(system==='nervous'&&/ventricle/.test(lower))&&!/ligament|tendon/.test(lower),
    tissueLabel,
    plainSummary:entry.plainSummary,
    landmarks:entry.landmarks,
    clinicalSignificance:entry.clinicalSignificance,
    studentPearl:entry.studentPearl,
   };
  }
 }
 return {
  tissueLabel,
  plainSummary:`${name} is part of the body’s ${system} system. In patient discussions, this view highlights its position and nearby structures.`,
  landmarks:'Mapped from anatomical surface bounds; inspect relations and nearby neurovascular paths for regional orientation.',
  clinicalSignificance:'Use cross-section planes, neighboring vessel proximity, and isolation tools for preoperative or bedside counseling.',
  studentPearl:`Always trace arterial supply, venous drainage, and innervation relative to ${name} in regional lab study.`,
 };
}
