import {createHash} from 'node:crypto';
import {cp,copyFile,mkdir,readFile,readdir,stat,writeFile} from 'node:fs/promises';
import {join,relative,resolve} from 'node:path';
import {pages} from '../site/pages.mjs';

const root=resolve(process.env.ATLAS_PREVIEW_DIR??'outputs/phase9');
if(!root.startsWith(resolve('outputs')+'/'))throw Error('Choose a separate preview directory under outputs/.');
const source=process.env.ATLAS_SOURCE_COMMIT;
if(!source||!(/^[0-9a-f]{40}$/).test(source))throw Error('Specify the exact source snapshot in ATLAS_SOURCE_COMMIT.');
const date=process.env.ATLAS_PREVIEW_DATE;
if(!date||!(/^\d{4}-\d{2}-\d{2}$/).test(date)||!Number.isFinite(Date.parse(date)))throw Error('Specify ATLAS_PREVIEW_DATE as YYYY-MM-DD.');
const cleanUrl=(value,fallback)=>{
 const url=new URL(value??fallback);
 if((url.protocol!=='https:'&&!(url.protocol==='http:'&&url.hostname==='127.0.0.1')) ||
  url.username||url.password||url.pathname!=='/'||url.search||url.hash)throw Error('Enter a bare HTTPS origin or loopback origin.');
 return url.origin;
};
const app=cleanUrl(process.env.ATLAS_APP_ORIGIN,'http://127.0.0.1:41992')+'/';
const download=cleanUrl(process.env.ATLAS_DOWNLOAD_ORIGIN,'http://127.0.0.1:41993')+'/';
const json=async path=>JSON.parse(await readFile(path,'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const metadata=await json('package.json');
const models=await json('dist/atlas-assets/catalog.json');
if(!models.models.some(model=>model.id==='male')||!models.models.some(model=>model.id==='female')) {
 throw Error('The preview requires both pinned reference models.');
}
const lessons=await json('dist/medical-modules.json');
const sourceNotice=await json('deploy/review-notices.json');
if(sourceNotice.schema!==1||!Array.isArray(sourceNotice.notices)||sourceNotice.notices.length>100 ||
 !/^\d{4}-\d{2}-\d{2}$/.test(sourceNotice.asOf) || sourceNotice.notices.some(entry=>
  !['correction','withdrawal'].includes(entry.status) || ![entry.title,entry.contentVersion,entry.message].every(value=>
   typeof value==='string'&&value.trim()&&value.length<=1000)))throw Error('Invalid review notice register.');

const assets=[
 {filename:'human-atlas_'+metadata.version+'_all.deb',name:'Debian package',format:'DEB'},
 {filename:'human-atlas-'+metadata.version+'-linux-portable.tar.xz',name:'Portable Linux archive',format:'TAR.XZ'}
];
const downloadsDirectory=join(root,'downloads');
const appDirectory=join(root,'app');
const siteDirectory=join(root,'site');
const checksums=(await readFile(join(downloadsDirectory,'SHA256SUMS'),'utf8')).trim().split('\n');
for(const entry of assets) {
 const bytes=await readFile(join(downloadsDirectory,entry.filename));
 const sha256=digest(bytes);
 if(!checksums.some(line=>line.startsWith(sha256+'  ')&&line.trimEnd().split('/').at(-1)===entry.filename)){
  throw Error('Checksum ledger does not match '+entry.filename);
 }
 Object.assign(entry,{bytes:bytes.length,sha256,platform:'Linux',architecture:'architecture-independent payload; tested on x86_64',
  signingStatus:'unsigned',systemRequirements:'Python 3, PyGObject, GTK 3 and WebKitGTK 4.1'});
}

await mkdir(appDirectory);
await mkdir(siteDirectory);
await cp('dist',appDirectory,{recursive:true});
await copyFile('deploy/_headers.app',join(appDirectory,'_headers'));
await writeFile(join(appDirectory,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(join(appDirectory,'404.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><title>Atlas file unavailable</title><h1>Atlas file unavailable</h1><p><a href="/">Return to the atlas</a></p></html>');
async function collect(dir) {
 const paths=[];
 for(const item of await readdir(dir,{withFileTypes:true})){
  const path=join(dir,item.name);
  if(item.isDirectory())paths.push(...await collect(path));
  else if(item.isFile())paths.push(path);
 }
 return paths;
}
const appFiles=[];
for(const path of (await collect(appDirectory)).sort()){
 const data=await readFile(path);
 appFiles.push({path:relative(appDirectory,path),bytes:data.length,sha256:digest(data)});
}
const release={
 schema:1,version:metadata.version,channel:'limited-preview',date,sourceCommit:source,
 publication:'local-review-only',signingStatus:'unsigned',artifacts:assets,
 app:{files:appFiles.length,bytes:appFiles.reduce((sum,file)=>sum+file.bytes,0),
  largestFileBytes:Math.max(...appFiles.map(file=>file.bytes)),
  inventorySha256:digest(JSON.stringify(appFiles))}
};
await writeFile(join(root,'APP_FILE_INVENTORY.json'),JSON.stringify(appFiles,null,2)+'\n');
await writeFile(join(root,'RELEASE_ARTIFACT_MANIFEST.json'),JSON.stringify(release,null,2)+'\n');
await copyFile(join(root,'RELEASE_ARTIFACT_MANIFEST.json'),join(downloadsDirectory,'RELEASE_ARTIFACT_MANIFEST.json'));
await copyFile(join(root,'APP_FILE_INVENTORY.json'),join(downloadsDirectory,'APP_FILE_INVENTORY.json'));
await copyFile('docs/SOFTWARE_BILL_OF_MATERIALS.json',join(downloadsDirectory,'SOFTWARE_BILL_OF_MATERIALS.json'));

const escape=value=>String(value??'').replace(/[&<>"']/g,character=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[character]);
const subtitle='A free, open-source workspace for exploring reference anatomy in 3D.';
const navLinks={'explore':'Explore','features':'Features','education':'Learn','downloads':'Downloads','documentation':'Docs'};
const route=slug=>slug?'/'+slug+'/':'/';
const layout=(slug,title,description,body)=>`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="description" content="${escape(description)}">
<meta property="og:title" content="${escape(title)} · Human Atlas"><meta property="og:description" content="${escape(description)}"><meta property="og:image" content="/media/viewer.png">
<title>${escape(title)} · Human Atlas</title><link rel="icon" href="/mark.svg"><link rel="stylesheet" href="/styles.css"></head>
<body><a class="skip" href="#content">Skip to content</a>
<header class="site-head"><div class="wrap header-inner"><a class="brand" href="/"><img src="/mark.svg" alt="" width="36" height="36">Human Atlas</a>
<nav aria-label="Main navigation" class="nav">${Object.entries(navLinks).map(([id,label])=>`<a href="${route(id)}"${id===slug?' aria-current="page"':''}>${label}</a>`).join('')}</nav>
<span class="status">Limited preview</span></div></header>
${body}
<footer class="footer"><div class="wrap"><p>Free, open-source anatomical education. Medical review pending.</p><nav class="footer-links" aria-label="Project pages">${Object.entries(pages).filter(([key])=>!Object.hasOwn(navLinks,key)).map(([id,[title]])=>`<a href="${route(id)}">${escape(title)}</a>`).join('')}</nav></div></footer>
</body></html>\n`;
const home=`<main id="content" class="wrap"><section class="hero">
<div><span class="status">An open anatomy workspace</span><h1>Study the human body in 3D.</h1><p>Explore source-labelled structures, peel back anatomical layers, and carry your atlas offline.</p>
<div class="actions"><a class="button primary" href="${app}">Open the atlas</a><a class="button" href="/downloads/">Linux downloads</a></div>
<p class="fine">Free and open source. Draft educational content.</p></div>
<figure class="preview"><img src="/media/viewer.png" alt="The Human Atlas workspace displays an adult skeleton beside anatomical system controls" width="1280" height="800" fetchpriority="high"><figcaption>Screenshot from the running atlas · BodyParts3D reference skeleton</figcaption></figure>
</section><section class="summary"><h2>Explore, study, revisit.</h2><div class="grid">
<article class="card"><h3><a href="/explore/">Reference anatomy</a></h3><p>Inspect both adult reference models, search by name, and choose which systems to show.</p></article>
<article class="card"><h3><a href="/education/">Learn at your pace</a></h3><p>Use draft physiology schematics and keep notes and flashcards in your local profile.</p></article>
<article class="card"><h3><a href="/documentation/">Work offline</a></h3><p>Download only the anatomy packs you need. Export a personal backup before moving devices.</p></article>
</div></section></main>`;
const coverage='<div class="grid">'+models.models.map(model=>`<article class="card"><h3>${escape(model.title)}</h3><p>${model.parts.toLocaleString('en')} modelled pieces · ${model.concepts.toLocaleString('en')} named concepts</p>
<p>${escape(model.limitations)}</p><details><summary>Coverage by source system</summary><dl>${Object.entries(model.coverage).map(([name,count])=>`<dt>${escape(name.replaceAll('-', ' '))}</dt><dd>${Number(count).toLocaleString('en')}</dd>`).join('')}</dl></details></article>`).join('')+'</div>';
const education='<div class="grid">'+lessons.modules.map(module=>`<article class="card"><h3>${escape(module.title)}</h3><p>Version ${escape(module.version)} · ${escape(module.review)}</p><p>${escape(module.explanation)}</p><p>${escape(module.limitations)}</p></article>`).join('')+'</div>';
const downloads='<div class="grid">'+assets.map(entry=>`<article class="card"><h3>${entry.name}</h3><p>${entry.platform} · ${entry.format} · version ${escape(metadata.version)}</p>
<p>${(entry.bytes/1e6).toFixed(2)} MB · unsigned · staged ${release.date}</p><p>${entry.architecture}</p><p>${entry.systemRequirements}</p><details><summary>SHA-256</summary><code>${entry.sha256}</code></details>
<a class="button primary" href="${download+entry.filename}">Download ${entry.format}</a></article>`).join('')+`</div><p><a href="${download}RELEASE_ARTIFACT_MANIFEST.json">Release manifest</a> · <a href="/release-notes/">Release notes and limitations</a></p>`;
const corrections=`<p>Notice snapshot as of ${sourceNotice.asOf}.</p>`+(sourceNotice.notices.length?sourceNotice.notices.map(entry=>
 `<article class="card"><h3>${escape(entry.status)} · ${escape(entry.title)}</h3><p>Content version ${escape(entry.contentVersion)}</p><p>${escape(entry.message)}</p></article>`).join(''):'<p>This preview contains no published correction or withdrawal notices.</p>');
await mkdir(join(siteDirectory,'media'),{recursive:true});
await mkdir(join(siteDirectory,'credits'),{recursive:true});
await copyFile('site/styles.css',join(siteDirectory,'styles.css'));
await copyFile('public/favicon.svg',join(siteDirectory,'mark.svg'));
await copyFile('docs/evidence/phase8/visual-after/desktop.png',join(siteDirectory,'media/viewer.png'));
await copyFile('public/ATTRIBUTION.md',join(siteDirectory,'credits/ATTRIBUTION.md'));
await copyFile('dist/THIRD_PARTY_LICENSES.md',join(siteDirectory,'credits/THIRD_PARTY_LICENSES.md'));
await copyFile('LICENSE',join(siteDirectory,'credits/LICENSE.txt'));
await copyFile('deploy/_headers.site',join(siteDirectory,'_headers'));
await writeFile(join(siteDirectory,'robots.txt'),'User-agent: *\nDisallow: /\n');
await writeFile(join(siteDirectory,'index.html'),layout('','Explore anatomy',subtitle,home));
for(const [slug,[title,description,body]] of Object.entries(pages)){
 await mkdir(join(siteDirectory,slug),{recursive:true});
 await writeFile(join(siteDirectory,slug,'index.html'),layout(slug,title,description,
  `<main class="wrap page" id="content"><h1>${escape(title)}</h1><p class="lede">${escape(description)}</p>${body({app,coverage,education,downloads,release,corrections})}</main>`));
}
await writeFile(join(siteDirectory,'404.html'),layout('','Page unavailable','Go back to the project site.',
 '<main class="wrap page" id="content"><h1>Page unavailable</h1><p><a href="/">Return to Human Atlas</a></p></main>'));
console.log(JSON.stringify({previewDirectory:root,application:app,downloads:download,release},null,2));
