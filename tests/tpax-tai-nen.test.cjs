'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const ROOT=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(ROOT,p),'utf8'),src=read('tasco-tpax-claims.js');
const load=()=>import(pathToFileURL(path.join(ROOT,'supabase/functions/tasco-drive/handler.mjs')));
const wait=ms=>new Promise(r=>setTimeout(r,ms)),U='11111111-1111-4111-8111-111111111111';

/* ---------- Máy chủ ---------- */
function server({role='admin',status='active'}={}){
  const g={rows:[],files:{},role,status,busy:false,calls:0,insertErr:null};
  const cfg={client_id:'c',client_secret:'s',refresh_token:'r',folder_id:'root',account_email:'x',connected_at:'t'};
  const chain=t=>{const o={select:()=>o,eq:()=>o,maybeSingle:async()=>({data:t==='tasco_drive_config'?cfg:t==='user_profiles'?{role:g.role,status:g.status}:{so_hs:'HS/0001'}}),
    upsert:async(r,opt)=>{if(g.insertErr)return {error:g.insertErr};assert.equal(opt.onConflict,'drive_file_id');assert.equal(opt.ignoreDuplicates,true);if(!g.rows.some(x=>x.drive_file_id===r.drive_file_id))g.rows.push(r);return {error:null};}};return o;};
  const createClient=()=>({from:chain,auth:{getUser:async()=>({data:{user:{id:U,email:'a@b.c'}}})}});
  const J=(o,s=200,h)=>new Response(JSON.stringify(o),{status:s,headers:h});
  const fetchImpl=async(url,init)=>{g.calls++;
    if(/oauth2/.test(url))return J({access_token:'at',expires_in:3600});
    if(/upload\/drive/.test(url))return J({},200,{location:'https://www.googleapis.com/upload/x'});
    if(/files\?pageSize/.test(url))return J({files:[{id:'FOLDER'}]});
    const id=/files\/([^?]+)\?/.exec(url)?.[1];if(g.busy)return J({},503);return g.files[id]?J(g.files[id]):J({},404);};
  const env=k=>({SUPABASE_URL:'https://s.co',SUPABASE_SERVICE_ROLE_KEY:'khoa'}[k]);
  return {g,make:m=>m.createHandler({createClient,env,fetchImpl})};
}
const post=(h,b,auth)=>h(new Request('https://s.co/f',{method:'POST',headers:{'Content-Type':'application/json',...(auth?{authorization:'Bearer t'}:{})},body:JSON.stringify(b)}));
const session=async h=>(await (await post(h,{action:'session',name:'Ảnh gốc.jpg',size:500,mime:'image/jpeg',claim:'HS/0001',category:'ho_so'},true)).json());
const FILE='FILEabcdef123456';

