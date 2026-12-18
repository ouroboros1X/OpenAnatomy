export interface ImageRequest {
 scale:number; transparent:boolean; labels:boolean; annotations:boolean; orientation:boolean;
 done:(blob:Blob|null)=>void;
}
export function imageFromViewport(source:HTMLCanvasElement, layer:HTMLElement, rulers:SVGSVGElement, scale:number, request:ImageRequest,
 attribution:string, strokes:{points:[number,number][];color:string}[]) {
 const output=document.createElement('canvas');output.width=source.width;output.height=source.height;
 const ctx=output.getContext('2d');
 if(!ctx){request.done(null);return;}
 ctx.drawImage(source,0,0);
 for(const item of layer.querySelectorAll<HTMLElement>('[data-overlay]')){
  const kind=item.dataset.overlay;
  if(kind==='label'&&!request.labels||kind==='note'&&!request.annotations||kind==='axis'&&!request.orientation)continue;
  const x=parseFloat(item.style.left)*scale+12*scale,y=parseFloat(item.style.top)*scale;
  ctx.font=(13*scale)+'px sans-serif';
  const label=(item.textContent??'').slice(0,150);
  ctx.fillStyle='#ffffff';
  ctx.fillRect(x-3*scale,y-16*scale,ctx.measureText(label).width+8*scale,20*scale);
  ctx.fillStyle=item.style.color||'#1f2937';
  ctx.fillText(label,x,y);
 }
 if(request.annotations){
  ctx.lineCap='round';
  ctx.strokeStyle='#164d64';ctx.lineWidth=2*scale;
  for(const line of rulers.querySelectorAll('line')){
   if(line.style.display==='none')continue;
   const coords=['x1','y1','x2','y2'].map(key=>Number(line.getAttribute(key))*scale);
   ctx.beginPath();ctx.moveTo(coords[0],coords[1]);ctx.lineTo(coords[2],coords[3]);ctx.stroke();
  }
  for(const stroke of strokes){
   ctx.beginPath();ctx.strokeStyle=stroke.color;ctx.lineWidth=2*scale;
   stroke.points.forEach(([x,y],i)=>{
    if(i)ctx.lineTo(x*output.width,y*output.height);else ctx.moveTo(x*output.width,y*output.height);
   });
   ctx.stroke();
  }
 }
 ctx.fillStyle='#ffffff';ctx.fillRect(0,output.height-28*scale,output.width,28*scale);
 ctx.font=(10*scale)+'px sans-serif';ctx.fillStyle='#263943';
 ctx.fillText(attribution,8*scale,output.height-10*scale,output.width-16*scale);
 output.toBlob(request.done,'image/png');
}
