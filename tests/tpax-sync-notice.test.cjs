'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const sync=require('../server/case-web-push/windows/tpax-sync.cjs');
const notice=require('../tasco-case-notice.js');
const inbox=require('../server/case-web-push/windows/inbox.cjs');
const {withInbox}=require('../server/case-web-push/windows/inbox-rules.cjs');

const NOW=Date.parse('2026-12-21T07:00:00Z');
const ago=m=>new Date(NOW-m*60000).toISOString();
const h=(okMin,runMin,err=false)=>({last_ok_at:okMin==null?null:ago(okMin),last_run_at:runMin==null?null:ago(runMin),has_error:err});

test('classify: bình thường, lỗi kéo dài, lỗi thoáng qua, máy dừng, chưa có dữ liệu',()=>{
  assert.equal(sync.classify(h(3,3),NOW),'ok');
  assert.equal(sync.classify(h(4,4,false),NOW),'ok');
  assert.equal(sync.classify(h(5,0,true),NOW),'ok','một lần lỗi ngay sau lần thành công thì chưa báo');
  assert.equal(sync.classify(h(240,1,true),NOW),'error','ảnh chụp: cập nhật 4 giờ trước + lỗi đồng bộ');
  assert.equal(sync.classify(h(45,45),NOW),'stale');
  assert.equal(sync.classify(h(null,null),NOW),'');
  assert.equal(sync.classify(null,NOW),'');
});
test('transition: chỉ báo khi chuyển trạng thái, không báo lặp, không báo lỗi<->dừng',()=>{
  assert.equal(sync.transition('ok','ok'),'');
  assert.equal(sync.transition('ok','error'),'tpax_error');
  assert.equal(sync.transition('ok','stale'),'tpax_stale');
  assert.equal(sync.transition('error','error'),'');
  assert.equal(sync.transition('error','stale'),'');
  assert.equal(sync.transition('stale','error'),'');
  assert.equal(sync.transition('error','ok'),'tpax_ok');
  assert.equal(sync.transition('stale','ok'),'tpax_ok');
  assert.equal(sync.transition('ok',''),'');
});
test('vnStamp theo giờ Việt Nam',()=>{
  assert.equal(sync.vnStamp('2026-12-20T20:12:00Z'),'03:12 21/12');
  assert.equal(sync.vnStamp(null),'');
});
function harness(seq){
  let state='ok',i=0;const sent=[];
  const store={read:()=>state,write:s=>{state=s;}};
  const fetchImpl=async()=>{const x=seq[Math.min(i++,seq.length-1)];if(x instanceof Error)throw x;return {ok:true,json:async()=>x};};
  const w=sync.watcher({store,fetchImpl,clock:()=>NOW,notify:async(kind,since)=>{sent.push([kind,since]);}});
  return {w,sent,state:()=>state};
}
test('watcher: báo lỗi 1 lần, im lặng khi còn lỗi, báo khi chạy lại',async()=>{
  const {w,sent,state}=harness([h(2,2),h(240,1,true),h(245,1,true),h(250,1,true),h(1,1)]);
  for(let k=0;k<5;k++)await w.check();
  assert.deepEqual(sent.map(x=>x[0]),['tpax_error','tpax_ok']);
  assert.match(sent[0][1],/^\d{2}:\d{2} \d{2}\/\d{2}$/);
  assert.equal(state(),'ok');
});
test('watcher: lỗi đọc Supabase không đổi trạng thái, notify lỗi thì lần sau thử báo lại',async()=>{
  const {w,sent,state}=harness([Object.assign(Error('x'),{status:404}),h(240,1,true)]);
  assert.equal(await w.check(),'');assert.equal(state(),'ok');
  let fail=true,tries=0;const store={s:'ok',read(){return this.s;},write(v){this.s=v;}};
  const w2=sync.watcher({store,clock:()=>NOW,fetchImpl:async()=>({ok:true,json:async()=>h(240,1,true)}),
    notify:async()=>{tries++;if(fail)throw Error('push');}});
  await assert.rejects(w2.check());assert.equal(store.s,'ok');
  fail=false;assert.equal(await w2.check(),'tpax_error');assert.equal(store.s,'error');assert.equal(tries,2);
  assert.equal(sent.length,0);
});
test('nội dung thông báo: không có biển số/hồ sơ, dùng chung một thẻ để "đã chạy lại" thay thông báo lỗi',()=>{
  const e=notice.render(notice.payload('tpax_error','51K12345','Gara A','',"03:12 21/12"));
  assert.equal(e.title,'Đồng bộ TPAX bị lỗi');assert.match(e.body,/03:12 21\/12/);assert.doesNotMatch(e.body,/51K|Gara/);
  const ok=notice.render({kind:'tpax_ok',since:'07:05 21/12'});
  assert.equal(ok.tag,e.tag);assert.equal(ok.title,'Đồng bộ TPAX đã chạy lại');
  assert.equal(notice.render({kind:'tpax_stale',since:'<b>x'}).body.includes('<b>'),false);
  assert.equal(notice.render({kind:'received',plate:'51K12345'}).tag,'tasco-case-received');
});
test('lịch sử chuông nhận loại TPAX; rules cho phép đúng 3 loại mới',async()=>{
  const writes=[];const db={raw:async(path,o)=>{writes.push([path,o.body]);}};
  assert.equal(await inbox.record(db,'u1',notice.payload('tpax_error','','','','03:12 21/12'),'a'.repeat(32)),true);
  assert.equal(writes[0][1].kind,'tpax_error');assert.equal(writes[0][1].plate,'');assert.equal(writes[0][1].garage,'03:12 21/12');
  const scope="auth != null && auth.uid === 's' && $uid === 'r'";
  const r=withInbox({rules:{caseWebPushWindows:{$uid:{config:{'.write':scope}}}}},'s','r');
  const v=r.rules.caseNoticeInbox.$uid.items.$id.kind['.validate'];
  for(const k of ['received','ocr','tpax_error','tpax_stale','tpax_ok'])assert.ok(v.includes("'"+k+"'"));
});
test('Cài đặt thông báo chỉ gửi đúng 4 khoá mà Firebase Rules chấp nhận',()=>{
  const src=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','tasco-case-inbox.js'),'utf8');
  const rules=require('../server/case-web-push/windows/rules.fragment.json').caseWebPushWindows.$uid.preferences;
  const allowed=Object.keys(rules).filter(k=>!k.startsWith('.')&&k!=='$other').sort();
  const keys=JSON.parse(src.match(/const PREF_KEYS=(\[[^\]]+\])/)[1].replace(/'/g,'"')).sort();
  assert.deepEqual(keys,allowed);
  assert.match(src,/PREF_KEYS\.map\(key=>'<label class="ci-pref-row">/);
  assert.doesNotMatch(src,/Object\.entries\(titles\)\.map/);
  assert.deepEqual(Object.keys(require('../tasco-notice-preferences.js').defaults).sort(),allowed);
});
