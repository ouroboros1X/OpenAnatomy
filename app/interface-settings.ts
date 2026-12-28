export const themes = {
 'Paper & Brass': ['#ebe4d5','#f9f5ec','#efe9dc','#191612','#645b4e','#8a5e1b','#255b52','#d5cbb7'],
 'Warm Obsidian': ['#11100e','#181613','#221f1a','#f3ede2','#9e9586','#cfa050','#5ca396','#353027'],
 'Obsidian': ['#11100e','#181613','#221f1a','#f3ede2','#9e9586','#cfa050','#5ca396','#353027'],
 'OLED Black': ['#000000','#0b0b0f','#16161d','#f7f8ff','#bfc2d2','#d4a857','#6fb8aa','#32333d'],
 'Arctic Light': ['#e6ecf4','#f8fafd','#edf2f8','#0f172a','#475569','#0f766e','#0284c7','#cbd5e1'],
 'Ocean Glass': ['#0c1c26','#112b39','#1b3b4b','#e9f9fc','#a8c8d2','#91dbe6','#bbccff','#355563'],
 'Clinical White': ['#f2f6f7','#ffffff','#edf4f5','#132e3b','#49616e','#086962','#206278','#d5e1e4'],
 'Midnight Blue': ['#0a1125','#121c35','#1b2a48','#ecf1ff','#acbce0','#9ebdff','#8fe0c3','#334665'],
 'Rose Quartz': ['#281a25','#33232f','#493447','#fff2fb','#dfbbd4','#ffb5dd','#d5c0ff','#65485e'],
 'Sepia Study': ['#e9dfcc','#fff6e6','#eddfc8','#311f17','#675348','#753e31','#40634b','#c9b59e'],
 'High Contrast': ['#000000','#050505','#1a1a1a','#ffffff','#e3e3e3','#ffed81','#a8f9ff','#b4b4b4'],
} as const;
export type Theme = keyof typeof themes | 'System' | 'Custom';
export const backgrounds = {
 Adaptive:'#ebe4d5', Parchment:'#ebe4d5', Ivory:'#e6ddd0', Neutral:'#e2e5e9', White:'#f6f3ec', 'PACS Dark':'#11100e', Graphite:'#25221e', Indigo:'#232738',
} as const;
export const lighting = {Surgical:[.74,2.75,2.25], Studio:[1.05,2.3,1.8], Clinical:[1.55,1.9,.95], Soft:[1.4,1.25,1.05]} as const;
export const toolIds = ['dissect','section','measure','annotate','compare','undo','redo'] as const;
export type ToolId = typeof toolIds[number];
export const toolLabels:Record<ToolId,string> = {dissect:'Dissection',section:'Cross-section',measure:'Measure',annotate:'Annotate',compare:'Compare',undo:'Undo dissection',redo:'Redo dissection'};
export const layouts = ['Standard','Professional','Dissection','Study','Presentation','Comparison','Minimal','Touch','Custom'] as const;
export interface InterfaceSettings {
 theme:Theme; name:string; accent:string; secondary:string; surface:string; background:string;
 radius:number; text:number; density:number; glass:number; blur:number; shadow:number; motion:number; width:number; rightWidth:number;
 effects:'Automatic'|'Performance'|'Balanced'|'Premium'; stage:keyof typeof backgrounds; light:keyof typeof lighting;
 shortcuts:boolean; browserTools:boolean; left:boolean; right:boolean; dock:boolean; dockPosition:'bottom'|'left'|'right'; vertical:boolean;
 tools:ToolId[]; layout:typeof layouts[number];
}
export const defaults:InterfaceSettings = {
 theme:'Clinical White',name:'Clinical White',accent:'#086962',secondary:'#206278',surface:'#ffffff',background:'#f2f6f7',
 radius:10,text:100,density:100,glass:96,blur:8,shadow:16,motion:100,width:264,rightWidth:336,
 effects:'Balanced',stage:'Adaptive',light:'Studio',shortcuts:true,browserTools:false,left:true,right:true,dock:true,dockPosition:'bottom',
 vertical:false,tools:['dissect','section','measure','annotate','compare','undo','redo'],layout:'Standard',
};
export const extraThemes = ['System','Custom'] as const;
const interfacesKey = 'human-atlas-interface-v1';
const customLayoutKey = 'human-atlas-layout-v1';
export const appearanceNumbers = {radius:[0,20],text:[85,135],density:[85,120],glass:[75,100],blur:[0,20],shadow:[0,65],motion:[0,100],width:[208,330],rightWidth:[205,400]} as const;
const hex = /^#[\da-f]{6}$/i;
export function normalizeInterface(value:unknown):InterfaceSettings {
 const data = value && typeof value==='object' && !Array.isArray(value) ? value as Record<string,unknown> : {};
 const next = {...defaults};
 for(const key of ['accent','secondary','surface','background'] as const) {
  if(typeof data[key]==='string' && hex.test(data[key])) next[key]=data[key];
 }
 for(const key of Object.keys(appearanceNumbers) as (keyof typeof appearanceNumbers)[]) {
  const value=data[key];
  const [min,max]=appearanceNumbers[key];
  if(typeof value==='number' && Number.isFinite(value)) next[key]=Math.round(Math.max(min,Math.min(max,value)));
 }
 for(const key of ['left','right','dock','vertical','shortcuts','browserTools'] as const) {
  if(typeof data[key]==='boolean') next[key]=data[key];
 }
 if(typeof data.name==='string') next.name=data.name.trim().slice(0,48)||defaults.name;
 if(typeof data.theme==='string' && (Object.hasOwn(themes,data.theme)||extraThemes.some(theme=>theme===data.theme))) next.theme=data.theme as Theme;
 if(typeof data.stage==='string' && Object.hasOwn(backgrounds,data.stage)) next.stage=data.stage as InterfaceSettings['stage'];
 if(typeof data.light==='string' && Object.hasOwn(lighting,data.light)) next.light=data.light as InterfaceSettings['light'];
 if(data.effects==='Performance'||data.effects==='Balanced'||data.effects==='Premium') next.effects=data.effects;
 if(data.dockPosition==='left'||data.dockPosition==='right') next.dockPosition=data.dockPosition;
 if(layouts.some(layout=>layout===data.layout)) next.layout=data.layout as InterfaceSettings['layout'];
 if(Array.isArray(data.tools)) next.tools=toolIds.filter(tool=>(data.tools as unknown[]).includes(tool));
 return next;
}
function read(key:string) {
 try{
  const data=localStorage.getItem(key);
  return data && data.length<=16_384 ? normalizeInterface(JSON.parse(data)) : null;
 }catch{return null;}
}
export function loadInterface() {
 const saved=read(interfacesKey);
 if(!saved)return defaults;
 // Upgrade the previous standard dimensions without changing custom layouts.
 if(saved.layout==='Standard'&&saved.rightWidth===264&&saved.width===252){
  if(saved.theme==='Paper & Brass'&&saved.name==='Paper & Brass'&&saved.radius===6){
   return {...saved,theme:defaults.theme,name:defaults.name,radius:defaults.radius,rightWidth:defaults.rightWidth};
  }
  return {...saved,rightWidth:defaults.rightWidth};
 }
 return saved;
}
export function saveInterface(settings:InterfaceSettings) {
 try{localStorage.setItem(interfacesKey,JSON.stringify(settings));}catch{/* preferences are still usable in memory */}
}
export function saveCustomLayout(settings:InterfaceSettings) {
 localStorage.setItem(customLayoutKey,JSON.stringify(settings));
}
export function selectLayout(name:InterfaceSettings['layout'],settings:InterfaceSettings):InterfaceSettings {
 const layout = name==='Custom' ? read(customLayoutKey) : null;
 if(layout) {
  const {left,right,dock,dockPosition,vertical,tools,density,width,rightWidth}=layout;
  return {...settings,layout:name,left,right,dock,dockPosition,vertical,tools,density,width,rightWidth};
 }
 const {left,right,dock,dockPosition,vertical,tools,density,width,rightWidth}=defaults;
 const next={...settings,layout:name,left,right,dock,dockPosition,vertical,tools,density,width,rightWidth};
 switch(name) {
  case 'Professional': return {...next,density:87,vertical:true,dockPosition:'left'};
  case 'Dissection': return {...next,tools:['dissect','section','undo','redo']};
  case 'Study': return {...next,tools:['measure','annotate']};
  case 'Presentation':
  case 'Minimal': return {...next,left:false,right:false,dock:false};
  case 'Comparison': return {...next,left:false,tools:['compare']};
  case 'Touch': return {...next,left:false,right:false,density:118,tools:['dissect','section','measure']};
  default:return next;
 }
}
export function themeExport(settings:InterfaceSettings) {
 const {theme,name,accent,secondary,surface,background,radius,text,density,glass,blur,shadow,motion,stage,light}=settings;
 return {schema:1,theme:{theme,name,accent,secondary,surface,background,radius,text,density,glass,blur,shadow,motion,stage,light}};
}
export async function importTheme(file:File) {
 if(file.size>16_384) throw new Error('Choose a theme JSON file smaller than 16 KB.');
 const value=JSON.parse(await file.text());
 if(value?.schema!==1||!value.theme||typeof value.theme!=='object'||Array.isArray(value.theme)) throw new Error('This file is not a Human Atlas theme.');
 return themeExport(normalizeInterface(value.theme)).theme;
}
function luminance(color:string) {
 const channels=color.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);
 return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
}
export function contrast(a:string,b:string) {
 const [low,high]=[luminance(a),luminance(b)].sort((x,y)=>x-y);
 return (high+.05)/(low+.05);
}
function ink(color:string) {return contrast('#ffffff',color)>=4.5?'#ffffff':'#000000';}
export function resolveStage(settings:InterfaceSettings,dark:boolean) {
 if(settings.stage!=='Adaptive')return backgrounds[settings.stage];
 const name=settings.theme==='System'?(dark?'Warm Obsidian':'Paper & Brass'):settings.theme;
 return name==='Custom'?settings.background:themes[name][0];
}
export function applyInterface(settings:InterfaceSettings,dark:boolean,reduced:boolean) {
 const name=settings.theme==='System'?(dark?'Warm Obsidian':'Paper & Brass'):settings.theme;
 const [background,surface,raised,text,muted,accent,secondary,border]=name==='Custom'?
  [settings.background,settings.surface,settings.surface,ink(settings.surface),ink(settings.surface),settings.accent,settings.secondary,ink(settings.surface)] : themes[name];
 const low=settings.effects==='Performance'||name==='High Contrast';
 const blur=low?0:settings.effects==='Premium'?settings.blur:Math.min(settings.blur,8);
 const root=document.documentElement;
 const variables={
  bg:background,surface,raised,text,muted,accent,secondary,border,
  stage:resolveStage(settings,dark),
  'accent-ink':ink(accent),'bg-ink':ink(background),'raised-ink':ink(raised),
  'link':contrast(accent,surface)>=4.5?accent:text,
  'focus':contrast(secondary,surface)>=3?secondary:text,
  radius:settings.radius+'px',font:settings.text+'%',density:String(settings.density/100),blur:blur+'px',
  opacity:(low?100:settings.glass)+'%',shadow:String((low?0:settings.shadow)/100),
  duration:(reduced?0:settings.motion*1.7)+'ms','rail-width':settings.width+'px','right-width':settings.rightWidth+'px',
 };
 Object.entries(variables).forEach(([key,value])=>root.style.setProperty('--ha-'+key,value));
 root.style.colorScheme=ink(surface)==='#ffffff'?'dark':'light';
 root.dataset.atlasTheme=name;
}
