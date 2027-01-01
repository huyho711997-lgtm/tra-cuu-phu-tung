'use strict';
/* b431: nút soát toàn bộ giấy tờ và hàng "Soát lại" của thẻ soát chạy lại bản soát LV2 trên máy trung gian (lệnh soat_lv2) */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const soat=require('../tasco-tpax-soat.js');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8').replace(/\r/g,'');
const src=R('tasco-tpax-claims.js');
const V={v:1,trinh:'30/12/2026 07:02',at:'2026-12-30T00:05:00Z',du:true,muc:[{k:'phi',t:'Phí',st:'ok',ly_do:'Đã đóng'},{k:'lop',t:'Cỡ lốp',st:'soat',ly_do:'Lệch'}]};

test('thẻ soát: có quyền thì có hàng Soát lại, không quyền thì như cũ',()=>{
  assert.match(soat.html(V,{run:{can:true}}),/data-soat-run[^>]*>.*Chạy lại bản soát theo luật LV2.*Soát lại/);
  assert.ok(!soat.html(V,{}).includes('data-soat-run'));assert.ok(!soat.html(V,{run:{can:false}}).includes('data-soat-run'));
});
test('đang soát lại: nút khoá, có vòng quay, kết quả cũ mờ đi; lỗi hiện ngay trên nút',()=>{
  const h=soat.html(V,{run:{can:true,busy:true,msg:'cũ'}});
  assert.match(h,/data-soat-run disabled aria-busy="true"/);assert.match(h,/tp-docup-spin/);assert.match(h,/tp-soat is-wait is-run/);assert.ok(!h.includes('tp-soat-err'),'đang chạy thì không hiện lỗi cũ');
  assert.match(soat.html(V,{run:{can:true,msg:'Máy <b>'}}),/class="tp-soat-err" role="alert">Máy &lt;b&gt;/);
});
test('chưa có bản soát hoặc bản của lần trình trước: vẫn cho bấm Soát ngay',()=>{
  for(const v of [null,undefined,{v:1,muc:[]}])assert.match(soat.html(v,{run:{can:true}}),/Chưa có bản soát.*Soát ngay/);
  assert.match(soat.html(V,{trinh:'29/12/2026 08:00',run:{can:true}}),/của lần trình trước/);
  assert.equal(soat.html(null,{}),'');assert.equal(soat.html(V,{trinh:'29/12/2026 08:00'}),'');
});

/* chạy thử soatRun với client giả */
const part=src.slice(src.indexOf('  const soatJ=new Map()'),src.indexOf('  async function dgLoad(so){'));
function make({insertErr,wait={ok:true,msg:'Soát xong: 1 mục cần soát'},newAt='2026-12-30T00:20:00Z',pending=null}={}){
  const calls={insert:[],paint:0,toast:[]},st={soat:{...V}};
  const client={from:t=>{
    const q={_t:t,select(){return q;},eq(){return q;},in(){return q;},gte(){return q;},order(){return q;},limit(){return Promise.resolve({data:pending?[{id:pending}]:[]});},
      insert(v){calls.insert.push(v);return {select:()=>({single:async()=>insertErr?{error:{message:insertErr}}:{data:{id:'J1'}}})};},
      maybeSingle:async()=>({data:{v:{...V,at:newAt,muc:[V.muc[0]]}}})};return q;}};
  const env={client,dgGet:()=>st,dgStage:()=>({k:'wait'}),openSo:'S',rows:[{so_hs:'S',duyet:{trinh:V.trinh}}],dgPaint:()=>{calls.paint++;},tpToast:m=>calls.toast.push(m),phWait:async(id)=>{calls.waitId=id;return wait;},setInterval:()=>1,clearInterval:()=>{}};
  const api=new Function(...Object.keys(env),part+';return {soatRun,soatRunOf,soatResume,soatJ};')(...Object.values(env));
  return {...api,calls,st};
}
test('gửi đúng lệnh soat_lv2 kèm lần trình, đọc kết quả mới về thẻ',async()=>{
  const a=make();const p=a.soatRun('S');assert.equal(a.soatRunOf('S').busy,true);await p;
  assert.deepEqual(a.calls.insert[0],{kind:'soat_lv2',so_hs:'S',changes:{trinh:V.trinh,force:true},before:{}});
  assert.equal(a.st.soat.at,'2026-12-30T00:20:00Z');assert.equal(a.soatRunOf('S').busy,false);assert.equal(a.soatRunOf('S').msg,'');assert.match(a.calls.toast[0],/Soát xong/);
});
test('bấm hai lần khi đang soát: chỉ một lệnh',async()=>{const a=make();const p=a.soatRun('S');a.soatRun('S');await p;assert.equal(a.calls.insert.length,1);});
test('máy chủ chưa có loại lệnh / extension cũ: báo rõ việc cần làm',async()=>{
  let a=make({insertErr:'new row violates check constraint "tpax_jobs_kind_check"'});await a.soatRun('S');assert.match(a.soatRunOf('S').msg,/migration b431/);
  a=make({wait:{ok:false,msg:'Extension trên máy trung gian là bản cũ, chưa hỗ trợ lệnh này.'}});await a.soatRun('S');assert.match(a.soatRunOf('S').msg,/lời giao b431/);
  a=make({wait:{ok:false,msg:'Chờ quá lâu — kiểm tra tab claim.tpax.vn đã mở trên máy trung gian chưa.'}});await a.soatRun('S');assert.match(a.soatRunOf('S').msg,/Chờ quá lâu/);
});
test('mở lại hồ sơ khi lệnh cũ còn chạy: chờ tiếp lệnh đó, không gửi lệnh mới',async()=>{
  const a=make({pending:'J0'});a.soatResume('S');await new Promise(r=>setTimeout(r,5));await new Promise(r=>setTimeout(r,5));
  assert.equal(a.calls.insert.length,0);assert.equal(a.calls.waitId,'J0');
});
test('nút AI soát toàn bộ cũng chạy lại bản soát LV2; hàng Soát lại có xử lý bấm',()=>{
  assert.match(src,/\[data-chk-all\]'\)\)\{chkAll\(openSo\);[^}]*soatRun\(openSo\);return true;\}/);
  assert.match(src,/\[data-soat-run\]'\)\)\{soatRun\(openSo\);return true;\}/);
  assert.match(src,/run:soatRunOf\(openSo\)/);
});
test('migration thêm soat_lv2, giữ đủ loại lệnh cũ',()=>{
  const old=R('supabase/migrations/20261229060000_tpax_jobs_kind_photo_del.sql').match(/array\[(.*?)\]/)[1].split(',');
  const neu=R('supabase/migrations/20261230010000_tpax_jobs_kind_soat_lv2.sql').match(/array\[(.*?)\]/)[1].split(',');
  for(const k of old)assert.ok(neu.includes(k),k);assert.ok(neu.includes("'soat_lv2'"));
});
test('đã nạp bản mới trong app',()=>{const m=R('mobile.html');for(const f of ['tasco-tpax-soat.js?v=434-soat-gon','tasco-tpax-claims.js?v=464-bang-trang-thai','tasco-tpax-claims.css?v=464-bang-trang-thai'])assert.ok(m.includes(f),f);});
