/* b236: xem ảnh Drive không giữ cả bộ ảnh gốc trong bộ nhớ (hồ sơ 160 ảnh làm iPhone đóng app) */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ROOT=path.join(__dirname,'..'),src=fs.readFileSync(path.join(ROOT,'tasco-tpax-claims.js'),'utf8'),html=fs.readFileSync(path.join(ROOT,'mobile.html'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i+5));};
const tick=()=>new Promise(r=>setTimeout(r,5));
function client(drive){
  const live=new Set();let n=0;const ctx={root:{TascoDrive:drive},URL:{createObjectURL:()=>{const u='blob:'+(++n);live.add(u);return u;},revokeObjectURL:u=>live.delete(u)},queueMicrotask,Promise,
    createImageBitmap:async()=>({width:4000,height:3000,close(){}}),document:{createElement:()=>({getContext:()=>({drawImage(){}}),toBlob:f=>f({small:1})})}};
  vm.createContext(ctx);vm.runInContext(take('  const blobs=new Map();','  /* ---------- dữ liệu')+'\n;Object.assign(globalThis,{thumbUrl,blobUrl,blobs,thumbs,clearBlobs})',ctx);return {ctx,live};
}
test('ảnh nhỏ: mỗi ảnh lấy một lần, tối đa 6 cùng lúc, không đụng ảnh gốc',async()=>{
  let run=0,max=0,n=0;const {ctx}=client({thumb:async()=>{n++;run++;max=Math.max(max,run);await tick();run--;return {};},download:async()=>assert.fail('không tải ảnh gốc')});
  const ids=Array.from({length:40},(_,i)=>'f'+i),a=await Promise.all([...ids,...ids].map(x=>ctx.thumbUrl(x)));
  assert.equal(n,40);assert.equal(max,6);assert.equal(a[0],a[40]);await ctx.thumbUrl('f0');assert.equal(n,40);
});
test('Drive chưa có ảnh nhỏ thì tự thu nhỏ lần lượt; lỗi mạng thì báo lỗi, không tải ảnh gốc',async()=>{
  let run=0,max=0,full=0;const {ctx}=client({thumb:async id=>{throw Object.assign(Error('x'),{code:id==='net'?'NETWORK':'NO_THUMB'});},download:async()=>{full++;run++;max=Math.max(max,run);await tick();run--;return {};}});
  await Promise.all(['a','b','c'].map(x=>ctx.thumbUrl(x)));assert.equal(full,3);assert.equal(max,1);
  await assert.rejects(ctx.thumbUrl('net'));assert.equal(full,3);
});
test('ảnh gốc chỉ giữ 4 ảnh gần nhất; đóng thì trả hết bộ nhớ',async()=>{
  const {ctx,live}=client({download:async()=>({}),thumb:async()=>({})});
  for(let i=0;i<12;i++)await ctx.blobUrl('f'+i);assert.equal(live.size,4);assert.ok(ctx.blobs.has('f11')&&!ctx.blobs.has('f0'));
  await ctx.thumbUrl('t');ctx.clearBlobs();assert.equal(live.size,0);
});
test('không còn chỗ nào nạp ảnh gốc cho ô nhỏ hoặc tải cả bộ trước khi mở',()=>{
  assert.equal((src.match(/blobUrl\(/g)||[]).length,2);
  const open=take('  async function openFile(fid){','  /* ---------- Ảnh hồ sơ trên TPAX');assert.doesNotMatch(open,/Promise\.all|slice\(0,60\)/);assert.match(open,/load:async signal=>/);
  assert.match(html,/Math\.abs\(i-index\)>1\)dropFull/);
});
const FNURL='https://x.supabase.co/functions/v1/tasco-drive';
async function server({link='https://lh3.googleusercontent.com/drive-storage/abc=s220',img=()=>new Response('jpg',{headers:{'content-type':'image/jpeg'}}),row={mime:'image/jpeg',size:10,name:'a'}}={}){
  const m=await import(path.join(ROOT,'supabase/functions/tasco-drive/handler.mjs')),calls=[];
  const createClient=()=>({auth:{getUser:async()=>({data:{user:{id:'11111111-2222-4333-8444-555555555555'}},error:null})},from:t=>{const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({error:null,data:t==='user_profiles'?{role:'user',status:'active'}:t==='tasco_drive_config'?{refresh_token:'r',client_id:'c',client_secret:'s'}:row})};return q;}});
  const h=m.createHandler({createClient,env:k=>({SUPABASE_URL:'https://x.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'k',ALLOWED_ORIGINS:'https://app.test'})[k],fetchImpl:async(u,i={})=>{calls.push([u,i.headers?.Authorization]);if(u.includes('oauth2'))return Response.json({access_token:'at'});if(u.includes('fields=thumbnailLink'))return Response.json(link?{thumbnailLink:link}:{});return img();}});
  return {calls,go:b=>h(new Request(FNURL,{method:'POST',headers:{origin:'https://app.test',authorization:'Bearer t','content-type':'application/json'},body:JSON.stringify({action:'thumb',fileId:'abcdefghijkl',...b})}))};
}
test('máy chủ: trả ảnh nhỏ đúng cỡ, giới hạn cỡ',async()=>{
  const s=await server(),r=await s.go({size:360});assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'image/jpeg');assert.equal(await r.text(),'jpg');
  assert.equal(s.calls.at(-1)[0],'https://lh3.googleusercontent.com/drive-storage/abc=s360');assert.ok(!s.calls.some(c=>c[0].includes('alt=media')));
  await s.go({size:99999});assert.ok(s.calls.at(-1)[0].endsWith('=s1600'));
});
test('máy chủ: chưa có ảnh nhỏ, đường dẫn lạ, không phải ảnh thì báo NO_THUMB; tệp lạ thì 404',async()=>{
  for(const o of [{link:''},{link:'https://evil.test/a=s220'},{link:'https://googleusercontent.com.evil.test/a'},{img:()=>new Response('x',{headers:{'content-type':'text/html'}})},{img:()=>new Response('x',{status:404})}]){
    const s=await server(o),r=await s.go({});assert.equal((await r.json()).code,'NO_THUMB');assert.ok(!s.calls.some(c=>/evil/.test(c[0])));
  }
  const s=await server({row:null});assert.equal((await (await s.go({})).json()).code,'FILE_NOT_FOUND');
});
