import {copyFileSync,mkdirSync,readFileSync} from 'node:fs';
import {basename,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/postcss';
import {publishOffline} from './scripts/offline-build.mjs';

const path=(relative:string)=>fileURLToPath(new URL(relative,import.meta.url));
const publicDir=path('./public');
const outDir=path('./dist');

export default defineConfig({
 root:path('./web'),publicDir,
 plugins:[react(),{
  name:'serve-medical-catalogue',
  configureServer(server){
   server.middlewares.use('/medical-modules.json',(_request,response)=>{
    response.setHeader('Content-Type','application/json; charset=utf-8');
    response.end(readFileSync(path('./data/medical-modules.json')));
   });
  },
 },{
  name:'publish-atlas-catalogue',
  apply:'build',
  writeBundle(_options,bundle){
   const generated=join(publicDir,'atlas-assets');
   const target=join(outDir,'atlas-assets');
   const catalog=JSON.parse(readFileSync(join(generated,'catalog.json'),'utf8'));
   mkdirSync(target,{recursive:true});
   for(const file of ['ATTRIBUTION.md','favicon.svg','atlas-skeleton.webp','atlas-bust.webp']){
    copyFileSync(join(publicDir,file),join(outDir,file));
   }
   copyFileSync(path('./data/medical-modules.json'),join(outDir,'medical-modules.json'));
   for(const model of catalog.models){
    const manifestName=basename(model.manifest);
    const manifest=JSON.parse(readFileSync(join(generated,manifestName),'utf8'));
    for(const asset of [manifestName,...(manifest.relationships?[basename(manifest.relationships)]:[]),...manifest.chunks.flatMap((chunk:{url:string;gzip:string})=>
     [basename(chunk.url),basename(chunk.gzip)])]){
     copyFileSync(join(generated,asset),join(target,asset));
    }
   }
   copyFileSync(join(generated,'catalog.json'),join(target,'catalog.json'));
   publishOffline(outDir,publicDir,catalog,bundle,JSON.parse(readFileSync(path('./package.json'),'utf8')).version);
  },
 }],
 resolve:{alias:{'@':path('./')}},
 css:{postcss:{plugins:[tailwindcss()]}},
 server:{watch:{usePolling:true}},
 build:{outDir,emptyOutDir:true,copyPublicDir:false,license:{fileName:'THIRD_PARTY_LICENSES.md'}},
});
