import {type Asset,meta} from './db';
export type Rect={x:number;y:number;w:number;h:number};
export function detectPanels(data:Uint8ClampedArray,width:number,height:number):Rect[]{
 const white=(x:number,y:number)=>{const i=(y*width+x)*4;return data[i+3]<15||(data[i]>230&&data[i+1]>230&&data[i+2]>230);};
 function split(r:Rect,depth:number):Rect[]{
  if(depth>=5||r.w<70||r.h<70)return [r];
  for(const horizontal of [true,false]){
   const len=horizontal?r.h:r.w,cross=horizontal?r.w:r.h,start=horizontal?r.y:r.x,other=horizontal?r.x:r.y;
   const margin=Math.max(24,Math.floor(len*.12));const runs:{start:number;end:number}[]=[];let a=-1;
   for(let t=margin;t<len-margin;t++){let count=0,total=0;const step=Math.max(1,Math.floor(cross/350));for(let k=3;k<cross-3;k+=step){total++;if(horizontal?white(other+k,start+t):white(start+t,other+k))count++;}
    if(total&&count/total>.98){if(a<0)a=t;}else if(a>=0){runs.push({start:a,end:t});a=-1;}}
   if(a>=0)runs.push({start:a,end:len-margin});
   const valid=runs.filter(g=>g.end-g.start>=2&&g.end-g.start<=Math.max(12,len*.045));
   if(!valid.length)continue;const cut=valid[Math.floor(valid.length/2)];
   const first=horizontal?{...r,h:cut.start}:{...r,w:cut.start};
   const second=horizontal?{...r,y:r.y+cut.end,h:r.h-cut.end}:{...r,x:r.x+cut.end,w:r.w-cut.end};
   return [...split(first,depth+1),...split(second,depth+1)];
  }return [r];
 }
 const found=split({x:0,y:0,w:width,h:height},0);
 return found.length>1&&found.length<=16?found:[];
}
async function load(a:Asset){const img=new Image();img.src=a.data;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw new Error('This photo cannot be decoded.');return img;}
function cropImage(img:HTMLImageElement,r:Rect,name:string):Asset{
 const scale=Math.min(1,1600/Math.max(r.w,r.h));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(r.w*scale));canvas.height=Math.max(1,Math.round(r.h*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Image processing is unavailable.');ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,r.x,r.y,r.w,r.h,0,0,canvas.width,canvas.height);
 const data=canvas.toDataURL('image/jpeg',.9),base64=data.split(',')[1];return {...meta(),kind:'photo',name,mime:'image/jpeg',data,size:Math.floor(base64.length*3/4)-(base64.endsWith('==')?2:base64.endsWith('=')?1:0)};
}
export async function cropPhoto(a:Asset,rect:Rect){const img=await load(a);const x=Math.floor(img.naturalWidth*rect.x/100),y=Math.floor(img.naturalHeight*rect.y/100);const w=Math.min(img.naturalWidth-x,Math.max(1,Math.round(img.naturalWidth*rect.w/100))),h=Math.min(img.naturalHeight-y,Math.max(1,Math.round(img.naturalHeight*rect.h/100)));return cropImage(img,{x,y,w,h},'Crop of '+a.name);}
export async function splitPhoto(a:Asset):Promise<Asset[]>{
 const img=await load(a);const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return [];ctx.drawImage(img,0,0,canvas.width,canvas.height);const rects=detectPanels(ctx.getImageData(0,0,canvas.width,canvas.height).data,canvas.width,canvas.height);
 return rects.map((r,i)=>cropImage(img,{x:r.x*img.naturalWidth/canvas.width,y:r.y*img.naturalHeight/canvas.height,w:r.w*img.naturalWidth/canvas.width,h:r.h*img.naturalHeight/canvas.height},'Panel '+(i+1)+' of '+a.name));
}
