const assert=require('node:assert/strict'),test=require('node:test');
const {create,firebaseRefreshInvalid}=require('../tasco-session-storage.js');
const memory=()=>{const map=new Map();return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};};
const K='tasco_dlk_supabase_auth',P='tasco-auth/'+K+'.json';
const token=(uid,exp=100)=>JSON.stringify({user:{id:uid},access_token:'fake-access-'+uid,refresh_token:'fake-refresh-'+uid,expires_at:exp});
function disk(){
 const files=new Map();return {files,readFile:async({path})=>{if(!files.has(path))throw Error('File does not exist');return {data:files.get(path)};},writeFile:async({path,data})=>files.set(path,data),deleteFile:async({path})=>files.delete(path)};
}
const native=(local,session,fs,now=()=>100)=>create({local,session,filesystem:()=>fs,rememberKey:'remember',now,timeout:15});
test('remember enabled by default; writing durable session survives process and localStorage loss',async()=>{
 const fs=disk(),local=memory(),session=memory(),s=native(local,session,fs);assert.equal(s.remember(),true);await s.setItem(K,token('fake-A'));assert.equal(local.getItem(K),token('fake-A'));
 const fresh=native(memory(),memory(),fs);assert.equal(await fresh.getItem(K),token('fake-A'));
});
test('native migration never chooses different account based only on expiry',async()=>{
 const fs=disk(),local=memory();local.setItem(K,token('fake-B',100));fs.files.set(P,token('fake-A',999));
 const s=native(local,memory(),fs);assert.equal(await s.getItem(K),token('fake-B',100));assert.equal(JSON.parse(fs.files.get(P)).value,token('fake-B',100));
});
test('native restores newer rotated session and keeps identity after interrupted local flush',async()=>{
 const fs=disk(),local=memory();const s=native(local,memory(),fs,()=>10);
 await s.setItem(K,token('fake-A',100));const stale=local.getItem(K),staleMeta=local.getItem('tasco-auth-meta:'+K);
 await s.setItem(K,token('fake-A',200));
 local.setItem(K,stale);local.setItem('tasco-auth-meta:'+K,staleMeta);
 assert.equal(await native(local,memory(),fs).getItem(K),token('fake-A',200));
});
test('logout tombstone is durable and cannot resurrect a session on restart',async()=>{
 const fs=disk(),local=memory();const s=native(local,memory(),fs);
 await s.setItem(K,token('fake-A'));await s.removeItem(K);
 assert.equal(await native(local,memory(),fs).getItem(K),null);assert.equal(await native(memory(),memory(),fs).getItem(K),null);
 assert.equal(JSON.parse(fs.files.get(P)).value,null);
});
test('failed native logout backup cannot override a local explicit logout marker',async()=>{
 const fs=disk(),local=memory();const s=native(local,memory(),fs);await s.setItem(K,token('fake-A'));
 fs.writeFile=async()=>{throw Error('offline');};fs.deleteFile=async()=>{throw Error('offline');};await s.removeItem(K);
 assert.equal(await native(local,memory(),fs).getItem(K),null);
});
test('session-only checkbox prevents any durable restore, keeps reload within same tab',async()=>{
 const fs=disk(),local=memory(),session=memory(),s=native(local,session,fs);await s.setItem(K,token('fake-A'));
 s.setRemember(false);await s.setItem(K,token('fake-B'));assert.equal(local.getItem(K),null);assert.equal(JSON.parse(fs.files.get(P)).value,null);
 assert.equal(await native(local,session,fs).getItem(K),token('fake-B'));
 assert.equal(await native(local,memory(),fs).getItem(K),null);
});
test('browser tabs read live persistent session rather than memory snapshot',async()=>{
 const local=memory(),a=create({local,session:memory()}),b=create({local,session:memory()});
 await a.setItem(K,token('fake-A'));assert.equal(await b.getItem(K),token('fake-A'));
 await a.setItem(K,token('fake-B'));assert.equal(await b.getItem(K),token('fake-B'));
 await a.removeItem(K);assert.equal(await b.getItem(K),null);
});
test('native pending read cannot overwrite newer login or explicit logout',async()=>{
 const fs=disk(),local=memory(),s=native(local,memory(),fs);let resolve;
 fs.readFile=()=>new Promise(r=>resolve=r);
 const read=s.getItem(K);await Promise.resolve();await s.setItem(K,token('fake-B'));resolve({data:token('fake-A')});assert.equal(await read,token('fake-B'));
});
test('native read timeout does not erase saved data or overwrite uncertain backup',async()=>{
 const fs=disk(),local=memory();fs.files.set(P,token('fake-A',200));local.setItem(K,token('fake-A',100));fs.readFile=()=>new Promise(()=>{});
 const s=native(local,memory(),fs);assert.equal(await s.getItem(K),token('fake-A',100));assert.equal(fs.files.get(P),token('fake-A',200));
});
test('slow read with no local record can retry later without caching null',async()=>{
 const fs=disk(),local=memory();fs.files.set(P,token('fake-A'));const original=fs.readFile;fs.readFile=()=>new Promise(()=>{});
 const s=native(local,memory(),fs);assert.equal(await s.getItem(K),null);
 fs.readFile=original;assert.equal(await s.getItem(K),token('fake-A'));
});
test('Firebase transient errors preserve session; only documented invalid credentials cause login',()=>{
 for(const c of [429,500,502,503,504])assert.equal(firebaseRefreshInvalid(c,{error:{message:'INVALID_REFRESH_TOKEN'}}),false);
 assert.equal(firebaseRefreshInvalid(400,{error:{message:'API_KEY_INVALID'}}),false);
 assert.equal(firebaseRefreshInvalid(403,{error:{message:'PERMISSION_DENIED'}}),false);
 for(const message of ['TOKEN_EXPIRED','INVALID_REFRESH_TOKEN','USER_DISABLED','USER_NOT_FOUND'])assert.equal(firebaseRefreshInvalid(400,{error:{message}}),true);
});
const fs=require('node:fs'),vm=require('node:vm');
const mobile=fs.readFileSync('mobile.html','utf8');
function restoreHarness({stored=true,offline=false,refresh}={}){
 let listener,readStored=stored?{user:{id:'A'},refresh_token:'fake-A'}:null;
 const events=[],listeners={},delays=[],soft=[];
 const ctx={navigator:{onLine:!offline},document:{hidden:false,addEventListener:(n,f)=>listeners[n]=f,removeEventListener(){}},
   window:{addEventListener:(n,f)=>listeners[n]=f,removeEventListener(){},TascoBootSplash:{fail:(...a)=>soft.push(a)}},
   tascoStoredAuthSession:async()=>readStored,setTimeout:(f,n)=>{if(n===0)queueMicrotask(f);else delays.push(f);return delays.length;},clearTimeout(){},console};
 const auth={_kind:'primary',currentUser:null,_setCurrentUser(u){this.currentUser=u;},_client:{auth:{onAuthStateChange:f=>{listener=f;return {data:{subscription:{unsubscribe(){}}}};},refreshSession:()=>refresh?refresh():Promise.resolve({data:{session:null},error:Error('network')})}}};
 vm.runInNewContext(mobile.slice(mobile.indexOf('        function onAuthStateChanged(authRef, callback)'),mobile.indexOf('        async function signOut(authRef)')),ctx);
 ctx.onAuthStateChanged(auth,(u,event)=>events.push([u?.id||null,event]));
 return {auth,events,soft,delays,listeners,emit:(event,session)=>listener(event,session),clear:()=>{readStored=null}};
}
const turn=()=>new Promise(setImmediate);
test('initial refresh timeout does not publish signed-out state; online retries existing session',async()=>{
 let tries=0;const h=restoreHarness({refresh:async()=>++tries===1?{data:{session:null},error:Error('network')}:{data:{session:{user:{id:'A'}}}}});
 h.emit('INITIAL_SESSION',null);await turn();assert.equal(h.events.length,0);assert.equal(h.soft.length,1);
 h.listeners.online();await turn();assert.deepEqual(h.events,[['A','INITIAL_SESSION']]);assert.equal(tries,2);
});
test('explicit SDK SIGNED_OUT wins against in-flight initial refresh',async()=>{
 let resolve;const h=restoreHarness({refresh:()=>new Promise(r=>resolve=r)});
 h.emit('INITIAL_SESSION',null);await turn();h.clear();h.emit('SIGNED_OUT',null);await turn();
 resolve({data:{session:{user:{id:'A'}}}});await turn();assert.deepEqual(h.events,[[null,'SIGNED_OUT']]);
});
test('no saved session goes to login normally; expired/revoked session is never fabricated online',async()=>{
 const no=restoreHarness({stored:false});no.emit('INITIAL_SESSION',null);await turn();assert.deepEqual(no.events,[[null,'INITIAL_SESSION']]);
 let h;h=restoreHarness({refresh:async()=>{h.clear();return {data:{session:null},error:Error('revoked')};}});
 h.emit('INITIAL_SESSION',null);await turn();assert.deepEqual(h.events,[[null,'INITIAL_SESSION']]);
});
