import {flushSync} from 'react-dom';
import {registerAtlasTools} from './agent-tools';
import {lazy,Suspense,useEffect,useMemo,useReducer,useRef,useState,type ComponentProps} from 'react';
import {Activity,ArrowUpRight,HeartPulse,Bookmark,ChevronRight,Columns2,Focus,FolderOpen,Grid2X2,ListTree,Info,Layers3,Palette,Pause,PenTool,Redo2,RotateCcw,RotateCw,Ruler,Scissors,Search,SlidersHorizontal,Stethoscope,Undo2,X} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Badge} from '@/components/ui/badge';
import {Slider} from '@/components/ui/slider';
import {Switch} from '@/components/ui/switch';
import {Sheet,SheetContent,SheetTitle,SheetDescription} from '@/components/ui/sheet';
import {Combobox,ComboboxInput,ComboboxContent,ComboboxList,ComboboxItem,ComboboxEmpty} from '@/components/ui/combobox';
import AnatomyScene from './scene';
import {fetchJson,validateAtlas,validateCatalog} from './atlas-catalog';
import {indexAtlas} from './local-search';
import {dissect,emptyHistory} from './dissection';
import {partVisibility} from './asset-demand';
import {boundsMayPassSections,sectionEquations} from './scene-options';
import {buildExploration,readRelationships,relationshipIndex,type AnatomyGroup,type Relationship} from './exploration';
import {draftGuides,type Guide} from './guided';
import {ReviewExport} from './review-export';
import {downloadLocal,DrawingLayer} from './drawing-layer';
import {MAX_SESSION_BYTES,WORKSPACE_STORAGE,readCamera,validateWorkspace,type Annotation,type Measurement,type MeasurementKind,type SavedWorkspace,type WorkspaceData} from './workspace-data';
import {AtlasCommands,CatalogScreen,StudioHeader,type CommandItem,type StructureLink,type StudioScreen} from './studio-shell';
import type {ResolvedClinicalModule} from './clinical-modules';
import type {WorkspaceRole} from './clinical-inspector-card';
import type {WorkbenchTab} from './clinical-workbench';
import type {MedicalModule} from './medical-content';
import {applyInterface,lighting,loadInterface,resolveStage,saveInterface,selectLayout,toolLabels,type InterfaceSettings,type ToolId} from './interface-settings';
import type {ImageRequest} from './image-export';
import {SYSTEMS,REGIONS,EXPLANATIONS,explanation,type Appearance,type Atlas,type CameraBookmark,type Concept,type ModelRecord,type Part,type Region,type SceneState,type SystemId,type View,type Vector3} from './anatomy';
const initialAppearance:Appearance = {hidden:[],opacity:1,color:'#69d4c1',clips:[],labels:false};
const CompareView=lazy(()=>import('./compare-view').then(module=>({default:module.CompareView})));
const EducationPanel=lazy(()=>import('./education-panel').then(module=>({default:module.EducationPanel})));
const MedicalLesson=lazy(()=>import('./medical-library').then(module=>({default:module.MedicalLesson})));
const MedicalLibrary=lazy(()=>import('./medical-library').then(module=>({default:module.MedicalLibrary})));
const QuickStart=lazy(()=>import('./quick-start'));
const OfflinePanel=lazy(()=>import('./offline-panel').then(module=>({default:module.OfflinePanel})));
const InterfacePanel=lazy(()=>import('./interface-panel').then(module=>({default:module.InterfacePanel})));
const ViewerControls=lazy(()=>import('./viewer-controls').then(module=>({default:module.ViewerControls})));
const WorkspacePanel=lazy(()=>import('./workspace-panel').then(module=>({default:module.WorkspacePanel})));
const ExplorationPanel=lazy(()=>import('./exploration-panel').then(module=>({default:module.ExplorationPanel})));
const ClinicalWorkbench=lazy(()=>import('./clinical-workbench').then(module=>({default:module.ClinicalWorkbench})));
const ClinicalInspectorCard=lazy(()=>import('./clinical-inspector-card').then(module=>({default:module.ClinicalInspectorCard})));
type IsolationReturn=Pick<SceneState,'visible'|'selected'|'scope'|'region'|'explode'|'explosion'|'view'|'orthographic'|'rotate'>&{chosen?:Concept};
type ViewerState=SceneState&{chosen?:Concept;isolationReturn?:IsolationReturn};
const initial:ViewerState={explode:0,visible:['skeletal'],selected:[],isolate:false,view:'three-quarter',rotate:false,reset:0};
function beginIsolation(state:ViewerState,selection:Pick<Partial<ViewerState>,'chosen'|'scope'|'selected'|'view'|'focus'|'visible'>={}) {
 const {visible,selected,scope,region,explode,explosion,view,orthographic,rotate,chosen}=state;
 const isolationReturn=state.isolate?state.isolationReturn:{visible,selected,scope,region,explode,explosion,view,orthographic,rotate,chosen};
 return {...state,...selection,isolationReturn,isolate:true,explode:0,rotate:false};
}
function endIsolation(state:ViewerState):ViewerState {
 if(!state.isolate)return state;
 return {...state,...state.isolationReturn,isolate:false,isolationReturn:undefined};
}
const dockIcons={dissect:Scissors,section:Layers3,measure:Ruler,annotate:PenTool,compare:Columns2,undo:Undo2,redo:Redo2};
function readStructureLinks(key:string):StructureLink[] {
 try{
  const raw=localStorage.getItem(key);
  if(!raw||raw.length>32_000)return [];
  const list=JSON.parse(raw);
  return Array.isArray(list)?list.slice(0,40).filter(link=>link&&['model','id','name'].every(field=>typeof link[field]==='string'&&link[field].length<=180)):[];
 }catch{return [];}
}
function persistStructureLinks(key:string,next:StructureLink[]) {
 try{localStorage.setItem(key,JSON.stringify(next));}catch{/* Browser storage is optional. */}
}
function resolveLaterality(chosen:Concept|undefined,selectedParts:Part[]):string {
 if(chosen?.laterality)return chosen.laterality[0].toUpperCase()+chosen.laterality.slice(1);
 const names=[chosen?.name,...selectedParts.map(part=>part.name)].filter((value):value is string=>!!value);
 const hasLeft=names.some(name=>/\bleft\b/i.test(name));
 const hasRight=names.some(name=>/\bright\b/i.test(name));
 if(hasLeft&&hasRight)return 'Bilateral (from structure names)';
 if(hasLeft)return 'Left (from structure name)';
 if(hasRight)return 'Right (from structure name)';
 return 'Not specified in source metadata';
}
const bookmarkKey='human-atlas-bookmarks-v1',recentKey='human-atlas-recent-v1';

