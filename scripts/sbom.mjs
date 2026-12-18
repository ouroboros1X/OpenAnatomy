import {readFileSync} from 'node:fs';

// Usage: npm sbom --sbom-format=cyclonedx | node scripts/sbom.mjs [native-packages.tsv]
const sbom=JSON.parse(readFileSync(0,'utf8'));
const lock=JSON.parse(readFileSync(new URL('../package-lock.json',import.meta.url),'utf8'));
const scopes=new Map();
for(const [path,pkg] of Object.entries(lock.packages)) {
 if(!path||!pkg.version)continue;
 const name=path.split('node_modules/').at(-1);
 const key=name+'@'+pkg.version;
 if(!scopes.has(key)||!pkg.dev)scopes.set(key,pkg.dev?'build-or-development':'production-lockfile');
}
for(const entry of sbom.components) {
 const name=entry.group?entry.group+'/'+entry.name:entry.name;
 const classification=scopes.get(name+'@'+entry.version);
 if(classification)(entry.properties??=[]).push({name:'human-atlas:dependency-scope',value:classification});
}
if(process.argv[2]) {
 // Input is dpkg-query -W output containing package, version and architecture columns.
 const rows=readFileSync(process.argv[2],'utf8').trim().split('\n');
 const refs=[];
 for(const row of rows) {
  const [binary,version,arch]=row.split('\t');
  const name=binary.split(':')[0];
  const ref='pkg:deb/ubuntu/'+name+'@'+encodeURIComponent(version)+'?arch='+arch;
  sbom.components.push({type:'library',name,version,purl:ref,'bom-ref':ref,
   properties:[{name:'human-atlas:dependency-scope',value:'system-runtime-observed'}]});
  refs.push(ref);
 }
 const main=sbom.dependencies.find(entry=>entry.ref===sbom.metadata.component['bom-ref']);
 if(main)main.dependsOn=[...new Set([...main.dependsOn,...refs])];
}
console.log(JSON.stringify(sbom,null,2));
