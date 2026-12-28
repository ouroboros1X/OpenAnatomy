import {lazy,Suspense,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowRight,Bookmark,History,House,BookOpen,Box,FolderOpen,Grid2X2,List,ListTree,Search,Settings2,Stethoscope,X} from 'lucide-react';
import type {Atlas,Concept,ModelRecord,Region,SystemId} from './anatomy';
import {REGIONS,SYSTEMS} from './anatomy';
import type {ResolvedClinicalModule} from './clinical-modules';
import type {Guide} from './guided';
import type {SavedWorkspace} from './workspace-data';
const ModuleBrowser=lazy(()=>import('./module-browser').then(module=>({default:module.ModuleBrowser})));

export type StudioScreen='home'|'library'|'viewer';
export interface StructureLink {model:string;id:string;name:string}
export interface CommandItem {key:string;label:string;hint?:string;run:()=>void}
export type SearchStructures=(query:string,filters?:{system?:SystemId;region?:Region;side?:'left'|'right'})=>Concept[];

export function AtlasMark() {
 return <svg viewBox="0 0 32 32" width="22" height="22" fill="none" aria-hidden="true">
  <circle cx="16" cy="16" r="12.5" stroke="currentColor" strokeWidth="1.35"/>
  <circle cx="16" cy="16" r="4.5" stroke="currentColor" strokeWidth="1.35"/>
  <path d="M16 2.5v5.5M16 24v5.5M2.5 16H8M24 16h5.5M8.2 8.2l3.4 3.4M20.4 20.4l3.4 3.4M23.8 8.2l-3.4 3.4M11.6 20.4l-3.4 3.4" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round"/>
 </svg>;
}

