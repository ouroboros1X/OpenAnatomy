import individual from './individual-lessons.json' with {type:'json'};
import index from './study-index.json' with {type:'json'};
import {structureNote} from './structure-notes.ts';
import {focusFor} from './anatomy-focus.ts';
import {lessonFor} from './study-context.ts';
import type {SystemId} from './anatomy.ts';

// References give regional background. They do not validate mesh registration.
const sources:Record<number,[string,string]>={
 0:["Segmental Lung Resection", "https://www.ncbi.nlm.nih.gov/books/NBK567722/"],
 1:["Practical approach to linear EUS examination of the liver", "https://pmc.ncbi.nlm.nih.gov/articles/PMC8248309/"],
 2:["Anatomy, Thorax, Ribs", "https://www.ncbi.nlm.nih.gov/books/NBK538328/"],
 3:["Anatomy, Bony Pelvis and Lower Limb: Arches of the Foot", "https://www.ncbi.nlm.nih.gov/books/NBK587361/"],
 4:["Anatomy, Thorax, Heart Papillary Muscles", "https://www.ncbi.nlm.nih.gov/books/NBK557802/"],
 5:["Neuroanatomy, Spinal Cord", "https://www.ncbi.nlm.nih.gov/books/NBK559056/"],
 6:["Amygdala: Neuroanatomical and Morphophysiological Features in Terms of Neurological and Neurodegenerative Diseases", "https://pmc.ncbi.nlm.nih.gov/articles/PMC7465610/"],
 7:["Insular Cortex", "https://www.ncbi.nlm.nih.gov/books/NBK570606/"],
 8:["The Anatomy of the Cerebral Cortex", "https://www.ncbi.nlm.nih.gov/books/NBK575742/"],
 9:["Anatomy, Bony Pelvis and Lower Limb: Popliteal Artery", "https://www.ncbi.nlm.nih.gov/books/NBK537125/"],
 10:["Anatomy, Shoulder and Upper Limb, Ulnar Artery", "https://www.ncbi.nlm.nih.gov/books/NBK546619/"],
 11:["Anatomy, Abdomen and Pelvis: Duodenum", "https://www.ncbi.nlm.nih.gov/books/NBK482390/"],
 12:["Neuroanatomy, Cerebral Blood Supply", "https://www.ncbi.nlm.nih.gov/books/NBK532297/"],
 13:["Diagnostic Imaging of the Liver", "https://www.ncbi.nlm.nih.gov/books/NBK557460/"],
 14:["Surgical Orbital Anatomy", "https://pmc.ncbi.nlm.nih.gov/articles/PMC6486368/"],
 15:["Anatomy, Bony Pelvis and Lower Limb: Foot and Ankle", "https://www.ncbi.nlm.nih.gov/books/NBK546698/"],
 16:["Anatomy, Head and Neck, Maxillary Artery", "https://www.ncbi.nlm.nih.gov/books/NBK542301/"],
 17:["OpenStax · Vertebral column", "https://openstax.org/books/anatomy-and-physiology-2e/pages/7-3-the-vertebral-column"],
 18:["Anatomy, Permanent Dentition", "https://www.ncbi.nlm.nih.gov/books/NBK570590/"],
 20:["8.2 Bones of the Upper Limb - Anatomy and Physiology 2e | OpenStax", "https://openstax.org/books/anatomy-and-physiology-2e/pages/8-2-bones-of-the-upper-limb"],
 21:["In brief: How does the knee work?", "https://www.ncbi.nlm.nih.gov/books/NBK561512/"],
 22:["Anatomy, Abdomen and Pelvis, Spleen", "https://www.ncbi.nlm.nih.gov/books/NBK482235/"],
 23:["11.5 Muscles of the Pectoral Girdle and Upper Limbs - Anatomy and Physiology | OpenStax", "https://openstax.org/books/anatomy-and-physiology/pages/11-5-muscles-of-the-pectoral-girdle-and-upper-limbs"],
 24:["Anatomy, Bony Pelvis and Lower Limb, Gemelli Muscles", "https://www.ncbi.nlm.nih.gov/books/NBK557420/"],
 25:["Anatomy, Back, Cervical Vertebrae", "https://www.ncbi.nlm.nih.gov/books/NBK459200/"],
 26:["Anatomy, Thorax, Heart and Pericardial Cavity", "https://ncbi.nlm.nih.gov/books/NBK482452/"],
 28:["Anatomy, Abdomen and Pelvis: Arteries", "https://www.ncbi.nlm.nih.gov/books/NBK525959/"],
 29:["Neuroanatomy, Thalamic Nuclei", "https://www.ncbi.nlm.nih.gov/books/NBK549908/"],
 30:["Venous Anatomy of the Cavernous Sinus and Relevant Veins", "https://pmc.ncbi.nlm.nih.gov/articles/PMC10370663/"],
 31:["Neuroanatomy, Hippocampus", "https://www.ncbi.nlm.nih.gov/books/NBK482171/"],
 32:["Anatomy, Central Nervous System", "https://ncbi.nlm.nih.gov/books/NBK542179/"],
 33:["Venous drainage of the upper extremities", "https://www.ncbi.nlm.nih.gov/books/NBK27370/"],
 34:["Venous drainage of the lower extremities", "https://www.ncbi.nlm.nih.gov/books/NBK27332/"],
 36:["OpenStax · Small and large intestines", "https://openstax.org/books/anatomy-and-physiology-2e/pages/23-5-the-small-and-large-intestines"],
 37:["Anatomy, Head and Neck, Prevertebral Muscles", "https://www.ncbi.nlm.nih.gov/books/NBK560569/"],
 38:["Neuroanatomy, Cerebral Blood Supply", "https://www.ncbi.nlm.nih.gov/books/NBK532297/"],
 39:["Anatomy, Back, Muscles", "https://www.ncbi.nlm.nih.gov/books/NBK537074/"],
 40:["OpenStax · Axial muscles", "https://openstax.org/books/anatomy-and-physiology-2e/pages/11-3-axial-muscles-of-the-head-neck-and-back"],
};
const lessons:Record<string,(string|number)[]>=individual;

