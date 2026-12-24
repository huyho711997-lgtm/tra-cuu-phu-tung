// b226: tải ảnh lên Drive nhanh hơn — máy chủ nhớ thư mục hồ sơ, app chạy nhiều luồng tự điều chỉnh
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.join(__dirname,'..');
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* ---------- Máy chủ ---------- */
const FNURL='https://x.supabase.co/functions/v1/tasco-drive';
const ENV={SUPABASE_URL:'https://x.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'k',ALLOWED_ORIGINS:'https://app.test'};
const UID='11111111-2222-4333-8444-555555555555';
function drive(){
  const g={folders:[],n:0,calls:{list:0,create:0,session:0,token:0},gone:new Set(),onList:null,onSession:null};
  const CFG={id:1,client_id:'c',client_secret:'s',refresh_token:'r',folder_id:'F0',account_email:'a@b.c',connected_at:'t1'};
  g.cfg=CFG;
  g.createClient=()=>({auth:{getUser:async()=>({data:{user:{id:UID,email:'a@b.c'}},error:null})},
    from:t=>{const q={select:()=>q,eq:()=>q,upsert:async()=>({error:null}),maybeSingle:async()=>({error:null,data:t==='user_profiles'?{role:'user',status:'active'}:t==='tasco_drive_config'?{...CFG}:{so_hs:'x'}})};return q;}});
  g.fetchImpl=async(url,init={})=>{
    await wait(5);
    if(url.includes('oauth2')){g.calls.token++;return Response.json({access_token:'at',expires_in:3600});}
    if(url.includes('/upload/')){g.calls.session++;const b=JSON.parse(init.body),p=b.parents[0];const r=g.onSession&&g.onSession(g.calls.session);if(r)return r;
      if(g.gone.has(p))return new Response('{}',{status:404});return new Response('{}',{status:200,headers:{location:'https://up/'+p+'/'+g.calls.session}});}
    if(init.method==='POST'){g.calls.create++;const b=JSON.parse(init.body),id='D'+(++g.n);g.folders.push({id,name:b.name,parent:b.parents[0]});return Response.json({id});}
    g.calls.list++;const r=g.onList&&g.onList();if(r)return r;
    const q=new URL(url).searchParams.get('q'),m=/name = '(.*?)' and '(.*?)' in parents/.exec(q),f=g.folders.find(x=>x.name===m[1]&&x.parent===m[2]&&!g.gone.has(x.id));
    return Response.json({files:f?[{id:f.id}]:[]});
  };
  return g;
}
const load=()=>import(path.join(ROOT,'supabase/functions/tasco-drive/handler.mjs'));
const post=(h,b)=>h(new Request(FNURL,{method:'POST',headers:{origin:'https://app.test',authorization:'Bearer t','content-type':'application/json'},body:JSON.stringify({action:'session',name:'a.jpg',size:10,mime:'image/jpeg',claim:'TPAX/XCG-01/2026/0010604',category:'ton_that',...b})}));

test('máy chủ: nhiều ảnh cùng hồ sơ chỉ tìm thư mục một lần, không tạo trùng',async()=>{
  const m=await load(),g=drive(),h=m.createHandler({createClient:g.createClient,env:k=>ENV[k],fetchImpl:g.fetchImpl});
  const rs=await Promise.all(Array.from({length:10},()=>post(h,{})));
  for(const r of rs)assert.equal(r.status,200);
  assert.equal(g.calls.list,3);assert.equal(g.calls.create,3);assert.equal(g.calls.session,10);
  assert.deepEqual(g.folders.map(f=>f.name),['Dữ liệu TPAX','TPAX_XCG-01_2026_0010604','Ảnh tổn thất']);
  const urls=await Promise.all(rs.map(async r=>(await r.json()).uploadUrl));assert.ok(urls.every(u=>u.startsWith('https://up/D3/')));
  // Loại khác, hồ sơ khác có thư mục riêng
  const a=await (await post(h,{category:'ho_so'})).json(),b=await (await post(h,{claim:'TPAX/XCG-01/2026/0010605'})).json();
  assert.ok(a.uploadUrl.startsWith('https://up/D4/'));assert.ok(b.uploadUrl.startsWith('https://up/D6/'));
});
test('máy chủ: thư mục đang nhớ bị xóa thì tìm lại một lần rồi tải tiếp; đổi tài khoản Drive thì không dùng lại mã cũ',async()=>{
  const m=await load(),g=drive(),h=m.createHandler({createClient:g.createClient,env:k=>ENV[k],fetchImpl:g.fetchImpl});
  await post(h,{});g.gone.add('D3');
  const r=await post(h,{});assert.equal(r.status,200);assert.ok((await r.json()).uploadUrl.startsWith('https://up/D4/'));
  const n=g.calls.list;g.cfg.connected_at='t2';await post(h,{});assert.ok(g.calls.list>n);
});
test('máy chủ: Google bận báo RATE_LIMITED, không báo nhầm Drive đầy và không tạo thư mục trùng',async()=>{
  const m=await load(),g=drive(),h=m.createHandler({createClient:g.createClient,env:k=>ENV[k],fetchImpl:g.fetchImpl});
  g.onList=()=>new Response('{"error":{"errors":[{"reason":"userRateLimitExceeded","domain":"usageLimits"}],"message":"User rate limit exceeded. quota"}}',{status:403});
  let r=await post(h,{});assert.equal(r.status,429);assert.equal((await r.json()).code,'RATE_LIMITED');assert.equal(g.calls.create,0);
  g.onList=null;r=await post(h,{});assert.equal(r.status,200,'lỗi không bị nhớ lại');
  g.onSession=()=>new Response('{"error":{"errors":[{"reason":"rateLimitExceeded"}],"message":"quota"}}',{status:403});
  r=await post(h,{});assert.equal((await r.json()).code,'RATE_LIMITED');
  g.onSession=()=>new Response('{"error":{"errors":[{"reason":"storageQuotaExceeded"}]}}',{status:403});
  r=await post(h,{});assert.equal((await r.json()).code,'DRIVE_FULL');
});

/* ---------- App ---------- */
const src=fs.readFileSync(path.join(ROOT,'tasco-tpax-claims.js'),'utf8');
const code=src.slice(src.indexOf('  const UP_PAR='),src.indexOf('  async function uploadFiles(so,cat,files){'));
function app({upload,insert,now}){
  const rows=[],doc={hidden:false,addEventListener(){},createElement(){throw Error('không nén trong test này');}};
  const client={auth:{getUser:async()=>({data:{user:{email:'a@b.c'}}})},from:()=>({insert:async r=>{const e=insert&&insert(r,rows);if(e)return {error:e};rows.push(r);return {error:null};}})};
  const root={TascoDrive:{status:async()=>({connected:true}),upload}};
  const api=new Function('root','client','document','navigator','localStorage','Date',code+'\nreturn {upRun,upExif,UP_PAR,UP_MIN,upFrac};')(root,client,doc,{},{getItem:()=>null},now?{now}:Date);
  return {...api,rows};
}
const files=n=>Array.from({length:n},(_,i)=>new File(['x'.repeat(100)],'a'+i+'.jpg',{type:'image/jpeg'}));

test('app: tệp đầu mở thư mục trước, sau đó chạy đủ luồng và tải hết',async()=>{
  let run=0,max=0,before=0,first=true;
  const a=app({upload:async(b,o)=>{run++;max=Math.max(max,run);if(first){first=false;await wait(30);before=run;}o.onProgress(0,100);await wait(8);run--;return {id:o.name,name:o.name,size:100};}});
  const r=await a.upRun('S','ton_that',files(60),{shrink:false});
  assert.equal(before,1,'chỉ một tệp chạy khi thư mục chưa mở');assert.equal(max,a.UP_PAR);
  assert.ok(r.every(x=>x.st==='ok'));assert.equal(new Set(a.rows.map(x=>x.drive_file_id)).size,60);
});
test('app: Google bận thì giảm luồng, chạy êm lại thì tăng dần, không sót tệp',async()=>{
  let run=0,i=0,T=1e6;const seen=[];
  const a=app({now:()=>T,upload:async(b,o)=>{run++;const k=i++;seen.push(run);o.onProgress(0,100);if(k===12||k===13)o.onBusy('RATE_LIMITED');if(k===50)T+=6000;await wait(5);run--;return {id:o.name,name:o.name,size:100};}});
  const r=await a.upRun('S','ton_that',files(140),{shrink:false});
  assert.ok(r.every(x=>x.st==='ok'));
  assert.equal(Math.max(...seen.slice(24,50)),a.UP_PAR-2,'hai tệp báo bận cùng lúc chỉ giảm một nấc');assert.equal(Math.max(...seen.slice(90)),a.UP_PAR);
});
test('app: ghi danh sách lỗi mạng thì thử lại; tệp đã ở trên Drive thì tải tiếp không đẩy trùng',async()=>{
  let up=0,fail=true;
  const a=app({upload:async(b,o)=>{up++;o.onProgress(100,100);return {id:o.name,name:o.name,size:100};},insert:r=>r.name==='a1.jpg'&&fail?{code:'42501',message:'chặn'}:null});
  const fs3=files(3);let r=await a.upRun('S','ho_so',fs3,{shrink:false});
  assert.deepEqual(r.map(x=>x.st),['ok','err','ok']);assert.equal(up,3);
  fail=false;r=await a.upRun('S','ho_so',[fs3[1]],{shrink:false});assert.equal(r[0].st,'ok');assert.equal(up,3,'không đẩy lại tệp đã có trên Drive');
  let n=0;const b=app({upload:async(x,o)=>({id:o.name,name:o.name,size:100}),insert:()=>n++===0?{message:'Failed to fetch'}:{code:'23505'}});
  r=await b.upRun('S','ho_so',files(1),{shrink:false});assert.equal(r[0].st,'ok');assert.equal(n,2);
});
test('app: hủy giữa chừng thì dừng hẳn, không treo; danh sách rỗng cũng kết thúc',async()=>{
  const ctl=new AbortController();let i=0;
  const a=app({upload:async(b,o)=>{o.onProgress(0,100);if(++i===15)ctl.abort();await wait(5);if(ctl.signal.aborted)throw {code:'ABORTED'};return {id:o.name,name:o.name,size:100};}});
  const r=await a.upRun('S','ho_so',files(50),{shrink:false,signal:ctl.signal});
  assert.ok(r.every(x=>x.st==='ok'||x.st==='cancel'));assert.ok(r.filter(x=>x.st==='cancel').length>=35);
  assert.deepEqual(await a.upRun('S','ho_so',[],{shrink:false}),[]);
});
test('app: EXIF giữ nguyên giờ chụp, chiều xoay về thẳng',async()=>{
  const a=app({upload:async()=>({})});
  for(const le of [true,false]){
    const seg=new Uint8Array(2+2+6+8+2+12+4+20),v=new DataView(seg.buffer);v.setUint16(0,0xFFE1);v.setUint16(2,seg.length-2);seg.set([69,120,105,102,0,0],4);
    v.setUint16(10,le?0x4949:0x4D4D);v.setUint16(12,42,le);v.setUint32(14,8,le);v.setUint16(18,1,le);v.setUint16(20,0x0112,le);v.setUint16(22,3,le);v.setUint32(24,1,le);v.setUint16(28,6,le);
    seg.set(new TextEncoder().encode('2026:12:25 00:40:00'),36);
    const f=new File([new Uint8Array([0xFF,0xD8]),new Uint8Array([0xFF,0xE0,0,4,0,0]),seg,new Uint8Array([0xFF,0xDA,0,2])],'a.jpg');
    const out=await a.upExif(f);assert.equal(new DataView(out.buffer).getUint16(28,le),1);assert.match(new TextDecoder().decode(out),/2026:12:25 00:40:00/);
  }
  assert.equal(await a.upExif(new File(['png'],'a.png')),null);
});
