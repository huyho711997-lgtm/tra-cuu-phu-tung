/* b482: màn Chi phí GĐ đồng bộ kiểu với Hồ sơ TPAX / Hoàn ứng (anh đã duyệt ảnh demo 02/01/2027) */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const R=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
/* DOM giả tối thiểu: mỗi bộ chọn trả về một ô nhớ để đọc lại innerHTML / textContent */
const slots={},handlers={};
const ov={set innerHTML(v){this._h=v;},get innerHTML(){return this._h;},setAttribute(){},hidden:true,className:'',
  querySelector:s=>slots[s]||(slots[s]={innerHTML:'',textContent:'',hidden:false,className:'',disabled:false}),
  addEventListener:(t,f)=>{handlers[t]=f;}};
global.window=global;global.document={createElement:()=>ov,body:{appendChild(){}},documentElement:{classList:{add(){},remove(){}}}};
require('../tasco-cpgd.js');const C=global.TascoCpgd;
const now=new Date().toISOString();
const rows=[
  {so_id:1,so_hs:null,so_hs_bt:'TPAX/XCG-01/2027/0000109',ngay_ht:'2027-01-02',tien_dx:300000,tien_duyet:0,nsd:'khanh.vd@tpax.vn',ma_trang_thai:'NHAP',synced_at:now},
  {so_id:3,so_hs:null,so_hs_bt:'TPAX/XCG-01/2027/0000325',ngay_ht:'2027-01-02',tien_dx:100000,tien_duyet:0,nsd:'tung.ts@tpax.vn',ma_trang_thai:'DA_HUY',synced_at:now},
  {so_id:4,so_hs:'1/GD/XCG-01/2027/0000179',so_hs_bt:'TPAX/XCG-01/2027/0000179',ngay_ht:'2027-01-02',tien_dx:1250000,tien_duyet:0,nsd:'huy.hq@tpax.vn',ma_trang_thai:'DANG_TRINH',synced_at:now},
  {so_id:6,so_hs:'1/GD/XCG-01/2026/0004390',so_hs_bt:'TPAX/XCG-01/2026/0004390',ngay_ht:'2026-12-27',tien_dx:720000,tien_duyet:700000,nsd:'huy.hq@tpax.vn',ma_trang_thai:'DA_CHUYEN_TT',dntt:[{trang_thai:'PENDING'}],synced_at:now}];
const mk=t=>{const q={select:()=>q,order:()=>q,limit:()=>q,eq:()=>q,maybeSingle:()=>q,then:(a,b)=>Promise.resolve({data:t==='tpax_cpgd'?rows:null}).then(a,b)};return q;};
C.configure({client:()=>({from:mk})});
global.toast=()=>{};global.TascoFeatures={known:()=>true,isAdmin:()=>true};
const tick=()=>new Promise(r=>setTimeout(r,20));
const click=sel=>handlers.click({target:{closest:s=>s===sel.s?{dataset:sel.d||{}}:null}});