function individualNote(name:string,system:SystemId){
 const full=name.toLowerCase().trim();
 const key=system+'|'+full;
 const entry=lessons[key]??lessons[system+'|'+full.replace(/\b(left|right) /g,'')];
 if(!entry)return;
 const [title,url]=sources[Number(entry[1])];
 return {text:String(entry[0]),title:'Further reading · '+title,url};
}

// PDF pagination in the supplied editions. These ranges are regional reading,
 // separate from the index of literal name occurrences.
function chapterReading(name:string,system:SystemId){
 const upper=(pages:string)=>'B.D. Chaurasia, Upper Limb and Thorax · regional reading, PDF pp. '+pages;
 const general=(pages:string)=>'B.D. Chaurasia, Handbook of General Anatomy, 4th ed. · background, PDF pp. '+pages;
 if(system==='nervous'&&/spinal cord/i.test(name))return general('159–163');
 if(system==='cardiac')return upper('258–265');
 if(system==='skeletal'&&/rib|costal cartilage/i.test(name))return upper('194–205');
 if(system==='skeletal'&&/metacarpal|finger|thumb/i.test(name))return upper('32–34');
 if(system==='skeletal'&&/intervertebral/i.test(name))return upper('212–213');
 if(system==='muscular'&&/triceps/i.test(name))return upper('102–103');
 if(system==='muscular'&&/rhomboid/i.test(name))return upper('65–68');
 if(system==='muscular'&&/pronator teres|carpi ulnaris/i.test(name))return upper('108–109');
 if(system==='respiratory'||/lingular|segmental (artery|vein)/i.test(name))return upper('241–244');
 if(system==='arterial'||system==='venous'){
  if(/coronary|interventricular|marginal vein|vein of .*ventricle/i.test(name))return upper('268–271');
  if(/intercostal|musculophrenic/i.test(name))return upper('223–224');
  if(/palmar|carpal/i.test(name))return upper('119–128');
  if(/circumflex humeral|thoraco-acromial/i.test(name))return upper('56–57');
  if(/ulnar recurrent|radial recurrent|collateral.*brachial/i.test(name))return upper('96–100');
 }
}

