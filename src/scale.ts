export type Portion={servings:number;factor:number};
export function createScale(base:number,initial=base,onChange?:(next:Portion)=>void){
 let current:Portion={servings:initial,factor:base?initial/base:1};const listeners=new Set<()=>void>();
 return {get:()=>current,subscribe:(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener)}},set:(next:Portion)=>{if(current.servings===next.servings&&current.factor===next.factor)return;current=next;for(const f of listeners)f();onChange?.(next);}};
}
export type Scale=ReturnType<typeof createScale>;
