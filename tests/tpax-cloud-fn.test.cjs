'use strict';
/* b130: Edge Function tasco-tpax-cloud — chữ ký Cloudinary khớp SDK, chỉ admin, bộ ảnh giữ 1 ngày rồi xoá trên Cloudinary. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const path=require('path');
const load=()=>import(path.join(__dirname,'..','supabase','functions','tasco-tpax-cloud','handler.mjs'));

test('chữ ký khớp vector của SDK Cloudinary (cloudinary@2, secret "abcd")',async()=>{
  const m=await load();
  assert.equal(await m.signParams({public_id:'tpax/k9/123',timestamp:1700000000,type:'authenticated',overwrite:'true',transformation:'c_limit,h_2000,w_2000,q_80'},'abcd'),'f55b3e6b0c70aa2b5632def38cf6a297a49dc2f8');
  assert.equal(await m.signedUrl({cloud:'demo',secret:'abcd',publicId:'tpax/k9/123'}),'https://res.cloudinary.com/demo/image/authenticated/s--HuUZY2KB--/tpax/k9/123.jpg');
  assert.equal(await m.signedUrl({cloud:'demo',secret:'abcd',publicId:'tpax/k9/123',t:'c_limit,h_400,w_400,q_auto'}),'https://res.cloudinary.com/demo/image/authenticated/s---p1kj7op--/c_limit,h_400,w_400,q_auto/tpax/k9/123.jpg');
});

/* Supabase giả tối thiểu cho các câu truy vấn của hàm */
function fakeDb({role='admin',sets=[],photos=[]}={}){
  const db={sets:[...sets],photos:[...photos]};
  const q=t=>{const st={f:[],op:'select'};const o={};
    o.select=()=>o;o.eq=(k,v)=>{st.f.push(r=>r[k]===v);return o;};o.gt=(k,v)=>{st.f.push(r=>r[k]>v);return o;};o.lt=(k,v)=>{st.f.push(r=>r[k]<v);return o;};
    o.order=()=>o;o.limit=n=>{st.n=n;return o;};
    const rows=()=>(t==='tpax_cloud_sets'?db.sets:t==='tpax_cloud_photos'?db.photos:[]).filter(r=>st.f.every(f=>f(r)));
    o.maybeSingle=()=>Promise.resolve({data:t==='user_profiles'?{role,status:'active'}:null,error:null});
    o.insert=row=>{db.sets.push(row);return Promise.resolve({error:null});};
    o.delete=()=>{st.op='del';return o;};
    o.then=(res,rej)=>{let r;if(st.op==='del'){const del=rows();db.sets=db.sets.filter(x=>!del.includes(x));db.photos=db.photos.filter(p=>db.sets.some(s=>s.token===p.token));r={error:null};}else{r={data:rows().slice(0,st.n||1e9),error:null};}return Promise.resolve(r).then(res,rej);};
    return o;};
  return {db,createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'11111111-1111-1111-1111-111111111111'}},error:null})},from:q})};
}
const ENV={SUPABASE_URL:'https://x.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'srv',CLOUDINARY_CLOUD_NAME:'demo',CLOUDINARY_API_KEY:'123',CLOUDINARY_API_SECRET:'abcd'};
const call=(h,body)=>h(new Request('https://x/fn',{method:'POST',headers:{authorization:'Bearer t','content-type':'application/json'},body:JSON.stringify(body)})).then(async r=>({status:r.status,body:await r.json()}));
const T0=Date.parse('2026-12-21T15:00:00Z'),SO='TPAX/XCG-01/2026/0008865';

test('sign-upload: tạo bộ ảnh giữ đúng 1 ngày, chữ ký riêng tư, dùng lại bộ còn hạn',async()=>{
  const m=await load(),f=fakeDb();
  const h=m.createHandler({createClient:f.createClient,env:k=>ENV[k],now:()=>T0,fetchImpl:async()=>{throw Error('không gọi Cloudinary');}});
  const r=await call(h,{action:'sign-upload',so:SO,bts:[5,6,6]});
  assert.equal(r.status,200);
  assert.equal(f.db.sets.length,1);
  assert.equal(Date.parse(f.db.sets[0].expires_at)-T0,24*3600*1000,'giữ 1 ngày');
  assert.equal(r.body.items.length,2,'bỏ bt trùng');
  const it=r.body.items[0];
  assert.equal(it.fields.type,'authenticated');
  assert.equal(it.fields.public_id,'tpax/'+r.body.token+'/5');
  assert.equal(it.fields.api_key,'123');
  assert.ok(!JSON.stringify(r.body).includes('abcd'),'không lộ secret');
  const {signature,api_key,...p}=it.fields;assert.equal(signature,await m.signParams(p,'abcd'));
  const r2=await call(h,{action:'sign-upload',so:SO,bts:[7]});
  assert.equal(r2.body.token,r.body.token);assert.equal(f.db.sets.length,1);
});

test('urls: chỉ ký ảnh của bộ còn hạn, đúng tiền tố; không phải admin bị chặn',async()=>{
  const m=await load(),tok='a'.repeat(24),other='b'.repeat(24);
  const f=fakeDb({sets:[{token:tok,so_hs:SO,created_at:'2026-12-21T14:00:00.000Z',expires_at:'2026-12-22T14:00:00.000Z'}],
    photos:[{token:tok,so_hs:SO,bt:5,public_id:'tpax/'+tok+'/5'},{token:tok,so_hs:SO,bt:6,public_id:'tpax/'+other+'/6'}]});
  const h=m.createHandler({createClient:f.createClient,env:k=>ENV[k],now:()=>T0,fetchImpl:async()=>{throw Error('x');}});
  const r=await call(h,{action:'urls',so:SO});
  assert.equal(r.body.items.length,1);
  assert.match(r.body.items[0].grid,/\/image\/authenticated\/s--[A-Za-z0-9_-]{8}--\/c_limit,h_480,w_480,q_auto\/tpax\/a{24}\/5\.jpg$/);
  assert.match(r.body.items[0].view,/\/image\/authenticated\/s--[A-Za-z0-9_-]{8}--\/tpax\/a{24}\/5\.jpg$/);
  const g=fakeDb({role:'user'});
  const h2=m.createHandler({createClient:g.createClient,env:k=>ENV[k]});
  assert.equal((await call(h2,{action:'urls',so:SO})).status,403);
});

test('hết 1 ngày: xoá ảnh trên Cloudinary theo tiền tố rồi mới xoá bộ; Cloudinary lỗi thì giữ để xoá lại',async()=>{
  const m=await load(),tok='c'.repeat(24);
  const mk=()=>fakeDb({sets:[{token:tok,so_hs:SO,created_at:'2026-12-20T10:00:00.000Z',expires_at:'2026-12-21T10:00:00.000Z'}],photos:[{token:tok,so_hs:SO,bt:1,public_id:'tpax/'+tok+'/1'}]});
  const f=mk(),calls=[];
  const h=m.createHandler({createClient:f.createClient,env:k=>ENV[k],now:()=>T0,fetchImpl:async(u,i)=>{calls.push([i.method,u,i.headers.Authorization]);return new Response(JSON.stringify({deleted:{},partial:false}),{status:200});}});
  const r=await call(h,{action:'urls',so:SO});
  assert.deepEqual(r.body.items,[],'bộ hết hạn không còn hiện');
  assert.equal(calls[0][0],'DELETE');
  assert.equal(calls[0][1],'https://api.cloudinary.com/v1_1/demo/resources/image/authenticated?prefix='+encodeURIComponent('tpax/'+tok+'/'));
  assert.equal(calls[0][2],'Basic '+btoa('123:abcd'));
  assert.equal(f.db.sets.length,0);assert.equal(f.db.photos.length,0);
  const g=mk();
  const h2=m.createHandler({createClient:g.createClient,env:k=>ENV[k],now:()=>T0,fetchImpl:async()=>new Response('{}',{status:500})});
  await call(h2,{action:'cleanup'});
  assert.equal(g.db.sets.length,1,'Cloudinary lỗi: giữ bộ để lần sau xoá');
});
