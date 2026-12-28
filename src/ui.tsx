import React,{useEffect,useRef,useState,useMemo,useLayoutEffect} from 'react';
import {X,Plus,Minus,RotateCcw,Search} from 'lucide-react';
import {validQuantity} from './recipe-kind';
import type {Recipe} from './db';
export function Sheet({title,onClose,children}:{title:string;onClose:()=>void;children:React.ReactNode}){
 const ref=useRef<HTMLDialogElement>(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;dialog.showModal();return()=>dialog.close();},[]);
 return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e=>{e.preventDefault();close.current();}} onClick={e=>{if(e.target===ref.current)close.current();}}><div className="sheet-inner"><div className="sheet-heading"><h2>{title}</h2><button type="button" className="outline-icon" aria-label={'Close '+title} onClick={onClose}><X/></button></div>{children}</div></dialog>
}
export function Quantity({label,value,onChange,step=1,minimum=1,maximum=10000,reset,resetDisabled=false,external}:{label:string;value:number;onChange:(n:number)=>void;step?:number;minimum?:number;maximum?:number;reset?:()=>void;resetDisabled?:boolean;external?:{get:()=>number;subscribe:(f:()=>void)=>()=>void}}){
 const input=useRef<HTMLInputElement>(null),minus=useRef<HTMLButtonElement>(null),plus=useRef<HTMLButtonElement>(null),resetButton=useRef<HTMLButtonElement>(null);
 const config=useRef({value,onChange,step,minimum,maximum,reset,resetDisabled});config.current={value,onChange,step,minimum,maximum,reset,resetDisabled};
 const sync=()=>{const c=config.current,v=external?.get()??c.value;c.value=v;if(input.current&&document.activeElement!==input.current)input.current.value=String(v);if(minus.current)minus.current.disabled=v<=minimum;if(plus.current)plus.current.disabled=v>=maximum;if(resetButton.current){resetButton.current.hidden=!reset;resetButton.current.disabled=external?false:resetDisabled;}};useLayoutEffect(()=>{sync();return external?.subscribe(sync);},[external,value,minimum,maximum,resetDisabled]);
 // This control owns its native text editing state. Its element tree is stable even
 // when the recipe recalculates and renders new quantities elsewhere on the screen.
 return useMemo(()=>{
 const apply=(delta:number)=>{const c=config.current,n=Math.min(c.maximum,Math.max(c.minimum,Math.round((c.value+delta*c.step)*100)/100));if(input.current)input.current.value=String(n);c.onChange(n)};
 return <div className="quantity"><button ref={minus} type="button" className="outline-icon" aria-label={'Decrease '+label.toLowerCase()} onClick={()=>apply(-1)}><Minus size={18}/></button><input ref={input} aria-label={label} type="text" inputMode={step===1?'numeric':'decimal'} enterKeyHint="done" defaultValue={String(config.current.value)} onChange={e=>{const c=config.current,n=validQuantity(e.currentTarget.value);if(n!==null&&n>=c.minimum&&n<=c.maximum&&(c.step!==1||Number.isInteger(n)))c.onChange(n);}} onBlur={e=>{const c=config.current,n=validQuantity(e.currentTarget.value);if(n===null||n<c.minimum||n>c.maximum||(c.step===1&&!Number.isInteger(n)))e.currentTarget.value=String(c.value);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/><button ref={plus} type="button" className="outline-icon" aria-label={'Increase '+label.toLowerCase()} onClick={()=>apply(1)}><Plus size={18}/></button><button ref={resetButton} type="button" className="outline-icon" aria-label={'Reset '+label.toLowerCase()} onClick={()=>config.current.reset?.()}><RotateCcw size={17}/></button></div>
 },[label]);
}
export function RecipePicker({recipes,choose,Photo}:{recipes:Recipe[];choose:(r:Recipe)=>void;Photo:React.ComponentType<{recipe:Recipe}>}){
 const [q,setQ]=useState('');const matched=recipes.filter(r=>[r.title,r.category,...r.ingredients.map(i=>i.text)].some(s=>s.toLowerCase().includes(q.toLowerCase().trim())));
 return <div className="visual-picker"><div className="search"><Search size={18}/><input aria-label="Find a recipe" placeholder="Find a recipe" value={q} onChange={e=>setQ(e.target.value)}/></div><div className="picker-results">{matched.map(r=><button key={r.id} type="button" className="picker-recipe" onClick={()=>choose(r)}><Photo recipe={r}/><span><strong>{r.title}</strong><small>{r.minutes?r.minutes+' min · ':''}{r.category}</small></span></button>)}{!matched.length&&<p>No matching recipes.</p>}</div></div>
}
