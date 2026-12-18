import {educationStorageKey, validateStudyState} from './education.ts';
import {normalizeInterface} from './interface-settings.ts';
import {readCamera, validateWorkspace, WORKSPACE_STORAGE} from './workspace-data.ts';

export const MAX_BACKUP_BYTES = 16_000_000;
type Sections = Record<string,unknown>;
type Backup = {schema:1;kind:'human-atlas-personal'; records:Sections};
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8',{fatal:true});
const cryptoIterations = 600_000;
const isRecord = (input:unknown): input is Sections => !!input && typeof input==='object' && !Array.isArray(input);
const keyset = [
 educationStorageKey,WORKSPACE_STORAGE,'human-atlas-bookmarks-v1','human-atlas-recent-v1',
 'human-atlas-interface-v1','human-atlas-layout-v1',...['male','female'].flatMap(id=>[
  'human-atlas:'+id+':camera','human-atlas:'+id+':dissection'])
];
const invalid = () => {throw Error('The backup contains invalid personal data.');};
function normalizeRecord(key:string,value:unknown) {
 if (key===educationStorageKey) return validateStudyState(value);
 if (key===WORKSPACE_STORAGE) {
  if (!Array.isArray(value) || value.length > 24) return invalid();
  return value.map(row=>{
   if (!isRecord(row) || !['session','preset'].includes(String(row.kind))) return invalid();
   return {kind:row.kind,workspace:validateWorkspace(row.workspace)};
  });
 }
 if (key.endsWith(':camera')) return readCamera(value);
 if (key.endsWith(':dissection')) {
  if (!Array.isArray(value) || value.length>8192 || !value.every(id=>typeof id==='string' && id.length<=180)) return invalid();
  return [...new Set(value)];
 }
 if (key==='human-atlas-interface-v1' || key==='human-atlas-layout-v1') {
  if(!isRecord(value))return invalid();
  return normalizeInterface(value);
 }
 if (!Array.isArray(value) || value.length>40) return invalid();
 return value.map(row => {
  if (!isRecord(row)) return invalid();
  const {id,name,model}=row;
  if (![id,name,model].every(part=>typeof part==='string' && part.length<=180)) return invalid();
  return {id,name,model};
 });
}
export function validatePersonalBackup(input:unknown):Backup {
 if (!isRecord(input) || input.schema!==1 || input.kind!=='human-atlas-personal' || !isRecord(input.records)) return invalid();
 const records:Sections = {};
 for (const [key,value] of Object.entries(input.records)) {
  if (!keyset.includes(key)) return invalid();
  const normalized = normalizeRecord(key,value);
  const limit = key===WORKSPACE_STORAGE || key===educationStorageKey ? 2_000_000 : 1_000_000;
  if (encoder.encode(JSON.stringify(normalized)).byteLength>limit) return invalid();
  records[key]=normalized;
 }
 return {schema:1,kind:'human-atlas-personal',records};
}
export function readPersonalBackup(storage:Storage=localStorage):Backup {
 const records:Sections={};
 for (const key of keyset) {
  const value=storage.getItem(key);
  if (value!==null) records[key]=JSON.parse(value);
 }
 return validatePersonalBackup({schema:1,kind:'human-atlas-personal',records});
}
export function restorePersonalBackup(backup:unknown, keys:string[], storage:Storage=localStorage) {
 const {records}=validatePersonalBackup(backup);
 const selected=[...new Set(keys)].filter(key=>Object.hasOwn(records,key));
 const previous=selected.map(key=>[key,storage.getItem(key)] as const);
 const applied:string[]=[];
 try {
  for (const key of selected) {
   storage.setItem(key,JSON.stringify(records[key]));
   applied.push(key);
  }
 } catch {
  try {
   for (const key of applied.reverse()) {
    const value=previous.find(row=>row[0]===key)?.[1];
    if (value==null) storage.removeItem(key);
    else storage.setItem(key,value);
   }
  } catch { throw Error('Storage rejected the restore and rollback. Keep both backup files and reopen the app.'); }
  throw Error('Storage rejected the restore. Your previous data was restored.');
 }
}
function bytesToBase64(bytes:Uint8Array) {
 let text='';
 for(let start=0;start<bytes.length;start+=8192)text+=String.fromCharCode(...bytes.subarray(start,start+8192));
 return btoa(text);
}
const fromBase64 = (value:unknown) => {
 if (typeof value!=='string') throw Error('Invalid encrypted backup.');
 return Uint8Array.from(atob(value),character=>character.charCodeAt(0));
};
async function backupKey(password:string,salt:Uint8Array<ArrayBuffer>) {
 const key=await crypto.subtle.importKey('raw',encoder.encode(password),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:cryptoIterations,hash:'SHA-256'},key,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function encodePersonalBackup(backup:unknown,password='') {
 const data=validatePersonalBackup(backup);
 const plaintext=encoder.encode(JSON.stringify(data));
 if (!password) {
  const hash=await crypto.subtle.digest('SHA-256',plaintext);
  return new Blob([JSON.stringify({...data,sha256:bytesToBase64(new Uint8Array(hash))})],{type:'application/json'});
 }
 if (password.length<12 || password.length>256) throw Error('Use a password of 12 to 256 characters.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const key=await backupKey(password,salt);
 const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,plaintext);
 return new Blob([JSON.stringify({schema:1,kind:'human-atlas-encrypted',salt:bytesToBase64(salt),iv:bytesToBase64(iv),
  algorithm:'PBKDF2-SHA256/AES-256-GCM',iterations:cryptoIterations,ciphertext:bytesToBase64(new Uint8Array(sealed))})],{type:'application/json'});
}
export async function decodePersonalBackup(file:Blob,password='') {
 if (file.size > MAX_BACKUP_BYTES) throw Error('The backup exceeds the 16 MB limit.');
 const raw:unknown=JSON.parse(await file.text());
 if (!isRecord(raw) || raw.kind!=='human-atlas-encrypted') {
  const data=validatePersonalBackup(raw);
  if (isRecord(raw) && raw.sha256!==undefined) {
   const payload=encoder.encode(JSON.stringify({schema:raw.schema,kind:raw.kind,records:raw.records}));
   const hash=await crypto.subtle.digest('SHA-256',payload);
   if (raw.sha256!==bytesToBase64(new Uint8Array(hash))) throw Error('The backup checksum did not match.');
  }
  return data;
 }
 try {
  if (raw.schema!==1 || raw.algorithm!=='PBKDF2-SHA256/AES-256-GCM' || raw.iterations!==cryptoIterations ||
   !password || password.length>256) throw Error();
  const salt=fromBase64(raw.salt),iv=fromBase64(raw.iv);
  if (salt.length!==16 || iv.length!==12) throw Error();
  const key=await backupKey(password,salt);
  const plaintext=await crypto.subtle.decrypt({name:'AES-GCM',iv},key,fromBase64(raw.ciphertext));
  return validatePersonalBackup(JSON.parse(decoder.decode(plaintext)));
 } catch { throw Error('Cannot decrypt this backup. Check the password and file.'); }
}
export function backupLabel(key:string) {
 if (key===educationStorageKey) return 'Study progress, notes and flashcards';
 if (key===WORKSPACE_STORAGE) return 'Saved workspaces, annotations and measurements';
 if (key.includes('bookmarks')) return 'Anatomy bookmarks';
 if (key.includes('recent')) return 'Recently viewed anatomy';
 if (key.includes('interface')) return 'Theme and preferences';
 if (key.includes('layout')) return 'Custom workspace layout';
 return (key.includes(':female:')?'Female':'Male') + (key.endsWith('camera')?' camera':' dissection');
}
