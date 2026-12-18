import {boundsMayPassSections} from '../app/scene-options.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {buildExploration,nearbyMeshes,readRelationships,relationshipIndex} from '../app/exploration.ts';
import {draftGuides} from '../app/guided.ts';
import {measurementValue,validateWorkspace} from '../app/workspace-data.ts';
import {sectionEquations} from '../app/scene-options.ts';
import {partVisibility,chunkPriorities} from '../app/asset-demand.ts';
import {dissect,emptyHistory} from '../app/dissection.ts';

const catalog=JSON.parse(fs.readFileSync('public/atlas-assets/catalog.json'));
for(const model of catalog.models){
 const atlas=JSON.parse(fs.readFileSync('public'+model.manifest));
 const index=buildExploration(atlas);
 const supplement=atlas.relationships?readRelationships(JSON.parse(fs.readFileSync('public'+atlas.relationships)),atlas):[];
 if(model.id==='male')assert.ok(supplement.length>1000);
 const graph=relationshipIndex(atlas,supplement);
 const heart=index.groups.organs.find(g=>g.id==='organs:heart');
 const hand=index.groups.regions.find(g=>g.id==='regions:hands');
 assert.ok(heart.ids.length);
 assert.equal(hand.ids.length>0,model.id==='male');
 for(const group of Object.values(index.groups).flat()){
  assert.equal(group.ids.length,new Set(group.ids).size);
  assert.ok(group.ids.every(id=>index.parts.has(id)));
  if(group.evidence==='source-membership')assert.deepEqual([...group.ids].sort(),[...new Set(group.concepts.flatMap(c=>c.elements))].sort());
 }
 const edges=graph.byId.get(heart.concepts[0].id).filter(edge=>edge.kind==='mesh-member');
 assert.ok(edges.every(edge=>edge.reference===model.url&&edge.verification==='source-membership'));
 const nearby=nearbyMeshes(atlas.parts,heart.ids,['arterial','venous','nervous']);
 assert.ok(nearby.every(p=>!heart.ids.includes(p.id)&&['arterial','venous','nervous'].includes(p.system)));
 assert.ok(draftGuides(index,model.url).every(g=>g.review==='draft'&&g.group.ids.length));
 const state={visible:['cardiac'],selected:[],scope:heart.ids,view:'front',isolate:false,explode:0,orthographic:true};
 assert.ok(atlas.parts.filter(partVisibility(state)).every(p=>heart.ids.includes(p.id)&&p.system==='cardiac'));
 assert.ok(chunkPriorities(atlas,{...state,scope:[]}).length===0);
 const modelIds=new Set(index.parts.keys());
 const input={version:1,id:'phase3-test',name:'Phase 3 test',modelId:model.id,manifest:model.manifest,state,
  camera:{position:[0,0,3],target:[0,0,0],orthographic:true,zoom:1},notes:'local note',measurements:[],
  appearance:{hidden:[heart.ids[0]],opacity:.8,clips:[{axis:'oblique',position:0,inverted:false,pitch:10,thickness:.2}],color:'#23988a',labels:true},
  annotations:[{kind:'pin',part:heart.ids[0],text:'reference',id:'pin-1',color:'#001122'}]};
 const workspace=validateWorkspace(input,modelIds);
 assert.equal(workspace.notes,'local note');
 assert.deepEqual(workspace.appearance.hidden,[heart.ids[0]]);
 assert.equal(workspace.annotations.length,1);
 assert.deepEqual(validateWorkspace({...input,state:{...state,selected:['unknown']}},modelIds).state.selected,[]);
 assert.throws(()=>validateWorkspace({...input,manifest:'https://example.com/a.json'}),/identity/);
 assert.throws(()=>validateWorkspace({...input,notes:'x'.repeat(4001)}),/text/);
 assert.throws(()=>validateWorkspace({...input,version:2}),/version/);
 assert.throws(()=>validateWorkspace({...input,camera:{...input.camera,target:input.camera.position}}),/overlaps/);
 assert.throws(()=>validateWorkspace({...input,annotations:[input.annotations[0],input.annotations[0]]}),/Duplicate/);
 assert.equal(dissect(dissect(emptyHistory,{type:'hide',ids:[heart.ids[0]]}),{type:'clear'}),emptyHistory);
 console.log(model.id+': source membership, missing groups, query-backed proximity, saved-scene validation and dissection isolation passed.');
}
assert.equal(measurementValue('distance',[[0,0,0],[3,4,0]]),5);
assert.equal(measurementValue('angle',[[1,0,0],[0,0,0],[0,1,0]]),90);
assert.equal(measurementValue('angle',[[0,0,0],[0,0,0],[0,1,0]]),undefined);
const planes=sectionEquations([{axis:'oblique',position:0,yaw:90,thickness:.2,inverted:false}]);
assert.equal(planes.length,2);
assert.ok(Math.abs(planes[0][2]-1)<1e-8&&Math.abs(planes[1][2]+1)<1e-8);
assert.ok(planes.every(plane=>Math.abs(plane[3]-.1)<1e-8));
assert.equal(boundsMayPassSections([[-2,-1,-1],[-1,1,1]],[[1,0,0,0]]),false);
assert.equal(boundsMayPassSections([[-1,-1,-1],[1,1,1]],[[1,0,0,0]]),true);
console.log('Distance, angle, degenerate input, oblique normal and slab bounds passed.');
