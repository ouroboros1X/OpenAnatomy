import type {SystemId} from './anatomy.ts';

export const TissueKind = {
 Bone: 0,
 Enamel: 1,
 Connective: 2,
 Mucosa: 3,
 Muscle: 4,
 Arterial: 5,
 Venous: 6,
 Nervous: 7,
 Brain: 8,
 Cardiac: 9,
 Pulmonary: 10,
 Hepatic: 11,
 Splenic: 12,
 Biliary: 13,
 Pancreatic: 14,
 Renal: 15,
 Visceral: 16,
 Ocular: 17,
 Integumentary: 18,
} as const;
export type TissueKind = typeof TissueKind[keyof typeof TissueKind];

export const TISSUE_SRGB: readonly string[] = [
 '#e6dac2', // 0 Bone: warm cortical ivory
 '#f5f1e6', // 1 Enamel: bright dental ivory
 '#e3e0d8', // 2 Connective: pearlescent collagen white (ligaments, tendons, cartilage)
 '#c87378', // 3 Mucosa: healthy gingival/oral pink
 '#a6413b', // 4 Muscle: deep oxygenated striated muscle
 '#af3731', // 5 Blood-inspired lighter red
 '#692738', // 6 Blood-inspired deeper red
 '#e5c673', // 7 Nervous: peripheral nerve cream-gold
 '#dab59d', // 8 Brain: cerebral pinkish-cream parenchyma
 '#9c3232', // 9 Cardiac: myocardium red
 '#d99596', // 10 Pulmonary: lung soft coral-pink
 '#7d2e29', // 11 Hepatic: liver reddish-mahogany
 '#6c283d', // 12 Splenic: spleen deep maroon
 '#557a49', // 13 Biliary: gallbladder olive-bile green
 '#d9b77c', // 14 Pancreatic: pancreas lobular cream
 '#8c3832', // 15 Renal: kidney reddish-brown
 '#cfa08b', // 16 Visceral: stomach / GI / urinary / endocrine pink-peach
 '#f0efea', // 17 Ocular: eye sclera/cornea white
 '#c8a78d', // 18 Integumentary: natural body surface silhouette
];

export const TISSUE_LABELS: Record<TissueKind,string> = {
 [TissueKind.Bone]:'Cortical & trabecular bone',
 [TissueKind.Enamel]:'Dental enamel',
 [TissueKind.Connective]:'Ligament, tendon & cartilage',
 [TissueKind.Mucosa]:'Mucosal & gingival soft tissue',
 [TissueKind.Muscle]:'Skeletal striated muscle',
 [TissueKind.Arterial]:'Arterial vasculature',
 [TissueKind.Venous]:'Venous vasculature',
 [TissueKind.Nervous]:'Peripheral nerve & spinal tissue',
 [TissueKind.Brain]:'Cerebral & brainstem tissue',
 [TissueKind.Cardiac]:'Cardiac myocardium',
 [TissueKind.Pulmonary]:'Pulmonary parenchyma',
 [TissueKind.Hepatic]:'Hepatic parenchyma',
 [TissueKind.Splenic]:'Splenic lymphoid tissue',
 [TissueKind.Biliary]:'Biliary & gallbladder tissue',
 [TissueKind.Pancreatic]:'Pancreatic lobular tissue',
 [TissueKind.Renal]:'Renal parenchyma',
 [TissueKind.Visceral]:'Visceral organ & glandular tissue',
 [TissueKind.Ocular]:'Ocular structure',
 [TissueKind.Integumentary]:'Integumentary body surface',
};

const teethRe=/\b(tooth|incisor|canine|premolar|molar)\b/i;
const mucosaRe=/\b(gingiva|tongue|mucosa|palatine tonsil)\b/i;
const connectiveRe=/\b(cartilage|ligament|meniscus|capsule|membrane|tendon|disc|annulus|trochlea|fascia|tract|aponeurosis|tarsal plate|eyelid)\b/i;
const misclassifiedMuscleRe=/\b(fibularis|tibialis)\b/i;
const boneRe=/\b(bone|lacrimal bone|nasal concha|maxilla|mandible|ethmoid|vomer|sphenoid|frontal|parietal|occipital|temporal|zygomatic|palatine bone|hyoid|vertebra|sternum|clavicle|scapula|rib|femur|tibia|fibula|humerus|radius|ulna|patella|sacrum|coccyx|pelvis|atlas|axis|manubrium|xiphoid|triquetral|calcaneus|talus|phalanx|metacarpal|metatarsal|carpal|tarsal|trapezium|trapezoid|capitate|hamate|scaphoid|lunate|pisiform|cuboid|cuneiform|malleus|incus|stapes)\b/i;
const brainRe=/\b(brain|cerebr|cerebell|hippocampus|amygdala|thalamus|hypothalamus|pons|medulla|midbrain|brainstem|gyrus|sulcus|cortex|corpus callosum|ventricle of brain|choroid plexus|fornix|putamen|caudate)\b/i;

