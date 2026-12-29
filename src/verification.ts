// Store only per-account request timing/status, never email addresses, credentials or action codes.
// Storage is advisory; Firebase is the authority for verification and abuse limits.
export type VerificationAttempt={uid:string;at:number;status:'accepted'|'failed';code?:string};
export const cooldownMs=60_000;
const key=(uid:string)=>'whisk-verification-attempt:'+uid;
const fallback=new Map<string,VerificationAttempt>();
export function readAttempt(uid:string):VerificationAttempt|null{
 try{
  const raw=localStorage.getItem(key(uid));
  if(raw){const a=JSON.parse(raw);if(a.uid===uid&&Number.isFinite(a.at)&&['accepted','failed'].includes(a.status))return a;}
 }catch{/* Storage may be unavailable in private mode. */}
 return fallback.get(uid)??null;
}
export function writeAttempt(a:VerificationAttempt){
 fallback.set(a.uid,a);
 try{localStorage.setItem(key(a.uid),JSON.stringify(a));}catch{/* Keep the in-memory fallback. */}
}
export function clearAttempt(uid:string){
 fallback.delete(uid);
 try{localStorage.removeItem(key(uid));}catch{}
}
export function remainingSeconds(a:VerificationAttempt|null,now=Date.now()){
 if(!a)return 0;
 const wait=a.status==='accepted'?cooldownMs:a.code==='auth/too-many-requests'||a.code==='auth/quota-exceeded'?15*60_000:0;
 return Math.max(0,Math.ceil((a.at+wait-now)/1000));
}