test('máy chủ: phiếu ghi đúng tệp vào đúng hồ sơ, gửi lại không ghi trùng, không cần đăng nhập',async()=>{
  const m=await load(),s=server(),h=s.make(m),{ticket}=await session(h);assert.ok(ticket);
  s.g.files[FILE]={id:FILE,name:'Ảnh gốc.jpg',size:'500',parents:['FOLDER']};
  for(let i=0;i<2;i++){const r=await post(h,{action:'commit',items:[{ticket,fileId:FILE}]});assert.equal(r.status,200);assert.deepEqual((await r.json()).results,[{ok:true}]);}
  assert.equal(s.g.rows.length,1);assert.deepEqual({...s.g.rows[0]},{so_hs:'HS/0001',category:'ho_so',name:'Ảnh gốc.jpg',mime:'image/jpeg',size:500,drive_file_id:FILE,uploaded_by:U,uploaded_by_email:'a@b.c'});
});
test('máy chủ: phiếu sửa, hết hạn, sai tệp, mất quyền đều bị từ chối; phiếu giả không gọi tới Google',async()=>{
  const m=await load(),s=server(),h=s.make(m),{ticket}=await session(h),one=async(t,f=FILE)=>(await (await post(h,{action:'commit',items:[{ticket:t,fileId:f}]})).json()).results[0];
  s.g.files[FILE]={id:FILE,name:'a',size:'500',parents:['FOLDER']};
  const [p,sig]=ticket.split('.'),n=s.g.calls,fake=Buffer.from(JSON.stringify({...JSON.parse(Buffer.from(p,'base64url')),c:'HS/9999'})).toString('base64url');
  for(const t of [fake+'.'+sig,p+'.'+'0'.repeat(64),'','x',ticket+'.a'])assert.equal((await one(t)).ok,false);assert.equal(s.g.calls,n);
  const now=Date.now;Date.now=()=>now()+9*864e5;try{assert.equal(await m.readTicket('khoa',ticket),null);}finally{Date.now=now;}
  assert.equal(await m.readTicket('khoa khác',ticket),null);
  s.g.files[FILE].size='501';assert.deepEqual([(await one(ticket)).ok,(await one(ticket)).retry],[false,false]);
  s.g.files[FILE]={id:FILE,size:'500',parents:['KHAC']};assert.equal((await one(ticket)).ok,false);
  s.g.files[FILE]={id:FILE,size:'500',parents:['FOLDER']};s.g.status='blocked';assert.equal((await one(ticket)).ok,false);assert.equal(s.g.rows.length,0);
});
test('máy chủ: lỗi tạm thời báo thử lại; hành động khác vẫn bắt đăng nhập; tài khoản thường không có phiếu',async()=>{
  const m=await load(),s=server(),h=s.make(m),{ticket}=await session(h);s.g.busy=true;
  assert.equal((await (await post(h,{action:'commit',items:[{ticket,fileId:FILE}]})).json()).results[0].retry,true);
  s.g.busy=false;s.g.files[FILE]={id:FILE,size:'500',parents:['FOLDER']};s.g.insertErr={code:'57014'};assert.equal((await (await post(h,{action:'commit',items:[{ticket,fileId:FILE}]})).json()).results[0].retry,true);
  s.g.insertErr={code:'23503'};assert.equal((await (await post(h,{action:'commit',items:[{ticket,fileId:FILE}]})).json()).results[0].retry,false);
  for(const a of ['status','session','delete-file','download'])assert.equal((await post(h,{action:a})).status,401);
  assert.equal((await post(h,{action:'commit',items:[]})).status,400);
  const v=server({role:'user'}),r=await session(v.make(m));assert.ok(r.uploadUrl);assert.equal(r.ticket,undefined);
});

