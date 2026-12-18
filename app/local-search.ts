import type {Atlas, Concept, Part, Region} from './anatomy';

const normalize = (value:string) => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
function typo(a:string,b:string) {
  if (a.length < 4 || Math.abs(a.length-b.length)>1) return false;
  let i=0,j=0,edits=0;
  while(i<a.length&&j<b.length) {
    if (a[i]===b[j]) { i++;j++;continue; }
    if (++edits>1) return false;
    if (a.length>=b.length) i++;
    if (b.length>=a.length) j++;
  }
  return edits+(a.length-i)+(b.length-j)<=1;
}
export function indexAtlas(atlas:Atlas) {
  const parts = new Map(atlas.parts.map(p=>[p.id,p]));
  const records = atlas.concepts
    .filter(concept=>concept.elements.some(id=>parts.get(id)?.system!=='pregnancy'))
    .map(concept=>({
      concept, keys:[concept.name,concept.id,concept.stableId??'',concept.latin??'',...(concept.aliases??[])].map(normalize),
    }));
  return (query:string, filters:{system?:Part['system'];region?:Region;side?:'left'|'right'}={}):Concept[] => {
    const term = normalize(query.slice(0,120));
    if (!term && !filters.system && !filters.region && !filters.side) {
      return ['heart','brain','liver','stomach','pancreas','urinary bladder','trachea']
        .flatMap(name=>atlas.concepts.find(c=>normalize(c.name)===name)??[]);
    }
    return records.flatMap(({concept,keys})=>{
      if (filters.side && (concept.laterality??keys[0].match(/\b(left|right)\b/)?.[1])!==filters.side) return [];
      if ((filters.system||filters.region)&&!concept.elements.some(id=>{
        const p=parts.get(id);
        return p&&(!filters.system||p.system===filters.system)&&(!filters.region||p.region===filters.region);
      })) return [];
      const rank = !term ? 0 : Math.min(...keys.map(key=>key===term?0:key.startsWith(term)?1:
        key.includes(term)?2:key.split(/\s+/).some(word=>typo(term,word))?3:Infinity));
      return Number.isFinite(rank)?[{concept,rank}]:[];
    }).sort((a,b)=>a.rank-b.rank||a.concept.name.length-b.concept.name.length).slice(0,80).map(r=>r.concept);
  };
}
