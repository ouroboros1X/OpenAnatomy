import {useState} from 'react';
import {Download,RotateCcw,Upload} from 'lucide-react';
import {StudioDialog} from './studio-shell';
import {appearanceNumbers,backgrounds,defaults,extraThemes,importTheme,layouts,lighting,saveCustomLayout,themeExport,themes,toolIds,type InterfaceSettings,type ToolId} from './interface-settings';
import {downloadLocal} from './workspace-panel';

export const toolLabels:Record<ToolId,string> = {dissect:'Dissection',section:'Cross-section',measure:'Measure',annotate:'Annotate',compare:'Compare',undo:'Undo dissection',redo:'Redo dissection'};
const sections=['Appearance','Graphics','Controls','Anatomy','Workspace','Storage','Accessibility','About'] as const;
type Section=typeof sections[number];
const numbers={radius:'Corner radius',text:'Interface text size',density:'Interface density',glass:'Surface opacity',blur:'Backdrop blur',shadow:'Shadow intensity',motion:'Interface animation',width:'Navigation panel width',rightWidth:'Information panel width'} as const;

export function InterfacePanel({settings,update,layout,onClose,openTools,openAbout,openOffline}:{settings:InterfaceSettings;update:(patch:Partial<InterfaceSettings>)=>void;layout:(id:InterfaceSettings['layout'])=>void;onClose:()=>void;openTools:()=>void;openAbout:()=>void;openOffline:()=>void}) {
 const [section,setSection]=useState<Section>('Appearance'),[message,setMessage]=useState('');
 function range(key:keyof typeof numbers,unit='') {
  const [min,max]=appearanceNumbers[key];
  return <div className="setting-range"><label><span>{numbers[key]}</span><input type="range" min={min} max={max} value={settings[key]} onChange={e=>update({[key]:e.target.valueAsNumber})}/><output>{settings[key]}{unit}</output></label>
   <button type="button" title={'Reset '+numbers[key].toLowerCase()} aria-label={'Reset '+numbers[key].toLowerCase()} onClick={()=>update({[key]:defaults[key]})}><RotateCcw size={15}/></button></div>;
 }
 const select=<K extends keyof InterfaceSettings>(key:K,label:string,values:readonly string[])=><label className="setting-select">
  <span>{label}</span><select value={String(settings[key])} onChange={e=>update({[key]:e.target.value})}>{values.map(value=><option key={value}>{value}</option>)}</select>
 </label>;
 const toggle=(key:'left'|'right'|'dock'|'vertical'|'shortcuts'|'browserTools',label:string)=><label className="setting-toggle"><input type="checkbox" checked={settings[key]} onChange={e=>update({[key]:e.target.checked})}/>{label}</label>;
 return <StudioDialog label="Settings" className="atlas-settings" onClose={onClose}>
  <div className="settings-layout">
   <nav aria-label="Settings sections">{sections.map(item=><button key={item} type="button" aria-current={section===item?'page':undefined} onClick={()=>{setSection(item);setMessage('');}}>{item}</button>)}</nav>
   <section className="settings-body" aria-label={section}>
    <h3>{section}</h3>
    {section==='Appearance'&&<>
     {select('theme','Theme',[...Object.keys(themes),...extraThemes])}
     <div className="theme-sample"><i/><div><strong>{settings.theme==='Custom'?settings.name:settings.theme}</strong><small>Surface and text preview</small></div><span>Accent</span></div>
     {range('radius',' px')}{range('density','%')}{range('shadow','%')}
     <details><summary>Custom theme editor</summary>
      <label className="setting-select"><span>Theme name</span><input type="text" maxLength={48} value={settings.name} onChange={e=>update({name:e.target.value})}/></label>
      {([['accent','Primary accent'],['secondary','Secondary accent'],['background','App background'],['surface','Panel surface']] as const).map(([key,label])=><div className="setting-range" key={key}>
       <label className="setting-select"><span>{label}</span><input type="color" value={settings[key]} onChange={e=>update({theme:'Custom',[key]:e.target.value})}/></label>
       <button type="button" aria-label={'Reset '+label.toLowerCase()} onClick={()=>update({[key]:defaults[key]})}><RotateCcw size={15}/></button>
      </div>)}
      <div className="settings-actions">
       <button type="button" onClick={()=>{update({theme:'Custom',name:settings.name.trim()||defaults.name});setMessage('Custom theme applied and saved on this device.');}}>Save custom theme</button>
       <button type="button" onClick={()=>{update(themeExport(defaults).theme);setMessage('Theme reset.');}}>Reset theme</button>
      </div>
     </details>
    </>}
    {section==='Graphics'&&<>
     {select('stage','Viewport background',Object.keys(backgrounds))}
     {select('light','Viewport lighting',Object.keys(lighting))}
     {select('effects','Interface effects',['Automatic','Performance','Balanced','Premium'])}
     {range('glass','%')}{range('blur',' px')}
     <p>Lighting changes presentation. Anatomical system colors and geometry stay sourced from the model.</p>
     <button type="button" onClick={openTools}>Open renderer controls</button>
    </>}
    {section==='Controls'&&<>
     <p>Drag to orbit. Right-drag to pan. Scroll or pinch to zoom. Shift-click a structure to add it to the selection.</p>
     <dl className="settings-keys"><dt>Command palette</dt><dd>Ctrl/⌘ + K</dd><dt>Find anatomy</dt><dd>/</dd><dt>Anatomical navigation</dt><dd>N</dd><dt>Preview isolation</dt><dd>Hold I</dd><dt>Cancel current task</dt><dd>Esc</dd></dl>
     {toggle('shortcuts','Enable single-key shortcuts')}
     {toggle('browserTools','Allow browser assistants to search and select structures')}{toggle('dock','Show tool dock')}{select('dockPosition','Dock position',['bottom','left','right'])}{toggle('vertical','Vertical tools')}
     <fieldset><legend>Visible dock tools</legend>{toolIds.map(tool=><label key={tool} className="setting-toggle"><input type="checkbox" checked={settings.tools.includes(tool)} onChange={e=>update({tools:e.target.checked?[...settings.tools,tool]:settings.tools.filter(id=>id!==tool)})}/>{toolLabels[tool]}</label>)}</fieldset>
     <button type="button" onClick={()=>update({dock:defaults.dock,dockPosition:defaults.dockPosition,vertical:defaults.vertical,tools:defaults.tools})}>Reset dock</button>
    </>}
    {section==='Anatomy'&&<><p>BodyParts3D and the Human Reference Atlas provide differing anatomical coverage. Explore model credits and review status before using an asset in teaching.</p><button type="button" onClick={openAbout}>Open current model credits</button></>}
    {section==='Workspace'&&<>
     <label className="setting-select"><span>Workspace layout</span><select value={settings.layout} onChange={e=>layout(e.target.value as InterfaceSettings['layout'])}>{layouts.map(name=><option key={name}>{name}</option>)}</select></label>
     {toggle('left','Systems panel')}{toggle('right','Information panel')}{range('width',' px')}{range('rightWidth',' px')}
     <div className="settings-actions">
      <button type="button" onClick={()=>{try{saveCustomLayout(settings);update({layout:'Custom'});setMessage('Custom workspace layout saved.');}catch{setMessage('Browser storage is unavailable.');}}}>Save custom workspace</button>
      <button type="button" onClick={()=>layout('Standard')}>Reset workspace layout</button>
     </div>
    </>}
    {section==='Storage'&&<><button type="button" data-dialog-focus onClick={openOffline}>Offline library and storage</button>
     <p>Theme preferences, bookmarks and saved workspaces are stored in this browser. Workspace scene files can be exported from the viewer.</p>
     <div className="settings-actions">
      <button type="button" onClick={()=>downloadLocal(new Blob([JSON.stringify(themeExport(settings),null,2)],{type:'application/json'}),'human-atlas-theme.json')}><Download size={15}/> Export theme</button>
      <label className="settings-file"><Upload size={15}/> Import theme<input aria-label="Import theme JSON" type="file" accept=".json,application/json" onChange={async e=>{
       const input=e.target,file=input.files?.[0];
       input.value='';
       if(!file)return;
       try{update(await importTheme(file));setMessage('Theme imported.');}
       catch(error){setMessage(error instanceof SyntaxError?'Invalid JSON theme file.':(error as Error).message);}
      }}/></label>
     </div>
    </>}
    {section==='Accessibility'&&<>
     {range('text','%')}{range('motion','%')}
     <p>The interface respects the system reduced-motion setting. The High Contrast theme uses opaque panels and stronger focus outlines.</p>
     <button type="button" onClick={()=>update({theme:'High Contrast'})}>Use High Contrast theme</button>
    </>}
    {section==='About'&&<><p>Human Atlas is a free, local-first 3D anatomy workspace for education. Medical review is pending.</p><button type="button" onClick={openAbout}>Source and attribution</button></>}
    {message&&<p className="setting-message" role="status">{message}</p>}
   </section>
  </div>
 </StudioDialog>;
}
