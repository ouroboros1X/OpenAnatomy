import {lazy,Suspense,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,BookOpen,Box,Command,FolderOpen,Grid2X2,List,ListTree,Search,Settings2,Stethoscope,X} from 'lucide-react';
import type {Atlas,Concept,ModelRecord,Region,SystemId} from './anatomy';
import {REGIONS,SYSTEMS} from './anatomy';
import type {ResolvedClinicalModule} from './clinical-modules';
import type {WorkspaceRole} from './clinical-inspector-card';
import type {Guide} from './guided';
import type {SavedWorkspace} from './workspace-data';
const ModuleBrowser=lazy(()=>import('./module-browser').then(module=>({default:module.ModuleBrowser})));

export type StudioScreen='home'|'library'|'viewer';
export interface StructureLink {model:string;id:string;name:string}
export interface CommandItem {key:string;label:string;hint?:string;run:()=>void}
export type SearchStructures=(query:string,filters?:{system?:SystemId;region?:Region;side?:'left'|'right'})=>Concept[];

export function AtlasMark() {
 return <svg viewBox="0 0 32 32" width="24" height="24" fill="none" aria-hidden="true">
  <path d="M16 3 28 10v12l-12 7L4 22V10L16 3Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
  <path d="M4 10l12 7 12-7M16 17v12M10 6.5l12 7V20" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
 </svg>;
}

