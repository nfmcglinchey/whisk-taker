export type Portion={servings:number;factor:number};
export function createScale(base:number){
 let current:Portion={servings:base,factor:1};const listeners=new Set<()=>void>();
 return {get:()=>current,subscribe:(listener:()=>void)=>{listeners.add(listener);return ()=>{listeners.delete(listener)}},set:(next:Portion)=>{current=next;for(const f of listeners)f();}};
}
export type Scale=ReturnType<typeof createScale>;
