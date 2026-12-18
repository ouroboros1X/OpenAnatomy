import {createHash,createPrivateKey,createPublicKey,sign,verify} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

export async function verifyArtifactManifest(manifestBytes,directory){
 const manifest=JSON.parse(manifestBytes);
 if(manifest.schema!==1||!Array.isArray(manifest.artifacts)||!manifest.artifacts.length||manifest.artifacts.length>20)throw Error('Invalid release manifest.');
 const seen=new Set();
 for(const file of manifest.artifacts) {
  if(typeof file.filename!=='string'||!/^human-atlas[-_][a-z0-9._-]+$/.test(file.filename)||seen.has(file.filename)||
   !Number.isSafeInteger(file.bytes)||file.bytes<1||file.bytes>200_000_000||
   typeof file.sha256!=='string'||!/^[a-f0-9]{64}$/.test(file.sha256))throw Error('Invalid artifact record.');
  seen.add(file.filename);
  const local=await readFile(join(directory,file.filename));
  if(local.length!==file.bytes||createHash('sha256').update(local).digest('hex')!==file.sha256)throw Error('Artifact failed verification: '+file.filename);
 }
 return manifest;
}
export function signManifest(data,privateKey){
 const key=createPrivateKey(privateKey);
 if(key.asymmetricKeyType!=='ed25519')throw Error('Use an Ed25519 signing key.');
 return sign(null,data,key);
}
export function verifyManifestSignature(data,signature,publicKey){
 const key=createPublicKey(publicKey);
 if(key.asymmetricKeyType!=='ed25519'||signature.length!==64||!verify(null,data,key,signature))throw Error('Release manifest signature did not match the trusted key.');
}
