const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const V=require('../tasco-tpax-video.js');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');

test('b466: mục Video hiện số video, cỡ tệp, lỗi; app đã nạp bản mới',()=>{
  const h=V.html({v:{videos:[{bt:'1',ngay:'31/12/2026 11:34',size:4750000}]},open:true});
  assert.ok(h.includes('1 video trên TPAX')&&h.includes('tp-cd-gon')&&h.includes('tp-cd-ic')&&h.includes('4,5 MB')&&h.includes('31/12 11:34'));
  assert.ok(V.html({v:{videos:[]}}).includes('Chưa có video trên TPAX'));
  assert.ok(V.html({v:{videos:[{bt:'1',ngay:'a',size:1}]}}).includes('class="tp-cd-go"'));
  assert.ok(V.html({err:'<x>'}).includes('&lt;x&gt;'));
  assert.equal(V.ready({path:'cld:a:b',up:new Date(Date.now()-25*3600000).toISOString()}),false);
  assert.ok(R('mobile.html').includes('tasco-tpax-video.js?v=469-video-dong-bo'));
  assert.ok(R('tasco-tpax-claims.js').includes('data-tp-video'));
});

test('b466: hàm video chỉ cho quản trị viên, ký đúng loại và xoá video quá 1 ngày',async()=>{
  const {createHandler}=await import('../supabase/functions/tasco-tpax-video/handler.mjs');
  let role='staff';const calls=[],now=Date.parse('2027-01-03T00:00:00Z');
  const q={select:()=>q,eq:()=>q,maybeSingle:async()=>({data:{role,status:'active'}})};
  const h=createHandler({createClient:()=>({auth:{getUser:async()=>({data:{user:{id:'u'}}})},from:()=>q}),env:k=>({CLOUDINARY_CLOUD_NAME:'c',CLOUDINARY_API_KEY:'k',CLOUDINARY_API_SECRET:'s'})[k],now:()=>now,
    fetchImpl:async(url,o={})=>{calls.push([url,o.method||'GET']);return new Response(JSON.stringify({resources:[{public_id:'tpax-video/old',created_at:'2027-01-01T00:00:00Z'},{public_id:'tpax-video/new',created_at:'2027-01-02T23:00:00Z'}]}));}});
  const call=async b=>{const r=await h(new Request('http://x',{method:'POST',headers:{authorization:'Bearer t'},body:JSON.stringify(b)}));return [r.status,await r.json()];};
  assert.equal((await call({action:'video-prune'}))[0],403);
  role='admin';
  const [,s]=await call({action:'video-sign',so:'TPAX/XCG-01/2026/0009827',bt:'20461231863118'});
  assert.ok(s.uploadUrl.endsWith('/video/upload')&&s.fields.type==='authenticated'&&/^cld:c:[a-f0-9]{24}$/.test(s.path));
  const [,u]=await call({action:'video-urls',paths:[s.path]});
  assert.match(u.urls[s.path],/\/video\/authenticated\/s--.{8}--\/tpax-video\/[a-f0-9]{24}\.mp4$/);
  const [,p]=await call({action:'video-prune'});
  assert.equal(p.deleted,1);
  const del=calls.find(c=>c[1]==='DELETE')[0];assert.ok(del.includes('old')&&!del.includes('%2Fnew'));
});