test('khung trang: đầu trang, ô tìm, chip lọc, thẻ Tạo phiếu và dòng Đọc lại như Hồ sơ TPAX',async()=>{
  C.open();await tick();
  const h=ov.innerHTML;
  for(const k of ['TASCO DLK · CHI PHÍ GĐ','ws-journey-art','ws-search-panel ws-search-panel--premium rc-panel cp-panel','data-cp-q','data-cp-f','class="cp-entry" data-cp-new','data-cp-bar','data-cp-list'])assert.ok(h.includes(k),k);
  assert.ok(!/cp-card|cp-next[" ]|cp-go|cp-row/.test(h+R('tasco-cpgd.js')),'bỏ hẳn kiểu thẻ cũ');
  assert.equal(slots['[data-cp-lead]'].textContent,'4 phiếu · 1 đang trình.');
  assert.match(slots['[data-cp-bar]'].innerHTML,/data-cp-refresh[^>]*aria-label="Đọc lại từ TPAX"/);
  assert.match(slots['[data-cp-bar]'].innerHTML,/4 phiếu/);
});
test('chip đếm đúng nhóm; Đã duyệt gồm cả chờ thanh toán, Đã hủy chỉ ở Tất cả',async()=>{
  const f=slots['[data-cp-f]'].innerHTML;
  assert.match(f,/data-cp-flt="all" aria-pressed="true"><span>Tất cả<\/span><strong>4</);
  assert.match(f,/data-cp-flt="nhap"[^>]*><span>Nháp<\/span><strong>1</);
  assert.match(f,/class="cp-pick is-wait" data-cp-flt="trinh"[^>]*><span>Đang trình<\/span><strong>1</);
  assert.match(f,/data-cp-flt="duyet"[^>]*><span>Đã duyệt<\/span><strong>1</);
  click({s:'[data-cp-flt]',d:{cpFlt:'duyet'}});
  const L=slots['[data-cp-list]'].innerHTML;
  assert.equal((L.match(/class="cp-dc"/g)||[]).length,1);assert.ok(L.includes('1/GD/XCG-01/2026/0004390')&&L.includes('data-cp-open="3"'),'giữ chỉ số gốc để mở đúng phiếu');
  click({s:'[data-cp-flt]',d:{cpFlt:'all'}});
});
test('thẻ phiếu: trạng thái + tiền đề xuất ở dòng đầu, số phiếu đọc trọn, tiền được duyệt chỉ khi đã duyệt',()=>{
  const L=slots['[data-cp-list]'].innerHTML,cards=L.split('class="cp-dc"').slice(1);
  assert.equal(cards.length,4);
  assert.match(cards[0],/cp-top"><i class="cp-st"[^>]*>Nháp<\/i><span class="cp-amt"[^>]*>.*300\.000 đ/);
  assert.match(cards[0],/cp-no is-draft">Nháp chưa có số/);assert.ok(!cards[0].includes('Được duyệt'));
  assert.ok(!cards[2].includes('Được duyệt'),'đang trình chưa hiện tiền duyệt');
  assert.match(cards[3],/Được duyệt<\/small><\/span><span class="cp-amt is-ok">700\.000 đ/);
  assert.match(cards[3],/huy\.hq<\/small><small>27\/12\/2026/);
});
test('tìm không dấu theo số phiếu, số hồ sơ, cán bộ; không khớp thì báo rõ',()=>{
  handlers.input({target:{matches:()=>true,value:'Huy'}});
  assert.equal((slots['[data-cp-list]'].innerHTML.match(/class="cp-dc"/g)||[]).length,2);
  handlers.input({target:{matches:()=>true,value:'nhap chua'}});
  assert.equal((slots['[data-cp-list]'].innerHTML.match(/class="cp-dc"/g)||[]).length,2);
  handlers.input({target:{matches:()=>true,value:'0000179'}});
  assert.equal((slots['[data-cp-list]'].innerHTML.match(/class="cp-dc"/g)||[]).length,1);
  handlers.input({target:{matches:()=>true,value:'zzz'}});
  assert.match(slots['[data-cp-list]'].innerHTML,/Không có phiếu khớp/);
  handlers.input({target:{matches:()=>true,value:''}});
});
test('CSS: cùng số đo Hồ sơ TPAX (đầu trang 12/20/42 bo 26, khung -24px 12px bo 20) và có giao diện tối',()=>{
  const css=R('tasco-cpgd.css');
  assert.ok(css.includes('#cpPage .ws-journey-hero{min-height:0;padding:calc(12px + env(safe-area-inset-top,0px)) 20px 42px;border-radius:0 0 26px 26px}'));
  assert.ok(css.includes('margin:-24px 12px 0;padding:12px;border-radius:20px'));
  for(const k of ['html.dark #cpPage .cp-sbar','html.dark #cpPage .cp-pick[aria-pressed=true]','html.dark #cpPage .cp-entry','html.dark #cpPage .cp-dc'])assert.ok(css.includes(k),k);
  for(const k of ['.rb-ov.cp-sheet','.cp-kv{','.cp-err{','.cp-log li::before'])assert.ok(css.includes(k),'kiểu bảng trượt: '+k);
});
/* b483: các form (chi tiết phiếu, tạo phiếu, xác nhận) cùng kiểu bảng trượt Hoàn ứng (anh đã duyệt ảnh demo 02/01/2027) */
test('b483: form dùng bảng trượt Hoàn ứng, không còn hộp thoại kiểu Đổi mật khẩu',()=>{
  const js=R('tasco-cpgd.js'),h=R('mobile.html');
  assert.ok(js.includes("bg.className='rb-ov hu cp-sheet'+(full?' rb-dov':'')")&&js.includes('class="rb-sheet hu-sheet"'));
  assert.ok(!/password-dialog|password-save|password-field|\.cp-new|class="cp-new/.test(js+R('tasco-cpgd.css')));
  assert.ok(h.includes('.rb-ov.hu>.hu-sheet{')&&h.includes('.hu-segc{'),'dựa vào CSS bảng Hoàn ứng có sẵn trong mobile.html');
  assert.ok(js.includes('<i class="on"></i><i></i>')&&js.includes("'Bước 2/2 · Chi phí và người thụ hưởng'"),'hai bước có thanh tiến trình');
});
test('b483: nút chọn kiểu viên ghi vào ô ẩn cùng id cũ nên phần tính tiền không đổi',()=>{
  const js=R('tasco-cpgd.js');
  for(const id of ['cp_kg','cp_pt','cp_dia'])assert.ok(js.includes("segc('"+id+"'"),id);
  assert.ok(js.includes('<input type="hidden" id="\'+id+\'"'));
  assert.ok(js.includes("h.value=b.dataset.v;h.dispatchEvent(new Event('change',{bubbles:true}))"));
  assert.ok(js.includes("khung:q('#cp_kg').value,pt:q('#cp_pt').value,dia:q('#cp_dia').value"));
});
test('b483: sau khi tìm thấy hồ sơ thì khóa ô số hồ sơ, muốn đổi phải tìm lại; xác nhận vẫn hiện số tiền và người thụ hưởng',()=>{
  const js=R('tasco-cpgd.js');
  assert.ok(js.includes("q('#cpCode').readOnly=true")&&js.includes('return form(null,code);'));
  assert.ok(js.includes("nextHtml('Số tiền gửi lên TPAX',total)")&&js.includes("sec('Người thụ hưởng',thHtml(th)"));
  assert.ok(js.includes("job('cp_save',code,")&&js.includes("job('cp_submit',r.so_hs_bt,"));
});
/* b484: sửa theo ảnh anh gửi 02/01/2027 */
test('b484: các thẻ bước 2 (trong khung data-step2) cách nhau 10px như các thẻ khác',()=>{
  const css=R('tasco-cpgd.css');
  assert.ok(css.includes('.rb-ov.cp-sheet [data-step2]{display:flex;flex-direction:column;gap:10px}'));
  assert.ok(R('tasco-cpgd.js').includes('<div data-step2></div>'));
});
test('b484: nút Quay lại / Trang chủ cùng kiểu Hồ sơ TPAX (ô 35px bo 12px, mũi tên ngang, biểu tượng ws-icon 17px)',()=>{
  const js=R('tasco-cpgd.js'),css=R('tasco-cpgd.css'),tp=R('tasco-tpax-claims.js');
  assert.ok(js.includes('<path d="M19 12H5m6-6-6 6 6 6"/>')&&tp.includes('<path d="M19 12H5m6-6-6 6 6 6"/>'),'cùng mũi tên với Hồ sơ TPAX');
  assert.ok(/back:'<svg class="ws-icon"/.test(js)&&/home:'<svg class="ws-icon"/.test(js));
  assert.ok(css.includes('#cpPage .ws-journey-top>button{display:grid;place-items:center;flex:none;width:35px;height:35px;')&&css.includes('border-radius:12px'));
});
/* b485: tạo phiếu Chi phí GĐ ngay từ chi tiết hồ sơ TPAX (anh đã duyệt ảnh demo 02/01/2027) */
test('b485: menu 3 chấm của hồ sơ có dòng Tạo phiếu chi phí GĐ, cạnh Tạo giám định từ xa, gọi TascoCpgd.openNew với số hồ sơ đang mở',()=>{
  const tp=R('tasco-tpax-claims.js');
  const a=tp.indexOf("'Tạo giám định từ xa'"),b=tp.indexOf("'Tạo phiếu chi phí GĐ'"),c=tp.indexOf("'Xem tất cả ảnh'");
  assert.ok(a>0&&b>a&&c>b,'nằm ngay dưới Tạo giám định từ xa');
  assert.ok(tp.includes("root.TascoCpgd?.openNew?item('data-cp-new-hs"));
  assert.ok(tp.includes("if(e.target.closest('[data-cp-new-hs]'))return void root.TascoCpgd?.openNew(openSo);"));
});
test('b485: openNew chỉ cho admin, điền sẵn số hồ sơ (thêm TPAX/ khi thiếu) và tự tìm trên TPAX',()=>{
  const js=R('tasco-cpgd.js');
  assert.ok(js.includes('function openNew(so){if(!adminOk())return;'));
  assert.ok(js.includes("form(null,/^TPAX\\//.test(code)||!code?code:'TPAX/'+code,!!code)"));
  assert.ok(js.includes('if(edit||auto)go();'));
  assert.ok(js.includes('cfg?null:readCfg().catch(()=>{})'),'nạp danh mục ngân hàng khi chưa mở màn Chi phí GĐ');
  let calls=[];const slots={};
  global.document.createElement=()=>({id:'',className:'',set innerHTML(v){this._h=v;},get innerHTML(){return this._h;},setAttribute(){},addEventListener(){},
    querySelector:s=>slots[s]||(slots[s]={value:'',textContent:'',hidden:false,disabled:false,addEventListener(){},querySelector:()=>({textContent:''})}),remove(){}});
  global.TascoFeatures={known:()=>true,isAdmin:()=>false};global.toast=m=>calls.push(m);
  global.TascoCpgd.openNew('TPAX/XCG-01/2027/0000255');assert.deepEqual(calls,['Chỉ dành cho quản trị viên.']);
  global.TascoFeatures={known:()=>true,isAdmin:()=>true};
});
