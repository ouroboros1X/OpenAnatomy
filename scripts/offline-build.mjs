import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync, copyFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
export function publishOffline(out, publicDir, catalog, bundle, appVersion) {
 const read = path => readFileSync(join(out, path));
 const inventory = path => {
  const bytes = read(path);
  return {path, bytes: bytes.length, sha256: digest(bytes)};
 };
 const icons = ['atlas-192.png', 'atlas-512.png'];
 for (const icon of icons) copyFileSync(join(publicDir, icon), join(out, icon));
 const manifest = {
  id: '/', name: 'Human Atlas', short_name: 'Atlas', start_url: '/', scope: '/',
  display: 'standalone', theme_color: '#191c27', background_color: '#191c27',
  icons: icons.map((name, i) => ({src: '/' + name, sizes: i === 0 ? '192x192' : '512x512', type: 'image/png', purpose:'any maskable'}))
 };
 writeFileSync(join(out, 'manifest.webmanifest'), JSON.stringify(manifest));
 const attributionNotice = read('/ATTRIBUTION.md').toString('utf8');
 const geometry = new Map();
 const packages = [];
 const metadata = new Set(['/atlas-assets/catalog.json']);
 for (const model of catalog.models) {
  const atlas = JSON.parse(read(model.manifest));
  metadata.add(model.manifest);
  if (atlas.relationships) metadata.add(atlas.relationships);
  const chunks = atlas.chunks.map(chunk => {
   const path = chunk.gzip;
   if (!/^\/atlas-assets\/[0-9a-f]{64}\.bin\.gz$/.test(path)) throw Error('Unexpected geometry path.');
   if (!geometry.has(path)) geometry.set(path, inventory(path));
   return path;
  });
  const skeleton = new Set(model.id === 'male' ? atlas.parts.filter(part => part.system === 'skeletal').map(part => chunks[part.chunk]) : []);
  const add = (id, title, paths, dependencies) => {
   const files = [...new Set(paths)];
   if (!files.length) throw Error('Empty offline library package: ' + id);
   const revision = digest(JSON.stringify({files:files.map(path=>geometry.get(path)),
    dependencies:dependencies.map(id=>packages.find(entry=>entry.id===id)?.revision), version:model.version,
    attributionNotice, review:model.medicalReviewStatus})).slice(0,24);
   packages.push({id,title,version:model.version,revision,model:model.id,dependencies,files,
    source:model.source,license:model.license,review:model.medicalReviewStatus,limitations:model.limitations,
    bytes:files.reduce((total,path)=>total+geometry.get(path).bytes,0)});
  };
  if (model.id === 'male') add('male-skeleton','Adult male skeleton',skeleton,[]);
  add(model.id + '-reference', model.title, chunks.filter(path => !skeleton.has(path)), model.id === 'male' ? ['male-skeleton'] : []);
 }
 const plan = {schema:1,appVersion,attributionNotice,packages,files:Object.fromEntries(geometry)};
 writeFileSync(join(out, 'offline-packages.json'), JSON.stringify(plan));
 const shellPaths = ['/index.html','/offline-packages.json','/manifest.webmanifest','/favicon.svg','/atlas-skeleton.webp','/atlas-bust.webp',
  '/ATTRIBUTION.md','/THIRD_PARTY_LICENSES.md','/medical-modules.json',...icons.map(name=>'/' + name),...metadata,
  ...Object.keys(bundle).filter(name=>name.startsWith('assets/')).map(name=>'/' + name)];
 // Some Vite plugins emit workers outside Rollup's output bundle.
 const workerPaths = readdirSync(join(out, 'assets')).filter(name=>/^geometry\.worker-.*\.js$/.test(name)).map(name=>'/assets/'+name);
 const shell = [...new Set([...shellPaths,...workerPaths])].sort().map(inventory);
 const worker = readFileSync(new URL('../web/sw-runtime.js',import.meta.url),'utf8');
 const revision = digest(JSON.stringify(shell) + worker).slice(0,24);
 writeFileSync(join(out,'sw.js'), 'const RELEASE = ' + JSON.stringify({revision,shell,geometry:[...geometry.keys()]}) + ';\n' + worker);
}