type Entry={term?:string[];upper?:number;general?:number};
const entries:Record<string,Entry>=index;

function lookup(name:string){
 const full=name.toLowerCase().trim().replace(/\s+/g,' ');
 const base=full.replace(/^(left|right) /,'');
 const row=Object.hasOwn(entries,full)?entries[full]:undefined;
 const common=Object.hasOwn(entries,base)?entries[base]:undefined;
 return {...common,...row};
}

// Exact matches override imported definitions with known laterality or vessel errors.
const corrections:Record<string,[string,string]>={
 'venous|left testicular vein':['The left pampiniform plexus converges into the left testicular vein. It normally empties into the left renal vein before blood reaches the inferior vena cava.','NBK470201'],
 'venous|right testicular vein':['The right pampiniform plexus converges into the right testicular vein. It usually enters the inferior vena cava directly, below the right renal vein.','NBK470201'],
 'venous|left suprarenal vein':['The left adrenal gland drains through the left suprarenal vein, which typically joins the left renal vein. It often shares a short trunk with the left inferior phrenic vein.','NBK482264'],
 'venous|right suprarenal vein':['The short right suprarenal vein usually empties directly into the inferior vena cava on the medial side of the right adrenal gland.','NBK482264'],
 'arterial|posterior communicating artery':['Connects the internal carotid artery with the posterior cerebral artery on the same side, providing a potential collateral route between the anterior and posterior circulations.','NBK538474'],
 'arterial|posterior cerebral artery':['Usually arises at the basilar bifurcation. Its proximal segment reaches the posterior communicating artery, and its distal branches supply the occipital and inferomedial temporal regions.','NBK538474'],
};
export function studyGuide(name:string,system:SystemId){
 const key=system+'|'+name.trim().toLowerCase();
 const correction=corrections[key]??corrections[key.replace(/\|(left|right) /,'|')];
 const review=correction?'Source checked · clinical review pending':'Unverified · clinical review pending';

 const note=structureNote(name);
 const row=lookup(name);
 const [chapter,title,context]=lessonFor(name,system);
 const focus=focusFor(name,system);
 const lesson=individualNote(name,system);
 const definition=correction?.[0]??note?.text??focus??lesson?.text??row.term?.[1];
 const reference=correction?{title:"NCBI Bookshelf · "+correction[1],url:"https://www.ncbi.nlm.nih.gov/books/"+correction[1]+"/"}:note??(focus?undefined:lesson??(row.term?{
  title:'Uberon · '+row.term[0],
  url:'https://purl.obolibrary.org/obo/'+row.term[0].replace(':','_')
 }:undefined));
 const background=lesson?chapterReading(name,system):undefined;
 const readings=note?.reading?[note.reading]:[
  background,
  row.upper&&'B.D. Chaurasia, Upper Limb and Thorax, PDF p. '+row.upper,
  row.general&&'B.D. Chaurasia, Handbook of General Anatomy, 4th ed., PDF p. '+row.general,
 ].filter((s):s is string=>typeof s==='string');
 // Only use a parent named explicitly by the label. No spatial inference.
 const parent=name.split(/\bof (?:the )?/i).slice(1).join('of ').trim();
 const related=!definition&&parent?lookup(parent).term:undefined;
 return {name,review,definition,reference,readings,chapter,title,context,
  related:related?{name:parent,text:related[1],url:'https://purl.obolibrary.org/obo/'+related[0].replace(':','_')}:undefined,
  url:'https://openstax.org/books/anatomy-and-physiology-2e/pages/'+chapter+'-chapter-review'};
}
