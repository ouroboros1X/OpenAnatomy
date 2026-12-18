import {readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {verifyArtifactManifest,verifyManifestSignature} from './release-integrity.mjs';

const [directory,publicKey,signature]=process.argv.slice(2);
if(!directory || !!publicKey!==!!signature)throw Error('Usage: node scripts/verify-preview.mjs DIRECTORY [TRUSTED_PUBLIC_KEY DETACHED_SIGNATURE]');
const root=resolve(directory);
const bytes=await readFile(join(root,'RELEASE_ARTIFACT_MANIFEST.json'));
if(publicKey)verifyManifestSignature(bytes,await readFile(signature),await readFile(publicKey));
const result=await verifyArtifactManifest(bytes,join(root,'downloads'));
console.log(JSON.stringify({sourceCommit:result.sourceCommit,channel:result.channel,checked:result.artifacts.length,
 signature:publicKey?'verified with operator-supplied key':'unsigned preview'}));