export function StudioHeader({screen,role,setRole,navigate,openCommands,settings,study,openClinical}:{screen:StudioScreen;role:WorkspaceRole;setRole:(role:WorkspaceRole)=>void;navigate:(screen:StudioScreen)=>void;openCommands:()=>void;settings:()=>void;study:()=>void;openClinical:()=>void}) {
 return <header className="studio-header">
  <button type="button" className="atlas-brand" aria-label="Human Atlas home" onClick={()=>navigate('home')}><AtlasMark/><span>Human Atlas</span></button>
  <nav aria-label="Main navigation" className="studio-tabs">
   {([['viewer','Explore',Box],['library','Library',Grid2X2],['home','Home',BookOpen]] as const).map(([id,label,Icon])=>
    <button type="button" key={id} aria-current={screen===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={15}/>{label}</button>)}
  </nav>
  <div className="role-switcher" role="group" aria-label="Hospital and learning mode">
   {([['clinical','Clinician'],['consult','Consult'],['student','Student']] as const).map(([id,label])=>
    <button key={id} type="button" aria-pressed={role===id} onClick={()=>setRole(id)}>{label}</button>)}
  </div>
  <div className="studio-header-actions">
   <button type="button" aria-label="Clinical workbench and practicals" title="Clinical cases, 3D practical & patient consult" onClick={openClinical}><Stethoscope size={17}/><span className="study-header-label">Clinical</span></button>
   <button type="button" aria-label="Study and practice" title="Study and practice" onClick={study}><BookOpen size={17}/><span className="study-header-label">Study</span></button>
   <button type="button" className="command-trigger" aria-label="Open command palette" aria-keyshortcuts="Control+k Meta+k" onClick={event=>{event.currentTarget.focus();openCommands();}}><Search size={16}/><span>Search or run a command</span><kbd><Command size={11}/> K</kbd></button>
   <button type="button" aria-label="Settings" title="Settings" onClick={event=>{event.currentTarget.focus();settings();}}><Settings2 size={18}/></button>
  </div>
 </header>;
}

export function StudioDialog({label,onClose,children,className=''}:{label:string;onClose:()=>void;children:ReactNode;className?:string}) {
 const element=useRef<HTMLDialogElement>(null);
 useLayoutEffect(()=>{
  const dialog=element.current!;
  const trigger=document.activeElement;
  dialog.showModal();
  dialog.querySelector<HTMLElement>('[data-dialog-focus]')?.focus();
  return()=>{
   dialog.close();
   if(trigger instanceof HTMLElement && trigger.isConnected && document.activeElement===document.body) trigger.focus();
  };
 },[]);
 return <dialog ref={element} aria-label={label} className={'studio-dialog '+className}
  onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div className="studio-dialog-inner">
   <div className="studio-dialog-heading"><h2>{label}</h2><button type="button" aria-label={'Close '+label.toLowerCase()} onClick={onClose}><X size={19}/></button></div>
   {children}
  </div>
 </dialog>;
}

export function AtlasCommands({search,commands,onSelect,onClose}:{search:SearchStructures|null;commands:CommandItem[];onSelect:(concept:Concept)=>void;onClose:()=>void}) {
 const [query,setQuery]=useState(''),[active,setActive]=useState(0);
 const term=query.trim().toLowerCase();
 const actions=commands.filter(action=>!term||action.label.toLowerCase().includes(term)).slice(0,term?12:7);
 const structures=term?(search?.(term)??[]).slice(0,10):[];
 const rows=[...actions,...structures.map(concept=>({key:'structure-'+concept.id,label:concept.name,hint:'Anatomy',run:()=>onSelect(concept)}))];
 const current=Math.min(active,rows.length-1);
 const pick=(row:CommandItem)=>{onClose();row.run();};
 return <StudioDialog label="Command palette" className="atlas-command" onClose={onClose}>
  <label className="command-input"><Search size={18}/><input data-dialog-focus value={query} placeholder="Find anatomy or run a command…"
   maxLength={120} role="combobox" aria-controls="atlas-command-results" aria-expanded="true"
   aria-activedescendant={current>=0?'atlas-command-'+current:undefined} aria-label="Search commands and anatomy"
   onChange={e=>{setQuery(e.target.value);setActive(0);}}
   onKeyDown={e=>{
    if(!rows.length)return;
    if(e.key==='Enter'){e.preventDefault();pick(rows[current]);}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
     e.preventDefault();
     const next=(current+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length;
     setActive(next);
     document.getElementById('atlas-command-'+next)?.scrollIntoView({block:'nearest'});
    }
   }}/></label>
  <div role="listbox" id="atlas-command-results" aria-label="Search results">
   {rows.map((row,i)=><div role="option" aria-selected={i===current} id={'atlas-command-'+i} key={row.key}
    onMouseDown={e=>e.preventDefault()} onClick={()=>pick(row)}><span>{row.label}</span><small>{row.hint??'Command'}</small></div>)}
  </div>
  {!rows.length&&<p className="studio-empty" role="status">No matching commands or atlas structures.</p>}
  <footer><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>
 </StudioDialog>;
}

interface CatalogProps {
 screen:'home'|'library';modelId:string;atlas:Atlas|null;activeModuleId?:string;models:ModelRecord[];counts:Partial<Record<SystemId,number>>;
 search:SearchStructures|null;bookmarks:StructureLink[];recent:StructureLink[];sessions:SavedWorkspace[];
 navigate:(screen:StudioScreen)=>void;openModel:(id:string)=>void;openSystem:(id:SystemId)=>void;
 openStructure:(link:StructureLink)=>void;openSession:(session:SavedWorkspace)=>void;
 openModule:(mod:ResolvedClinicalModule)=>void;openClinical:()=>void;
 guides:Guide[];openGuide:(guide:Guide)=>void;
}

export function CatalogScreen({screen,modelId,atlas,activeModuleId,models,counts,search,bookmarks,recent,sessions,navigate,openModel,openSystem,openStructure,openSession,openModule,openClinical,guides,openGuide}:CatalogProps) {
 const [query,setQuery]=useState(''),[system,setSystem]=useState<SystemId|''>('');
 const [region,setRegion]=useState<Region|''>(''),[side,setSide]=useState<'left'|'right'|''>('');
 const [sort,setSort]=useState('relevance');
 const [view,setView]=useState<'grid'|'list'|'compact'>('grid');
 const results=query.trim()||system||region||side?(search?.(query,{system:system||undefined,region:region||undefined,side:side||undefined})??[]):null;
 if(results&&sort==='name')results.sort((a,b)=>a.name.localeCompare(b.name));
 if(results&&sort==='pieces')results.sort((a,b)=>b.elements.length-a.elements.length);
 const links=(title:string,items:StructureLink[],empty:string)=><section className="catalog-directory">
  <h2>{title}</h2>{items.length?<ul>{items.slice(0,8).map(item=><li key={item.model+item.id}><button type="button" onClick={()=>openStructure(item)}>{item.name}<ArrowRight size={15}/></button></li>)}</ul>:<p>{empty}</p>}
 </section>;
 return <div className="atlas-catalog-screen" aria-label={screen==='home'?'Home':'Anatomical library'}>
  <div className="catalog-container">
   {screen==='home'?<>
    <section className="catalog-hero">
     <div><span className="hero-clinical-kicker">US Hospital Clinical &amp; Medical School Platform · Local-only · Zero PHI</span>
      <h1>Clinical anatomy in 3D</h1>
      <p>High-detail regional osteology, bedside patient counseling visuals, surgical neurovascular landmarks, and USMLE-correlated 3D practicals.</p>
      <div className="catalog-actions"><button type="button" onClick={()=>navigate('viewer')}>Open 3D Explorer <ArrowRight size={17}/></button>
      <button type="button" onClick={()=>navigate('library')}>Regional 3D Modules</button>
      <button type="button" onClick={openClinical}>Clinical Cases &amp; Consult</button></div>
     </div>
     <img src="/atlas-skeleton.webp" alt="Three-quarter view of the upper BodyParts3D skeleton rendered in Human Atlas" width="480" height="480"/>
    </section>
    <div className="catalog-columns">
     {links('Bookmarked structures',bookmarks,'Bookmark a structure from its information panel.')}
     {links('Recently viewed',recent,'Inspected structures appear here.')}
     <section className="catalog-directory"><h2>Saved scenes</h2>{sessions.length?<ul>{sessions.slice(0,8).map(item=><li key={item.workspace.id}><button type="button" onClick={()=>openSession(item)}><FolderOpen size={16}/>{item.workspace.name}<ArrowRight size={15}/></button></li>)}</ul>:<p>Save a scene from the workspace panel.</p>}</section>
    </div>
    <div className="catalog-columns catalog-study">
     <section className="catalog-directory"><h2>Quick start</h2><ul>{SYSTEMS.filter(system=>counts[system.id]).slice(0,4).map(system=>
      <li key={system.id}><button type="button" onClick={()=>openSystem(system.id)}><i className="system-dot" style={{backgroundColor:system.color}}/><span>{system.name}</span><ArrowRight size={15}/></button></li>)}</ul></section>
     {guides.length>0&&<section className="catalog-directory"><h2>Draft study collections</h2><ul>{guides.slice(0,4).map(guide=>
      <li key={guide.title}><button type="button" onClick={()=>openGuide(guide)}>{guide.title}<ArrowRight size={15}/></button></li>)}</ul></section>}
    </div>
   </>:<>
    <div className="catalog-heading"><h1>Anatomical &amp; clinical library</h1><p>Launch regional 3D hospital views (Skull, Cranial Base, Spine, Pelvis, Limbs) or filter structures in the active model.</p></div>
    <div className="catalog-models">{models.map(model=><article key={model.id}>
     <span className="catalog-source">{model.source}</span><h2>{model.title}</h2><p>{model.limitations}</p>
     <button type="button" onClick={()=>openModel(model.id)}>Open model <ArrowRight size={15}/></button>
    </article>)}</div>
    <Suspense fallback={<p className="studio-empty" role="status">Loading regional clinical modules…</p>}>
     <ModuleBrowser atlas={atlas} modelId={modelId} activeModuleId={activeModuleId} onOpenModule={openModule}/>
    </Suspense>
    <div className="catalog-filters">
     <label className="command-input"><Search size={16}/><input type="search" value={query} maxLength={120} onChange={e=>setQuery(e.target.value)} placeholder="Search structures in current model" aria-label="Search library structures"/></label>
     <select aria-label="Filter library by system" value={system} onChange={e=>setSystem(e.target.value as SystemId|'')}>
      <option value="">All systems</option>{SYSTEMS.filter(item=>counts[item.id]).map(item=><option value={item.id} key={item.id}>{item.name}</option>)}
     </select>
     <select aria-label="Filter library by region" value={region} onChange={e=>setRegion(e.target.value as Region|'')}>
      <option value="">All regions</option>{REGIONS.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
     </select>
     <select aria-label="Filter library by side" value={side} onChange={e=>setSide(e.target.value as 'left'|'right'|'')}>
      <option value="">Either side</option><option value="left">Left</option><option value="right">Right</option>
     </select>
     <select aria-label="Sort library results" value={sort} onChange={e=>setSort(e.target.value)}><option value="relevance">Relevance</option><option value="name">Name</option><option value="pieces">Most pieces</option></select>
     <div className="catalog-view" role="group" aria-label="Library view">
      {([['grid',Grid2X2],['list',List],['compact',ListTree]] as const).map(([value,Icon])=><button type="button" key={value} title={value} aria-label={value+' library view'} aria-pressed={view===value} onClick={()=>setView(value)}><Icon size={17}/></button>)}
     </div>
    </div>
    <ul className={'catalog-results catalog-'+view}>{results?results.map(concept=><li key={concept.id}><button type="button" onClick={()=>openStructure({id:concept.id,name:concept.name,model:modelId})}><span>{concept.name}</span><small>{concept.elements.length} {concept.elements.length===1?'piece':'pieces'}</small></button></li>):
     SYSTEMS.filter(item=>counts[item.id]).map(item=><li key={item.id}><button type="button" onClick={()=>openSystem(item.id)}><i className="system-dot" style={{backgroundColor:item.color}}/><span>{item.name}</span><small>{counts[item.id]} pieces</small></button></li>)}</ul>
    {results?.length===80&&<p className="studio-empty">Showing 80 matches. Refine the filters to find a specific structure.</p>}
    {results?.length===0&&<p className="studio-empty">No structures match these filters.</p>}
   </>}
  </div>
 </div>;
}
