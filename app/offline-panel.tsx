import {useEffect,useRef,useState} from 'react';
import {StudioDialog} from './studio-shell';
import {fetchJson} from './atlas-catalog';
import {downloadLocal} from './workspace-panel';
import {checkAtlasUpdate,installAtlasApp,offlinePlatformStatus} from './offline-platform';
import {clearUnusedAssets,exportPackage,importPackage,installPackage,offlineStatus,packageFiles,removePackage,validateOfflinePlan,verifyPackage,type OfflinePlan} from './offline-packages';
import {backupLabel,decodePersonalBackup,encodePersonalBackup,readPersonalBackup,restorePersonalBackup} from './personal-backup';

const mb = (bytes:number) => new Intl.NumberFormat(undefined,{maximumFractionDigits:2}).format(bytes/1_000_000) + ' MB';
const describe = (error:unknown) => error instanceof Error ? error.message : 'The storage operation failed.';
const progressLabel = (done:number,total:number) => mb(done) + ' of ' + mb(total) + ' verified or received';

export function OfflinePanel({close}:{close:()=>void}) {
 const [plan,setPlan]=useState<OfflinePlan>();
 const [status,setStatus]=useState({installed:new Set<string>(),bytes:0});
 const [platform,setPlatform]=useState(offlinePlatformStatus);
 const [storage,setStorage]=useState<StorageEstimate>();
 const [query,setQuery]=useState('');
 const [notice,setNotice]=useState('');
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const [paused,setPaused]=useState<string>();
 const [progress,setProgress]=useState<{done:number;total:number}>();
 const [pendingRemoval,setPendingRemoval]=useState<string>();
 const download=useRef<AbortController|null>(null);

 async function refresh(current?:OfflinePlan) {
  if (current && 'caches' in window) setStatus(await offlineStatus(current));
  const estimate=await navigator.storage?.estimate?.().catch(()=>undefined);
  setStorage(estimate);
 }
 useEffect(()=>{
  const abort=new AbortController();
  const update=()=>setPlatform(offlinePlatformStatus());
  window.addEventListener('atlas-offline-change',update);
  if (import.meta.env.PROD) {
   void fetchJson('/offline-packages.json',1_000_000,abort.signal).then(validateOfflinePlan)
    .then(current=>{if(abort.signal.aborted)return;setPlan(current);return refresh(current);})
    .catch(reason=>{if(!abort.signal.aborted)setError(describe(reason));});
  }
  return ()=>{
   abort.abort();
   download.current?.abort();
   window.removeEventListener('atlas-offline-change',update);
  };
 },[]);
 const run=async (action:()=>Promise<void>,success:string)=>{
  setBusy(true);setNotice('');setError('');
  try { await action();setNotice(success); } catch(reason) { setError(describe(reason)); }
  finally {
   try { await refresh(plan); } catch(reason) { setError(describe(reason)); }
   setBusy(false);
  }
 };
 const start=async(id?:string,file?:File)=>{
  if(!plan || busy || !platform.supported || !platform.controlled)return;
  const controller=new AbortController(), report=(done:number,total:number)=>setProgress({done,total});
  download.current=controller;
  setProgress(undefined);setPaused(undefined);
  await run(async()=>{
   try {
    if(file) await importPackage(plan,file,controller.signal,report);
    else if(id) await installPackage(plan,id,controller.signal,report);
   } catch(reason) {
    if(controller.signal.aborted && id) setPaused(id);
    if(controller.signal.aborted) throw Error('Download paused. Verified files are available to resume.');
    throw reason;
   }
  },'Anatomy package available offline.');
  download.current=null;
  setProgress(undefined);
 };
 const packageRows=plan?.packages.filter(entry=>[entry.title,entry.model,entry.source].some(label=>label.toLowerCase().includes(query.trim().toLowerCase())));
 const canManage=!platform.desktop && platform.controlled && platform.supported;
 return <StudioDialog label="Offline library and storage" className="offline-dialog" onClose={close}>
  <div className="offline-panel">
   <section aria-label="App availability">
    <h3>App availability</h3>
    <p>{platform.desktop?'Linux desktop app with bundled anatomy.':platform.controlled?(platform.standalone?'Installed web app. ':'')+'Offline app files ready.':'Offline app files are preparing or unavailable on this platform.'}</p>
    <p>Lessons, practice, notes, and flashcards come with the app. {platform.desktop?'Both anatomy models are included.':'Download anatomy below for offline 3D.'} External medical references need a connection.</p>
    {platform.failure&&<p role="alert">Offline setup failed. Reload while connected to try again.</p>}
    {!platform.desktop&&!platform.supported&&<p>This browser does not expose all required download features.</p>}
    <div className="offline-actions">
     {platform.canInstall&&<button type="button" onClick={()=>void installAtlasApp().catch(reason=>setError(describe(reason)))}>Install app</button>}
     {platform.controlled&&<button disabled={busy} type="button" onClick={()=>void run(checkAtlasUpdate,'Update check finished.')}>Check app updates</button>}
    </div>
    {!platform.desktop&&!platform.standalone&&!platform.canInstall&&<p>If your browser offers Install or Add to Home Screen, use that menu to open Human Atlas in its own window.</p>}
    {platform.waiting&&<p>An update is ready. Close all Human Atlas windows and reopen when you finish your work.</p>}
   </section>
   <section aria-label="Anatomy downloads">
    <h3>{platform.desktop?'Bundled anatomy':'Anatomy downloads'}</h3>
    <p>{platform.desktop?((plan?.packages.length??0)+' bundled anatomy packages'):(status.installed.size+' available offline · '+mb(status.bytes)+' stored')}{storage?.quota!==undefined&&storage.usage!==undefined?' · '+mb(Math.max(0,storage.quota-storage.usage))+' estimated origin quota remaining':''}</p>
    <label className="offline-field">Find a package<input value={query} onChange={event=>setQuery(event.target.value)} maxLength={120}/></label>
    {!plan&&<p>{import.meta.env.PROD?'Waiting for the library catalogue.':'Build and serve the production app to use offline downloads.'}</p>}
    {packageRows?.length===0&&<p>No packages match your search.</p>}
    {packageRows?.map(entry=>{
     const installed=status.installed.has(entry.id);
     const bytes=packageFiles(plan!,entry.id).reduce((total,file)=>total+file.bytes,0);
     const dependency=entry.dependencies.map(id=>plan!.packages.find(item=>item.id===id)?.title).join(', ');
     return <article className="offline-package" key={entry.id}>
      <h4>{entry.title}</h4>
      <p>{platform.desktop?'Bundled · available offline':installed?'Available offline':'Available to download'} · {mb(entry.bytes)}{entry.dependencies.length?' + prerequisites ('+mb(bytes)+' total)':''} · v{entry.version}</p>
      <p>{entry.source} · {entry.license} · {entry.review.replaceAll('-',' ')}</p>
      <p>{entry.limitations}</p>
      {dependency&&<p>Requires {dependency}. Prerequisites are included during download.</p>}
      {!platform.desktop&&<div className="offline-actions">
       <button type="button" disabled={busy||!canManage} onClick={()=>void start(entry.id)}>{paused===entry.id?'Resume':installed?'Repair':'Download'} {entry.title}</button>
       {installed&&<>
        <button type="button" disabled={busy} onClick={()=>void run(()=>verifyPackage(plan!,entry.id),'Verified '+entry.title+'.')}>Verify</button>
        <button type="button" disabled={busy} onClick={()=>void run(async()=>downloadLocal(await exportPackage(plan!,entry.id),entry.id+'.atlaspack'),'Anatomy package exported.')}>Export package</button>
        <button type="button" disabled={busy} onClick={()=>setPendingRemoval(entry.id)}>Remove</button>
       </>}
      </div>}
      {pendingRemoval===entry.id&&<div className="offline-actions">
       <span>Remove this offline package? Saved personal data stays on this device.</span>
       <button type="button" disabled={busy} onClick={()=>{setPendingRemoval(undefined);void run(()=>removePackage(plan!,entry.id),'Package removed.');}}>Confirm removal</button>
       <button type="button" onClick={()=>setPendingRemoval(undefined)}>Keep package</button>
      </div>}
     </article>;
    })}
    {progress&&<label className="offline-field">Package progress <progress max={progress.total} value={progress.done}/><span>{progressLabel(progress.done,progress.total)}</span></label>}
    {busy&&download.current&&<button type="button" onClick={()=>download.current?.abort()}>Pause download</button>}
    {paused&&!busy&&<p role="status">Download paused. Resume from the last verified file, or clear incomplete downloads below.</p>}
    {!platform.desktop&&<div className="offline-actions">
     <label className="offline-field">Import anatomy package<input type="file" accept=".atlaspack" disabled={busy||!canManage||!plan}
      onChange={event=>{const file=event.currentTarget.files?.[0];event.currentTarget.value='';if(file)void start(undefined,file);}}/></label>
     <button type="button" disabled={busy||!canManage} onClick={()=>{
      if(!window.confirm('Clear incomplete anatomy files? Installed packages and personal records will be kept.'))return;
      setPaused(undefined);void run(clearUnusedAssets,'Incomplete and unreferenced anatomy files cleared.');
     }}>Clear incomplete downloads</button>
    </div>}
    <div className="offline-actions">
     <button type="button" disabled={!navigator.storage?.persist||busy} onClick={()=>void run(async()=>{
      if(!await navigator.storage.persist())throw Error('Your browser did not grant persistent storage.');
     },'The browser granted persistent storage.')}>Request persistent storage</button>
     <a href="/ATTRIBUTION.md" target="_blank" rel="noreferrer">Asset credits and licenses</a>
     <a href="/THIRD_PARTY_LICENSES.md" target="_blank" rel="noreferrer">Software licenses</a>
    </div>
    <p>Browser storage can be cleared or evicted. Keep a backup for personal records you want to preserve.</p>
   </section>
   {notice&&<p role="status" className="offline-message">{notice}</p>}{error&&<p role="alert" className="offline-message">{error}</p>}
   <PersonalBackup/>
   <details>
    <summary>Diagnostics</summary>
    <p>Human Atlas {plan?.appVersion ?? 'development'} · {status.installed.size} installed packages · {mb(status.bytes)} cached geometry.</p>
    <button type="button" onClick={()=>{
     const report={schema:1,appVersion:plan?.appVersion??null,mode:platform.desktop?'linux-desktop':platform.standalone?'standalone':'window',
      serviceWorkerActive:platform.controlled,installedPackages:status.installed.size,geometryBytes:status.bytes,
      originUsage:storage?.usage??null,originQuota:storage?.quota??null,webglCanvas:!!document.querySelector('.scene canvas')};
     downloadLocal(new Blob([JSON.stringify(report,null,2)],{type:'application/json'}),'human-atlas-diagnostics.json');
    }}>Export diagnostics</button>
   </details>
  </div>
 </StudioDialog>;
}

