import {useEffect,useMemo,useState} from 'react';
import {Activity,Bone,Brain,HeartPulse} from 'lucide-react';
import type {Atlas} from './anatomy';
import {resolveClinicalModules,type ClinicalSpecialty,type ModuleRegion,type ResolvedClinicalModule} from './clinical-modules';
import {renderModuleThumbnails} from './thumbnail-renderer';

const REGIONS_ORDER:ModuleRegion[]=['HEAD','TRUNK','UPPER LIMBS','LOWER LIMBS'];
const SPECIALTIES:ClinicalSpecialty[]=['All','Neuro & Head','Cardiopulmonary','Spine & Ortho','Viscera & Vascular'];

function fallbackIcon(mod:ResolvedClinicalModule) {
 if(mod.specialty==='Neuro & Head')return <Brain size={32}/>;
 if(mod.specialty==='Cardiopulmonary')return <HeartPulse size={32}/>;
 if(mod.specialty==='Viscera & Vascular')return <Activity size={32}/>;
 return <Bone size={32}/>;
}

export function ModuleBrowser({
 atlas,
 modelId,
 activeModuleId,
 onOpenModule,
}:{
 atlas:Atlas|null;
 modelId:string;
 activeModuleId?:string;
 onOpenModule:(mod:ResolvedClinicalModule)=>void;
}) {
 const [specialty,setSpecialty]=useState<ClinicalSpecialty>('All');
 const [thumbs,setThumbs]=useState<Record<string,string>>({});
 const modules=useMemo(()=>atlas?resolveClinicalModules(atlas):[],[atlas]);

 useEffect(()=>{
  if(!atlas||!modules.length)return;
  const key=modelId+':'+(atlas.version??'1');
  return renderModuleThumbnails(key,atlas,modules,(id,url)=>{
   setThumbs(prev=>prev[id]===url?prev:{...prev,[id]:url});
  });
 },[atlas,modelId,modules]);

 const filtered=specialty==='All'?modules:modules.filter(m=>m.specialty===specialty);
 if(!atlas)return <p className="studio-empty" role="status">Loading clinical atlas modules…</p>;

 return <section className="clinical-module-browser" aria-label="Clinical and regional 3D modules">
  <div className="specialties" role="group" aria-label="Filter regional views">
   {SPECIALTIES.filter(label=>label==='All'||modules.some(m=>m.specialty===label)).map(label=>
    <button type="button" key={label} aria-pressed={specialty===label} onClick={()=>setSpecialty(label)}>{label}</button>)}
  </div>
  {!filtered.length&&<p role="status">No regional views available for this model.</p>}
  {REGIONS_ORDER.map(region=>{
   const items=filtered.filter(m=>m.group===region);
   if(!items.length)return null;
   return <section className="module-region-group" key={region}>
    <div className="flex items-center gap-3 mb-2.5">
     <h3>{region.toLowerCase()}</h3>

     <span className="ledger-folio">{items.length}</span>
    </div>
    <div className="module-region-tray">
     {items.map(mod=><button type="button" key={mod.id}
      className={'module-card'+(activeModuleId===mod.id?' active':'')}
      aria-pressed={activeModuleId===mod.id}
      onClick={()=>onOpenModule(mod)}>
      <span className="module-thumb">
       {thumbs[mod.id]
        ?<img src={thumbs[mod.id]} alt="" loading="lazy"/>
        :<span className="module-thumb-fallback" aria-hidden="true">{fallbackIcon(mod)}<span>3D</span></span>}
       {mod.colorCoded&&<span className="module-badge">Color map</span>}
       {!!mod.clips?.length&&<span className="module-badge">Axial cut</span>}
      </span>
      <span className="module-card-meta">
       <strong>{mod.title}</strong>
       <span>{mod.subtitle}</span>
       <small>{mod.partIds.length} pieces</small>
      </span>
     </button>)}
    </div>
   </section>;
  })}
 </section>;
}
