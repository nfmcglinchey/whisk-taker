import {initializeApp} from 'firebase/app';
import {getAuth, connectAuthEmulator, browserLocalPersistence, setPersistence, GoogleAuthProvider, signInWithPopup, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut, deleteUser, onAuthStateChanged, reload, type User} from 'firebase/auth';
import {initializeFirestore, memoryLocalCache, connectFirestoreEmulator, doc, collection, getDocFromServer, getDocsFromServer, writeBatch, serverTimestamp, Timestamp} from 'firebase/firestore';

const emulator=import.meta.env.VITE_FIREBASE_EMULATOR==='true';
const app=initializeApp(emulator ? {apiKey:'demo-key',authDomain:'demo-whisk-taker.firebaseapp.com',projectId:'demo-whisk-taker',appId:'1:123:web:demo'} : {
 apiKey:'AIzaSyD-x_EmyBZSnH8NvEva6Pro7Fc6-VLwUS4',authDomain:'whisk-taker-d4655.firebaseapp.com',projectId:'whisk-taker-d4655',messagingSenderId:'7104109052',appId:'1:7104109052:web:c877ddb5999220f6f97a79'
});
export const auth=getAuth(app);
const db=initializeFirestore(app,{localCache:memoryLocalCache()});
if(emulator){connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);}
export const watchAuth=(cb:(u:User|null)=>void)=>onAuthStateChanged(auth,cb);
export const login=async(email:string,password:string,register:boolean)=>{
 await setPersistence(auth,browserLocalPersistence);
 const {user}=await (register?createUserWithEmailAndPassword:signInWithEmailAndPassword)(auth,email,password);
 return user;
};
export const google=async()=>{await setPersistence(auth,browserLocalPersistence);return signInWithPopup(auth,new GoogleAuthProvider());};
export const reset=(email:string)=>sendPasswordResetEmail(auth,email);
// The SDK resolves when Firebase accepts the request, not when a mailbox receives it.
export const resend=async(user:User)=>{
 if(auth.currentUser?.uid!==user.uid)throw Error('Sign in again before requesting verification.');
 // A web action link returns to the existing PWA; no mobile Dynamic Links or Hosting required.
 await sendEmailVerification(user,{url:emulator?window.location.origin+'/':'https://nfmcglinchey.github.io/whisk-taker/',handleCodeInApp:false});
};
export const refresh=async(user:User)=>{await reload(user);await user.getIdToken(true);return user.emailVerified;};
export const logout=()=>signOut(auth);
export const deleteAccount=(user:User)=>deleteUser(user);
const hRef=(h:string)=>doc(db,'households',h);
const mRef=(h:string,u:string)=>doc(db,'households',h,'members',u);
const pRef=(h:string,u:string)=>doc(db,'users',u,'households',h);
const iRef=(h:string,i:string)=>doc(db,'households',h,'invitations',i);
export type Household={id:string;name:string;ownerUid:string;role:'owner'|'member'};
export type Member={uid:string;role:'owner'|'member'};
export type Invite={id:string;email:string;usedBy:string|null;expiresAt:Timestamp};
function assertUser(u:User){if(auth.currentUser?.uid!==u.uid||!u.emailVerified)throw Error('Sign in with a verified email first.');if(!navigator.onLine)throw Error('Connect to the internet for household changes.');}
export async function households(u:User):Promise<Household[]>{
 assertUser(u);const pointers=await getDocsFromServer(collection(db,'users',u.uid,'households'));
 const result:Household[]=[];
 for(const p of pointers.docs){
  try{const [h,m]=await Promise.all([getDocFromServer(hRef(p.id)),getDocFromServer(mRef(p.id,u.uid))]);if(h.exists()&&m.exists())result.push({id:h.id,name:h.data().name,ownerUid:h.data().ownerUid,role:m.data().role});}
  catch(e){if((e as {code?:string}).code!=='permission-denied')throw e;}
 }
 return result;
}
export async function createHousehold(u:User,name:string){
 assertUser(u);const h=crypto.randomUUID(),b=writeBatch(db);
 b.set(hRef(h),{name:name.trim(),ownerUid:u.uid,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
 b.set(mRef(h,u.uid),{uid:u.uid,role:'owner',joinedAt:serverTimestamp()});
 b.set(pRef(h,u.uid),{householdId:h,joinedAt:serverTimestamp()});await b.commit();return h;
}
export async function details(u:User,h:Household){
 assertUser(u);
 const members=await getDocsFromServer(collection(db,'households',h.id,'members'));
 const invites=h.role==='owner'?await getDocsFromServer(collection(db,'households',h.id,'invitations')):null;
 return {members:members.docs.map(d=>d.data() as Member),invites:invites?.docs.map(d=>({...d.data(),id:d.id} as Invite))??[]};
}
export async function invite(u:User,h:string,email:string){
 assertUser(u);const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');
 const b=writeBatch(db);b.set(iRef(h,token),{email:email.trim().toLowerCase(),createdBy:u.uid,createdAt:serverTimestamp(),expiresAt:Timestamp.fromMillis(Date.now()+7*86400000),usedBy:null,acceptedAt:null});await b.commit();return h+'.'+token;
}
export async function accept(u:User,code:string){
 assertUser(u);const [h,i,...rest]=code.trim().split('.');if(rest.length||!h?.match(/^[a-zA-Z0-9_-]{1,80}$/)||!i?.match(/^[a-f0-9]{64}$/))throw Error('Enter the complete invitation code.');
 const b=writeBatch(db);b.set(mRef(h,u.uid),{uid:u.uid,role:'member',joinedAt:serverTimestamp(),inviteId:i});b.set(pRef(h,u.uid),{householdId:h,joinedAt:serverTimestamp()});b.update(iRef(h,i),{usedBy:u.uid,acceptedAt:serverTimestamp()});await b.commit();
 // Used invitations are no longer required; erase the address and token when possible.
 try{await revoke(u,h,i);}catch{/* Membership succeeded; owner can revoke the consumed invite. */}
 return h;
}
export async function revoke(u:User,h:string,i:string){assertUser(u);const b=writeBatch(db);b.delete(iRef(h,i));await b.commit();}
export async function removeMember(u:User,h:string,member:string){assertUser(u);const b=writeBatch(db);b.delete(mRef(h,member));b.delete(pRef(h,member));await b.commit();}
export async function closeHousehold(u:User,h:string){
 assertUser(u);
 const [members,invites]=await Promise.all([getDocsFromServer(collection(db,'households',h,'members')),getDocsFromServer(collection(db,'households',h,'invitations'))]);
 for(const i of invites.docs)await revoke(u,h,i.id);
 for(const m of members.docs)if(m.id!==u.uid)await removeMember(u,h,m.id);
 const b=writeBatch(db);b.set(hRef(h),{closedAt:serverTimestamp()});b.delete(mRef(h,u.uid));b.delete(pRef(h,u.uid));await b.commit();
}
export async function prepareDeletion(u:User){
 assertUser(u);const pointers=await getDocsFromServer(collection(db,'users',u.uid,'households'));
 // Remove stale memberships from already-closed households; active memberships require explicit leave/close.
 for(const p of pointers.docs){
  try{await getDocFromServer(hRef(p.id));throw Error('Leave or close every household before deleting your account.');}
  catch(e){if((e as {code?:string}).code!=='permission-denied')throw e;await removeMember(u,p.id,u.uid);}
 }
}
export async function exportAccount(u:User){
 assertUser(u);return {format:'whisk-taker-account',exportedAt:new Date().toISOString(),uid:u.uid,email:u.email,households:await households(u)};
}