function PersonalBackup() {
 const [password,setPassword]=useState('');
 const [encrypt,setEncrypt]=useState(false);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const [preview,setPreview]=useState<Awaited<ReturnType<typeof decodePersonalBackup>>>();
 const [selected,setSelected]=useState<string[]>([]);
 async function run(action:()=>Promise<void>) {
  setBusy(true);setMessage('');
  try { await action(); } catch(error) { setMessage(describe(error)); } finally { setBusy(false); }
 }
 return <section aria-label="Personal backup">
  <h3>Personal backup</h3>
  <p>A backup contains your saved notes, progress, workspaces, and preferences. Export anatomy packages separately. Close other atlas windows before restoring.</p>
  <label className="offline-field">Backup password <input type="password" autoComplete="off" maxLength={256} value={password} onChange={event=>setPassword(event.target.value)}/></label>
  <label><input type="checkbox" checked={encrypt} onChange={event=>setEncrypt(event.target.checked)}/> Encrypt new backups</label>
  {encrypt&&<p>Use at least 12 characters. Keep the password somewhere safe because it cannot be recovered.</p>}
  <div className="offline-actions">
   <button type="button" disabled={busy||(encrypt&&password.length<12)} onClick={()=>void run(async()=>{
    downloadLocal(await encodePersonalBackup(readPersonalBackup(), encrypt?password:''),'human-atlas-personal-backup.json');
    setMessage('Personal backup exported.');
   })}>Export personal backup</button>
   <label className="offline-field">Preview backup to restore<input disabled={busy} type="file" accept="application/json,.json" onChange={event=>{
    const file=event.currentTarget.files?.[0];event.currentTarget.value='';setPreview(undefined);
    if(file)void run(async()=>{const data=await decodePersonalBackup(file,password);setPreview(data);setSelected(Object.keys(data.records));});
   }}/></label>
  </div>
  {preview&&<fieldset>
   <legend>Choose data to replace on this device</legend>
   {Object.keys(preview.records).map(key=><label className="offline-choice" key={key}><input type="checkbox" checked={selected.includes(key)}
    onChange={event=>setSelected(current=>event.target.checked?[...current,key]:current.filter(item=>item!==key))}/>{backupLabel(key)}</label>)}
   <div className="offline-actions">
    <button type="button" disabled={busy||!selected.length} onClick={()=>void run(async()=>{
     restorePersonalBackup(preview,selected);
     location.reload();
    })}>Restore selected data and reload</button>
    <button type="button" onClick={()=>setPreview(undefined)}>Cancel restore</button>
   </div>
  </fieldset>}
  {message&&<p role="status" className="offline-message">{message}</p>}
 </section>;
}
