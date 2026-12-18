import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const sources=[
 ['is-a','isa_inclusion_relation_list.txt','26e7d818e03a8c909fe09c561f38d0d513423c87681f9450a803bc38f5b07564','https://doi.org/10.18908/lsdba.nbdc00837-003'],
 ['part-of','partof_inclusion_relation_list.txt','1b40738270931e3c1d955ce34e0fce0d8d10d8c5ad543463e40b4b4c0243007c','https://doi.org/10.18908/lsdba.nbdc00837-004'],
];
export function prepareRelationships(root,output,concepts){
 const ids=new Set(concepts.map(c=>c.id)),seen=new Set(),edges=[],statistics={};
 for(const [kind,filename,hash,reference] of sources){
  const content=readFileSync(resolve(root,'data/bodyparts3d',filename));
  if(sha(content)!==hash)throw new Error('Archive relationship digest mismatch: '+filename);
  const rows=content.toString('utf8').trimEnd().split(/\r?\n/);
  if(rows.shift()!=='parent id\tparent name\tchild id\tchild name')throw new Error('Unknown relationship table format');
  let kept=0;
  for(const row of rows){
   const [parent,,child]=row.split('\t');
   if(!ids.has(parent)||!ids.has(child)||parent===child)continue;
   const key=kind+':'+child+':'+parent;
   if(seen.has(key))continue;
   seen.add(key);kept++;
   edges.push([child,parent,kind]);
  }
  statistics[kind]={sourceRows:rows.length,kept,reference};
 }
 const bytes=Buffer.from(JSON.stringify({version:1,edges,statistics}));
 const file='relationships-'+sha(bytes)+'.json';writeFileSync(resolve(output,file),bytes);
 return '/atlas-assets/'+file;
}
