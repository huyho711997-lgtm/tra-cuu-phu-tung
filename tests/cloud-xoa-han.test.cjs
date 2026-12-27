// b373: xoá ảnh Cloud phải xoá cả file trên Cloudinary
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const load=()=>import(pathToFileURL(path.join(__dirname,'../supabase/functions/delete-personal-photos/core.mjs')).href);
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const row=(n,x={})=>({id:id(n),cloud_name:'abc',public_id:'p'+n,secure_url:'https://res.cloudinary.com/abc/image/upload/p'+n+'.jpg',...x});
function deps(rows,o={}){
  const log={destroy:[],removed:[]};
  return {log,rows:async ids=>rows.filter(r=>ids.includes(r.id)),shared:async()=>o.shared||[],
    destroy:async(k,p)=>{log.destroy.push([k,p]);if(o.boom)throw Error('lỗi mạng');return Object.fromEntries(p.map(x=>[x,o.state?.[x]||'deleted']));},
    remove:async ids=>{log.removed.push(...ids);return {deleted:ids,denied:[]};}};
}
test('xoá file trước, chỉ xoá dữ liệu của ảnh đã xoá file; video xoá đúng loại',async()=>{
  const {deletePhotos}=await load();
  const d=deps([row(1),row(2),row(3,{secure_url:'https://res.cloudinary.com/abc/video/upload/p3.mp4'}),row(4,{cloud_name:'khac'})],{state:{p2:'error'}});
  const out=await deletePhotos([id(1),id(2),id(3),id(4),id(5)],'abc',d);
  assert.deepEqual(d.log.destroy,[['image',['p1','p2']],['video',['p3']]]);
  assert.deepEqual(out.deleted.sort(),[id(1),id(3),id(5)]);assert.deepEqual(out.failed.map(f=>f.id).sort(),[id(2),id(4)]);
});
test('Cloudinary lỗi thì giữ nguyên dữ liệu; file dùng chung không bị xoá; đầu vào sai bị từ chối',async()=>{
  const {deletePhotos}=await load();
  const d=deps([row(1)],{boom:true}),out=await deletePhotos([id(1)],'abc',d);
  assert.deepEqual(d.log.removed,[]);assert.equal(out.failed[0].message,'lỗi mạng');
  const s=deps([row(1)],{shared:['p1']});await deletePhotos([id(1)],'abc',s);assert.deepEqual(s.log.destroy,[]);assert.deepEqual(s.log.removed,[id(1)]);
  await assert.rejects(deletePhotos(['x'],'abc',deps([])),{status:400});await assert.rejects(deletePhotos([],'abc',deps([])),{status:400});
});
test('app bật xoá hẳn và gửi theo lô 100 để đỡ tốn lượt gọi Cloudinary',()=>{
  const mob=fs.readFileSync(path.join(__dirname,'../mobile.html'),'utf8');
  assert.match(mob,/const TASCO_DELETE_CLOUD_ASSETS = true;/);assert.match(mob,/start\+=100\)\{\s*const batch=ids\.slice\(start,start\+100\)/);
});