export default function Home(){
 const [screen,setScreen]=useState<StudioScreen>('viewer');
 const [interfaceSettings,setInterfaceSettings]=useState(loadInterface);
 const [medicalOpen,setMedicalOpen]=useState(false),[medicalModule,setMedicalModule]=useState<MedicalModule|null>(null);
 const [requestedLesson,setRequestedLesson]=useState<string>();
 const [offlineOpen,setOfflineOpen]=useState(false);
 const [quickStart,setQuickStart]=useState(false);
 const [guideSeen,setGuideSeen]=useState(()=>{
  try {return localStorage.getItem('human-atlas-guide-v1')==='done';} catch {return false;}
 });
 function closeGuide() {
  setQuickStart(false);
  setGuideSeen(true);
  try {localStorage.setItem('human-atlas-guide-v1','done');} catch { /* guidance remains available */ }
 }

 const [educationOpen,setEducationOpen]=useState(false);
 const [settingsOpen,setSettingsOpen]=useState(false),[commandsOpen,setCommandsOpen]=useState(false);
 const [toolSection,setToolSection]=useState<string>();
 const [bookmarks,setBookmarks]=useState(()=>readStructureLinks(bookmarkKey));
 const [recent,setRecent]=useState(()=>readStructureLinks(recentKey));
 const [pendingStructure,setPendingStructure]=useState<StructureLink|null>(null);
 const [reduced,setReduced]=useState(false);
 const [systemDark,setSystemDark]=useState(()=>typeof matchMedia==='function'?matchMedia('(prefers-color-scheme: dark)').matches:false);
 useEffect(()=>{
  const dark=matchMedia('(prefers-color-scheme: dark)'),motion=matchMedia('(prefers-reduced-motion: reduce)');
  const refresh=()=>{setSystemDark(dark.matches);applyInterface(interfaceSettings,dark.matches,motion.matches);setReduced(motion.matches);};
  refresh();
  saveInterface(interfaceSettings);
  dark.addEventListener('change',refresh);motion.addEventListener('change',refresh);
  return()=>{dark.removeEventListener('change',refresh);motion.removeEventListener('change',refresh);};
 },[interfaceSettings]);
 useEffect(()=>persistStructureLinks(bookmarkKey,bookmarks),[bookmarks]);
 useEffect(()=>persistStructureLinks(recentKey,recent),[recent]);
 const detailTitle=useRef<HTMLHeadingElement>(null);
 const [atlas,setAtlas]=useState<Atlas|null>(null),[state,setState]=useState(initial),[progress,setProgress]=useState(0),[error,setError]=useState(''),[panel,setPanel]=useState<'layers'|'search'|null>(null),[details,setDetails]=useState(false),[about,setAbout]=useState(false),[query,setQuery]=useState('');
 const {chosen}=state;
 const [catalog,setCatalog]=useState<ModelRecord[]>([]),[modelId,setModelId]=useState('male');
 const [retry,setRetry]=useState(0),[options,setOptions]=useState(false),[notice,setNotice]=useState('');
 const [addResults,setAddResults]=useState(false);
 const [filters,setFilters]=useState<{system?:SystemId;region?:Region;side?:'left'|'right'}>({});
 const [appearance,setAppearance]=useState(initialAppearance);
 const [history,dispatch]=useReducer(dissect,emptyHistory);
 const [supplement,setSupplement]=useState<{path:string;edges:Relationship[]}|null>(null);
 const [relationshipError,setRelationshipError]=useState('');
 const [navigator,setNavigator]=useState(false),[workspace,setWorkspace]=useState(false),[compare,setCompare]=useState(false);
 const [presenting,setPresenting]=useState(false),[previewIsolation,setPreviewIsolation]=useState(false);
 const [context,setContext]=useState<{id:string;x:number;y:number}|null>(null);
 const [notes,setNotes]=useState(''),[annotations,setAnnotations]=useState<Annotation[]>([]);
 const [role,setRole]=useState<WorkspaceRole>('clinical');
 const [activeModule,setActiveModule]=useState<ResolvedClinicalModule|null>(null);
 const [workbench,setWorkbench]=useState<{open:boolean;tab:WorkbenchTab}>({open:false,tab:'cases'});
 const [spotterActive,setSpotterActive]=useState<{partId:string;revealed:boolean}|null>(null);
 const [annotationEdits,setAnnotationEdits]=useState<{past:Annotation[][];future:Annotation[][]}>({past:[],future:[]});
 const [showAnnotations,setShowAnnotations]=useState(true),[showMeasurements,setShowMeasurements]=useState(true);
 const [orientation,setOrientation]=useState(false);
 const [measurements,setMeasurements]=useState<Measurement[]>([]);
 const [sample,setSample]=useState<{kind:MeasurementKind;points:Vector3[]}|null>(null);
 const [drawing,setDrawing]=useState<string|null>(null),[exportRequest,setExportRequest]=useState<ImageRequest>();
 const cancelPointerTool=()=>{setSample(null);setDrawing(null);};
 const [sessions,setSessions]=useState<SavedWorkspace[]>([]);
 const [workspaceName,setWorkspaceName]=useState(''),[workspaceId,setWorkspaceId]=useState('');
 const pendingWorkspace=useRef<WorkspaceData|null>(null);
 const cameraBookmark=useRef<CameraBookmark|null>(null);
 const model=catalog.find(m=>m.id===modelId);
 useEffect(()=>{
  try{
   const raw=localStorage.getItem(WORKSPACE_STORAGE);
   if(!raw)return;
   if(raw.length>2_000_000)throw new Error();
   const list=JSON.parse(raw);
   if(!Array.isArray(list))throw new Error();
   let discarded=0;
   const valid=list.slice(0,24).flatMap(item=>{
    try{
     if(item?.kind!=='session'&&item?.kind!=='preset')throw new Error();
     return [{kind:item.kind,workspace:validateWorkspace(item.workspace)}];
    }catch{discarded++;return [];}
   });
   setSessions(valid);
   if(discarded)setNotice('Some saved records could not be loaded. Valid workspaces are available.');
  }catch{setNotice('Saved workspace data could not be loaded. You can create a new workspace.');}
 },[]);
 useEffect(()=>{
  const abort=new AbortController();
  fetchJson('/atlas-assets/catalog.json',256_000,abort.signal).then(validateCatalog).then(setCatalog)
   .catch(e=>{if(e.name!=='AbortError')setError(e.message);});
  return()=>abort.abort();
 },[]);
 useEffect(()=>{
  if(!model)return;
  const abort=new AbortController();
  setProgress(0);setError('');setAtlas(null);setNotice('');setDetails(false);setOptions(false);
  setActiveModule(null);setSpotterActive(null);
  setFilters({});setAddResults(false);setQuery('');dispatch({type:'clear'});setAppearance(initialAppearance);setState(initial);
  cameraBookmark.current=null;setNotes('');setAnnotations([]);setAnnotationEdits({past:[],future:[]});setMeasurements([]);
  setSample(null);setDrawing(null);setContext(null);setWorkspaceId('');setWorkspaceName('');

  fetchJson(model.manifest,5_000_000,abort.signal).then(data=>validateAtlas(data,model)).then(next=>{
   setAtlas(next);
   if(pendingWorkspace.current?.modelId===model.id){
    const saved=pendingWorkspace.current;pendingWorkspace.current=null;applyWorkspace(saved,next);
   }
  })
   .catch(e=>{if(e.name!=='AbortError')setError(e.message);});
  return()=>abort.abort();
 },[model]);
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(interfaceSettings.shortcuts&&e.key==='/'&&!document.querySelector('dialog[open]')&&!(e.target instanceof HTMLInputElement)&&!(e.target instanceof HTMLTextAreaElement)){e.preventDefault();setPanel('search');setDetails(false);}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[interfaceSettings.shortcuts]);
 const parts=useMemo(()=>new Map(atlas?.parts.map(p=>[p.id,p])),[atlas]);
 const counts=useMemo(()=>Object.fromEntries(SYSTEMS.map(s=>[s.id,s.id==='pregnancy'?0:atlas?.parts.filter(p=>p.system===s.id).length??0])),[atlas]);
 const activeSystems=SYSTEMS.filter(s=>s.id!=='pregnancy'&&counts[s.id]>0);
 const selectedParts=state.selected.map(id=>parts.get(id)).filter(p=>!!p),selected=selectedParts[0],system=SYSTEMS.find(s=>s.id===selected?.system);
 const selectedSystems=useMemo(()=>SYSTEMS.filter(item=>selectedParts.some(part=>part.system===item.id)),[selectedParts]);
 const selectedRegions=useMemo(()=>REGIONS.filter(item=>selectedParts.some(part=>part.region===item.id)),[selectedParts]);
 const hiddenParts=useMemo(()=>new Set(history.hidden),[history.hidden]);
 const sectionPlanes=useMemo(()=>sectionEquations(appearance.clips),[appearance.clips]);
 const canFocus=selectedParts.some(part=>!hiddenParts.has(part.id)&&boundsMayPassSections(part.bounds,sectionPlanes));
 const renderState=useMemo<SceneState>(()=>({...state,rotate:screen==='viewer'&&state.rotate,
  isolate:state.isolate||previewIsolation&&canFocus,previewIsolation:previewIsolation&&canFocus&&!state.isolate,
  inspectorOpen:details&&state.selected.length>0,appearance:{...appearance,hidden:history.hidden}}),[state,details,appearance,history.hidden,previewIsolation,canFocus,screen]);
 const visibleCount=atlas?.parts.filter(partVisibility(renderState)).length??0;
 const exploration=useMemo(()=>atlas?buildExploration(atlas):null,[atlas]);
 const graph=useMemo(()=>atlas?relationshipIndex(atlas,supplement?.path===atlas.relationships?supplement?.edges:undefined):null,[atlas,supplement]);
 const openRelationships=!!chosen||navigator;
 useEffect(()=>{
  if(!atlas?.relationships||!openRelationships||supplement?.path===atlas.relationships)return;
  const path=atlas.relationships,controller=new AbortController();
  setRelationshipError('');
  fetchJson(path,700_000,controller.signal).then(data=>setSupplement({path,edges:readRelationships(data,atlas)}))
   .catch(e=>{if(e.name!=='AbortError'){setRelationshipError(path);setSupplement({path,edges:[]});}});
  return()=>controller.abort();
 },[atlas,openRelationships,supplement]);

 const guides=useMemo(()=>exploration&&model?draftGuides(exploration,model.url):[],[exploration,model]);
 const related=useMemo(()=>{
  if(!chosen||!exploration||!graph)return [];
  const direct=[
   ...(graph.byId.get(chosen.id)??[]).filter(edge=>edge.kind!=='mesh-member').map(edge=>({id:edge.targetId,edge})),
   ...(graph.incoming.get(chosen.id)??[]).filter(edge=>edge.kind!=='mesh-member').map(edge=>({id:edge.sourceId,edge})),
   ...(chosen.elements.length===1?(graph.incoming.get(chosen.elements[0])??[]).slice(0,8).map(edge=>({id:edge.sourceId,edge})):[]),
  ];
  const edges=direct.length?direct:[...new Set(selectedParts.map(part=>part.conceptId))].slice(0,8).flatMap(conceptId=>[
   ...(graph.byId.get(conceptId)??[]).filter(edge=>edge.kind!=='mesh-member').map(edge=>({id:edge.targetId,edge})),
   ...(graph.incoming.get(conceptId)??[]).filter(edge=>edge.kind!=='mesh-member').map(edge=>({id:edge.sourceId,edge})),
  ]);
  const seen=new Set<string>();
  return edges.flatMap(({id,edge})=>{
   const concept=exploration.conceptMap.get(id);
   if(!concept||concept.id===chosen.id||seen.has(concept.id))return [];
   seen.add(concept.id);
   return [{concept,edge,label:edge.kind==='mesh-member'?'source group':edge.sourceId===chosen.id?edge.kind:edge.kind==='part-of'?'has part':edge.kind==='is-a'?'has subtype':edge.kind}];
  }).slice(0,24);
 },[chosen,exploration,graph,selectedParts]);
 const search=useMemo(()=>atlas?indexAtlas(atlas):null,[atlas]);
 const results=useMemo(()=>search?.(query,filters)??[],[search,query,filters]);
 const recordStructure=(id:string,name:string)=>setRecent(current=>[{id,name,model:modelId},...current.filter(item=>item.id!==id||item.model!==modelId)].slice(0,24));
 const choose=(c:Concept,add=false)=>{
  const elements=c.elements.filter(id=>parts.get(id)?.system!=='pregnancy');
  if(!elements.length)return;
  const normalized={...c,elements};
  recordStructure(normalized.id,normalized.name);
  dispatch({type:'show',ids:elements});
  setState(s=>({...s,chosen:normalized,selected:add?[...new Set([...s.selected,...elements])]:elements,
   rotate:false,explode:0,focus:(s.focus??0)+1}));
  setDetails(true);setPanel(null);
 };
 useEffect(()=>{if(!atlas||!interfaceSettings.browserTools)return;return registerAtlasTools(atlas,c=>flushSync(()=>choose(c)));},[atlas,interfaceSettings.browserTools]);
 const choosePart=(id:string,add=false,isolate=false)=>{
  const p=parts.get(id);if(!p||p.system==='pregnancy')return;recordStructure(id,p.name);const source=exploration?.conceptMap.get(p.conceptId);
  const concept={...source,id:p.conceptId,name:p.name,elements:[id]};
  setSpotterActive(null);
  dispatch({type:'show',ids:[id]});
  setState(s=>{
   const selection={chosen:concept,selected:add?[...new Set([...s.selected,id])]:[id]};
   return isolate?beginIsolation(s,selection):{...s,...selection,rotate:false};
  });
  setDetails(true);setPanel(null);
 };
 useEffect(()=>{
  if(!pendingStructure||!atlas||pendingStructure.model!==atlas.model?.id)return;
  setPendingStructure(null);
  const concept=exploration?.conceptMap.get(pendingStructure.id);
  if(concept)choose(concept);
  else choosePart(pendingStructure.id);
 },[atlas,exploration,pendingStructure]);
 const selectLayers=(visible:SystemId[])=>{
  setDetails(false);setActiveModule(null);setSpotterActive(null);
  setState(s=>({...endIsolation(s),chosen:undefined,selected:[],scope:undefined,visible}));
 };
 const toggle=(id:SystemId)=>selectLayers(state.visible.includes(id)?state.visible.filter(x=>x!==id):[...state.visible,id]);
 const reset=()=>{cancelPointerTool();setContext(null);setActiveModule(null);setSpotterActive(null);setState(s=>({...initial,reset:s.reset+1,cameraReset:(s.cameraReset??0)+1}));dispatch({type:'reset'});setAppearance(initialAppearance);setDetails(false);setPanel(null);};
 const openClinicalModule=(mod:ResolvedClinicalModule)=>{
  cancelPointerTool();setContext(null);setSpotterActive(null);setDetails(false);setPanel(null);setNavigator(false);
  dispatch({type:'reset'});
  setActiveModule(mod);
  setScreen('viewer');
  setState(s=>({...endIsolation(s),visible:mod.systems,scope:mod.partIds,selected:[],isolate:false,explode:0,view:mod.view,rotate:false,fitVisible:(s.fitVisible??0)+1}));
  setAppearance(a=>({...a,colorCoded:!!mod.colorCoded,clips:mod.clips??[],ghost:false,opacity:1}));
 };
 const captureViewportUrl=(done:(url?:string)=>void)=>{
  if(!atlas){done(undefined);return;}
  setExportRequest({scale:1,transparent:false,labels:false,annotations:false,orientation:false,done:blob=>{
   setExportRequest(undefined);
   if(!blob){done(undefined);return;}
   const reader=new FileReader();
   reader.onload=()=>done(typeof reader.result==='string'?reader.result:undefined);
   reader.onerror=()=>done(undefined);
   reader.readAsDataURL(blob);
  }});
 };
 const focusSelection=()=>{
  if(canFocus)setState(s=>({...s,focus:(s.focus??0)+1,rotate:false}));
 };
 const fitVisible=()=>{
  if(visibleCount)setState(s=>({...s,fitVisible:(s.fitVisible??0)+1,rotate:false}));
 };
 const resetCamera=()=>setState(s=>({...s,view:initial.view,orthographic:false,rotate:false,cameraReset:(s.cameraReset??0)+1}));
 const cameraPreset=(view:View)=>setState(s=>({...s,view,reset:s.reset+1,rotate:false}));
 const toggleIsolation=()=>{
  cancelPointerTool();
  if(state.isolate&&state.isolationReturn?.selected.length===0)setDetails(false);
  setState(s=>s.isolate?endIsolation(s):canFocus?beginIsolation(s):s);
 };
 const restoreBodyView=()=>{
  if(state.isolate){toggleIsolation();return;}
  setDetails(false);
  setState(s=>({...s,region:undefined,scope:undefined,chosen:undefined,selected:[],fitVisible:(s.fitVisible??0)+1,rotate:false}));
 };
 const openPanel=(next:'layers'|'search')=>{cancelPointerTool();setDetails(false);setPanel(p=>p===next?null:next);};
 const toolsAction=(name:'undo'|'redo'|'reset'|'hideSelection'|'hideLayer'|'hideBand'|'showSelection'|'save'|'restore'|'saveCamera'|'restoreCamera'|'peel'|'focusSelection'|'fitVisible'|'resetCamera'|'restoreBodyView',system?:SystemId)=>{
  setNotice('');
  if(name==='focusSelection'){focusSelection();return;}
  if(name==='fitVisible'){fitVisible();return;}
  if(name==='resetCamera'){resetCamera();return;}
  if(name==='restoreBodyView'){restoreBodyView();return;}
  if(name==='undo'||name==='redo'||name==='reset'){dispatch({type:name});return;}
  if(name==='peel'){
   const order:SystemId[]=['integumentary','connective','muscular','arterial','venous','nervous','respiratory','cardiac','digestive','urinary','skeletal'];
   const visible=atlas?.parts.filter(partVisibility(renderState))??[];
   const visibleSystems=new Set(visible.map(part=>part.system));
   const next=order.find(layer=>visibleSystems.has(layer))??visible[0]?.system;
   if(!next){setNotice('No remaining display layer.');return;}
   dispatch({type:'hide',ids:visible.filter(p=>p.system===next).map(p=>p.id)});
   setNotice('Removed '+SYSTEMS.find(s=>s.id===next)?.name.toLowerCase()+'.');return;
  }
  if(name==='hideSelection'||name==='showSelection'){
   dispatch({type:name==='hideSelection'?'hide':'show',ids:state.selected});return;
  }
  if(name==='hideLayer'||name==='hideBand'){
   dispatch({type:'hide',ids:atlas?.parts.filter(p=>name==='hideLayer'?p.system===system:p.region===state.region).map(p=>p.id)??[]});return;
  }
  const key='human-atlas:'+modelId+':'+(name.endsWith('Camera')?'camera':'dissection');
  try{
   if(name==='save'||name==='saveCamera'){
    const value=name==='save'?history.hidden:cameraBookmark.current;
    if(!value)return;
    localStorage.setItem(key,JSON.stringify(value));setNotice('Saved on this device.');return;
   }
   const raw=localStorage.getItem(key);
   if(!raw){setNotice('No saved state for this model.');return;}
   const value=JSON.parse(raw);
   if(name==='restore'&&Array.isArray(value)){
    dispatch({type:'restore',ids:value.filter(id=>typeof id==='string'&&parts.has(id))});
   }else if(name==='restoreCamera'){
    const camera=readCamera(value);
    setState(s=>({...s,rotate:false,orthographic:camera.orthographic,restoreCamera:camera}));
   }
   setNotice('Restored.');
  }catch{setNotice('The saved state could not be accessed.');}
 };
 const updateAppearance=(change:Partial<Appearance>)=>setAppearance(current=>({...current,...change}));
 function applyWorkspace(saved:WorkspaceData,dataset:Atlas) {
  const checked=validateWorkspace(saved,new Set(dataset.parts.map(p=>p.id)));
  setState(s=>({...initial,...checked.state,restoreCamera:checked.camera??undefined,
   orthographic:checked.camera?.orthographic??checked.state.orthographic,reset:0,cameraReset:(s.cameraReset??0)+1}));
  setAppearance(checked.appearance);dispatch({type:'clear'});dispatch({type:'restore',ids:checked.appearance.hidden});
  setAnnotations(checked.annotations);setAnnotationEdits({past:[],future:[]});
  setMeasurements(checked.measurements);setNotes(checked.notes);setWorkspaceName(checked.name);setWorkspaceId(checked.id);
  setWorkspace(false);setDetails(false);setPanel(null);setSample(null);setDrawing(null);
  setNotice('Workspace restored.');
 }
 function loadWorkspace(input:unknown) {
  const saved=validateWorkspace(input),entry=catalog.find(item=>item.id===saved.modelId&&item.manifest===saved.manifest);
  if(!entry)throw new Error('This workspace uses a different or unavailable model release.');
  if(entry.id===modelId&&atlas)applyWorkspace(saved,atlas);
  else{pendingWorkspace.current=saved;setModelId(entry.id);}
 }
 function snapshot(name:string,id:string):WorkspaceData {
  if(!model||!atlas)throw new Error('Wait for the atlas to load.');
  return validateWorkspace({version:1,id,name:name.trim()||'Anatomy session',modelId:model.id,manifest:model.manifest,notes,
   state,appearance:{...appearance,hidden:history.hidden},camera:cameraBookmark.current,annotations,measurements},new Set(parts.keys()));
 }
 function saveCollection(next:SavedWorkspace[]) {
  if(next.length>24)throw new Error('Up to 24 local workspaces can be saved.');
  const data=JSON.stringify(next);
  if(new Blob([data]).size>1_800_000)throw new Error('Local workspaces exceed the storage budget.');
  localStorage.setItem(WORKSPACE_STORAGE,data);setSessions(next);
 }
 const workspaceAction=(action:'save'|'preset'|'new'|'load'|'duplicate'|'rename'|'delete'|'export',name?:string,id?:string)=>{
  try{
   if(action==='new'){
    reset();setNotes('');setAnnotations([]);setAnnotationEdits({past:[],future:[]});setMeasurements([]);
    setWorkspaceName('');setWorkspaceId('');setWorkspace(false);return;
   }
   const record=sessions.find(item=>item.workspace.id===id);
   if(action==='load'&&record){loadWorkspace(record.workspace);return;}
   if(action==='delete'&&record){
    saveCollection(sessions.filter(item=>item!==record));
    if(workspaceId===id)setWorkspaceId('');
    setNotice('Saved workspace removed.');return;
   }
   if(action==='duplicate'&&record){
    const copy={...record.workspace,id:crypto.randomUUID(),name:record.workspace.name.slice(0,93)+' copy'};
    saveCollection([...sessions,{...record,workspace:copy}]);setNotice('Workspace copied.');return;
   }
   if(action==='rename'&&record&&name){
    saveCollection(sessions.map(item=>item===record?{...record,workspace:{...record.workspace,name:name.trim().slice(0,100)}}:item));
    setNotice('Workspace renamed.');return;
   }
   const key=action==='save'?(workspaceId||crypto.randomUUID()):crypto.randomUUID();
   const current=snapshot(name||workspaceName,key);
   if(action==='export'){
    const data=new Blob([JSON.stringify(current,null,2)],{type:'application/json'});
    if(data.size>MAX_SESSION_BYTES)throw new Error('Workspace export exceeds 750 KB.');
    downloadLocal(data,'human-atlas-workspace.json');setNotice('Workspace exported.');return;
   }
   if(action==='save'||action==='preset'){
    if(action==='preset'){current.notes='';current.annotations=[];current.measurements=[];}
    saveCollection([...sessions.filter(item=>item.workspace.id!==key),{kind:action==='preset'?'preset':'session',workspace:current}]);
    if(action==='save'){setWorkspaceId(key);setWorkspaceName(current.name);}
    setNotice('Saved on this device.');
   }
  }catch(error){setNotice(error instanceof Error?error.message:'Workspace operation failed.');}
 };
 function editAnnotations(next:Annotation[]) {
  setAnnotationEdits(e=>({past:[...e.past.slice(-11),annotations],future:[]}));setAnnotations(next);
 }
 const annotationHistory=(action:'undo'|'redo')=>{
  const next=action==='undo'?annotationEdits.past.at(-1):annotationEdits.future[0];
  if(!next)return;
  setAnnotationEdits(action==='undo'?
   {past:annotationEdits.past.slice(0,-1),future:[annotations,...annotationEdits.future]}:
   {past:[...annotationEdits.past,annotations],future:annotationEdits.future.slice(1)});
  setAnnotations(next);
 };
 const addAnnotation:ComponentProps<typeof WorkspacePanel>['onAdd']=(kind,text,color)=>{
  if(annotations.length>=100){setNotice('A workspace supports up to 100 annotations.');return;}
  setShowAnnotations(true);
  if(kind==='stroke'){setDrawing(color);setSample(null);setWorkspace(false);return;}
  if(!selected)return;
  editAnnotations([...annotations,{id:crypto.randomUUID(),kind,part:selected.id,text,color}]);
 };
 const onStroke=(points:[number,number][])=>{
  if(points.length>=2&&drawing)editAnnotations([...annotations,{id:crypto.randomUUID(),kind:'stroke',text:'',color:drawing,points}]);
  setDrawing(null);
 };
 const addPoint=(point:Vector3)=>{
  if(!sample||state.explode>0)return;
  const points=[...sample.points,point];
  if(points.length<(sample.kind==='angle'?3:2)){setSample({...sample,points});return;}
  setMeasurements([...measurements,{id:crypto.randomUUID(),kind:sample.kind,points}]);setSample(null);
 };
 const explore=(group:AnatomyGroup,guide?:Guide,step=0)=>{
  const plan=guide?.steps[step];
  const ids=plan?.limit?group.ids.slice(0,plan.limit):group.ids;
  if(!ids.some(id=>{
   const part=parts.get(id);
   return part&&!hiddenParts.has(id)&&boundsMayPassSections(part.bounds,sectionPlanes);
  })){setNotice('Show at least one group member within the active section planes before isolating.');return;}
  const primaryConcept=group.concepts.length===1
   ? group.concepts[0]
   : group.concepts.find(c=>c.name.toLowerCase()===group.label.toLowerCase());
  const concept:Concept=primaryConcept
   ? {...primaryConcept,name:group.label,elements:ids}
   : {id:group.id,name:group.label,elements:ids};
  setState(s=>beginIsolation(s,{chosen:concept,scope:group.ids,selected:ids,
   view:plan?.view??s.view,focus:(s.focus??0)+1}));
  setSample(null);
  if(guide)setWorkspace(false);
  if(!guide&&typeof window!=='undefined'&&window.innerWidth<850)setNavigator(false);
  setDetails(true);
 };
 useEffect(()=>{
  function keys(e:KeyboardEvent){
   const modal=document.querySelector('dialog[open],[data-slot="sheet-content"][aria-modal="true"]');
   if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){
    e.preventDefault();
    if(!modal||modal.matches('.atlas-command')){cancelPointerTool();setCommandsOpen(v=>!v);setContext(null);}
    return;
   }
   if(modal)return;
   if(e.key==='Escape'){setContext(null);cancelPointerTool();setNavigator(false);setPresenting(false);}
   if(!interfaceSettings.shortcuts||e.altKey||e.metaKey||e.ctrlKey||e.repeat||(e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]'))return;
   if(e.key.toLowerCase()==='i')setPreviewIsolation(true);
   if(e.key.toLowerCase()==='n'){e.preventDefault();setNavigator(v=>!v);}
  }
  const release=(e:KeyboardEvent)=>{if(e.key.toLowerCase()==='i')setPreviewIsolation(false);};
  const blur=()=>setPreviewIsolation(false);
  window.addEventListener('keydown',keys);window.addEventListener('keyup',release);window.addEventListener('blur',blur);
  return()=>{window.removeEventListener('keydown',keys);window.removeEventListener('keyup',release);window.removeEventListener('blur',blur);blur();};
 },[interfaceSettings.shortcuts]);
 const openWorkspace=()=>{cancelPointerTool();setContext(null);setNotice('');setOptions(false);setWorkspace(true);};
 const onContext=(id:string,x:number,y:number)=>setContext({id,x,y});
 const stage=resolveStage(interfaceSettings,systemDark),lights=lighting[interfaceSettings.light];
 const sceneTools=useMemo(()=>({annotations:(showAnnotations||exportRequest?.annotations)?annotations:undefined,
  measurements:(showMeasurements||exportRequest?.annotations)?measurements:undefined,
  previewPoints:sample?.points,onPoint:sample?addPoint:undefined,onContext,exportRequest,
  orientation:orientation||exportRequest?.orientation,stage,lights,reducedMotion:reduced||interfaceSettings.motion===0}),[annotations,measurements,sample,exportRequest,orientation,stage,lights,reduced,interfaceSettings.motion,
   showAnnotations,showMeasurements,state.explode]);
 const contextAction=(action:'inspect'|'hide'|'isolate'|'pin')=>{
  if(!context)return;
  const id=context.id;setContext(null);
  if(action==='hide'){dispatch({type:'hide',ids:[id]});return;}
  if(action==='pin'&&annotations.length<100){
   editAnnotations([...annotations,{id:crypto.randomUUID(),kind:'pin',part:id,color:appearance.color,text:parts.get(id)?.name??id}]);
   setShowAnnotations(true);return;
  }
  choosePart(id,false,action==='isolate');
 };
 const navigate=(next:StudioScreen)=>{
  setScreen(next);setContext(null);setPanel(null);
  if(next!=='viewer'){cancelPointerTool();setMedicalOpen(false);setMedicalModule(null);setDetails(false);setOptions(false);setWorkspace(false);setCompare(false);setPresenting(false);}
 };
 const openTools=(section?:string)=>{cancelPointerTool();navigate('viewer');setDetails(false);setToolSection(section);setOptions(true);};
 const openAbout=()=>{navigate('viewer');setDetails(false);setAbout(true);};
 const openComparison=()=>{cancelPointerTool();navigate('viewer');setCompare(true);setWorkspace(false);setNavigator(false);setDetails(false);};
 const updateInterface=(patch:Partial<InterfaceSettings>)=>setInterfaceSettings(value=>({...value,...patch}));
 const layout=(name:InterfaceSettings['layout'])=>{
  navigate('viewer');
  if(name==='Presentation'){setPresenting(true);setSettingsOpen(false);return;}
  setInterfaceSettings(value=>selectLayout(name,value));setPresenting(false);
  if(name==='Study'){updateAppearance({labels:true});setShowAnnotations(true);}
  if(name==='Comparison'){setSettingsOpen(false);openComparison();}
 };
 const openStructure=(link:StructureLink)=>{
  navigate('viewer');setPendingStructure(link);if(link.model!==modelId)setModelId(link.model);
 };
 const findLessonAnatomy=(term:string)=>{setMedicalModule(null);setMedicalOpen(false);navigate('viewer');setDetails(false);setPanel('search');setQuery(term);};
 const currentLink=chosen?{id:chosen.elements.length===1?chosen.elements[0]:chosen.id,name:chosen.name,model:modelId}:null;
 const bookmarked=!!currentLink&&bookmarks.some(item=>item.id===currentLink.id&&item.model===currentLink.model);
 const toggleBookmark=()=>{
  if(!currentLink)return;
  setBookmarks(items=>bookmarked?items.filter(item=>item.id!==currentLink.id||item.model!==currentLink.model):[currentLink,...items].slice(0,40));
 };
 const startMeasurement=(kind:MeasurementKind='distance')=>{
  if(!atlas||error||progress<100||visibleCount===0){
   openWorkspace();setNotice('Load and show anatomy before measuring.');return;
  }
  if(measurements.length>=30){openWorkspace();setNotice('Clear existing measurements before adding a new one.');return;}
  setShowMeasurements(true);setState(s=>({...s,explode:0,rotate:false}));setDrawing(null);setSample({kind,points:[]});
  setWorkspace(false);setDetails(false);setPanel(null);setNavigator(false);
 };
 const runTool=(tool:ToolId)=>{
  navigate('viewer');
  switch(tool){
   case 'dissect':openTools('Dissection');break;
   case 'section':openTools('Section planes');break;
   case 'measure':startMeasurement();break;
   case 'annotate':openWorkspace();break;
   case 'compare':openComparison();break;
   case 'undo':
   case 'redo':toolsAction(tool);break;
  }
 };
 const commands:CommandItem[]=[
  {key:'quick-start',label:'Open quick start guide',run:()=>setQuickStart(true)},
  {key:'offline-library',label:'Open offline library and storage',run:()=>setOfflineOpen(true)},
  {key:'library',label:'Open anatomical library',run:()=>navigate('library')},
  {key:'workspace',label:'Open saved workspaces',run:()=>{navigate('viewer');openWorkspace();}},
  {key:'navigation',label:'Browse anatomical navigation',run:()=>{navigate('viewer');setNavigator(true);}},
  {key:'settings',label:'Open settings',run:()=>setSettingsOpen(true)},
  {key:'section',label:'Cross-section controls',run:()=>runTool('section')},
  {key:'study',label:'Study workspace',run:()=>layout('Study')},
  {key:'reset',label:'Reset view and layers',run:()=>{navigate('viewer');reset();}},
  {key:'reset-camera',label:'Reset camera',run:()=>{navigate('viewer');resetCamera();}},
  ...(visibleCount?[{key:'fit-visible',label:'Fit visible anatomy',run:()=>{navigate('viewer');fitVisible();}}]:[]),
  {key:'comparison',label:'Compare anatomy',run:openComparison},
  {key:'measure',label:'Measure distance',run:()=>runTool('measure')},
  {key:'labels',label:appearance.labels?'Hide anatomical labels':'Show anatomical labels',run:()=>updateAppearance({labels:!appearance.labels})},
  {key:'bookmarks',label:'Open bookmarks and recent anatomy',run:()=>navigate('home')},
  {key:'presentation',label:'Start presentation mode',run:()=>layout('Presentation')},
  {key:'transparency',label:'Transparency and display settings',run:()=>openTools('Display')},
  {key:'layers',label:'Toggle anatomical systems panel',run:()=>{navigate('viewer');setPanel('layers');updateInterface({left:!interfaceSettings.left});}},
  {key:'dissect',label:'Open dissection tools',run:()=>runTool('dissect')},
  {key:'information',label:'Toggle model information panel',run:()=>{navigate('viewer');setDetails(false);updateInterface({right:!interfaceSettings.right});}},
  {key:'front',label:'Set front camera view',run:()=>{navigate('viewer');cameraPreset('front');}},
  ...(state.selected.length?[
    {key:'hide',label:'Hide selected anatomy',run:()=>{navigate('viewer');toolsAction('hideSelection');}},
   ]:[]),
  ...(canFocus?[{key:'focus-selection',label:'Focus selection',run:()=>{navigate('viewer');focusSelection();}}]:[]),
  ...(state.isolate||canFocus?[{key:'isolate',label:state.isolate?'Show surrounding anatomy':'Isolate selected anatomy',
   run:()=>{navigate('viewer');toggleIsolation();}}]:[]),
  ...catalog.map(item=>({key:'model-'+item.id,label:'Open '+item.title,hint:'Model',run:()=>{navigate('viewer');setModelId(item.id);}})),
 ];
 return <main className={'studio atlas-interface'+(compare?' is-comparing':'')+(presenting?' atlas-presentation':'')}
   data-left={interfaceSettings.left} data-right={interfaceSettings.right}>
  <StudioHeader screen={screen} role={role} setRole={next=>{setRole(next);if(next==='consult'){navigate('viewer');setWorkbench({open:true,tab:'consult'});}else if(next==='student'&&workbench.open){setWorkbench(w=>({...w,tab:'practical'}));}}} navigate={navigate} openCommands={()=>setCommandsOpen(true)} settings={()=>{cancelPointerTool();setSettingsOpen(true);}} study={()=>{cancelPointerTool();setEducationOpen(true);}} openClinical={()=>{navigate('viewer');setDetails(false);setWorkbench(w=>({open:!w.open,tab:role==='consult'?'consult':role==='student'?'practical':'cases'}));}}/>
  <div className="atlas-viewer" inert={screen!=='viewer'} data-offscreen={screen!=='viewer'}>
  {atlas&&<AnatomyScene atlas={atlas} state={renderState} onSelect={choosePart} onProgress={setProgress} onError={setError} cameraBookmark={cameraBookmark} retry={retry} tools={sceneTools}/>}
  {compare&&<Suspense fallback={null}><CompareView presentation={{stage,lights,reducedMotion:reduced||interfaceSettings.motion===0}} models={catalog} primary={modelId} linkedCamera={cameraBookmark} onClose={()=>setCompare(false)}/></Suspense>}
  <DrawingLayer active={!!drawing} color={drawing??appearance.color} annotations={showAnnotations?annotations:[]} onStroke={onStroke}/>
  <div className="atlas-ribbon">
   <header className="identity viewport-identification">
    <div className="viewport-heading"><h1>3D explorer</h1><span className="identity-meta">{atlas?.parts.length.toLocaleString()} pieces</span></div>
    {catalog.length>0&&<label className="anatomy-choice phase2-model">
     <select aria-label="Anatomical model" value={modelId} onChange={e=>setModelId(e.target.value)}>
      {catalog.map(m=><option value={m.id} key={m.id}>{m.title}</option>)}
     </select>
    </label>}
   </header>
   <nav className="atlas-workbar glass" aria-label="Atlas workspace">
    <Button variant="ghost" aria-label="Regional 3D modules" onClick={()=>navigate('library')}><Grid2X2 size={15}/><span>Modules</span></Button>
    <Button variant="ghost" aria-label="Clinical cases and consult" aria-pressed={workbench.open} onClick={()=>{cancelPointerTool();setDetails(false);setWorkbench(w=>({open:!w.open,tab:role==='consult'?'consult':role==='student'?'practical':'cases'}));}}><Stethoscope size={15}/><span>Clinical</span></Button>
    <Button variant="ghost" aria-label="Color-code structures" aria-pressed={!!appearance.colorCoded} onClick={()=>updateAppearance({colorCoded:!appearance.colorCoded})}><Palette size={15}/><span>Color</span></Button>
    <Button variant="ghost" aria-label="Anatomical navigation" aria-pressed={navigator} onClick={()=>{cancelPointerTool();setNavigator(v=>!v);}}><ListTree size={15}/><span>Explore</span></Button>
    <Button variant="ghost" aria-label="Open workspace" onClick={openWorkspace}><FolderOpen size={15}/><span>Workspace</span></Button>
    {presenting&&<Button variant="ghost" onClick={()=>setPresenting(false)}>Exit presentation</Button>}
   </nav>
   {interfaceSettings.dock&&interfaceSettings.tools.length>0&&!compare&&!presenting&&interfaceSettings.dockPosition==='bottom'&&!interfaceSettings.vertical&&<nav className="atlas-tool-dock glass" aria-label="Quick tools"
    data-position={interfaceSettings.dockPosition} data-vertical={interfaceSettings.vertical}>
    {interfaceSettings.tools.map(id=>{
     const Icon=dockIcons[id];
     return <Button key={id} variant="ghost" aria-label={toolLabels[id]} title={toolLabels[id]} onClick={()=>runTool(id)}
      disabled={id==='undo'?!history.past.length:id==='redo'?!history.future.length:false}><Icon size={16}/></Button>;
    })}
   </nav>}
   <nav className="top-actions" aria-label="Explorer panels">
    <Button variant="ghost" onClick={()=>openPanel('search')} aria-label="Search anatomy"><Search size={16}/><span>Find a structure</span><kbd>/</kbd></Button>
    <Button variant="ghost" className="icon-button" aria-label="Viewer tools" title="Viewer tools" onClick={()=>openTools()}><SlidersHorizontal size={16}/></Button>
    <Button variant="ghost" className="icon-button" onClick={()=>{cancelPointerTool();setDetails(false);setRequestedLesson(undefined);setMedicalOpen(true);}} aria-label="Medical learning" title="Medical learning"><HeartPulse size={16}/></Button>
    <Button variant="ghost" className="icon-button" aria-label="About this atlas" title="About this atlas" onClick={()=>{setDetails(false);setPanel(null);setAbout(true);}}><Info size={16}/></Button>
   </nav>
  </div>
  <section className={`layers-panel glass ${panel==='layers'?'mobile-open':''}`} aria-label="Anatomical layers">
   <div className="panel-heading"><span>Anatomical systems</span><Button variant="ghost" className="mobile-only icon-button" onClick={()=>setPanel(null)} aria-label="Close systems"><X size={18}/></Button><Badge variant="secondary" className="desktop-only small-number">{activeSystems.length}</Badge></div>
   <div className="layer-presets"><Button variant="ghost" aria-pressed={activeSystems.every(x=>state.visible.includes(x.id))} onClick={()=>selectLayers(activeSystems.map(x=>x.id))}>All</Button><Button variant="ghost" aria-pressed={state.visible.length===1&&state.visible[0]==='skeletal'} onClick={()=>selectLayers(['skeletal'])}>Skeleton</Button><Button variant="ghost" aria-pressed={state.visible.length===6&&['cardiac','respiratory','digestive','urinary','endocrine','reproductive'].every(id=>state.visible.includes(id as SystemId))} onClick={()=>selectLayers(['cardiac','respiratory','digestive','urinary','endocrine','reproductive'])}>Organs</Button></div>
   <div className="system-list">{activeSystems.map(s=><div className={`system-row ${state.visible.includes(s.id)?'enabled':''}`} key={s.id}><Button variant="ghost" className="system-name" title={`Show only ${s.name.toLowerCase()}`} onClick={()=>selectLayers([s.id])}><span className="system-dot" style={{background:s.color}}/>{s.name}<span className="system-count">{counts[s.id]}</span></Button><Switch checked={state.visible.includes(s.id)} onCheckedChange={()=>toggle(s.id)} aria-label={`Show ${s.name.toLowerCase()}`} /></div>)}</div>
   <div className="panel-foot"><span>{visibleCount.toLocaleString()} pieces visible</span><Button variant="ghost" onClick={()=>selectLayers([])}>Hide all</Button></div>
  </section>
  {panel==='search'&&<section className="search-panel glass" aria-label="Find anatomy"><div className="panel-heading"><span>Find a structure</span><Button variant="ghost" className="icon-button" onClick={()=>setPanel(null)} aria-label="Close search"><X size={18}/></Button></div><details className="phase2-search-filters"><summary>Search filters</summary>
   <label><input type="checkbox" checked={addResults} onChange={e=>setAddResults(e.target.checked)}/> Add results to selection</label>
   <label>System <select value={filters.system??''} onChange={e=>setFilters(f=>({...f,system:(e.target.value||undefined) as SystemId|undefined}))}><option value="">Any</option>{activeSystems.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
   <label>Band <select value={filters.region??''} onChange={e=>setFilters(f=>({...f,region:(e.target.value||undefined) as Region|undefined}))}><option value="">Any</option>{REGIONS.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
   <label>Side <select value={filters.side??''} onChange={e=>setFilters(f=>({...f,side:(e.target.value||undefined) as 'left'|'right'|undefined}))}><option value="">Any</option><option value="left">Left</option><option value="right">Right</option></select></label>
  </details><Combobox<Concept> items={results} value={null} onValueChange={value=>{if(value)choose(value,addResults);}} inputValue={query} onInputValueChange={setQuery} itemToStringLabel={c=>c.name} filter={null} open onOpenChange={open=>{if(!open)setPanel(null);}}><ComboboxInput autoFocus placeholder="Heart, femur, cranial nerve…" aria-label="Search named anatomical structures" showTrigger={false}/><ComboboxContent className="anatomy-search-results"><ComboboxEmpty>No structures match your search.</ComboboxEmpty><ComboboxList>{(c:Concept)=><ComboboxItem key={c.id} value={c}><span className="search-result-name">{c.name}</span><span className="small-number">{c.elements.length} {c.elements.length===1?'piece':'pieces'}</span></ComboboxItem>}</ComboboxList></ComboboxContent></Combobox><p className="search-note">{query?'Showing up to 80 matches. Refine your search to find smaller structures.':'Start with a major organ, or search every named structure.'}</p></section>}
  <nav className="view-controls glass" aria-label="Camera controls">{(['three-quarter','front','side','back'] as View[]).map((v,i)=><Button variant="ghost" key={v} className={state.view===v?'active':''} aria-pressed={state.view===v} disabled={state.explode>.8&&v!=='front'} onClick={()=>cameraPreset(v)} title={`${v} view`} aria-label={`${v} view`}><span>{['¾','F','S','B'][i]}</span></Button>)}<i/><Button variant="ghost" disabled={state.explode>=.4||state.isolate} aria-label={state.rotate?'Pause rotation':'Rotate body'} title="Auto rotate" className={state.rotate?'active':''} onClick={()=>setState(s=>({...s,rotate:!s.rotate}))}>{state.rotate?<Pause size={17}/>:<RotateCw size={18}/>}</Button><Button variant="ghost" aria-label="Reset view and layers" title="Reset" onClick={reset}><RotateCcw size={17}/></Button></nav>
  <div className="scene-caption"><span className="caption-line"/><span>{spotterActive&&!spotterActive.revealed?'3D LAB PRACTICAL · IDENTIFY HIGHLIGHTED STRUCTURE':state.isolate?(chosen?.name??'SELECTED STRUCTURE'):activeModule?`${activeModule.title.toUpperCase()} · ${activeModule.subtitle.toUpperCase()}`:state.explode>.95?'ANATOMICAL INVENTORY':state.explode>.05?'SEPARATED STRUCTURES':model?.title}</span><span className="caption-line"/></div>
  <div className="bottom-dock glass"><Button variant="ghost" className="mobile-only dock-layers" onClick={()=>openPanel('layers')} aria-label="Open system layers"><Layers3 size={20}/><span>Systems</span></Button><div className="explode-control"><div className="explode-label"><label id="explode-label">Explode anatomy</label><output>{Math.round(state.explode*100)}<span>%</span></output></div><Slider aria-labelledby="explode-label" min={0} max={100} step={1} value={[state.explode*100]} onValueChange={v=>{cancelPointerTool();setState(s=>({...s,explode:(Array.isArray(v)?v[0]:v)/100,view:(Array.isArray(v)?v[0]:v)>80?'front':s.view,rotate:false}));}}/><div className="slider-endpoints"><span>Assembled</span><span>Every piece</span></div></div><Button variant="ghost" className="dock-reset" onClick={reset} aria-label="Assemble and reset"><RotateCcw size={18}/><span>Reset</span></Button></div>
  {interfaceSettings.right&&!details&&!compare&&!presenting&&<aside className="reference-panel" aria-label="Model information">
   <header><Info size={16}/><h2>Inspector</h2></header>
   <div className="reference-body">
    <span className="reference-category">Reference model</span>
    <h3>{model?.title??'Anatomical model'}</h3>
    {model&&<p>{model.source}</p>}
    <dl><dt>Modeled pieces</dt><dd>{atlas?.parts.length.toLocaleString()??'—'}</dd>
     <dt>Named concepts</dt><dd>{atlas?.concepts.length.toLocaleString()??'—'}</dd></dl>
    <p>{chosen&&selectedParts.length>0?`Active selection: ${chosen.name} (${selectedParts.length.toLocaleString()} ${selectedParts.length===1?'piece':'pieces'}).`:'Click any 3D structure to inspect its anatomy, isolate it, or view relationships.'}</p>
    <div className="reference-actions">
     {chosen&&selectedParts.length>0&&<button type="button" className="reference-primary-link" onClick={()=>setDetails(true)}>View structure details <ArrowUpRight size={14}/></button>}
     <button type="button" onClick={()=>navigate('library')}>Regional 3D modules <ArrowUpRight size={14}/></button>
     <button type="button" onClick={()=>setWorkbench({open:true,tab:'cases'})}>Clinical cases &amp; consult <ArrowUpRight size={14}/></button>
     <button type="button" onClick={()=>setWorkbench({open:true,tab:'practical'})}>3D lab practical <ArrowUpRight size={14}/></button>
     <button type="button" onClick={()=>openPanel('search')}>Find a structure <ArrowUpRight size={14}/></button>
     <button type="button" onClick={()=>{cancelPointerTool();setNavigator(true);}}>Explore hierarchy <ArrowUpRight size={14}/></button>
     <button type="button" onClick={openComparison}>Compare models <ArrowUpRight size={14}/></button>
     <button type="button" onClick={openAbout}>Source &amp; credits <ArrowUpRight size={14}/></button>
     {!guideSeen&&<button type="button" onClick={()=>setQuickStart(true)}>Quick start <ArrowUpRight size={14}/></button>}
    </div>
   </div>
  </aside>}
  {interfaceSettings.dock&&interfaceSettings.tools.length>0&&!compare&&!presenting&&(interfaceSettings.dockPosition!=='bottom'||interfaceSettings.vertical)&&<nav className="atlas-tool-dock glass" aria-label="Quick tools"
   data-position={interfaceSettings.dockPosition} data-vertical={interfaceSettings.vertical}>
   {interfaceSettings.tools.map(id=>{
    const Icon=dockIcons[id];
    return <Button key={id} variant="ghost" aria-label={toolLabels[id]} title={toolLabels[id]} onClick={()=>runTool(id)}
     disabled={id==='undo'?!history.past.length:id==='redo'?!history.future.length:false}><Icon size={18}/></Button>;
   })}
  </nav>}
  {presenting&&<div className="presentation-actions"><Button variant="ghost" onClick={()=>setPresenting(false)}>Exit presentation</Button>
   <Button variant="ghost" onClick={()=>{if(document.fullscreenElement)void document.exitFullscreen();else void document.documentElement.requestFullscreen().catch(()=>setNotice('Full screen is unavailable in this browser.'));}}>Toggle full screen</Button>
   {notice&&<span role="status">{notice}</span>}</div>}
  {navigator&&exploration&&!presenting&&<Suspense fallback={null}><ExplorationPanel groups={exploration.groups} parts={exploration.parts} selected={state.selected} hidden={hiddenParts}
   onPick={choosePart} onExplore={explore} onRemove={ids=>dispatch({type:'hide',ids})} onRestore={ids=>dispatch({type:'show',ids})}
   onExitIsolation={state.isolate?toggleIsolation:undefined}
   onShowDetails={selectedParts.length>0?()=>setDetails(true):undefined}
   onDismiss={()=>setNavigator(false)}/></Suspense>}
  {context&&<div className="atlas-context glass" role="group" aria-label="Structure actions"
   style={{left:Math.min(context.x,innerWidth-168),top:Math.max(0,Math.min(context.y,innerHeight-164)-(presenting?0:document.querySelector('.studio-header')?.clientHeight??0))}}>
   <button autoFocus onClick={()=>contextAction('inspect')}>Inspect structure</button>
   <button onClick={()=>contextAction('hide')}>Hide structure</button>
   <button onClick={()=>contextAction('isolate')}>Isolate structure</button>
   <button onClick={()=>contextAction('pin')}>Pin structure</button>
  </div>}
  {atlas&&visibleCount===0&&!error&&progress===100&&!compare&&!presenting&&<div className="atlas-empty-viewport glass" role="status">
   <span>No structures visible</span><Button variant="ghost" onClick={()=>{dispatch({type:'reset'});setDetails(false);
    setState(s=>({...endIsolation(s),visible:activeSystems.map(x=>x.id),scope:undefined,region:undefined}));}}>Show available systems</Button>
  </div>}
  {(sample||drawing)&&<div className="atlas-task-banner glass" role="status">
   {drawing?'Draw on the viewport':sample!.points.length===0?'Pick the first point on a visible mesh':'Pick the next point on a visible mesh'}
   <Button variant="ghost" onClick={()=>{setSample(null);setDrawing(null);}}>Cancel</Button>
  </div>}
  <footer className="studio-footer"><span>{state.explode>.8?'Drag to pan':'Drag to orbit'} <b>·</b> Pinch to zoom <b>·</b> Tap to inspect</span><Button variant="ghost" onClick={()=>{setDetails(false);setPanel(null);setAbout(true);}}>Source & credits <ArrowUpRight size={12}/></Button></footer>
  {progress<100&&!error&&<div className="loading glass" role="status"><Activity size={18}/><div><strong>Preparing the anatomy</strong><span>{progress}% · {atlas?'Loading visible anatomy':'Loading catalogue'}</span><progress aria-label="Loading visible anatomy" max={100} value={progress}/></div></div>}
  {error&&<div className="loading glass error" role="alert"><p>{error}</p><Button variant="ghost" onClick={()=>atlas?setRetry(n=>n+1):location.reload()}>Retry</Button><Button variant="ghost" onClick={()=>setOfflineOpen(true)}>Offline library</Button></div>}
  <Sheet open={details&&selectedParts.length>0} modal={false} disablePointerDismissal onOpenChange={setDetails}><SheetContent initialFocus={detailTitle} className={`detail-sheet glass ${state.isolate?'is-isolated':''}`} showCloseButton={true}><div className="detail-header"><div className="detail-accent" style={{background:system?.color}}/><div className="eyebrow">{selectedSystems.length>1?`${selectedSystems.length} ANATOMICAL SYSTEMS`:system?.name??'ANATOMY'}</div><SheetTitle ref={detailTitle} tabIndex={-1} className="structure-title">{chosen?.name}</SheetTitle><Button variant="ghost" className="bookmark-control" aria-pressed={bookmarked} onClick={toggleBookmark}><Bookmark size={15}/>{bookmarked?'Bookmarked':'Bookmark structure'}</Button></div><div className="detail-scroll" key={`${chosen?.id}-${state.isolate}`}><SheetDescription className="structure-description">{chosen?.description||(chosen&&selected?(EXPLANATIONS[chosen.name.toLowerCase()]??(selectedSystems.length>1?`Includes ${selectedParts.length.toLocaleString()} modeled pieces across ${selectedSystems.map(s=>s.name.toLowerCase()).join(', ')}.`:explanation(chosen.name,selected.system))):'')||'Anatomical name and geometry from the reference dataset.'}</SheetDescription>{chosen&&<span className="context-note">{chosen.review?.replaceAll('-',' ')??'Pending medical review'}{!chosen.description&&!EXPLANATIONS[chosen.name.toLowerCase()]&&selectedSystems.length===1?' · System overview':''}{chosen.latin?' · '+chosen.latin:''}</span>}{chosen&&selected&&<Suspense fallback={null}><ClinicalInspectorCard role={role} name={chosen.name} system={selected.system} parts={atlas?.parts??[]} selectedIds={state.selected} onPickPart={(id,add)=>choosePart(id,add)} onOpenConsult={()=>{setDetails(false);setWorkbench({open:true,tab:'consult'});}}/></Suspense>}<dl className="atlas-detail-fields">
   <dt>Dataset</dt><dd>{model?.source??'Unavailable'}</dd><dt>Display system</dt><dd>{selectedSystems.length?selectedSystems.map(s=>s.name).join(', '):'Unavailable'}</dd>
   <dt>Body region</dt><dd>{selectedRegions.length?selectedRegions.map(r=>r.name).join(', '):'Not specified in source metadata'}</dd>
   <dt>Laterality</dt><dd>{resolveLaterality(chosen,selectedParts)}</dd>
   <dt>Alternative names</dt><dd>{chosen?.aliases?.join(', ')||'Not specified in source metadata'}</dd>
   <dt>Latin name</dt><dd>{chosen?.latin??'Not specified in source metadata'}</dd>
   <dt>Limitations</dt><dd>{chosen?.limitations??model?.limitations??'Unavailable'}</dd>
   </dl><div className="structure-meta"><span>Atlas reference<strong>{chosen?.id}</strong></span><span>Selected pieces<strong>{state.selected.length.toLocaleString()}</strong></span></div>{selectedParts.length>1&&<div className="member-list"><h3>Included structures</h3>{selectedParts.slice(0,50).map(p=><Button variant="ghost" key={p.id} onClick={()=>choosePart(p.id)}><span>{p.name}</span><ChevronRight size={14}/></Button>)}{selectedParts.length>50&&<p>And {selectedParts.length-50} more modeled pieces.</p>}</div>}{relationshipError===atlas?.relationships&&!!relationshipError&&<p>Source relationships could not be loaded.</p>}{related.length>0&&<div className="member-list"><h3>Sourced relationships</h3>{related.map(({concept,label,edge})=>
   <Button key={concept.id} variant="ghost" onClick={()=>choose(concept)}>{concept.name} · {label}<span title={edge.reference}>{edge.verification.replaceAll('-',' ')} · {edge.review.replaceAll('-',' ')}</span></Button>)}</div>}
   {model&&chosen&&<ReviewExport model={model} ids={state.selected} label={chosen.name}/>}
   <a className="source-link" href={model?.url} target="_blank" rel="noreferrer">View anatomical source <ArrowUpRight size={14}/></a></div><div className="detail-actions"><Button className={`primary-action ${state.isolate?'active':''}`} disabled={!state.isolate&&!canFocus} title={!state.isolate&&!canFocus?'Show the selection within the active section planes first.':undefined} onClick={toggleIsolation}><Focus size={18}/>{state.isolate?'Show surrounding anatomy':'Isolate structure'}<ChevronRight size={16}/></Button><Button variant="ghost" className="secondary-action" onClick={()=>{setDetails(false);setNavigator(true);}}>Reveal in anatomy</Button><Button variant="ghost" className="secondary-action" onClick={()=>{toolsAction('hideSelection');if(state.isolate)toggleIsolation();}}>Hide selection</Button>
    <Button variant="ghost" className="secondary-action" onClick={()=>toolsAction('showSelection')}>Show selection</Button>
    <Button variant="ghost" className="secondary-action" disabled={!canFocus} onClick={focusSelection}>Focus selection</Button>
    <Button variant="ghost" className="secondary-action" onClick={()=>openTools('Display')}>Change opacity</Button>
    {chosen&&window.navigator.clipboard&&<Button variant="ghost" className="secondary-action" onClick={()=>void window.navigator.clipboard.writeText(chosen.name).then(()=>setNotice('Anatomical name copied.')).catch(()=>setNotice('Could not access the clipboard.'))}>Copy anatomical name</Button>}
    {notice&&<span className="inspector-message" role="status">{notice}</span>}
    <Button variant="ghost" className="secondary-action" onClick={()=>{setState(s=>({...endIsolation(s),chosen:undefined,selected:[]}));setDetails(false);}}>Clear selection</Button></div></SheetContent></Sheet>
  <Sheet open={workspace} onOpenChange={setWorkspace}>
   <SheetContent className="about-sheet glass phase2-sheet">
    <SheetTitle className="structure-title">Atlas workspace</SheetTitle>
    <SheetDescription>Save this scene, annotate the model or explore a draft guide.</SheetDescription>
    <Suspense fallback={null}><WorkspacePanel sessions={sessions} selectedPart={selected?.name} selectedName={workspaceName}
     annotations={annotations} notes={notes} measurements={measurements} guides={guides} model={model}
     showAnnotations={showAnnotations} showMeasurements={showMeasurements} orientation={orientation}
     action={workspaceAction} onImport={input=>{try{loadWorkspace(input);}catch(error){setNotice((error as Error).message);}}} onError={setNotice} onNotes={setNotes}
     onAdd={addAnnotation} onEdit={(id,text)=>editAnnotations(annotations.map(a=>a.id===id?{...a,text}:a))}
     onDelete={id=>editAnnotations(annotations.filter(a=>a.id!==id))} onHistory={annotationHistory}
     annotationHistory={{undo:!!annotationEdits.past.length,redo:!!annotationEdits.future.length}}
     onMeasure={startMeasurement}
     onClearMeasures={()=>{setMeasurements([]);setSample(null);}}
     onToggle={(kind,value)=>kind==='annotations'?setShowAnnotations(value):kind==='measurements'?setShowMeasurements(value):setOrientation(value)}
     onGuide={(guide,step)=>explore(guide.group,guide,step)}
     onCapture={options=>{if(!atlas){setNotice('Wait for the atlas to load.');return;}
      setExportRequest({...options,done:blob=>{setExportRequest(undefined);if(blob)downloadLocal(blob,'human-atlas-viewport.png');else setNotice('Image export failed.');}});}}
     onCompare={openComparison}
    /></Suspense>
    <div className="phase2-buttons"><button onClick={()=>{setPresenting(true);setWorkspace(false);setNavigator(false);setDetails(false);}}>Start presentation mode</button></div>
    {notice&&<div role="status" className="phase2-notice">{notice}</div>}
   </SheetContent>
  </Sheet>
  <Sheet open={options} onOpenChange={setOptions}>
   <SheetContent className="about-sheet glass phase2-sheet">
    <SheetTitle className="structure-title">Viewer tools</SheetTitle>
    <SheetDescription>Camera settings, visual layer removal and geometric sections.</SheetDescription>
    <Suspense fallback={null}><ViewerControls initialSection={toolSection} state={state} appearance={appearance} systemOptions={activeSystems} history={history}
     canFocus={canFocus} canFitVisible={visibleCount>0} onCameraPreset={cameraPreset}
     setState={change=>setState(current=>({...current,...change}))} setAppearance={updateAppearance} action={toolsAction}/></Suspense>
    {notice&&<div role="status" className="phase2-notice">{notice}</div>}
   </SheetContent>
  </Sheet>
  <Sheet open={about} onOpenChange={setAbout}>
   <SheetContent className="about-sheet glass">
    <SheetTitle className="structure-title">About this atlas</SheetTitle>
    <SheetDescription>{model?.title}</SheetDescription>
    <div className="about-copy">
     <p>{model?.limitations}</p>
     <p>{atlas?.parts.length.toLocaleString()} independently indexed meshes · {atlas?.concepts.length.toLocaleString()} named concepts</p>
     <p>For anatomical education. Medical review is pending. The section tool shows cut geometry without simulated internal tissue.</p>
     <p>{model?.attribution} · {model?.license}</p>
     {model&&<a href={model.url} target="_blank" rel="noreferrer">Reference dataset <ArrowUpRight size={14}/></a>}
     <a href="/ATTRIBUTION.md" target="_blank" rel="noreferrer">Asset attribution <ArrowUpRight size={14}/></a>
    </div>
   </SheetContent>
  </Sheet>
  {workbench.open&&!presenting&&<Suspense fallback={null}><ClinicalWorkbench atlas={atlas} model={model} selectedParts={selectedParts} chosenName={chosen?.name} initialTab={workbench.tab} ghost={!!appearance.ghost} colorCoded={!!appearance.colorCoded} onToggleGhost={ghost=>updateAppearance({ghost,opacity:1})} onToggleColorCoded={colorCoded=>updateAppearance({colorCoded})} onInspectCase={({module,targetIds})=>{
   setSpotterActive(null);setDetails(false);
   if(module){
    setActiveModule(module);
    const sys=new Set<SystemId>(module.systems);
    targetIds.forEach(id=>{const p=parts.get(id);if(p)sys.add(p.system);});
    setState(s=>({...endIsolation(s),visible:[...sys],scope:module.partIds,selected:targetIds,isolate:false,view:module.view,explode:0,rotate:false,focus:(s.focus??0)+1}));
    setAppearance(a=>({...a,colorCoded:!!module.colorCoded,clips:module.clips??[],ghost:!module.colorCoded&&targetIds.length>0,opaqueSelection:true,opacity:1}));
   }else if(targetIds.length){
    const sys=new Set<SystemId>(state.visible);
    targetIds.forEach(id=>{const p=parts.get(id);if(p)sys.add(p.system);});
    setState(s=>beginIsolation(s,{visible:[...sys],selected:targetIds,focus:(s.focus??0)+1}));
    setAppearance(a=>({...a,ghost:false,opaqueSelection:true,opacity:1}));
   }
  }} onHighlightSpotter={(item,revealed)=>{
   setDetails(false);setActiveModule(null);
   setSpotterActive({partId:item.partId,revealed});
   const p=parts.get(item.partId);
   let nextScope=[item.partId];
   if(p&&atlas){
    const pc=[(p.bounds[0][0]+p.bounds[1][0])/2,(p.bounds[0][1]+p.bounds[1][1])/2,(p.bounds[0][2]+p.bounds[1][2])/2];
    const near=atlas.parts.filter(x=>{
     if(x.system==='pregnancy'||x.system==='integumentary')return false;
     if(x.system!=='skeletal'&&x.system!==p.system)return false;
     const xc=[(x.bounds[0][0]+x.bounds[1][0])/2,(x.bounds[0][1]+x.bounds[1][1])/2,(x.bounds[0][2]+x.bounds[1][2])/2];
     return Math.hypot(xc[0]-pc[0],xc[1]-pc[1],xc[2]-pc[2])<=0.24;
    }).map(x=>x.id);
    if(near.length>1)nextScope=near.includes(item.partId)?near:[item.partId,...near];
   }
   const visibleSys=p?([...new Set([p.system,'skeletal'])] as SystemId[]):state.visible;
   setState(s=>({...endIsolation(s),visible:visibleSys,scope:nextScope.length>1?nextScope:undefined,selected:[item.partId],isolate:nextScope.length<=1,focus:(s.focus??0)+1,explode:0,rotate:false}));
   setAppearance(a=>({...a,opaqueSelection:true,ghost:nextScope.length>1,colorCoded:false,clips:[]}));
  }} onClearSpotter={()=>{
   if(spotterActive){setSpotterActive(null);setAppearance(a=>({...a,ghost:false,opaqueSelection:false}));}
  }} onCaptureSnapshot={captureViewportUrl} onClose={()=>setWorkbench(w=>({...w,open:false}))}/></Suspense>}
  </div>
  {screen!=='viewer'&&<CatalogScreen key={screen} screen={screen} modelId={modelId} atlas={atlas} activeModuleId={activeModule?.id} models={catalog} counts={counts}
   search={search} bookmarks={bookmarks} recent={recent} sessions={sessions} guides={guides} navigate={navigate} openStructure={openStructure}
   openModule={openClinicalModule} openClinical={()=>{navigate('viewer');setWorkbench({open:true,tab:role==='consult'?'consult':role==='student'?'practical':'cases'});}}
   openGuide={guide=>{navigate('viewer');explore(guide.group,guide,0);}}
   openModel={id=>{navigate('viewer');setModelId(id);}}
   openSystem={id=>{navigate('viewer');selectLayers([id]);}}
   openSession={item=>{navigate('viewer');loadWorkspace(item.workspace);}}/>}
  {quickStart&&<Suspense fallback={null}><QuickStart close={closeGuide}/></Suspense>}
  {commandsOpen&&<AtlasCommands search={search} commands={commands} onClose={()=>setCommandsOpen(false)} onSelect={concept=>{navigate('viewer');choose(concept);}}/>}
  {medicalOpen&&<Suspense fallback={null}><MedicalLibrary preferredModuleId={requestedLesson} openSearch={findLessonAnatomy} close={()=>setMedicalOpen(false)} openModule={module=>{setMedicalOpen(false);setMedicalModule(module);}}/></Suspense>}
  {medicalModule&&<Suspense fallback={null}><MedicalLesson module={medicalModule} onClose={()=>setMedicalModule(null)} openSearch={findLessonAnatomy}/></Suspense>}
  {educationOpen&&<Suspense fallback={null}><EducationPanel close={()=>setEducationOpen(false)} openLesson={id=>{setEducationOpen(false);setRequestedLesson(id);setMedicalOpen(true);}}/></Suspense>}
  {offlineOpen&&<Suspense fallback={null}><OfflinePanel close={()=>setOfflineOpen(false)}/></Suspense>}
  {settingsOpen&&<Suspense fallback={null}><InterfacePanel settings={interfaceSettings} update={updateInterface} layout={layout} onClose={()=>setSettingsOpen(false)}
   openOffline={()=>{setSettingsOpen(false);setOfflineOpen(true);}} openTools={()=>{setSettingsOpen(false);openTools();}} openAbout={()=>{setSettingsOpen(false);openAbout();}}/></Suspense>}
 </main>;
}
