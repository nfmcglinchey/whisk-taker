import {findYield} from './recipe-kind';
import mammoth from 'mammoth';
import DOMPurify from 'dompurify';
import JSZip from 'jszip';
import {blankDraft,meta,type Asset,type Draft,MAX_DOCUMENT} from './db';
import {DOC_MIME,IMAGE_MIMES} from './backup';
import {guessPan} from './measure';
import {splitPhoto} from './photos';
const clean=(s:string)=>s.replace(/\u00a0/g,' ').trim();
const contentType=(type:string)=>type==='image/jpg'?'image/jpeg':type;
export function dataAsset(name:string,mime:string,base64:string,kind:Asset['kind'],id?:string):Asset{
 const size=Math.floor(base64.length*3/4)-(base64.endsWith('==')?2:base64.endsWith('=')?1:0);
 return {...meta(id),kind,name,mime,data:'data:'+mime+';base64,'+base64,size};
}
export function blobBase64(file:Blob):Promise<string>{return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(new Error('Could not read file.'));reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(file);});}
export async function photoFromFile(file:File):Promise<Asset>{
 if(file.size>20*1024*1024)throw new Error('Select a photograph smaller than 20 MB.');
 if(!IMAGE_MIMES.includes(file.type))throw new Error('Use a JPEG, PNG, WebP or GIF image. On iPhone, choose Most Compatible or export HEIC as JPEG.');
 const url=URL.createObjectURL(file);
 try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth||!img.naturalHeight)throw new Error('Invalid image.');
 const scale=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Could not prepare photograph.');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);const data=canvas.toDataURL('image/jpeg',.85).split(',')[1];return dataAsset(file.name.replace(/\.[^.]+$/,'.jpg'),'image/jpeg',data,'photo');}finally{URL.revokeObjectURL(url);}
}
type Block={text:string;heading:boolean;titleHeading?:boolean;list:boolean;images:string[];marker?:boolean};
function flatten(parent:Element):Block[]{
 const out:Block[]=[];
 const add=(el:Element,t=clean(el.textContent||''),extra:Partial<Block>={})=>{const images=(el.tagName==='IMG'?[el]:Array.from(el.querySelectorAll('img'))).map(i=>i.getAttribute('src')||'').filter(s=>s.startsWith('#wt-')).map(s=>s.slice(4));if(t||images.length)out.push({text:t,heading:/^H[1-6]$/.test(el.tagName),titleHeading:el.tagName==='H1',list:el.tagName==='LI',images,...extra});};
 for(const el of Array.from(parent.children)){
  if(el.tagName==='TABLE'){for(const row of Array.from(el.querySelectorAll(':scope > tbody > tr, :scope > tr'))){const cells=Array.from(row.children).filter(c=>['TD','TH'].includes(c.tagName));const populated=cells.filter(c=>clean(c.textContent||''));const compact=populated.length>=2&&populated.every(c=>c.querySelectorAll('p,li').length<=1&&!c.querySelector('img,table')&&clean(c.textContent||'').length<100);if(compact){add(row,populated.map(c=>clean(c.textContent||'')).join('\t'));}else for(const c of cells)out.push(...flatten(c));}}
  else if(['UL','OL','DIV','SECTION','BODY','TD','TH'].includes(el.tagName))out.push(...flatten(el));
  else if(el.tagName==='LI'){const t=clean(Array.from(el.childNodes).filter(n=>!(n instanceof Element)||!['UL','OL'].includes(n.tagName)).map(n=>n.textContent||'').join(''));add(el,t);for(const child of Array.from(el.children).filter(x=>['UL','OL'].includes(x.tagName)))out.push(...flatten(child));}
  else add(el);
 }
 return out;
}
const ingredientHeader=/^(?:ingredients?|ingredient list|what you need|shopping list|already on hand|what you.ll need|ingredient\s+weight\s+measure)(?:\s*[:\-–—].*)?$/i;
const instructionHeader=/^(?:instructions?|directions?|method|preparation|cooking timeline|steps?|how to (?:make|cook)|make it|cook it)(?:\s*[:\-–—].*)?$/i;
const noteHeader=/^(?:notes?|tips?|before you start|mixing tip|on the board|storage|serving suggestions?|equipment|nutrition)(?:\b|:)/i;
const qty=/^(?:[☐□▪•–—*]\s*)?(?:\d|[¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞¹²³]|a pinch|to taste|salt and pepper)/i;
const stepHeading=/^(?:(?:step\s*)?\d+[.)\s]+\S|\d+\s*[–—-]\s*\d+\s*min\b)/i;
const timing=/^\d+(?:\s*[–—-]\s*\d+)?\s*(?:min(?:ute)?s?|hrs?|hours?)\b$/i;
const marker=/\bRECIPE\s+\d+\s*\/\s*\d+\s*$/i;
const titleCandidate=(s:string)=>!!s&&!ingredientHeader.test(s)&&!instructionHeader.test(s)&&!noteHeader.test(s)&&!marker.test(s)&&!qty.test(s)&&s.length<=160;
export function parseRecipeHtml(html:string,source:Asset,images:Asset[],fallbackTitle:string):Draft[]{
 // The imported HTML is never mounted. Only sanitized text and known local asset IDs are retained.
 const safe=DOMPurify.sanitize(html,{ALLOWED_TAGS:['p','h1','h2','h3','h4','h5','h6','table','tbody','thead','tr','td','th','ul','ol','li','strong','em','b','i','br','img','div'],ALLOWED_ATTR:['src','alt'],ALLOW_DATA_ATTR:false});
 const doc=new DOMParser().parseFromString(safe,'text/html');
 const blocks=flatten(doc.body);
 if(!blocks.some(b=>b.text))throw new Error('No editable recipe text was found. Scanned or image-only Word files need manual entry.');
 const groups:Block[][]=[];let current:Block[]=[];
 for(const b of blocks){
  if(marker.test(b.text)){if(current.some(x=>x.text&&!marker.test(x.text)))groups.push(current);current=[];continue;}
  // A Heading 1/Title after a finished recipe is a reasonable boundary; ordinary section headings are excluded.
  if(b.titleHeading&&titleCandidate(b.text)&&current.some(x=>instructionHeader.test(x.text)||stepHeading.test(x.text))&&current.some(x=>ingredientHeader.test(x.text))){groups.push(current);current=[];}
  current.push(b);
 }
 if(current.length)groups.push(current);
 const known=new Map(images.map(a=>[a.id,a]));
 return groups.filter(g=>g.some(b=>b.text)).map((g,index)=>{
  const d=blankDraft();d.category='Uncategorized';d.sourceId=source.id;d.sourceText=g.map(b=>b.text).filter(Boolean).join('\n');d.photoIds=[...new Set(g.flatMap(b=>b.images).filter(id=>known.has(id)))];d.assets=[source,...d.photoIds.map(id=>known.get(id)!)];
  const titleIndex=g.findIndex(b=>titleCandidate(b.text));d.title=titleIndex>=0?g[titleIndex].text:fallbackTitle+(groups.length>1?' '+(index+1):'');
  let mode:'unknown'|'ingredients'|'instructions'|'notes'='unknown';let explicit=false;let step='';let grouped=false;const ing:string[]=[],steps:string[]=[],notes:string[]=[];
  const flush=()=>{if(step.trim())steps.push(step.trim());step='';grouped=false;};
  for(let i=0;i<g.length;i++){
   const b=g[i];let t=b.text;if(b.images.length&&mode==='instructions'){const index=step?steps.length:Math.max(0,steps.length-1);d.stepPhotos={...d.stepPhotos,[index]:[...(Array.isArray(d.stepPhotos?.[index])?d.stepPhotos![index] as string[]:[]),...b.images]};}if(!t||i===titleIndex)continue;
   const flat=t.replace(/\s+/g,' ');
   const servings=flat.match(/\b(?:serves|yield[s]?)\s*:?\s*(\d+)\b|\b(\d+)\s*servings?\b/i);if(servings&&!d.servings&&!findYield(flat))d.servings=Number(servings[1]||servings[2]);
   const total=flat.match(/(?:\btotal(?: time)?\s*:?\s*)?(\d+)(?:\s*[–—-]\s*(\d+))?\s*(min(?:ute)?s?|hours?|hrs?)\b/i);
   if(mode==='unknown'&&total&&(/servings?|to make|total|cook time|prep time|\boven\b|^\d+\s*(?:min(?:ute)?s?|hours?)$/i.test(flat))){d.minutes=Math.max(d.minutes,Number(total[2]||total[1])*(/hour|hr/i.test(total[3])?60:1));notes.push(flat);continue;}
   if(ingredientHeader.test(flat)||/\bKroger\b|\bshopping list\b/i.test(flat)&&flat.length<80){flush();mode='ingredients';explicit=true;continue;}
   if(instructionHeader.test(flat)){flush();mode='instructions';continue;}
   if(noteHeader.test(flat)){flush();mode='notes';notes.push(flat);continue;}
   const cols=t.split('\t').map(clean).filter(Boolean);
   if(mode==='ingredients'&&cols.length>=2){if(!/^(ingredient|item)$/i.test(cols[0]))ing.push(cols.join(' — '));continue;}
   if((mode==='unknown'||mode==='ingredients')&&qty.test(t)&&!timing.test(flat)&&!/^\d+[.)]\s+\S/.test(t)&&!(/^\d+\s*[.)]\s*[A-Z]/.test(t)&&mode==='unknown')){ing.push(t.replace(/^[☐□▪•*]\s*/,''));mode='ingredients';continue;}
   if(mode==='ingredients'&&(b.list||explicit)&&!b.heading&&!/^(?:for the|bakery|deli|dairy|produce|pantry|specialty cheese|cooking oils|meat|frozen foods)\b/i.test(flat)&&!stepHeading.test(flat)&&!timing.test(flat)){// Keep ambiguous ingredient text in notes rather than discard it.
    if(flat.length<150&&!/[.!?]$/.test(flat)&&!/^\p{Lu}[\p{Lu}\s&]+$/u.test(flat)){ing.push(flat);continue;}
   }
   if(mode==='instructions'&&grouped&&timing.test(flat)&&/^(?:step\s*)?\d+[.)\s]+\S/i.test(step)&&!/^\d+\s*[–—-]/.test(step)){step+=' · '+flat;continue;}
   if(stepHeading.test(flat)&&(!qty.test(flat)||mode!=='ingredients'||/^\d+\s{2,}\S/.test(t)||/^\d+\s*[–—-]\s*\d+\s*min/i.test(flat))){flush();mode='instructions';step=flat;grouped=true;continue;}
   if(mode==='instructions'){
    if(timing.test(flat)){step=step?step+' · '+flat:flat;grouped=true;continue;}
    if(grouped){step+=(step?' — ':'')+flat;}else steps.push(flat);
    continue;
   }
   if(mode==='ingredients'&&/^(?:for the|bakery|deli|dairy|produce|pantry|specialty cheese|cooking oils|meat|frozen foods)\b/i.test(flat)){notes.push(flat);continue;}
   notes.push(flat);
  }
  flush();d.ingredients=ing.join('\n');d.instructions=steps.join('\n');d.notes=notes.join('\n');d.yieldText=findYield(d.sourceText);d.pan=guessPan(d.sourceText);d.coverId=d.photoIds[0];return d;
 });
}
export async function importDocx(file:File):Promise<Draft[]>{
 if(!/\.docx$/i.test(file.name))throw new Error('Select a .docx Word document (not .doc or PDF).');if(file.size>MAX_DOCUMENT)throw new Error('Word document exceeds 30 MB.');
 const arrayBuffer=await file.arrayBuffer();
 let zip:JSZip;try{zip=await JSZip.loadAsync(arrayBuffer);}catch{throw new Error('This Word file is damaged or is not a valid DOCX document.');}
 if(!zip.file('word/document.xml')||Object.keys(zip.files).length>3000)throw new Error('Unsupported Word document.');
 let expanded=0;for(const entry of Object.values(zip.files)){expanded+=Number((entry as any)._data?.uncompressedSize||0);if(expanded>180*1024*1024)throw new Error('Expanded Word document is too large.');}
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',arrayBuffer)),n=>n.toString(16).padStart(2,'0')).join('');
 const source=dataAsset(file.name,DOC_MIME,await blobBase64(file),'document','doc-'+digest);
 const images:Asset[]=[];let skipped=0;
 const result=await mammoth.convertToHtml({arrayBuffer},{externalFileAccess:false,styleMap:["p[style-name='Title'] => h1:fresh"],convertImage:mammoth.images.imgElement(async img=>{
  const mime=contentType(img.contentType);if(!IMAGE_MIMES.includes(mime)||images.length>=100){skipped++;return {src:'#unsupported-image'}};
  const data=await img.read('base64');if(data.length>MAX_DOCUMENT*1.34){skipped++;return {src:'#unsupported-image'}};
  const a=dataAsset('Word photo '+(images.length+1)+'.'+mime.split('/')[1],mime,data,'photo');images.push(a);return {src:'#wt-'+a.id};
 })});
 const drafts=parseRecipeHtml(result.value,source,images,file.name.replace(/\.docx$/i,'').replace(/_/g,' '));for(const d of drafts){const ids:string[]=[];for(const id of d.photoIds){const a=d.assets.find(x=>x.id===id)!;let panels:Asset[]=[];try{panels=await splitPhoto(a);}catch{/* Keep original if detection or decoding fails. */}if(panels.length){d.assets.push(...panels);ids.push(...panels.map(p=>p.id),id);const steps=d.instructions.split(/\n/).filter(Boolean);if(panels.length===steps.length+1){d.stepPhotos={...d.stepPhotos,...Object.fromEntries(panels.slice(1).map((p,i)=>[i,[p.id]]))};}if(d.coverId===id)d.coverId=panels[0].id;}else ids.push(id);}d.photoIds=ids;}if(skipped)for(const d of drafts)d.notes+='\nImport note: '+skipped+' unsupported or oversized image(s) were retained in the original Word document.';return drafts;
}
