import {useEffect,useMemo,useState} from 'react';
import {Activity,Bone,Brain,HeartPulse,Sparkles} from 'lucide-react';
import type {Atlas} from './anatomy';
import {resolveClinicalModules,type ClinicalSpecialty,type ModuleRegion,type ResolvedClinicalModule} from './clinical-modules';
import {renderModuleThumbnails} from './thumbnail-renderer';

const REGIONS_ORDER:ModuleRegion[]=['HEAD','TRUNK','UPPER LIMBS','LOWER LIMBS'];
const SPECIALTIES:ClinicalSpecialty[]=['All','Neuro & Head','Cardiopulmonary','Spine & Ortho','Viscera & Vascular'];

function fallbackIcon(mod:ResolvedClinicalModule) {
 if(mod.specialty==='Neuro & Head')return <Brain size={34}/>;
 if(mod.specialty==='Cardiopulmonary')return <HeartPulse size={34}/>;
 if(mod.specialty==='Viscera & Vascular')return <Activity size={34}/>;
 return <Bone size={34}/>;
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
  <div className="module-browser-bar">
   <div>
    <span className="module-eyebrow"><Sparkles size={13}/> US Clinical &amp; Medical School Atlas</span>
    <h2>Regional 3D dissection &amp; consult views</h2>
   </div>
   <div className="module-specialty-pills" role="group" aria-label="Filter by hospital specialty">
    {SPECIALTIES.map(item=><button key={item} type="button" aria-pressed={specialty===item} onClick={()=>setSpecialty(item)}>{item}</button>)}
   </div>
  </div>
  {REGIONS_ORDER.map(region=>{
   const items=filtered.filter(m=>m.group===region);
   if(!items.length)return null;
   return <section className="module-region-group" key={region}>
    <h3>{region}</h3>
    <div className="module-region-tray">
     {items.map(mod=><button type="button" key={mod.id}
      className={'module-card'+(activeModuleId===mod.id?' active':'')}
      title={mod.clinicalUse}
      onClick={()=>onOpenModule(mod)}>
      <div className="module-thumb">
       {thumbs[mod.id]
        ?<img src={thumbs[mod.id]} alt={`${mod.title} ${mod.subtitle} 3D preview`} loading="lazy"/>
        :<div className="module-thumb-fallback" aria-hidden="true">{fallbackIcon(mod)}<span>3D</span></div>}
       {mod.colorCoded&&<span className="module-badge">Color map</span>}
       {mod.clips?.length&&<span className="module-badge">Axial cut</span>}
      </div>
      <div className="module-card-meta">
       <strong>{mod.title}</strong>
       <span>{mod.subtitle}</span>
       <small>{mod.taxonomy}</small>
      </div>
     </button>)}
    </div>
   </section>;
  })}
 </section>;
}