export function StudioHeader({screen,navigate,openCommands,settings,study,openClinical}:{screen:StudioScreen;navigate:(screen:StudioScreen)=>void;openCommands:()=>void;settings:()=>void;study:()=>void;openClinical:()=>void}) {
 return <header className="studio-header">
  <button type="button" className="atlas-brand" aria-label="Human Atlas home" onClick={()=>navigate('home')}>
   <AtlasMark/>
   <span className="atlas-wordmark">
    <strong>Human Atlas</strong>
   </span>
  </button>
  <nav aria-label="Main navigation" className="studio-tabs">
   {([['home','Home',House],['viewer','Explore',Box],['library','Library',Grid2X2]] as const).map(([id,label,Icon])=>
    <button type="button" key={id} aria-current={screen===id?'page':undefined} onClick={()=>navigate(id)}><Icon size={14}/><span>{label}</span></button>)}
  </nav>
  <div className="studio-header-actions">
   <button type="button" aria-label="Clinical workbench and practicals" title="Clinical cases, 3D practical & patient consult" onClick={openClinical}><Stethoscope size={15}/><span className="study-header-label">Clinical</span></button>
   <button type="button" aria-label="Study and practice" title="Study and practice" onClick={study}><BookOpen size={15}/><span className="study-header-label">Study</span></button>
   <button type="button" className="command-trigger" aria-label="Open command palette" aria-keyshortcuts="Control+k Meta+k" onClick={event=>{event.currentTarget.focus();openCommands();}}>
    <Search size={14}/>
    <span>Search atlas</span>
    <span className="studio-kbd-wrap"><kbd>{/Mac/.test(navigator.platform)?'⌘':'Ctrl'} K</kbd></span>
   </button>
   <button type="button" aria-label="Settings" title="Settings" onClick={event=>{event.currentTarget.focus();settings();}}><Settings2 size={16}/></button>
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
   <div className="studio-dialog-heading"><h2>{label}</h2><button type="button" aria-label={'Close '+label.toLowerCase()} onClick={onClose}><X size={18}/></button></div>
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
  <label className="command-input"><Search size={16}/><input data-dialog-focus value={query} placeholder="Find anatomy, switch specimen, or run a command…"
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
    onMouseDown={e=>e.preventDefault()} onClick={()=>pick(row)}>
    <span>{row.label}</span>
    <small className="!border-[var(--ha-border)] !bg-[var(--ha-raised)] !text-[var(--ha-muted)] !text-[10px] !font-medium">{row.hint??'Command'}</small>
   </div>)}
  </div>
  {!rows.length&&<p className="studio-empty" role="status">No matching commands or atlas structures.</p>}
  <footer>
   <span className="inline-flex items-center gap-1.5"><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
   <span className="inline-flex items-center gap-1.5"><kbd>Enter</kbd> Open</span>
   <span className="inline-flex items-center gap-1.5"><kbd>Esc</kbd> Close</span>
  </footer>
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

 const [section,setSection]=useState<'regions'|'structures'>('regions');
 const systems=SYSTEMS.filter(item=>counts[item.id]);
 const current=models.find(m=>m.id===modelId);
 const links=(title:string,icon:ReactNode,items:{key:string;name:string;open:()=>void}[],empty:string)=>
  <section className="workspace-list">
   <h2>{icon}{title}</h2>
   {items.length?<ul>{items.slice(0,6).map(item=><li key={item.key}><button type="button" onClick={item.open}>{item.name}<ArrowRight size={16}/></button></li>)}</ul>:<p>{empty}</p>}
  </section>;
 const link=(item:StructureLink)=>({key:item.model+item.id,name:item.name,open:()=>openStructure(item)});
 return <section className="atlas-catalog-screen" aria-labelledby="catalog-title">
  <div className="catalog-container">
   {screen==='home'?<>
    <section className="atlas-intro">
     <div className="intro-copy">
      <span className="atlas-kicker"><Box size={16}/> Interactive 3D atlas</span>
      <h1 id="catalog-title">Explore human<br/><em>anatomy in 3D</em></h1>
      <p>Peel back layers, isolate structures and see how they fit together.</p>
      <div className="intro-actions">
       <button type="button" onClick={()=>navigate('viewer')}>Open 3D Explorer <ArrowRight size={18}/></button>
       <button type="button" onClick={()=>navigate('library')}><Grid2X2 size={17}/> Browse library</button>
      </div>
     </div>
     <figure><img src="/atlas-bust.webp" width="1280" height="1100" alt="BodyParts3D skull, cervical spine and upper rib cage"/><figcaption>BodyParts3D · Skeleton</figcaption></figure>
    </section>
    <section className="system-index">
     <div className="index-heading"><div><h2>Explore by system</h2>
      <p>{current?.title} {atlas&&<> · {systems.reduce((total,item)=>total+(counts[item.id]??0),0).toLocaleString()} pieces across {systems.length} systems</>}</p></div>
      <button type="button" onClick={openClinical}><Stethoscope size={17}/> Clinical cases <ArrowRight size={15}/></button>
     </div>
     <ul>{systems.map(item=><li key={item.id}><button type="button" onClick={()=>openSystem(item.id)}>
      <i className="system-dot" style={{backgroundColor:item.color}}/>{item.name}<small>{counts[item.id]}</small>
     </button></li>)}</ul>
    </section>
    <div className="workspace-grid">
     {links('Recently viewed',<History size={19}/>,recent.map(link),'Structures you inspect will appear here.')}
     {links('Bookmarks',<Bookmark size={19}/>,bookmarks.map(link),'Bookmark a structure in the Inspector to save it here.')}
     {links('Saved scenes',<FolderOpen size={19}/>,sessions.map(item=>({key:item.workspace.id,name:item.workspace.name,open:()=>openSession(item)})),'Save a scene from the Explorer workspace.')}
    </div>
    {guides.length>0&&<section className="guide-list"><h2>Study guides <small>Drafts</small></h2>
     <ul>{guides.map(guide=><li key={guide.title}><button type="button" onClick={()=>openGuide(guide)}><BookOpen size={16}/>{guide.title}<ArrowRight size={16}/></button></li>)}</ul>
    </section>}
   </>:<>
    <div className="library-title">
     <h1 id="catalog-title">Anatomy library</h1>
     <label>Reference model<select value={modelId} onChange={e=>{setSystem('');openModel(e.target.value);}}>
      {models.map(m=><option key={m.id} value={m.id}>{m.title}</option>)}
     </select></label>
    </div>
    <p className="library-note">{current?.limitations}</p>
    <nav className="library-sections" aria-label="Library sections">
     <button type="button" aria-pressed={section==='regions'} onClick={()=>setSection('regions')}><Box size={17}/>Regional views</button>
     <button type="button" aria-pressed={section==='structures'} onClick={()=>setSection('structures')}><Search size={16}/>Find a structure</button>
    </nav>
    {section==='regions'?<Suspense fallback={<p role="status">Loading regional views…</p>}>
     <ModuleBrowser key={modelId} atlas={atlas?.model?.id===modelId?atlas:null} modelId={modelId} activeModuleId={activeModuleId} onOpenModule={openModule}/>
    </Suspense>:<>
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
      {([['grid',Grid2X2],['list',List],['compact',ListTree]] as const).map(([value,Icon])=><button type="button" key={value} title={value} aria-label={value+' library view'} aria-pressed={view===value} onClick={()=>setView(value)}><Icon size={16}/></button>)}
     </div>
    </div>
    <ul className={'catalog-results catalog-'+view}>{results?results.map(concept=><li key={concept.id}><button type="button" onClick={()=>openStructure({id:concept.id,name:concept.name,model:modelId})}><span>{concept.name}</span><small>{concept.elements.length} {concept.elements.length===1?'piece':'pieces'}</small></button></li>):
     SYSTEMS.filter(item=>counts[item.id]).map(item=><li key={item.id}><button type="button" onClick={()=>openSystem(item.id)}><i className="system-dot" style={{backgroundColor:item.color}}/><span>{item.name}</span><small>{counts[item.id]} pieces</small></button></li>)}</ul>
    {results?.length===80&&<p className="studio-empty">Showing 80 matches. Refine the filters to find a specific structure.</p>}
    {results?.length===0&&<p className="studio-empty">No structures match these filters.</p>}
    </>}
   </>}
  </div>
 </section>;
}
