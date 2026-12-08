'use strict';
// Local Firebase Auth + RTDB emulators only. Never target a real project.
const assert=require('node:assert/strict');
const {createECDH,randomBytes}=require('node:crypto');
const {changeTracker,parseFrame}=require('./core.cjs');
const {withPilot}=require('./build-rules.cjs');
const project='demo-tasco-push', auth='http://127.0.0.1:19099', db='http://127.0.0.1:19000';
async function account(){
 const r=await fetch(auth+'/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo-key',{
   method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
     email:randomBytes(8).toString('hex')+'@example.invalid',password:'test-only-'+randomBytes(8).toString('hex'),returnSecureToken:true
   }),signal:AbortSignal.timeout(2000)
 });
 assert.equal(r.status,200);return r.json();
}
function call(path,{token='',method='GET',body,params={},accept}={}){
 const url=new URL(path+'.json',db);url.searchParams.set('ns',project+'-default-rtdb');
 for(const [k,v] of Object.entries(params))url.searchParams.set(k,v);
 if(token&&token!=='owner')url.searchParams.set('auth',token);
 return fetch(url,{method,headers:{...(accept?{Accept:accept}:{'Content-Type':'application/json'}),...(token==='owner'?{Authorization:'Bearer owner'}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(7000)});
}
const stamp={'.sv':'timestamp'};
(async()=>{
 const [a,b,worker]=await Promise.all([account(),account(),account()]);
 const current={rules: {cases:{'.read':'auth != null','$caseId':{'.read':true,'.write':'auth != null',trangThai:{'.write':"newData.val() === 'Đã điền' && root.child('cases').child($caseId).exists() && root.child('cases').child($caseId).child('trangThai').val() !== 'Đã điền'"}}},'$other':{'.read':'auth != null','.write':'auth != null'}}};
 const nextRules=withPilot(current,worker.localId,a.localId);
 assert.equal((await call('/.settings/rules',{token:'owner',method:'PUT',body:nextRules})).status,200);
 const k=createECDH('prime256v1');k.generateKeys();const publicKey=k.getPublicKey().toString('base64url');
 const config='/caseWebPushWindows/'+a.localId+'/config';
 const d='/caseWebPushWindows/'+a.localId+'/devices/'+'9'.repeat(32);
 const sub={endpoint:'https://web.push.apple.com/DEMO',keys:{p256dh:publicKey,auth:randomBytes(16).toString('base64url')},at:stamp};
 const get=async(path,token)=>{const t=await call(path,{token});return t.status;};
 const put=async(path,token,body)=>{const t=await call(path,{token,method:'PUT',body});return t.status;};
 assert.equal(await put(config,a.idToken,{publicKey,heartbeat:stamp}),200,'own config');
 assert.equal(await put(d,a.idToken,sub),200,'own subscribed device');
 assert.equal(await get(d,b.idToken),401,'other user cannot read subscription');
 assert.equal(await get(d,''),401,'anonymous cannot read subscription');
 assert.equal(await put(d,b.idToken,sub),401,'other user cannot write subscription');
 assert.equal(await get(d,worker.idToken),200,'worker can read recipient subscriptions');
 assert.equal(await put(d,worker.idToken,sub),401,'worker cannot write subscriptions');
 assert.equal(await get(d.replace(a.localId,b.localId),worker.idToken),401,'worker cannot read another recipient');
 assert.equal(await put(config,worker.idToken,{publicKey,heartbeat:stamp}),200,'worker can publish recipient heartbeat');
 assert.equal(await put(config.replace(a.localId,b.localId),worker.idToken,{publicKey,heartbeat:stamp}),401,'worker cannot configure another recipient');
 const prefs='/caseWebPushWindows/'+a.localId+'/preferences';
 const choice={received:true,returned:false,photos:true,ocr:false};
 assert.equal(await put(prefs,a.idToken,choice),200,'recipient saves preferences');
 assert.deepEqual(await(await call(prefs,{token:worker.idToken})).json(),choice,'worker reads preferences');
 assert.equal(await put(prefs,worker.idToken,choice),401,'worker cannot change preferences');
 assert.equal(await get(prefs,b.idToken),401,'different account cannot see preferences');
 assert.equal(await get(prefs.replace(a.localId,b.localId),worker.idToken),401,'worker cannot read preferences of different recipient');
 assert.equal(await put(prefs,a.idToken,{...choice,email:'forbidden'}),401,'no arbitrary extra preference data');
 assert.equal(await put(d,a.idToken,{...sub,unrelated:true}),401,'unexpected fields rejected');
 const caseId='CASE_demo_'+randomBytes(5).toString('hex'),path='/cases/'+caseId;
 const row={nguoiTao:{uid:a.localId},trangThai:'Chờ điền'};
 assert.equal(await put(path,b.idToken,row),401,'wrong creator rejected');
 assert.equal(await put(path,a.idToken,row),200,'self creation allowed');
 assert.equal(await put(path+'/nguoiTao/uid',b.idToken,b.localId),401,'creator stays pinned');
 assert.equal(await put(path+'/nguoiTao/uid',b.idToken,null),401,'creator UID cannot be removed');

 const r=await call('/cases',{token:worker.idToken,params:{orderBy:'"nguoiTao/uid"',equalTo:JSON.stringify(a.localId),limitToLast:60},accept:'text/event-stream'});
 assert.equal(r.status,200,'indexed SSE');
 const rd=r.body.getReader(),track=changeTracker(a.localId),dec=new TextDecoder();
 let buf='';
 async function frame(){
   let m;
   while(!(m=/\r?\n\r?\n/.exec(buf))){const {value,done}=await rd.read();assert(!done);buf+=dec.decode(value,{stream:true});}
   const p=parseFrame(buf.slice(0,m.index));buf=buf.slice(m.index+m[0].length);
   return p;
 }
 try{
   const base=await frame();assert.equal(base.type,'put');assert.deepEqual(track(base.type,base.data),[]);
   assert.equal(await put(path+'/trangThai','','Đã điền'),200,'existing garage submission path still works');
   const next=await frame();assert.deepEqual(track(next.type,next.data),[{id:caseId,next:'Đã điền',notice:'received'}]);
 }finally{await rd.cancel().catch(()=>{});}
 assert.equal(await put(d,a.idToken,null),200,'device can be revoked');
 console.log('Emulator: isolated delegated sender, owner-only registrations, immutable creator, indexed SSE, and Garage transition passed.');
})().catch(e=>{console.error(e);process.exitCode=1;});
