const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('mobile.html','utf8');
const wk=html.match(/<script id="tascoWeekly">([\s\S]*?)<\/script>/)[1];

/* b114: màn Báo cáo (Tuần / KPI tháng / Năm GĐV) không bao giờ đứng im ở "Đang tải dữ liệu hồ sơ từ Firebase…" */
test('weekly block still parses',()=>{assert.doesNotThrow(()=>new Function(wk));});

test('watchdog: thiếu dữ liệu sau WATCH_MS thì đọc REST để biết lý do thật, có chốt chặn cuối',()=>{
  assert.match(wk,/const WATCH_MS=12000,FETCH_MS=60000,HARD_MS=90000;/);
  assert.ok(wk.includes("if(!dataReady()||!users||!auth||(T()!=='prog'&&T()!=='scene'&&(!eng||!rulesReady))){if(phase==='ready'){if(T()!=='prog'&&!tpReady)loadTp();ensureWatch();}return;}"),'recompute canh chừng khi còn thiếu');
  assert.ok(wk.includes("if(!kcalc||!kpiReady){if(!kpiReady)ensureWatch();paintBody();return;}"),'tab KPI cũng canh chừng');
  assert.ok(wk.includes("if(r.status===401||r.status===403)throw Object.assign(new Error('DENIED'),{denied:true});"),'401/403 → báo thiếu quyền');
  assert.ok(wk.includes("applyEvent(k,'/',r.j,false);schedule(0);"),'200 → dùng luôn dữ liệu REST');
  assert.ok(wk.includes("if(e&&e.name==='AbortError')throw Object.assign(new Error('TIMEOUT'),{timeout:true});"),'quá giờ có báo lỗi');
});

test('kết nối lại hết lượt không còn dừng im lặng',()=>{
  assert.ok(!wk.includes('if(!onPage||!auth||retry[key]>8)return;'));
  assert.ok(wk.includes("if(retry[key]>8){if(needKeys().includes(key)&&!isReady(key))probe(key,watchGen);return;}"));
});

test('thiếu quyền chỉ là nhánh phụ (KPI, ghi chú) thì dùng mặc định thay vì báo lỗi cả màn',()=>{
  assert.ok(wk.includes("if(k==='kpi'){kpiReady=true;schedule(0);return;}"));
  assert.ok(wk.includes("if(k==='notes'){notes=notes||{};notesReady=true;notesDenied=true;schedule(0);return;}"));
});

test('chấm "Trực tiếp" chỉ xanh khi dữ liệu cần dùng đã về; chờ lâu có nút Thử lại',()=>{
  assert.ok(wk.includes('const on=live&&needKeys().every(isReady);'));
  assert.ok(wk.includes('Chờ lâu hơn bình thường, đang thử tải trực tiếp'));
  assert.ok(wk.includes("else if(k==='retry'){stopStreams();Object.keys(retry).forEach(x=>retry[x]=0);phase='idle';start();}"));
});
