import React,{useEffect,useRef,useState} from 'react';
import {X,Plus,Minus,RotateCcw,Search} from 'lucide-react';
import {validQuantity} from './recipe-kind';
import type {Recipe} from './db';
export function Sheet({title,onClose,children}:{title:string;onClose:()=>void;children:React.ReactNode}){
 const ref=useRef<HTMLDialogElement>(null),close=useRef(onClose);close.current=onClose;
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;dialog.showModal();return()=>dialog.close();},[]);
 return <dialog ref={ref} className="sheet" aria-label={title} onCancel={e=>{e.preventDefault();close.current();}} onClick={e=>{if(e.target===ref.current)close.current();}}><div className="sheet-inner"><div className="sheet-heading"><h2>{title}</h2><button type="button" className="outline-icon" aria-label={'Close '+title} onClick={onClose}><X/></button></div>{children}</div></dialog>
}
export function Quantity({label,value,onChange,step=1,minimum=1,maximum=10000,reset,resetDisabled=false}:{label:string;value:number;onChange:(n:number)=>void;step?:number;minimum?:number;maximum?:number;reset?:()=>void;resetDisabled?:boolean}){
 const input=useRef<HTMLInputElement>(null);useEffect(()=>{if(input.current&&document.activeElement!==input.current)input.current.value=String(value);},[value]);
 const apply=(n:number)=>{if(n>=minimum&&n<=maximum){if(input.current)input.current.value=String(n);onChange(n);}};
 return <div className="quantity"><button key="minus" type="button" className="outline-icon" aria-label={'Decrease '+label.toLowerCase()} disabled={value<=minimum} onClick={()=>apply(Math.max(minimum,Math.round((value-step)*100)/100))}><Minus size={18}/></button><input key="quantity" ref={input} aria-label={label} type="text" inputMode="decimal" defaultValue={String(value)} onChange={e=>{const n=validQuantity(e.currentTarget.value);if(n!==null&&n>=minimum&&n<=maximum)onChange(n);}} onBlur={e=>{const n=validQuantity(e.currentTarget.value);if(n===null||n<minimum||n>maximum)e.currentTarget.value=String(value);}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur();}}}/><button key="plus" type="button" className="outline-icon" aria-label={'Increase '+label.toLowerCase()} disabled={value>=maximum} onClick={()=>apply(Math.min(maximum,Math.round((value+step)*100)/100))}><Plus size={18}/></button><button key="reset" hidden={!reset} type="button" className="outline-icon" aria-label={'Reset '+label.toLowerCase()} disabled={resetDisabled} onClick={()=>{reset?.();}}><RotateCcw size={17}/></button></div>
}
export function RecipePicker({recipes,choose,Photo}:{recipes:Recipe[];choose:(r:Recipe)=>void;Photo:React.ComponentType<{recipe:Recipe}>}){
 const [q,setQ]=useState('');const matched=recipes.filter(r=>[r.title,r.category,...r.ingredients.map(i=>i.text)].some(s=>s.toLowerCase().includes(q.toLowerCase().trim())));
 return <div className="visual-picker"><div className="search"><Search size={18}/><input aria-label="Find a recipe" placeholder="Find a recipe" value={q} onChange={e=>setQ(e.target.value)}/></div><div className="picker-results">{matched.map(r=><button key={r.id} type="button" className="picker-recipe" onClick={()=>choose(r)}><Photo recipe={r}/><span><strong>{r.title}</strong><small>{r.minutes?r.minutes+' min · ':''}{r.category}</small></span></button>)}{!matched.length&&<p>No matching recipes.</p>}</div></div>
}
