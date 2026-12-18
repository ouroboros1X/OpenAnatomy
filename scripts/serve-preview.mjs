import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const root=resolve(process.env.ATLAS_PREVIEW_DIR??'outputs/phase9');
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.webp':'image/webp',
 '.svg':'image/svg+xml','.gz':'application/gzip','.xz':'application/x-xz','.md':'text/markdown; charset=utf-8','.txt':'text/plain; charset=utf-8'};

function rules(text){
 return text.trim().split(/\n(?=\/)/).map(block=>{
  const [route,...entries]=block.split('\n');
  const pattern=route.split('*').map(part=>part.replace(/[|\\{}()[\]^$+?.]/g,'\\$&')).join('.*');
  return {path:new RegExp('^'+pattern+'$'),entries:entries.filter(line=>line.trim())};
 });
}
export async function startPreview(service,port){
 const base=resolve(root,service);
 const policy=rules(await readFile(service==='downloads'?'deploy/_headers.site':base+'/_headers','utf8'));
 const server=createServer(async (request,response)=>{
  if(request.headers.host!=='127.0.0.1:'+port){response.writeHead(400).end();return;}
  if(!['GET','HEAD'].includes(request.method)){response.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
  try {
   const route=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);
   if(route.split('/').some(part=>part.startsWith('.')||part==='_headers')||route.includes('\\')) {
    response.writeHead(404).end();return;
   }
   const path=resolve(base,'.'+(route.endsWith('/')?route+'index.html':route));
   if(!path.startsWith(base+'/')){response.writeHead(404).end();return;}
   for(const rule of policy.filter(rule=>rule.path.test(route))) {
    for(const item of rule.entries){
     const line=item.trim();
     if(line.startsWith('! '))response.removeHeader(line.slice(2));
     else {
      const separator=line.indexOf(':');
      response.setHeader(line.slice(0,separator),line.slice(separator+1).trim());
     }
    }
   }
   const info=await stat(path);
   if(!info.isFile()){response.writeHead(404).end();return;}
   response.setHeader('Content-Type',types[extname(path)]??'application/octet-stream');
   if(service==='downloads')response.setHeader('Content-Disposition','attachment');
   response.writeHead(200,{'Content-Length':info.size});
   if(request.method==='HEAD')response.end();
   else {
    const stream=createReadStream(path);
    stream.on('error',()=>response.destroy());
    response.on('close',()=>stream.destroy());
    stream.pipe(response);
   }
  } catch {response.writeHead(404).end();}
 });
 await new Promise((accept,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',accept);});
 return server;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
 for(const [service,port] of [['site',41991],['app',41992],['downloads',41993]]) {
  await startPreview(service,port);
  console.log(service,'http://127.0.0.1:'+port+'/');
 }
}
