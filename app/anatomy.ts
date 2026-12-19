export type SystemId = 'skeletal'|'muscular'|'arterial'|'venous'|'nervous'|'digestive'|'respiratory'|'urinary'|'reproductive'|'lymphatic'|'endocrine'|'integumentary'|'connective'|'sensory'|'cardiac'|'ligaments'|'joints'|'pregnancy';
export const SYSTEMS: {id:SystemId;name:string;color:string;description:string}[] = [
 {id:'skeletal',name:'Skeleton',color:'#e2d9ba',description:'Bones form the supporting framework of the body, protect organs, and provide attachment points for muscles. Their internal tissue also stores minerals and produces blood cells.'},
 {id:'muscular',name:'Muscles',color:'#a85b50',description:'Skeletal muscles generate movement by pulling on their attachments. Together with tendons, they move joints, stabilize posture, and produce heat.'},
 {id:'cardiac',name:'Heart',color:'#b96760',description:'The heart is a muscular pump with four chambers. Its valves direct blood forward through the pulmonary and systemic circuits.'},
 {id:'sensory',name:'Sensory organs',color:'#b0c8ce',description:'These structures contribute to special senses, including sight, hearing, and balance. Their specialized tissues detect stimuli and work with the nervous system to convey information.'},
 {id:'arterial',name:'Arteries',color:'#c05245',description:'The heart drives blood through the circulation. Arteries carry blood away from the heart to supply tissues or, in the pulmonary circuit, to the lungs.'},
 {id:'venous',name:'Veins',color:'#527c9f',description:'Veins return blood toward the heart. Superficial and deep networks collect blood from the tissues; the pulmonary veins bring oxygenated blood back from the lungs.'},
 {id:'nervous',name:'Nervous system',color:'#d8b565',description:'The brain, spinal cord, and peripheral nerves carry and process signals. They support sensation, movement, coordination, and automatic regulation of body functions.'},
 {id:'respiratory',name:'Respiratory',color:'#b98991',description:'The airways conduct air to the lungs, where oxygen and carbon dioxide move between air and blood. Breathing depends on pressure changes produced by respiratory muscles.'},
 {id:'digestive',name:'Digestive',color:'#b8916b',description:'The digestive tract breaks down food, absorbs nutrients and water, and moves waste onward. Accessory organs contribute bile and digestive enzymes.'},
 {id:'urinary',name:'Urinary',color:'#b47961',description:'The kidneys filter blood and regulate fluid, electrolyte, and acid–base balance. Urine travels through the ureters to the bladder and exits through the urethra.'},
 {id:'lymphatic',name:'Lymphatic',color:'#879f7c',description:'Lymphatic vessels return excess tissue fluid to the circulation. Lymph nodes and other lymphoid organs support immune surveillance and responses.'},
 {id:'endocrine',name:'Endocrine',color:'#c5a09a',description:'Endocrine organs release hormones into the blood to coordinate processes such as metabolism, growth, stress responses, and reproduction.'},
 {id:'reproductive',name:'Reproductive',color:'#bda098',description:''},
 {id:'integumentary',name:'Body surface',color:'#ba9b7d',description:'The body surface provides an outer anatomical reference. The integumentary system forms a protective barrier and contributes to sensation and temperature regulation.'},
 {id:'connective',name:'Connective tissue',color:'#aec3bb',description:'Cartilage, ligaments, and other connective tissues support, connect, and separate structures. Their roles include stabilizing joints and distributing mechanical loads.'},
 {id:'ligaments',name:'Ligaments and tendons',color:'#aec3bb',description:''},
 {id:'joints',name:'Joints and cartilage',color:'#afbfcd',description:''},
 {id:'pregnancy',name:'Pregnancy reference',color:'#d4aeb2',description:''},
];
export const REGIONS = [
 {id:'upper',name:'Highest band'},
 {id:'upper-middle',name:'Upper-middle band'},
 {id:'lower-middle',name:'Lower-middle band'},
 {id:'lower',name:'Lowest band'},
] as const;
export type Region = typeof REGIONS[number]['id'];
export type ReviewStatus = 'imported'|'automatically-validated'|'pending-medical-review'|'medically-reviewed'|'known-limitations'|'rejected';
export interface ModelRecord {
 id:string; title:string; source:string; version:string; sex?:'male'|'female';
 url:string; license:string; attribution:string; limitations:string; manifest:string;
}
export interface Chunk { url:string; bytes:number; gzip?:string; gzipBytes?:number; sha256?:string }
export interface Part {id:string;name:string;conceptId:string;system:SystemId;chunk:number;positions:number;normals:number;indices:number;vertexCount:number;indexCount:number;bounds:[number[],number[]];region?:Region;stableId?:string;material?:string}
export interface Concept {id:string;name:string;elements:string[];stableId?:string;latin?:string;aliases?:string[];laterality?:'left'|'right'|'bilateral'|'midline';relations?:{type:'part-of'|'is-a'|'related-to';target:string;reference?:string;review?:ReviewStatus}[];review?:ReviewStatus;description?:string;limitations?:string}
export interface Atlas {schemaVersion?:1;model?:ModelRecord;version:string;sex?:'male'|'female';source?:string;scope?:string;relationships?:string;parts:Part[];concepts:Concept[];chunks:Chunk[];triangles:number}
export type View = 'three-quarter'|'front'|'back'|'side'|'left'|'superior'|'inferior';
export interface SceneState {inspectorOpen?:boolean;explode:number;visible:SystemId[];selected:string[];isolate:boolean;view:View;rotate:boolean;reset:number;region?:Region;focus?:number;orthographic?:boolean;quality?:Quality;appearance?:Appearance;restoreCamera?:CameraBookmark; sensitivity?:{rotate:number;zoom:number};scope?:string[];explosion?:ExplosionOptions;fitVisible?:number;previewIsolation?:boolean;cameraReset?:number}
export type Quality = 'auto'|'low'|'balanced'|'high'|'ultra';
export type CameraBookmark = {position:number[];target:number[];zoom:number;orthographic:boolean;offset?:[number,number]};
export type Axis = 'sagittal'|'coronal'|'transverse'|'oblique';
export type Vector3=[number,number,number];
export interface ExplosionOptions {mode:'all'|'selected'|'system'|'group';strength:number;direction:Vector3;system?:SystemId}
export interface Clip {axis:Axis;position:number;inverted:boolean;yaw?:number;pitch?:number;thickness?:number}
export interface Appearance {hidden:string[];opacity:number;color:string;clips:Clip[];labels:boolean;ghost?:boolean;colorCoded?:boolean;colors?:Record<string,string>;partOpacity?:Record<string,number>;systemOpacity?:Partial<Record<SystemId,number>>;groupOpacity?:{ids:string[];alpha:number};opaqueSelection?:boolean;planeGuides?:boolean}
export const DEFAULT_VISIBLE:SystemId[] = ['cardiac','sensory','skeletal','muscular','arterial','venous','nervous','respiratory','digestive','urinary','lymphatic','endocrine','reproductive','connective'];
export const EXPLANATIONS:Record<string,string> = {
 'heart':'A muscular pump in the chest. Its right side sends blood to the lungs; its left side sends blood through the systemic circulation.',
 'liver':'A large organ beneath the right side of the diaphragm. It processes absorbed nutrients, produces bile, and synthesizes many proteins carried in the blood.',
 'brain':'The central organ of the nervous system. Its interconnected regions support perception, movement, memory, language, and the regulation of bodily functions.',
 'stomach':'A muscular chamber between the esophagus and small intestine. It stores and mixes food with acid and enzymes before releasing it into the duodenum.',
 'spleen':'A lymphoid organ in the upper left abdomen. It filters blood, removes aging blood cells, and participates in immune responses.',
 'pancreas':'An abdominal organ with digestive and endocrine roles. It supplies enzymes to the small intestine and releases hormones including insulin and glucagon.',
 'urinary bladder':'A muscular reservoir in the pelvis that stores urine arriving from the kidneys through the ureters.',
 'trachea':'The main airway connecting the larynx to the bronchi. Its cartilage supports keep the airway open during breathing.',
 'diaphragm':'A broad muscle separating the chest and abdomen. When it contracts, it increases chest volume and helps draw air into the lungs.',
};
export function explanation(name:string,system:SystemId){
 const lower=name.toLowerCase().trim();
 return EXPLANATIONS[lower] ?? EXPLANATIONS[lower.replace(/^(left|right)\s+/,'')] ?? SYSTEMS.find(s=>s.id===system)?.description ?? '';
}
