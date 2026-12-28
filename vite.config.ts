import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
export default defineConfig({base:'./',plugins:[{name:'offline-shell',closeBundle(){
 const dir='dist';
 const list=(p:string):string[]=>readdirSync(join(dir,p),{withFileTypes:true}).flatMap(f=>f.isDirectory()?list(join(p,f.name)):[join(p,f.name)]);
 const files=list('').filter(f=>f!=='sw.js'); const rev=createHash('sha256'); rev.update('network-first-navigation-v2'); for(const f of files)rev.update(readFileSync(join(dir,f)));
 const cache='whisk-taker-'+rev.digest('hex').slice(0,12);
 writeFileSync(join(dir,'sw.js'),`const CACHE=${JSON.stringify(cache)}, FILES=${JSON.stringify(['./',...files.map(f=>'./'+f)])};
 self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(new URL(f,self.registration.scope),{cache:'reload'})))).then(()=>self.skipWaiting()));});
 self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('whisk-taker-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
 self.addEventListener('fetch',e=>{if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return; e.respondWith(caches.open(CACHE).then(async c=>{if(e.request.mode==='navigate'){try{const latest=await fetch(new Request(e.request,{cache:'no-cache'}));if(latest.ok)return latest;}catch{} return await c.match(new URL('index.html',self.registration.scope).href,{ignoreVary:true})||fetch(e.request)}return await c.match(e.request.url,{ignoreVary:true})||fetch(e.request)}));});`);
}}]});
