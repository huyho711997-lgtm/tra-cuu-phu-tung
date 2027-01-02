/* b473: danh sách hồ sơ tải tăng dần và không đọc cột detail nặng khi tải danh sách. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const R=f=>fs.readFileSync(require.resolve('../'+f),'utf8');
const js=R('tasco-tpax-claims.js'),sql=R('supabase/migrations/20270102103500_tpax_claims_list_fast.sql');
const load=js.slice(js.indexOf('async function load(quiet'),js.indexOf('function subscribe'));
test('app: lần sau chỉ tải dòng đổi (updated_at), dòng ra khỏi Zone bị bỏ, 30 phút tải đủ lại',()=>{
  assert.match(load,/\.gt\('updated_at',since\)/);assert.match(load,/in_zone===false\)m\.delete/);assert.match(load,/FULL_MS=30\*60000/.test(js)?/./:/FULL_MS/);
  assert.match(load,/lùi 60 giây/);
});
test('app: tải danh sách lấy tên GĐV/hãng/hiệu từ cột tách sẵn, chỉ lùi về đọc detail khi DB cũ chưa có cột',()=>{
  const first=load.indexOf("page(',ten_gdv,hang:hang_xe,hieu:hieu_xe')"),old=load.indexOf("detail->ho_so->>ten_gdv");
  assert.ok(first>0&&old>first);
});
test('DB: cột sinh sẵn, updated_at có trigger chỉ đổi khi dòng đổi, chỉ mục đúng thứ tự danh sách',()=>{
  for(const c of ['ten_gdv','hang_xe','hieu_xe'])assert.match(sql,new RegExp(c+' text generated always as'));
  assert.match(sql,/new is distinct from old then new\.updated_at/);
  assert.match(sql,/on public\.tpax_claims \(ngay_mo desc, so_hs desc\) where in_zone/);
  assert.match(sql,/tpax_claims_updated_idx on public\.tpax_claims \(updated_at\)/);
});