/* ---------- App: iPhone mô phỏng ---------- */
const code=src.slice(src.indexOf('  const UP_PAR='),src.indexOf('  const upPlates='))+src.slice(src.indexOf('  const upRedo='),src.indexOf('  /* vài trăm tệp × 10 luồng'));
function phone(){ /* phần nằm trong máy: sống qua các lần mở app */
  const P={items:new Map(),bytes:new Map(),held:0,dead:false,auto:true,removed:[],fail:null,dbl:0};
  P.call=async(m,a)=>{
    if(P.dead)return new Promise(()=>{});
    if(m==='info')return {version:1};
    if(m==='write'){P.bytes.set(a.id,(a.first?0:P.bytes.get(a.id))+Buffer.from(a.data,'base64').length);return;}
    if(m==='add'){assert.equal(P.bytes.get(a.id),a.size,'đủ dữ liệu');if([...P.items.values()].some(x=>x.name===a.name&&x.so===a.so))P.dbl++;P.items.set(a.id,{...a,st:'up',sent:0});return;}
    if(m==='renew'){const i=P.items.get(a.id);if(!i)throw Error('mất tệp');Object.assign(i,{url:a.url,st:'up',code:'',renewed:(i.renewed||0)+1});return;}
    if(m==='list')return {items:[...P.items.values()].filter(x=>x.uid===a.uid).map(x=>({...x}))};
    if(m==='remove'){for(const k of a.ids){P.removed.push(k);P.items.delete(k);}return;}
    if(m==='hold'){P.held=a.on;return;}
  };
  P.run=(n=1e9)=>{for(const i of P.items.values())if(i.st==='up'&&n-->0){const f=P.fail?.(i);if(f)Object.assign(i,{st:'err',...f});else Object.assign(i,{st:'ok',sent:i.size});}};
  return P;
}
function app(P,{ticket=true,ua='TascoApp/4',uid='u1'}={}){
  const T={painted:[],sessions:0,old:0,auth:[],vis:[],doc:null};const doc=T.doc={hidden:false,addEventListener:(e,f)=>T.vis.push(f)};
  const nav={userAgent:ua},root={navigator:nav,Capacitor:{isNativePlatform:()=>true,Plugins:{},nativePromise:(n,m,a)=>{assert.equal(n,'TascoBgUpload');return P.call(m,a);}},crypto:globalThis.crypto,
    TascoDrive:{status:async()=>({connected:true}),session:async(b,name)=>{T.sessions++;await wait(1);return {uploadUrl:'https://g/'+T.sessions,name,...(ticket?{ticket:'v'}:{})};},upload:async(b,o)=>{T.old++;return {id:'OLD'+T.old,name:o.name,size:b.size};}}};
  class FR{readAsDataURL(b){b.arrayBuffer().then(x=>{this.result='data:;base64,'+Buffer.from(x).toString('base64');this.onload();});}}
  new Function('window','FileReader',read('tasco-bg-upload.js'))(root,FR);
  const client={auth:{getUser:async()=>({data:{user:{email:'a'}}}),getSession:async()=>({data:{session:{user:{id:uid}}}}),onAuthStateChange:f=>{T.auth.push(f);return {data:{}};}},from:()=>({insert:async()=>({error:null}),select:()=>({in:async()=>({data:[{so_hs:'A',bien_xe:'48C08607'}]})})})};
  const api=new Function('root','client','document','navigator','localStorage','T',"let openSo='A';const getClient=()=>client,paintFiles=s=>T.painted.push(s),upPaint=()=>{},upSoon=()=>{},udPeek=()=>{},upPlates=new Map();let upSeq=0,upBusy=false,upUid='',upAuth=null,upView=null;const upJobs=[];"
    +code.replace(/  const upJobs=\[\];\n  let upSeq=0[^\n]*\n/,'')+'\nreturn {upAdd,upStop,upAgain,upSweep,upNeed,upActive,upJobs,upRedo,upCnt,bgBack,bgBoot,upPlates};')(root,client,doc,nav,{getItem:()=>null},T);
  const till=async f=>{for(let i=0;i<900&&!f();i++)await wait(5);assert.ok(f(),'quá giờ chờ');};
  return {...api,T,till,root,signIn:()=>{api.bgBoot();T.auth.forEach(f=>f('INITIAL_SESSION',{user:{id:uid}}));}};
}
const files=(n,p='a',size=60)=>Array.from({length:n},(_,i)=>new File(['x'.repeat(size)],p+i+'.jpg',{type:'image/jpeg'}));

