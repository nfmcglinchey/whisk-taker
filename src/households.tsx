import {useEffect,useState,type FormEvent} from 'react';
import {Users,ShieldCheck,LogOut,Copy} from 'lucide-react';
import type {User} from 'firebase/auth';
import * as cloud from './firebase-client';
import {downloadBlob} from './backup';
import {repository} from './db';
import {migrationInventory} from './migration';
import {readAttempt,writeAttempt,clearAttempt,remainingSeconds,type VerificationAttempt} from './verification';

const safeCode=(e:unknown)=>{
 const code=(e as {code?:unknown})?.code;
 return typeof code==='string'&&/^auth\/[a-z0-9-]+$/.test(code)?code:'unknown';
};
const verificationError=(code:string)=>{
 switch(code){
  case 'auth/too-many-requests':return 'Firebase is limiting verification requests. Wait before trying again.';
  case 'auth/quota-exceeded':return 'Firebase email quota was exceeded. Try again later.';
  case 'auth/network-request-failed':return 'The request could not be confirmed because of a network problem.';
  case 'auth/invalid-api-key':case 'auth/app-not-authorized':case 'auth/unauthorized-domain':case 'auth/operation-not-allowed':return 'Firebase rejected the request because of its configuration. Contact the app owner.';
  case 'auth/user-token-expired':case 'auth/invalid-user-token':return 'Your sign-in session expired. Sign out and sign back in before retrying.';
  default:return 'Firebase did not confirm the verification request.';
 }
};
const friendly=(e:unknown)=>{
 const code=(e as {code?:string})?.code??'';
 const errors:Record<string,string>={'permission-denied':'Access denied. Check your invitation, verified email and household permissions. If setup is new, the security rules may not be published yet.','auth/invalid-credential':'Email or password is incorrect.','auth/email-already-in-use':'This email already has an account. Sign in instead.','auth/weak-password':'Use a password of at least 6 characters.','auth/requires-recent-login':'Sign out, sign in again, then retry account deletion.','auth/popup-blocked':'Your browser blocked Google sign-in. Try Safari or email sign-in.','auth/popup-closed-by-user':'Google sign-in was closed.','auth/unauthorized-domain':'This website is not authorized for Google sign-in.','auth/network-request-failed':'No connection. Your device cookbook still works.','unavailable':'Cloud service unavailable. Your device cookbook still works.'};
 return errors[code]??(code?'Could not complete the account action. Try again or use your device cookbook.':e instanceof Error?e.message:'Something went wrong. Try again.');
};
export default function HouseholdSettings(){
 const [user,setUser]=useState<User|null>(null),[loaded,setLoaded]=useState(false),[verified,setVerified]=useState(false),[online,setOnline]=useState(navigator.onLine);
 const [items,setItems]=useState<cloud.Household[]>([]),[selected,setSelected]=useState(''),[members,setMembers]=useState<cloud.Member[]>([]),[invites,setInvites]=useState<cloud.Invite[]>([]);
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[register,setRegister]=useState(false),[name,setName]=useState(''),[code,setCode]=useState(''),[recipient,setRecipient]=useState(''),[inviteCode,setInviteCode]=useState('');
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [attempt,setAttempt]=useState<VerificationAttempt|null>(null),[now,setNow]=useState(Date.now());
 const activeAttempt=attempt?.uid===user?.uid?attempt:null;
 const remaining=remainingSeconds(activeAttempt,now);
 useEffect(()=>{if(!remaining)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(timer);},[remaining]);
 async function requestVerification(u:User){
  const prior=readAttempt(u.uid);
  if(remainingSeconds(prior)>0){setAttempt(prior);setNow(Date.now());return;}
  let result:VerificationAttempt;
  try{
   if(await cloud.refresh(u)){clearAttempt(u.uid);setVerified(true);return;}
   await cloud.resend(u);result={uid:u.uid,at:Date.now(),status:'accepted'};
  }catch(e){result={uid:u.uid,at:Date.now(),status:'failed',code:safeCode(e)};}
  writeAttempt(result);setAttempt(result);setNow(Date.now());
 }
 const current=items.find(h=>h.id===selected);
 useEffect(()=>cloud.watchAuth(u=>{setUser(u);setVerified(!!u?.emailVerified);setAttempt(u?readAttempt(u.uid):null);setNow(Date.now());setLoaded(true);setItems([]);setSelected('');setMembers([]);setInvites([]);setInviteCode('');setPassword('');setRegister(false);if(!u)setEmail('');setError('');setMessage('');}),[]);
 useEffect(()=>{const update=()=>setOnline(navigator.onLine);window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update);};},[]);
 // Returning from a mail app should recheck the real Firebase record, not request another email.
 useEffect(()=>{if(!user||verified||!online)return;let alive=true;let checking=false;
  const recheck=async()=>{if(checking||document.visibilityState!=='visible'||cloud.auth.currentUser?.uid!==user.uid)return;checking=true;
   try{if(await cloud.refresh(user)&&alive&&cloud.auth.currentUser?.uid===user.uid){clearAttempt(user.uid);setVerified(true);}}catch{/* Explicit check reports errors. */}finally{checking=false;}
  };
  void recheck();window.addEventListener('focus',recheck);document.addEventListener('visibilitychange',recheck);
  return()=>{alive=false;window.removeEventListener('focus',recheck);document.removeEventListener('visibilitychange',recheck);};
 },[user,verified,online]);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);setError('');setMessage('');try{await fn();}catch(e){setError(friendly(e));}finally{setBusy(false);}};
 async function load(u:User,preferred=''){const list=await cloud.households(u);if(cloud.auth.currentUser?.uid!==u.uid)return;setItems(list);setSelected(list.some(h=>h.id===preferred)?preferred:list[0]?.id??'');}
 useEffect(()=>{let alive=true;if(user&&verified&&online){cloud.households(user).then(list=>{if(alive&&cloud.auth.currentUser?.uid===user.uid){setItems(list);setSelected(v=>list.some(h=>h.id===v)?v:list[0]?.id??'');}}).catch(e=>{if(alive)setError(friendly(e));});}return()=>{alive=false;};},[user,verified,online]);
 useEffect(()=>{let alive=true;setMembers([]);setInvites([]);if(user&&current&&online){cloud.details(user,current).then(d=>{if(alive&&cloud.auth.currentUser?.uid===user.uid){setMembers(d.members);setInvites(d.invites);}}).catch(e=>{if(alive)setError(friendly(e));});}return()=>{alive=false;};},[user,current,online]);
 const submit=(e:FormEvent,fn:()=>Promise<void>)=>{e.preventDefault();void run(fn);};
 const disabled=busy||!online;
 return <div className="cloud-account">
 <p className="cloud-local"><ShieldCheck size={19}/> <span><strong>Device cookbook stays here.</strong> Accounts and household membership are online. Recipes, photos, meals and grocery lists are not synced yet. Keep using Backup &amp; restore to move them.</span></p>
 {!online&&<p role="status" className="notice">Offline — account changes need internet. You can still cook, plan and shop.</p>}
 {error&&<p className="cloud-error" role="alert">{error}</p>}{message&&<p className="notice" role="status">{message}</p>}
 {!loaded?<p>Opening account settings…</p>:!user?<><h4>Use an account (optional)</h4><form className="cloud-form" onSubmit={e=>submit(e,async()=>{const registering=register;const signedIn=await cloud.login(email.trim(),password,registering);setPassword('');if(registering)await requestVerification(signedIn);})}>
 <label>Email<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label>
 <label>Password<input type="password" minLength={6} autoComplete={register?'new-password':'current-password'} value={password} onChange={e=>setPassword(e.target.value)} required/></label>
 <button className="primary" disabled={disabled}>{register?'Create account':'Sign in'}</button></form>
 <div className="cloud-actions"><button className="secondary" disabled={disabled} onClick={()=>setRegister(!register)}>{register?'Already have an account? Sign in':'Create an account'}</button><button className="secondary" disabled={disabled||!email.trim()} onClick={()=>void run(async()=>{await cloud.reset(email.trim());setMessage('If the account exists, check your email for a reset link.');})}>Reset password</button></div>
 <button className="secondary full" disabled={disabled} onClick={()=>void run(async()=>{await cloud.google();})}>Continue with Google</button>
 <p>Prefer no account? Close this panel and use Whisk Taker normally.</p></>:<>
 <div className="cloud-actions"><span className="cloud-email">{user.email??'Signed in'}</span><button className="secondary" disabled={busy} onClick={()=>void run(cloud.logout)}><LogOut size={18}/> Sign out</button></div>
 {!verified?<><h4>Verify your email</h4><p>Open the newest verification email, follow its link, then return here. We check automatically when you return. Check Spam, Junk and the address shown above.</p>
 {activeAttempt&&<div className={activeAttempt.status==='failed'?'cloud-error':'notice'} role={activeAttempt.status==='failed'?'alert':'status'}>
 <p>{activeAttempt.status==='accepted'?'Firebase accepted the verification request. Inbox delivery is not confirmed.':verificationError(activeAttempt.code??'unknown')}</p>
 <small>Last request: {new Date(activeAttempt.at).toISOString()} · {activeAttempt.status==='accepted'?'Accepted':activeAttempt.code??'unknown'}</small>
 </div>}
 <div className="cloud-actions"><button className="primary" disabled={disabled} onClick={()=>void run(async()=>{const confirmed=await cloud.refresh(user);setVerified(confirmed);if(confirmed)clearAttempt(user.uid);if(!confirmed)setMessage('Firebase still shows this email as unverified. Open the verification link first.');})}>I've verified my email</button><button className="secondary" disabled={disabled||remaining>0} onClick={()=>void run(()=>requestVerification(user))}>{remaining>0?'Send again in '+remaining+'s':'Send again'}</button></div>
 <details className="cloud-privacy"><summary>Email not arriving?</summary><p>Check Spam or Junk and allow time for delivery before requesting another message. If a link says expired, first check your verification status here; if still unverified, request one new email and use the newest link. If Firebase accepted the request but no message arrives, contact the app owner with the request time and status above. Do not share passwords, verification links or codes. You may also sign out and use Google sign-in with a Google account you control; household access still requires Firebase to confirm the account email.</p></details></>:<>
 <h4>Your households</h4><div className="cloud-actions"><button className="secondary" disabled={disabled} onClick={()=>void run(()=>load(user,selected))}>Refresh households</button></div>
 {items.length>0?<label className="cloud-form">Choose household<select value={selected} onChange={e=>{setSelected(e.target.value);setInviteCode('');}}>{items.map(h=><option value={h.id} key={h.id}>{h.name} · {h.role}</option>)}</select></label>:<p>No households yet. Create one or join with an invitation.</p>}
 {current&&<div className="cloud-house"><h4><Users size={19}/> {current.name}</h4><p>{current.role==='owner'?'You manage this household.':'You are a household member.'}</p>
 <ul className="cloud-members">{members.map(m=><li key={m.uid}><span>{m.uid===user.uid?'You':('Member '+m.uid.slice(0,7))} · {m.role}</span>{current.role==='owner'&&m.uid!==user.uid&&<button className="secondary" disabled={disabled} onClick={()=>void run(async()=>{if(!confirm('Remove this member from the household?'))return;await cloud.removeMember(user,current.id,m.uid);await load(user,current.id);})}>Remove</button>}</li>)}</ul>
 {current.role==='owner'?<><form className="cloud-form" onSubmit={e=>submit(e,async()=>{const newCode=await cloud.invite(user,current.id,recipient);setRecipient('');await load(user,current.id);setInviteCode(newCode);setMessage('Invitation created. Send the code to the intended person.');})}><label>Invite by email<input type="email" value={recipient} onChange={e=>setRecipient(e.target.value)} required/></label><button className="primary" disabled={disabled}>Create invitation</button></form>
 {inviteCode&&<div className="cloud-code"><p>Share this code privately. It expires in seven days.</p><input readOnly aria-label="Copy invitation code" value={inviteCode}/><button className="secondary" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(inviteCode);setMessage('Invitation copied.');})}><Copy size={18}/> Copy code</button></div>}
 {invites.length>0&&<ul className="cloud-members">{invites.map(i=><li key={i.id}><span>{i.email} · {i.usedBy?'Used':i.expiresAt.toMillis()<Date.now()?'Expired':'Pending'}</span>{!i.usedBy&&i.expiresAt.toMillis()>Date.now()&&<button className="secondary" onClick={()=>void run(async()=>{await navigator.clipboard.writeText(current.id+'.'+i.id);setMessage('Invitation copied.');})}>Copy</button>}<button className="secondary" disabled={disabled} onClick={()=>void run(async()=>{await cloud.revoke(user,current.id,i.id);if(inviteCode.endsWith(i.id))setInviteCode('');await load(user,current.id);})}>Revoke</button></li>)}</ul>}
 <button className="secondary cloud-danger" disabled={disabled} onClick={()=>void run(async()=>{if(!confirm('Close this household? All members lose access. Device cookbooks are not deleted.'))return;await cloud.closeHousehold(user,current.id);setInviteCode('');await load(user);setMessage('Household closed.');})}>Close household</button></>:<button className="secondary cloud-danger" disabled={disabled} onClick={()=>void run(async()=>{if(!confirm('Leave this household? Your device cookbook is unchanged.'))return;await cloud.removeMember(user,current.id,user.uid);await load(user);})}>Leave household</button>}</div>}
 <form className="cloud-form" onSubmit={e=>submit(e,async()=>{const h=await cloud.createHousehold(user,name);setName('');setInviteCode('');await load(user,h);setMessage('Household created.');})}><label>New household name<input value={name} onChange={e=>setName(e.target.value)} maxLength={80} required/></label><button className="secondary" disabled={disabled||!name.trim()}>Create household</button></form>
 <form className="cloud-form" onSubmit={e=>submit(e,async()=>{const h=await cloud.accept(user,code);setCode('');setInviteCode('');await load(user,h);setMessage('You joined the household.');})}><label>Invitation code<input value={code} onChange={e=>setCode(e.target.value)} autoCapitalize="none" autoCorrect="off" required/></label><button className="secondary" disabled={disabled}>Join household</button></form>
 <details className="cloud-privacy"><summary>Account privacy</summary><p>Export account details separately from your local cookbook. Leave or close all households before deleting your account.</p><div className="cloud-actions"><button className="secondary" disabled={disabled} onClick={()=>void run(async()=>{const data=await cloud.exportAccount(user);downloadBlob(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}),'Whisk-Taker-account.json');})}>Export account</button><button className="secondary cloud-danger" disabled={disabled} onClick={()=>void run(async()=>{if(!confirm('Permanently delete your sign-in account? This does not erase your device cookbook.'))return;await cloud.prepareDeletion(user);await cloud.deleteAccount(user);})}>Delete account</button></div></details>
 </>}
 </>}
 <details className="cloud-privacy"><summary>Prepare for future sync</summary><p>Create a local inventory of record IDs, versions and modification dates. This does not upload, change or move recipes.</p><button className="secondary" disabled={busy} onClick={()=>void run(async()=>{const inventory=migrationInventory(await repository.exportBackup());downloadBlob(new Blob([JSON.stringify(inventory,null,2)],{type:'application/json'}),'Whisk-Taker-migration-inventory.json');setMessage('Local inventory prepared. Your cookbook was not changed.');})}>Export migration inventory</button></details>
 </div>;
}