export function classifyTissue(part:{name:string;system:SystemId}):TissueKind {
 const n=part.name;
 if(part.system==='arterial')return TissueKind.Arterial;
 if(part.system==='venous')return TissueKind.Venous;
 if(part.system==='nervous')return brainRe.test(n)?TissueKind.Brain:TissueKind.Nervous;
 if(part.system==='integumentary')return TissueKind.Integumentary;
 if(part.system==='muscular')return connectiveRe.test(n)?TissueKind.Connective:TissueKind.Muscle;
 if(part.system==='connective'||part.system==='ligaments'||part.system==='joints')return TissueKind.Connective;
 if(teethRe.test(n))return TissueKind.Enamel;
 if(mucosaRe.test(n))return TissueKind.Mucosa;
 if(connectiveRe.test(n))return TissueKind.Connective;
 if(misclassifiedMuscleRe.test(n))return TissueKind.Muscle;
 if(part.system==='skeletal'||boneRe.test(n))return TissueKind.Bone;
 if(part.system==='sensory')return /\b(sclera|cornea|lens|eyeball|eye)\b/i.test(n)?TissueKind.Ocular:TissueKind.Visceral;
 if(part.system==='cardiac')return TissueKind.Cardiac;
 if(part.system==='respiratory')return /\b(lung|lobe|bronch|alveol)\b/i.test(n)?TissueKind.Pulmonary:TissueKind.Visceral;
 if(part.system==='lymphatic'&&/\bspleen\b/i.test(n))return TissueKind.Splenic;
 if(part.system==='urinary'&&/\bkidney|renal\b/i.test(n))return TissueKind.Renal;
 if(part.system==='digestive'){
  if(/\bliver|hepatic\b/i.test(n))return TissueKind.Hepatic;
  if(/\bgallbladder|bile|cystic duct|biliary\b/i.test(n))return TissueKind.Biliary;
  if(/\bpancrea/i.test(n))return TissueKind.Pancreatic;
 }
 return TissueKind.Visceral;
}

const anatomicalMap: [RegExp,string][] = [
 [/\bfrontal bone\b/i,'#ebd444'],
 [/\bparietal bone\b/i,'#4ec673'],
 [/\btemporal bone\b/i,'#2bb39a'],
 [/\boccipital bone\b/i,'#4da6ff'],
 [/\bsphenoid\b/i,'#9c6ef0'],
 [/\bethmoid\b/i,'#d65db1'],
 [/\bvomer\b|\bpalatine bone\b/i,'#e6588c'],
 [/\bmaxilla\b/i,'#22cde6'],
 [/\bmandible\b/i,'#f27457'],
 [/\bzygomatic\b/i,'#f5a13b'],
 [/\bnasal\b|\blacrimal bone\b/i,'#a3de45'],
 [/\bhyoid\b/i,'#f4c563'],
 [/\bcervical\b|\batlas\b|\baxis\b|\bvertebral bone [12]\b/i,'#54c2e8'],
 [/\bthoracic vertebra\b/i,'#45c486'],
 [/\blumbar vertebra\b/i,'#e8b84b'],
 [/\bsacrum\b|\bcoccyx\b/i,'#e86f58'],
 [/\bsternum\b|\bmanubrium\b|\bxiphoid\b/i,'#f08cae'],
 [/\brib\b/i,'#6cb6f5'],
 [/\bhip bone\b|\bilium\b|\bischium\b|\bpubis\b|\bpelvis\b/i,'#e07a5f'],
 [/\bclavicle\b|\bscapula\b/i,'#72d6c9'],
 [/\bhumerus\b|\bfemur\b/i,'#f0c05a'],
 [/\bradius\b|\btibia\b/i,'#64b5f6'],
 [/\bulna\b|\bfibula\b|\bpatella\b/i,'#ab7cf0'],
];