test('app: giao hết cho iPhone rồi thoát, mở lại thấy đúng tiến độ và dọn sạch khi xong',async()=>{
  const P=phone(),a=app(P);a.upAdd('A','ho_so',files(30),false);a.upAdd('B','ton_that',files(5,'b'),false);
  assert.ok(a.upNeed());await a.till(()=>!a.upNeed()&&a.upJobs.length===2);assert.ok(a.upActive());
  assert.equal(P.items.size,35,'lượt sau được giao ngay, không chờ lượt trước tải xong');assert.equal(P.held,false);assert.equal(a.T.old,0);
  a.T.doc.hidden=true;P.run(12);   // thoát app: iPhone tải tiếp, trang web không còn
  const b=app(P);b.signIn();await b.till(()=>b.upJobs.length===2);assert.equal(b.upPlates.get('A'),'48C08607');
  await b.till(()=>b.upCnt(b.upJobs[0],'ok')===12);assert.equal(b.upNeed(),false);
  P.run();await b.till(()=>!b.upActive());assert.equal(b.T.sessions,0,'không xin tải lại');assert.deepEqual(b.T.painted,['A']);
  await wait(10);assert.equal(P.items.size,0);b.upSweep();assert.equal(b.upJobs.length,0);assert.equal(P.dbl,0);
});
test('app: phiên hết hiệu lực tự xin lại một lần; vẫn lỗi thì giữ để tải tiếp, không cần chọn lại ảnh',async()=>{
  const P=phone();P.fail=i=>i.name==='a1.jpg'&&(i.renewed||0)<2?{code:'session',msg:'Google từ chối tệp (mã 404)'}:null;
  const a=app(P),iv=setInterval(()=>P.run(),4);
  try{
    const j=a.upAdd('A','ho_so',files(4),false);await a.till(()=>j.st==='done');assert.equal(a.upCnt(j,'ok'),3);assert.equal(a.upCnt(j,'err'),1);assert.equal(P.items.size,1);
    j.items.forEach(x=>{x.f=null;});a.upAgain(j);await a.till(()=>j.st==='done'&&j.round===1);assert.equal(a.upCnt(j,'ok'),1);assert.equal(a.T.sessions,6);
  }finally{clearInterval(iv);}
});
test('app: hủy thì iPhone bỏ tệp; đăng xuất chỉ ẩn, iPhone vẫn tải nốt; tài khoản khác không thấy',async()=>{
  const P=phone(),a=app(P),j=a.upAdd('A','ho_so',files(6),false);await a.till(()=>j.handed);a.upStop(j);await a.till(()=>j.st==='done');assert.equal(P.items.size,0);assert.equal(a.upRedo(j).length,6);
  const k=a.upAdd('A','ho_so',files(6,'k'),false);await a.till(()=>k.handed);a.T.auth.forEach(f=>f('SIGNED_OUT',null));assert.equal(a.upJobs.length,0);assert.equal(P.items.size,6);
  const c=app(P,{uid:'u2'});c.signIn();await wait(40);assert.equal(c.upJobs.length,0);
});
test('app: web, vỏ cũ, vỏ không trả lời hoặc máy chủ không cấp phiếu thì tải như trước',async()=>{
  for(const o of [{ua:'TascoApp/3'},{ua:'Safari'},{ticket:false}]){const P=phone(),a=app(P,o),j=a.upAdd('A','ho_so',files(5),false);await a.till(()=>j.st==='done');assert.equal(a.T.old,5);assert.equal(a.upCnt(j,'ok'),5);assert.equal(P.items.size,0);}
  const P=phone();P.dead=true;const a=app(P),j=a.upAdd('A','ho_so',files(2),false);await a.till(()=>j.st==='done'||false).catch(()=>{});await wait(200);assert.equal(a.T.old,2);
});
test('app: tệp lớn chuyển từng khúc đủ dữ liệu',async()=>{
  const P=phone(),a=app(P),j=a.upAdd('A','ho_so',[new File([new Uint8Array(4_000_001)],'to.pdf',{type:'application/pdf'})],false);await a.till(()=>j.handed);assert.equal([...P.items.values()][0].size,4000001);a.upStop(j);
});
test('vỏ iOS: tệp Swift nằm trong dự án, app nối phiên nền lúc mở và khi iOS đánh thức',()=>{
  const p=read('native/ios/App/App.xcodeproj/project.pbxproj');for(const f of ['TascoBgUploader','TascoBgUploadPlugin'])assert.equal(p.split(f+'.swift in Sources').length,3);
  const d=read('native/ios/App/App/AppDelegate.swift');assert.match(d,/TascoBgUploader\.shared\.start\(\)/);assert.match(d,/handleEventsForBackgroundURLSession/);
  assert.match(read('native/ios/App/App/SceneDelegate.swift'),/TascoViewController\(\)/);assert.match(read('native/capacitor.config.json'),/TascoApp\/4/);
});