const teachingPalette = ['#61b8f2','#56cfa6','#e8c547','#ed7d61','#a57ef5','#42d1e0','#f29e4c','#77d968','#e86ea5','#95a8f7'];

// Illustrative blood tint, not a simulation of vessel wall optics or oxygen saturation.
export function surfaceTissue(part:{name:string;system:SystemId}):TissueKind {
 const kind=classifyTissue(part);
 if(kind===TissueKind.Arterial&&/\bpulmonary (?:artery|arteries|trunk)\b/i.test(part.name))return TissueKind.Venous;
 if(kind===TissueKind.Venous&&/\bpulmonary veins?\b/i.test(part.name))return TissueKind.Arterial;
 return kind;
}

export function clinicalColorForPart(part:{id:string;name:string;system:SystemId}):string {
 const tissue=classifyTissue(part);
 if(tissue===TissueKind.Arterial)return '#c9332d';
 if(tissue===TissueKind.Venous)return '#376fa3';
 if(tissue===TissueKind.Enamel)return '#f5f1e4';
 if(tissue===TissueKind.Connective)return '#e3e0d8';
 if(tissue===TissueKind.Mucosa)return '#cf7076';
 for(const [pattern,color] of anatomicalMap){
  if(pattern.test(part.name))return color;
 }
 const base=part.name.toLowerCase().replace(/^(left|right)\s+/,'');
 let hash=2166136261;
 for(let i=0;i<base.length;i++){hash^=base.charCodeAt(i);hash=Math.imul(hash,16777619);}
 return teachingPalette[(hash>>>0)%teachingPalette.length];
}

export function computeVertexCavity(positions:Float32Array,normals:Int16Array,indices:Uint32Array,vertexCount:number):Float32Array {
 const sum=new Float32Array(vertexCount*3);
 const edgeSum=new Float32Array(vertexCount);
 const degree=new Uint16Array(vertexCount);
 const accumulate=(u:number,v:number)=>{
  const dx=positions[v*3]-positions[u*3],dy=positions[v*3+1]-positions[u*3+1],dz=positions[v*3+2]-positions[u*3+2];
  const d=Math.hypot(dx,dy,dz);
  sum[u*3]+=dx;sum[u*3+1]+=dy;sum[u*3+2]+=dz;edgeSum[u]+=d;degree[u]++;
  sum[v*3]-=dx;sum[v*3+1]-=dy;sum[v*3+2]-=dz;edgeSum[v]+=d;degree[v]++;
 };
 for(let t=0;t<indices.length;t+=3){
  const a=indices[t],b=indices[t+1],c=indices[t+2];
  accumulate(a,b);accumulate(b,c);accumulate(c,a);
 }
 const raw=new Float32Array(vertexCount);
 for(let i=0;i<vertexCount;i++){
  if(!degree[i]){raw[i]=.78;continue;}
  const meanEdge=edgeSum[i]/degree[i];
  if(meanEdge<1e-6){raw[i]=.78;continue;}
  const nx=normals[i*3]/32767,ny=normals[i*3+1]/32767,nz=normals[i*3+2]/32767;
  const lap=(sum[i*3]*nx+sum[i*3+1]*ny+sum[i*3+2]*nz)/degree[i]/meanEdge;
  raw[i]=Math.max(0,Math.min(1,1-(lap+.09)/.34));
 }
 const smooth=new Float32Array(vertexCount);
 const nSum=new Float32Array(vertexCount);
 for(let t=0;t<indices.length;t+=3){
  const a=indices[t],b=indices[t+1],c=indices[t+2];
  nSum[a]+=raw[b]+raw[c];nSum[b]+=raw[a]+raw[c];nSum[c]+=raw[a]+raw[b];
 }
 for(let i=0;i<vertexCount;i++){
  smooth[i]=degree[i]?Math.max(0,Math.min(1,raw[i]*.52+(nSum[i]/degree[i])*.48)):raw[i];
 }
 return smooth;
}

export function formatClinicalLength(sceneMeters:number):string {
 const mm=sceneMeters*1000;
 if(mm<10)return `${mm.toFixed(1)} mm`;
 return `${(sceneMeters*100).toFixed(1)} cm (${Math.round(mm)} mm)`;
}
