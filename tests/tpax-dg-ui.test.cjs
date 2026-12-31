const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const D=require('../tasco-tpax-dg.js');
const source=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function fixture({pa='S',locked=false,approved=false,kho='',manual=false,photos=[],role='Duyệt chính'}={}){
  const v={so_hs:'TPAX/TEST',hang_muc:[{stt:1,hang_muc:'HM1',ten_hang_muc:'Ốp cửa sau phải',thay_the_sc:pa,muc_do_ten:'Xước',
    tien_vtu_dx:pa==='T'?12345678:0,tien_vtu_duyet:pa==='T'?12000000:0,tien_nhan_cong_dx:0,tien_nhan_cong_duyet:0,tien_khac_dx:500000,tien_khac_duyet:450000}],
    bang_gia:{vcx:{pt_giam_gia_khac:10}},tinh_toan:{ls_duyet:{}}};
  const lines=D.toRows(v),l=lines[0];
  l.ok=locked;D.setColRate(l,'son',10);if(manual)D.setDiscount(l,45000);if(pa==='T')D.setKh(l,20);
  const st={loaded:true,v,c:{...D.caseOf(v),approved,hanh_dong:'PHUONG_AN',vai_tro:role},lines,kho,f:'all',onlyCh:false,conf:[],vuEdit:[],wh:new Map()};
  const listeners={};const bg={innerHTML:'',addEventListener:(k,fn)=>listeners[k]=fn,remove(){}};
  let dirty=0;const opened=[],viewOptions=[];
  const ctx={rows:[{so_hs:v.so_hs,trang_thai:'Chờ duyệt PASC'}],plain:x=>D.fold(x),stPaint(){},openSo:v.so_hs,recBySo:{[v.so_hs]:{data:{ma_trang_thai:'TPAX/TTHS/06'}}},root:{TascoTpaxReview:{info:()=>({hang:'Ford',hieu:'Ranger',nam:2024})}},dgGet:()=>st,DG:()=>D,dgLine:(_so,id)=>lines.find(x=>x.id===id),
    document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}},
    ttEditing:()=>false,dgWarehouse(){},dgDirty(){dirty++},dgPaint(){},swipeClose(){},tpToast(){},
    DGI:{repair:'<svg viewBox="0 0 24 24"><path d="M4 20 20 4"/></svg>',replace:'<svg viewBox="0 0 24 24"><path d="M4 7h16M20 17H4"/></svg>',ok:'✓',ret:'↩',warn:'!',sync:'↻',zalo:'◯',shield:'✓',lock:'♙'},I:{x:'×',imgs:'<svg/>',edit:'<svg/>'},
    TI:{ho_so:'<svg/>',duyet:'<svg/>'},esc:String,clean:String,ago:()=>'',ph:{so:v.so_hs,list:photos},
    phBtn:(x,i,k)=>'<button class="tp-ph-'+k+'" data-ph-open="'+x.bt+'"><span>'+x.bt+'</span></button>',
    phOpen:(bt,ids,options)=>{opened.push([bt,Array.from(ids)]);viewOptions.push(options);}};
  vm.createContext(ctx);vm.runInContext(take('  const phCtx=b=>','  async function phFullFor(')+take('  const stCode=','  const stBack=')+take('  const isWaitingApproval=','  const pendingStatuses')+take('  function dgStage(','  function dgPaint()')+take('  function dgOpen(id){','  function dgZalo('),ctx);
  ctx.dgOpen(l.id);
  const change=(attr,dataset,value)=>listeners.change({target:{matches:s=>s==='['+attr+']',dataset,value}});
  const click=(attr,dataset)=>listeners.click({target:{closest:s=>s==='['+attr+']'?{dataset}:null}});
  return {l,bg,ctx,st,change,click,listeners,opened,viewOptions,dirty:()=>dirty};
}
test('3 dòng chi phí, ô giảm và khấu hao; số duyệt/giảm còn nguyên',()=>{
  const {bg,l,change,click,dirty}=fixture();
  for(const [key,label] of [['vt','Vật tư'],['nc','Nhân công'],['son','Sơn']]){
    assert.ok(bg.innerHTML.includes('aria-label="Tiền duyệt '+label+'" data-dg-a="'+key+'"'));
    assert.ok(bg.innerHTML.includes('aria-label="Phần trăm giảm '+label+'" data-dg-tl="'+key+'"'));
  }
  assert.match(bg.innerHTML,/data-dg-d value="45\.000"/);
  assert.match(bg.innerHTML,/405\.000 đ/);
  assert.doesNotMatch(bg.innerHTML,/data-dg-kh/);
  change('data-dg-a',{dgA:'son'},'400.000');assert.equal(D.sum(l.a),400000);
  change('data-dg-tl',{dgTl:'son'},'5');assert.equal(D.discount(l),20000);
  click('data-dg-q',{dgQ:'15'});assert.equal(D.discount(l),60000);
  change('data-dg-d',{},'30.000');assert.equal(D.discount(l),30000);
  assert.equal(dirty(),4);assert.match(bg.innerHTML,/370\.000 đ/);
});
test('Thay thế có % khấu hao; khóa dòng và tờ trình đã duyệt giữ nguyên quyền sửa',()=>{
  const a=fixture({pa:'T'});assert.match(a.bg.innerHTML,/tp-adj-k is-edit/);assert.match(a.bg.innerHTML,/data-dg-kh/);
  a.change('data-dg-kh',{},'25');assert.equal(a.l.kh,.25);
  for(const f of [fixture({locked:true}),fixture({approved:true})]){
    assert.match(f.bg.innerHTML,/data-dg-a="son" value="450\.000" disabled/);
    f.change('data-dg-a',{dgA:'son'},'100000');assert.equal(f.l.a.son,450000);assert.equal(f.dirty(),0);
  }
});
test('bộ lọc 3 nguồn giá, chỉ 1 lựa chọn được đánh dấu',()=>{
  for(const kho of ['', 'C','K']){
    const {ctx}=fixture({kho});
    const html=ctx.dgHtml({gara:'Gara mẫu'}),filter=html.match(/<section class="tp-dg-kho tp-dg-kho-gon"[\s\S]*?<\/section>/)[0];
    assert.equal((filter.match(/data-dg-kho=/g)||[]).length,3);
    assert.equal((filter.match(/aria-pressed="true"/g)||[]).length,1);
    assert.ok(filter.includes('data-dg-kho="'+kho+'" aria-pressed="true"'));
  }
});
test('bộ lọc Hạng mục đủ bốn lựa chọn, công tắc giữ focus và danh sách cập nhật ngay',()=>{
  const {ctx,st,l}=fixture();
  st.lines=[l,{...l,id:'OTHER',name:'Dòng chưa chỉnh',p:{vt:100000,nc:0,son:0,x:0},a:{vt:100000,nc:0,son:0,x:0},dBase:0,dk:{vt:0,nc:0,son:0},dkOff:false,khEdit:false,paEdit:false}];
  let refocused=0;const nextSwitch={focus:o=>{assert.equal(o.preventScroll,true);refocused++}};
  const input={checked:true,closest:s=>s==='[data-dg]',matches:s=>s==='[data-dg-onlych]'||s==='input'};
  const box={innerHTML:'',contains:x=>x===input,querySelector:s=>s==='[data-dg-onlych]'?nextSwitch:null};
  const body={scrollTop:42};
  ctx.dEl=()=>({querySelector:s=>s==='[data-dg]'?box:s==='.rb-body'?body:null});
  ctx.recBySo={[ctx.openSo]:{gara:'Gara mẫu'}};ctx.dvTab='duyet';ctx.document.activeElement=input;
  vm.runInContext(take('  function dgPaint(){','  /* Giá kho cho dòng')+take('  function dgHandle(e){','  /* ---------- khung trang'),ctx);
  assert.equal(ctx.dgInput({target:input}),true);
  assert.equal(st.onlyCh,true);assert.equal(refocused,1);assert.equal(body.scrollTop,42);
  assert.match(box.innerHTML,/role="switch" data-dg-onlych checked/);
  assert.equal((box.innerHTML.match(/data-dg-f="/g)||[]).length,4);
  assert.equal((box.innerHTML.match(/data-dg-open="/g)||[]).length,1);
  input.checked=false;ctx.dgInput({target:input});
  assert.equal((box.innerHTML.match(/data-dg-open="/g)||[]).length,2);
  const filter={dataset:{dgF:'vt'}};ctx.document.activeElement=null;
  assert.equal(ctx.dgHandle({target:{closest:s=>s==='[data-dg]'?box:s==='[data-dg-f]'?filter:null}}),true);
  assert.equal(st.f,'vt');assert.match(box.innerHTML,/data-dg-f="vt" aria-pressed="true"/);
  assert.equal((box.innerHTML.match(/data-dg-open="/g)||[]).length,1);
});
test('tag phương án phân biệt Sửa chữa, Thay thế; mức độ và đổi phương án được giữ',()=>{
  const s=fixture(),t=fixture({pa:'T'});
  const card=f=>f.ctx.dgHtml({gara:'Gara mẫu'}).match(/<li class="tp-dg-c[^"]*"[\s\S]*?<\/li>/)[0];
  assert.match(card(s),/tp-dg-tag is-sua">Sửa chữa<\/span>/);
  assert.match(card(t),/tp-dg-tag is-thay">Thay thế<\/span>/);
  assert.match(card(s),/tp-dg-severity">Xước<\/span>/);
  D.togglePa(s.l);assert.match(card(s),/tp-dg-tag is-thay">Thay thế<\/span><span class="tp-dg-pa-ed">Đã đổi/);
  D.togglePa(s.l);assert.match(card(s),/tp-dg-tag is-sua">Sửa chữa<\/span>/);assert.doesNotMatch(card(s),/tp-dg-pa-ed/);
  s.l.pa='';s.l.sub='<img>';s.ctx.esc=v=>String(v).replace(/</g,'&lt;').replace(/>/g,'&gt;');
  assert.doesNotMatch(card(s),/tp-dg-tag/);assert.match(card(s),/tp-dg-severity">&lt;img&gt;/);
});
test('hai lựa chọn phương án trực tiếp, không đổi khi bấm lại hoặc khi đã khóa',async()=>{
  const s=fixture();
  assert.match(s.bg.innerHTML,/data-dg-pa="S" aria-pressed="true"/);
  assert.match(s.bg.innerHTML,/data-dg-pa="T" aria-pressed="false"/);
  await s.click('data-dg-pa',{dgPa:'S'});assert.equal(s.dirty(),0);
  await s.click('data-dg-pa',{dgPa:'T'});assert.equal(s.l.pa,'T');assert.equal(s.l.paEdit,true);
  assert.match(s.bg.innerHTML,/data-dg-kh/);assert.match(s.bg.innerHTML,/data-dg-pa="T" aria-pressed="true"/);
  await s.click('data-dg-pa',{dgPa:'S'});assert.equal(s.l.paEdit,false);assert.doesNotMatch(s.bg.innerHTML,/data-dg-kh/);
  s.l.pa='';s.l.pa0='';s.bg._paint();
  assert.match(s.bg.innerHTML,/data-dg-pa="S" aria-pressed="false"/);
  await s.click('data-dg-pa',{dgPa:'S'});assert.equal(s.l.pa,'S');assert.equal(s.l.paEdit,true);
  for(const f of [fixture({locked:true}),fixture({approved:true})]){
    assert.match(f.bg.innerHTML,/data-dg-pa="T" aria-pressed="false" disabled/);
    await f.click('data-dg-pa',{dgPa:'T'});assert.equal(f.l.pa,'S');assert.equal(f.dirty(),0);
  }
});
test('gallery đếm đúng ảnh hạng mục, mở đúng nhóm và giữ vị trí khi chọn phương án',async()=>{
  const img=(bt,ma_file='HM1',loai='TT')=>({bt,ma_file,loai});
  const f=fixture({photos:[img(1),img(2),img(3),img(4),img(5),img(6),img(7,'OTHER'),img(8,'HM1','DK')]});
  assert.match(f.bg.innerHTML,/tp-dg-media-count">6 ảnh/);
  assert.equal((f.bg.innerHTML.match(/data-ph-open="/g)||[]).length,6);
  assert.match(f.bg.innerHTML,/tp-ck-ph tp-dg-ph/);
  const strip={scrollLeft:87,querySelectorAll:()=>Array.from({length:6},(_,i)=>({dataset:{phOpen:String(i+1)}}))};
  f.bg.querySelector=()=>strip;
  const photo={dataset:{phOpen:'3'},closest:()=>strip};
  await f.listeners.click({target:{closest:s=>s==='[data-ph-open]'?photo:null}});
  assert.deepEqual(f.opened,[['3',['1','2','3','4','5','6']]]);
  await f.click('data-dg-pa',{dgPa:'T'});assert.equal(strip.scrollLeft,87);
});
test('đối chiếu ảnh hiển thị tỷ lệ giảm thực tế dưới tiền giảm giá',async()=>{
  const cases=[
    {a:{vt:0,nc:0,son:700000,x:0},rates:[0,0,15],value:'105.000',percent:'15%'},
    {a:{vt:200000,nc:300000,son:500000,x:0},rates:[0,25,10],value:'125.000',percent:'12,5%'},
    {a:{vt:0,nc:0,son:700000,x:0},manual:105000,value:'105.000',percent:'15%'},
    {a:{vt:0,nc:0,son:0,x:0},rates:[10,15,20],value:'0',percent:'0%'},
    {a:{vt:0,nc:0,son:700000,x:0},rates:[0,0,0],value:'0',percent:'0%'},
  ];
  for(const c of cases){
    const f=fixture({photos:[{bt:1,ma_file:'HM1',loai:'TT'}]});
    f.l.a={...c.a};
    if(c.manual!==undefined)D.setDiscount(f.l,c.manual);
    else D.COLS.forEach((k,i)=>D.setColRate(f.l,k,c.rates[i]));
    const photo={dataset:{phOpen:'1'},closest:()=>({querySelectorAll:()=>[{dataset:{phOpen:'1'}}]})};
    await f.listeners.click({target:{closest:s=>s==='[data-ph-open]'?photo:null}});
    const info=f.viewOptions[0].info(),r=info.rows.find(x=>x.l==='Giảm giá');
    assert.equal(r.v,c.value);assert.equal(r.n,c.percent);assert.equal(info.cols,3);assert.equal(f.dirty(),0);
    assert.equal(info.rows.find(x=>x.l==='Còn lại').v,D.fmt(D.remain(f.l)));
  }
});
test('bỏ khối tổng quan đầu tab, giữ Tải lại và số vụ cạnh khung tổng cuối danh sách',()=>{
  const f=fixture();
  f.st.c.vu=[{lh_nv:'VCX',sdt:'TEST',so_vu:1,tien_mien_thuong:500000}];
  const html=f.ctx.dgHtml({gara:'Gara mẫu'});
  assert.doesNotMatch(html,/tp-dg-hero|tp-rv-hero|tp-dg-sub/);
  // b433: nút Tải lại chuyển từ góc "Giá kho" xuống thanh "Phương án trên TPAX" của khối Hạng mục
  // b455: nguồn giá kho thu thành nút chọn nhỏ dưới hàng lọc
  assert.match(html,/<details class="tp-kho-dd"><summary aria-label="Nguồn giá kho: Tất cả">/);
  assert.equal((html.match(/data-dg-fetch/g)||[]).length,0);
  assert.equal((html.match(/data-dg-reload/g)||[]).length,1);
  assert.ok(html.indexOf('tp-dg-listhead')<html.indexOf('data-dg-reload')&&html.indexOf('data-dg-reload')<html.indexOf('tp-dg-fl'));
  assert.ok(html.indexOf('tp-dg-ls')<html.indexOf('data-dg-vu'));
  assert.match(html,/data-dg-vu="VCX\|TEST">Số vụ <b>1<\/b> · khấu trừ 500\.000\/vụ/);
  assert.match(html,/Số tiền bồi thường/);
  f.st.c.approved=true;assert.match(f.ctx.dgHtml({}),/data-dg-vu="VCX\|TEST" disabled/);
  f.st.busy='load';assert.match(f.ctx.dgHtml({}),/tp-dg-src is-run[\s\S]*data-dg-reload aria-label="Tải lại phương án mới nhất từ TPAX" disabled[\s\S]*Đang tải/);
});
test('cụm trạng thái đã duyệt, đã đọc và xung đột cùng một thẻ; thao tác giữ nguyên',()=>{
  const f=fixture({approved:true});
  f.st.msg='✓ Đã đọc 5 hạng mục từ tờ trình TPAX.';f.st.mk='ok';
  f.st.c.ngay_duyet='22/12/2026';f.st.c.nsd_duyet='Người mẫu';
  f.st.conf=[{name:'Ốp cửa sau phải'}];
  const h=f.ctx.dgHtml({});
  assert.match(h,/aria-label="Trạng thái tờ trình"/);
  assert.match(h,/Tờ trình đã được duyệt<\/b><small>22\/12\/2026 · Người mẫu/);
  assert.match(h,/tp-dg-note-tag">Chỉ xem/);
  assert.match(h,/role="status"[\s\S]*?Đã đọc 5 hạng mục/);
  assert.doesNotMatch(h,/✓ Đã đọc|tp-rv-warn|tp-rv-msg/);
  /* b275: tờ trình đã duyệt thì không hỏi Lấy giá mới / Giữ giá của tôi nữa, chỉ hiện giá TPAX */
  assert.doesNotMatch(h,/TPAX đã đổi|data-dg-conf=/);assert.equal(f.st.conf.length,0);
  assert.match(h,/data-dg-view="gia"[^>]*>[\s\S]*?<small class="is-ok">Đã duyệt<\/small>/);
  assert.doesNotMatch(h,/data-dg-done/);
  // chưa duyệt: vẫn hỏi như cũ
  f.st.c.approved=false;f.st.conf=[{name:'Ốp cửa sau phải'}];
  const h2=f.ctx.dgHtml({});
  assert.match(h2,/TPAX đã đổi 1 hạng mục/);
  assert.match(h2,/<li>Ốp cửa sau phải<\/li>/);
  assert.equal((h2.match(/data-dg-conf=/g)||[]).length,2);
  assert.match(h2,/data-dg-conf="new">[\s\S]*?Lấy giá mới/);
  assert.match(h2,/data-dg-conf="keep">[\s\S]*?Giữ giá của tôi/);
  f.st.conf=Array.from({length:8},(_,i)=>({name:'Hạng mục '+i}));
  assert.match(f.ctx.dgHtml({}),/\+2 hạng mục khác/);
  f.st.conf=[];f.st.msg='';
  assert.doesNotMatch(f.ctx.dgHtml({}),/tp-dg-notices/);
  f.st.v=null;f.st.msg='⚠ Không đọc được';f.st.mk='err';
  assert.match(f.ctx.dgHtml({}),/tp-dg-note is-err[\s\S]*?Không đọc được/);
  assert.match(f.ctx.dgHtml({}),/Đọc tờ trình từ TPAX/);
});
test('Hoàn tất: tổng tiền, công tắc, loại duyệt và nút xác nhận giữ đúng luồng',async()=>{
  const f=fixture();
  const events={},body={scrollTop:23},bg={innerHTML:'',querySelector:s=>s==='.tp-dg-fbody'?body:null,addEventListener:(k,fn)=>events[k]=fn,remove(){bg.removed=true}};
  const rec={data:{ma_trang_thai:'TPAX/TTHS/06'},detail:{qua_trinh_xu_ly:[{nd:'Trình phê duyệt giá khắc phục tổn thất'}]}};
  f.st.auto=true;f.st.c.vai_tro='Duyệt chính';
  const calls=[];Object.assign(f.ctx,{recBySo:{[f.ctx.openSo]:rec},root:{},document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}},dgApprove:async()=>calls.push(f.st.retry.payload),dgStore:async()=>{},dgJob:async()=>{throw Error('Không được gọi lưu khi không có dòng sửa')},setTimeout(){}});
  vm.runInContext(take('  function dgDone(){','  /* b137:'),f.ctx);
  f.ctx.dgDone();
  assert.match(bg.innerHTML,/aria-labelledby="tp-dg-ftitle"/);
  assert.match(bg.innerHTML,/1 hạng mục chưa duyệt/);
  assert.match(bg.innerHTML,/Số tiền bồi thường<\/dt><dd>405\.000 đ/);
  assert.match(bg.innerHTML,/role="switch" data-f-auto checked/);
  assert.match(bg.innerHTML,/value="pasc" data-f-ld checked/);
  assert.doesNotMatch(bg.innerHTML,/data-f-bl/);
  assert.match(bg.innerHTML,/data-f-yk>Đồng ý phê duyệt/);
  assert.match(bg.innerHTML,/tp-dg-ffooter[\s\S]*?data-x>Hủy[\s\S]*?data-f-go/);
  const change=(a,v)=>events.change({target:{matches:s=>s==='['+a+']',...v}});
  events.input({target:{matches:s=>s==='[data-f-yk]',value:'Ý kiến kiểm thử'}});
  change('data-f-auto',{checked:false});assert.doesNotMatch(bg.innerHTML,/data-f-yk|data-f-ld/);assert.match(bg.innerHTML,/data-f-go disabled/);
  change('data-f-auto',{checked:true});assert.match(bg.innerHTML,/Ý kiến kiểm thử/);assert.equal(body.scrollTop,23);
  rec.detail.qua_trinh_xu_ly[0].nd='Trình phê duyệt giá kèm bồi thường, bảo lãnh';
  f.st.c.hanh_dong='';   // loại tờ trình chỉ còn theo nhật ký
  f.ctx.dgDone();assert.match(bg.innerHTML,/value="pasc_bt_bl" data-f-ld checked/);assert.match(bg.innerHTML,/role="switch" data-f-bl/);
  change('data-f-ld',{value:'pasc'});assert.doesNotMatch(bg.innerHTML,/data-f-bl/);
  await events.click({target:{closest:s=>s==='[data-x]'?{}:null}});assert.ok(bg.removed);assert.equal(calls.length,0);
  f.ctx.dgDone();events.input({target:{matches:s=>s==='[data-f-yk]',value:'Kiểm thử xác nhận'}});
  await events.click({target:{closest:s=>s==='[data-f-go]'?{}:null}});
  assert.equal(calls.length,1);assert.equal(calls[0].loai_duyet,'pasc');assert.equal(calls[0].y_kien,'Kiểm thử xác nhận');
});
test('form Trả hồ sơ: lý do bắt buộc, gợi ý không gửi lệnh, hủy không ghi, xác nhận một lần',async()=>{
  const f=fixture(),calls=[],events={},inputEvents={},inp={value:'',addEventListener:(k,fn)=>inputEvents[k]=fn},go={disabled:false};
  const bg={innerHTML:'',querySelector:s=>s==='[data-return-why]'?inp:go,addEventListener:(k,fn)=>events[k]=fn,remove(){bg.removed=true}};
  const rec={bien_xe:'47A00000',gara:'Gara mẫu'};let cleanup=0;
  Object.assign(f.ctx,{recBySo:{[f.ctx.openSo]:rec},document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}},addEventListener(){},removeEventListener(){}},rpPickerViewport:()=>()=>cleanup++,dgJob:async(...a)=>{calls.push(a);return {ok:true,msg:'Kiểm thử'}},setTimeout(){}});
  vm.runInContext(take('  function dgReturn(){','  async function dgResetAll()'),f.ctx);
  const click=(selector,data={})=>events.click({target:{closest:s=>s===selector?{dataset:data}:null}});
  const submit=()=>events.submit({preventDefault(){}});
  const tick=(i,checked=true)=>events.change({target:{matches:s=>s==='[data-return-tpax]',value:String(i),checked}});
  vm.runInContext(take('  const DG_REJECT_REASONS=','  function dgReturn(){'),f.ctx);
  f.ctx.dgReturn();assert.match(bg.innerHTML,/47A00000[\s\S]*?Gara mẫu/);
  assert.equal((bg.innerHTML.match(/data-return-tpax/g)||[]).length,5);
  // Có nội dung nhưng chưa chọn lý do TPAX thì không gửi
  inp.value='Có nội dung';inputEvents.input();await submit();assert.equal(calls.length,0);assert.equal(go.disabled,true);
  tick(3);assert.equal(go.disabled,false);tick(3,false);assert.equal(go.disabled,true);tick(3);tick(1);inp.value='';inputEvents.input();
  assert.match(bg.innerHTML,/required[\s\S]*?data-return-why/);assert.equal(go.disabled,true);
  inp.value='  ';inputEvents.input();await submit();assert.equal(calls.length,0);assert.equal(go.disabled,true);
  click('[data-return-reason]',{returnReason:'0'});assert.equal(inp.value,'Bổ sung giấy tờ');assert.equal(go.disabled,false);
  click('[data-return-reason]',{returnReason:'0'});assert.equal(inp.value,'Bổ sung giấy tờ');
  inp.value='Lý do tự nhập';click('[data-return-reason]',{returnReason:'1'});assert.equal(inp.value,'Lý do tự nhập\nKiểm tra lại báo giá');
  click('[data-x]');assert.equal(cleanup,1);assert.equal(calls.length,0);
  inp.value='';f.ctx.dgReturn();inp.value='  Kiểm tra lại báo giá  ';inputEvents.input();
  assert.equal(go.disabled,true);tick(4);tick(0);
  await submit();await submit();assert.equal(calls.length,1);assert.equal(calls[0][0],'dg_return');assert.equal(calls[0][1].ly_do,'Kiểm tra lại báo giá');
  assert.deepEqual(Array.from(calls[0][1].ly_do_ds),['Thiếu ảnh tổn thất','Sai thông tin, điều chỉnh lại']);assert.equal(cleanup,2);
  f.ctx.dgReturn();f.st.c.approved=true;inp.value='Không được gửi';tick(0);await submit();assert.equal(calls.length,1);assert.equal(cleanup,3);
});
test('thanh thao tác nằm ngoài vùng cuộn, đổi tab ẩn đúng và nút vẫn gọi đúng hàm',()=>{
  const f=fixture();const actions={kind:'actions'};
  const box={innerHTML:'',contains:()=>false,querySelector:s=>s==='.tp-dg-dock'&&box.innerHTML.includes('tp-dg-dock')?actions:null};
  const dock={hidden:true,firstElementChild:null,replaceChildren(...nodes){this.firstElementChild=nodes[0]||null;}};
  const body={scrollTop:42,scrollTo(){this.scrollTop=0}};
  const el={querySelector:s=>s==='[data-dg]'?box:s==='[data-dg-dock]'?dock:s==='.rb-body'?body:null,querySelectorAll:()=>[]};
  let called=0;Object.assign(f.ctx,{dEl:()=>el,recBySo:{[f.ctx.openSo]:{}},dvTab:'duyet',gcnPrefetch:()=>{},dgReturn:()=>called++});
  vm.runInContext(take('  function dgPaint(){','  /* Giá kho cho dòng')+take('  function setTab(k){','  function openDetail(')+take('  function dgHandle(e){','  /* ---------- khung trang'),f.ctx);
  f.ctx.dgPaint();assert.equal(dock.firstElementChild,actions);assert.equal(dock.hidden,false);assert.equal(body.scrollTop,42);
  assert.match(box.innerHTML,/tp-dg-dock-tools[\s\S]*?data-dg-reset[\s\S]*?data-dg-return[\s\S]*?data-dg-zalo[\s\S]*?data-dg-done/);
  assert.equal(f.ctx.dgHandle({target:{closest:s=>s==='[data-dg-dock]'?dock:s==='[data-dg-return]'?{}:null}}),true);
  assert.equal(called,1);
  f.ctx.setTab('tai_nan');assert.equal(dock.hidden,true);f.ctx.setTab('duyet');assert.equal(dock.hidden,false);
  f.st.c.approved=true;f.ctx.dgPaint();assert.doesNotMatch(box.innerHTML,/data-dg-done|data-dg-return/);assert.match(box.innerHTML,/data-dg-zalo/);
  f.st.v=null;f.ctx.dgPaint();assert.equal(dock.hidden,true);assert.equal(dock.firstElementChild,null);
  assert.match(source,/data-dp="duyet" hidden[\s\S]*?<\/div><footer class="tp-dg-dock-slot" data-dg-dock hidden>/);
});
test('Duyệt giấy tờ trước Duyệt giá, ảnh và thao tác từng thẻ giữ nguyên nghiệp vụ',()=>{
  const f=fixture({photos:[{bt:1,loai:'TL',key:'gplx'},{bt:2,loai:'CPL',key:'gplx'},{bt:3,loai:'TL',key:'dk'},{bt:4,loai:'TT',key:'dk'}]});
  f.st.view='giay';f.st.docs={};
  const req=[{k:'gplx',l:'Bằng lái xe'},{k:'dk',l:'Đăng kiểm xe'},{k:'bh',l:'Giấy chứng nhận bảo hiểm'}];let writes=0;
  Object.assign(f.ctx,{REQ:req,REQ_ALL:req,reqOf:x=>req.find(r=>r.k===x.key),docOf:x=>req.find(r=>r.k===x.key),xOf:()=>null,isDocPh:x=>x.loai==='TL'||x.loai==='CPL',dgDocDirty:()=>writes++});
  let h=f.ctx.dgHtml({});assert.ok(h.indexOf('data-dg-view="giay"')<h.indexOf('data-dg-view="gia"'));
  assert.match(h,/data-dg-view="giay" aria-selected="true"/);
  assert.match(h,/aria-valuenow="0"/);assert.match(h,/0\/3<\/b> đã soát/);
  const card=h.match(/<article class="tp-dgd-r is-wait"[\s\S]*?<\/article>/)[0];
  assert.match(card,/2 ảnh trên TPAX/);assert.equal((card.match(/data-ph-open=/g)||[]).length,2);
  assert.match(card,/data-dgd-m="gplx\|ok" aria-pressed="false"/);
  assert.match(card,/data-dgd-m="gplx\|bad" aria-pressed="false"/);
  assert.doesNotMatch(card,/data-dgd-note|Chưa có bằng lái VNeID|tp-dgd-reason/);
  assert.match(h,/Giấy chứng nhận bảo hiểm[\s\S]*?Chưa có ảnh trên TPAX/);
  vm.runInContext(take('  function dgHandle(e){','  /* ---------- khung trang'),f.ctx);
  const click=(attr,dataset)=>f.ctx.dgHandle({target:{closest:s=>s==='[data-dg]'?{}:s==='['+attr+']'?{dataset}:null}});
  click('data-dgd-m',{dgdM:'gplx|ok'});assert.equal(f.st.docs.gplx.m,'ok');assert.equal(writes,1);
  h=f.ctx.dgHtml({});assert.match(h,/1\/3<\/b> đã soát/);assert.match(h,/data-dgd-m="gplx\|ok" aria-pressed="true"/);
  const events={},inputs={},input={value:'',addEventListener:(k,fn)=>inputs[k]=fn},save={disabled:false},count={textContent:''};
  const modal={innerHTML:'',querySelector:s=>s==='[data-dgd-reason-text]'?input:s==='[data-dgd-reason-count]'?count:save,addEventListener:(k,fn)=>events[k]=fn,remove(){modal.removed=true}};
  Object.assign(f.ctx,{document:{querySelector:()=>null,createElement:()=>modal,body:{appendChild(){}},addEventListener(){},removeEventListener(){}},rpPickerViewport:()=>()=>{}});
  const localClick=(attr,dataset={})=>events.click({target:{closest:s=>s==='['+attr+']'?{dataset}:null}});
  const submit=()=>events.submit({preventDefault(){}});
  click('data-dgd-m',{dgdM:'gplx|bad'});
  assert.match(modal.innerHTML,/Giấy tờ chưa hợp lệ/);assert.match(modal.innerHTML,/Bằng lái xe/);
  assert.match(modal.innerHTML,/data-dgd-suggestion="0"/);assert.equal(save.disabled,true);assert.equal(count.textContent,'0/200');
  assert.equal(f.st.docs.gplx.m,'ok');assert.equal(writes,1);
  submit();assert.equal(writes,1);
  input.value='Lý do bản nháp';inputs.input();assert.equal(count.textContent,input.value.length+'/200');localClick('data-x');
  assert.equal(f.st.docs.gplx.m,'ok');assert.equal(writes,1);
  input.value='';click('data-dgd-m',{dgdM:'gplx|bad'});localClick('data-dgd-suggestion',{dgdSuggestion:'0'});
  assert.equal(input.value,'Chưa có bằng lái VNeID');assert.equal(writes,1);assert.equal(save.disabled,false);assert.equal(count.textContent,input.value.length+'/200');
  submit();assert.equal(f.st.docs.gplx.m,'bad');assert.equal(f.st.docs.gplx.note,'Chưa có bằng lái VNeID');assert.equal(writes,2);
  h=f.ctx.dgHtml({});const marked=h.match(/<article class="tp-dgd-r is-bad"[\s\S]*?<\/article>/)[0];
  assert.ok(marked.indexOf('tp-dgd-ph')<marked.indexOf('tp-dgd-reason'));assert.ok(marked.indexOf('tp-dgd-reason')<marked.indexOf('tp-dgd-act'));
  assert.match(marked,/Chưa có bằng lái VNeID/);assert.doesNotMatch(marked,/data-dgd-reason-text|data-dgd-suggestion/);
  click('data-dgd-edit',{dgdEdit:'gplx'});assert.match(modal.innerHTML,/Chưa có bằng lái VNeID/);
  input.value='Ghi chú mới';inputs.input();submit();assert.equal(f.st.docs.gplx.m,'bad');assert.equal(f.st.docs.gplx.note,'Ghi chú mới');assert.equal(writes,3);
  submit();assert.equal(writes,3);
  f.st.c.approved=true;h=f.ctx.dgHtml({});assert.match(h,/data-dgd-m="gplx\|bad" aria-pressed="true" disabled/);assert.doesNotMatch(h,/data-dgd-edit/);
  click('data-dgd-m',{dgdM:'gplx|ok'});assert.equal(writes,3);
  click('data-dg-view',{dgView:'gia'});assert.match(f.ctx.dgHtml({}),/data-dg-view="gia" aria-selected="true"/);
  assert.match(source,/view:'giay',docs:/);
});
test('ẩn hẳn hàng đầy đủ ở hero, hiện lại khi hồ sơ còn thiếu',()=>{
  let data={total:21,have:21,miss:0,ai:[]};const slot={hidden:false,innerHTML:'旧'};
  const ctx={an:{ready:true},bsData:()=>data};vm.createContext(ctx);vm.runInContext(take('  function bsHero(el){','  function bsPaint(){'),ctx);
  const el={querySelector:()=>slot};ctx.bsHero(el);assert.equal(slot.hidden,true);assert.equal(slot.innerHTML,'');
  data={total:21,have:20,miss:1,ai:[]};ctx.bsHero(el);assert.equal(slot.hidden,false);assert.match(slot.innerHTML,/Còn thiếu 1 thông tin/);assert.match(slot.innerHTML,/data-go-tab="bo_sung"/);
  ctx.an.ready=false;ctx.bsHero(el);assert.equal(slot.hidden,false);assert.match(slot.innerHTML,/is-sk/);
});
test('nút xóa chỉ có ở ô sửa được, xóa đúng một trường và cập nhật số tiền',async()=>{
  const cases=[
    ['data-dg-a',{dgA:'son'},f=>D.sum(f.l.a),0],
    ['data-dg-tl',{dgTl:'son'},f=>D.discount(f.l),0],
    ['data-dg-d',{},f=>D.discount(f.l),0],
    ['data-dg-kh',{},f=>D.khAmt(f.l),0],
  ];
  for(const [attr,dataset,value,expected] of cases){
    const f=fixture({pa:attr==='data-dg-kh'?'T':'S'});
    assert.match(f.bg.innerHTML,/data-dg-clear aria-label="Xóa /);
    const input={value:'0',dataset,disabled:false,matches:s=>s==='['+attr+']',closest:()=>null,focus(){input.focused=true},setSelectionRange(a,b){input.range=[a,b]}};
    const box={querySelector:()=>input},btn={closest:()=>box};
    await f.listeners.click({target:{closest:s=>s==='[data-dg-clear]'?btn:null}});
    assert.equal(value(f),expected);assert.equal(f.dirty(),1);assert.equal(input.focused,true);assert.deepEqual(input.range,[0,1]);
  }
  for(const f of [fixture({locked:true}),fixture({approved:true})])assert.doesNotMatch(f.bg.innerHTML,/data-dg-clear/);
  const manual=fixture({manual:true});assert.doesNotMatch(manual.bg.innerHTML,/data-dg-nbox="tl-son"[^]*?data-dg-clear aria-label="Xóa phần trăm giảm Sơn"/);
});
test('tiền đang nhập có dấu phân tách hàng nghìn, giữ con trỏ, phần trăm giữ thập phân',()=>{
  const f=fixture();
  const input=(attr,value,start=value.length,end=start,inputType='insertText')=>{
    const el={value,selectionStart:start,selectionEnd:end,matches:s=>s==='['+attr+']',setSelectionRange(a,b){this.selectionStart=a;this.selectionEnd=b;}};
    f.listeners.input({target:el,inputType});return [el.value,el.selectionStart,el.selectionEnd];
  };
  assert.deepEqual(input('data-dg-a','400000'),['400.000',7,7]);
  assert.deepEqual(input('data-dg-d','12345678'),['12.345.678',10,10]);
  assert.deepEqual(input('data-dg-a','12.9345',4),['129.345',4,4]);
  assert.deepEqual(input('data-dg-a','123456',3,3,'deleteContentBackward'),['123.456',3,3]);
  assert.deepEqual(input('data-dg-a','123456',3,3,'deleteContentForward'),['123.456',4,4]);
  assert.deepEqual(input('data-dg-a','0000400'),['400',3,3]);
  assert.deepEqual(input('data-dg-a',''),['',0,0]);
  assert.deepEqual(input('data-dg-tl','12,5'),['12,5',4,4]);
  assert.deepEqual(input('data-dg-kh','10.5'),['10.5',4,4]);
  assert.equal(f.dirty(),0);f.change('data-dg-a',{dgA:'son'},'400.000');assert.equal(f.l.a.son,400000);
  f.change('data-dg-d',{},'30.000');assert.equal(D.discount(f.l),30000);
});

test('giá kho có thẻ xem kết quả kể cả dòng đã khoá hoặc hồ sơ đã duyệt; không áp giá tự động',async()=>{
  for(const settings of [{pa:'T',locked:true},{pa:'T',approved:true},{pa:'T'}]){
    const f=fixture(settings);
    f.ctx.recBySo={[f.ctx.openSo]:{}};
    f.ctx.root={TascoTpaxReview:{info:()=>({hang:'Ford',hieu:'Ranger',nam:2024})}};
    f.st.wh.set(f.l.id,[{gia_duyet:6500000,nam_sx:2024,chinh_hang:'Chính hãng',ngay_bao_gia:'2026-12-22'}]);
    const h=f.ctx.dgWhRef(f.ctx.openSo,f.l,settings.locked||settings.approved);
    assert.match(h,/data-dg-wh-results/);assert.match(h,/6\.500\.000/);assert.match(h,/1 mẫu/);
    assert.equal(h.includes('data-dg-wh="'),!settings.locked&&!settings.approved);
    let opened=0;f.ctx.dgWhResults=(so,l,parent)=>{assert.equal(so,f.ctx.openSo);assert.equal(l,f.l);assert.equal(parent,f.bg);opened++;};
    await f.click('data-dg-wh-results',{});
    assert.equal(opened,1);assert.equal(f.dirty(),0);assert.equal(f.l.a.vt,12000000);
  }
});

test('giá kho trên thẻ hạng mục là một hàng riêng, giá trung tính và chênh lệch riêng',()=>{
  const f=fixture({pa:'T',locked:true});f.st.wh.set(f.l.id,[{gia_duyet:11200000,nam_sx:2024,chinh_hang:'Chính hãng',ngay_bao_gia:'2026-12-22'}]);
  const h=f.ctx.dgHtml({}),card=h.match(/<li class="tp-dg-c[^"]*"[^>]*>[\s\S]*?<\/li>/)[0];
  assert.match(card,/tp-dg-cv[\s\S]*?<span class="tp-dg-kc is-high">/);
  assert.match(card,/tp-dg-kc-price[\s\S]*?<strong>11\.200\.000<\/strong>/);
  assert.match(card,/tp-dg-kc-diff[^>]*>\+ 800\.000/);
  assert.doesNotMatch(card,/Kho 11\.200\.000 · cao hơn/);
});
test('b271: số vừa gõ được ghi vào dòng trước khi bấm Duyệt, kể cả khi Safari không bắn change (giá không nhảy về 0)',async()=>{
  const f=fixture();const {l,bg,click}=f;
  // mô phỏng: bấm × (Sơn về 0) rồi gõ số mới, ô tự định dạng nên không có change
  f.listeners.click({target:{closest:s=>s==='[data-dg-clear]'?{closest:()=>({querySelector:()=>inp})}:null}});
  var inp={value:'0',disabled:false,dataset:{dgA:'son'},matches:s=>s==='[data-dg-a]'||s.includes('input[data-dg-a]'),focus(){},setSelectionRange(){}};
  inp.value='0';f.ctx.dgGet().lines[0].a.son=0;
  inp.value='300.000';inp._dgTyped=true;bg.querySelectorAll=()=>[inp];
  click('data-dg-next',{});
  assert.equal(l.a.son,300000);assert.equal(inp._dgTyped,false);
  assert.match(source,/bg\.addEventListener\('focusout',e=>\{if\(e\.target\?\.matches\?\.\(NUM_IN\)\)flushTyped\(\);\}\);/);
  assert.match(source,/const typed=flushTyped\(\);\n      if\(e\.target===bg\|\|e\.target\.closest\('\[data-x\]'\)\)/);
  assert.match(source,/swipeClose\(bg,\(\)=>\{flushTyped\(\);bg\.remove\(\);dgPaint\(\);\}/);
});
test('b271/b273: tờ trình chỉ bồi thường, bảo lãnh thì Hoàn tất chỉ duyệt, không gửi lệnh lưu giá, tổng lấy đúng giá TPAX',async()=>{
  const f=fixture();
  const events={},body={scrollTop:0},bg={innerHTML:'',querySelector:s=>s==='.tp-dg-fbody'?body:null,addEventListener:(k,fn)=>events[k]=fn,remove(){bg.removed=true}};
  const rec={data:{ma_trang_thai:'TPAX/TTHS/06'},detail:{qua_trinh_xu_ly:[{nd:'Trình phê duyệt chi phí bồi thường kèm bảo lãnh'}]}};
  f.st.auto=true;f.st.c.hanh_dong='BOI_THUONG_BAO_LANH';
  const l=f.st.lines[0];l.a.son=300000;l.ok=true;D.refresh(l);   // sửa giá trên app
  const jobs=[],calls=[];Object.assign(f.ctx,{recBySo:{[f.ctx.openSo]:rec},root:{},document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}},
    dgApprove:async()=>calls.push(f.st.retry.payload),dgStore:async()=>{},dgJob:async(k)=>{jobs.push(k);throw Error('Không được gọi lưu giá')},setTimeout(){}});
  vm.runInContext(take('  function dgDone(){','  /* b137:'),f.ctx);
  f.ctx.dgDone();
  assert.match(bg.innerHTML,/Không ghi phương án lên TPAX/);assert.match(bg.innerHTML,/1 thay đổi trên app sẽ không được lưu/);
  assert.doesNotMatch(bg.innerHTML,/Thay đổi giá <em>/);assert.doesNotMatch(bg.innerHTML,/hạng mục chưa duyệt/);
  assert.match(bg.innerHTML,/Chỉ gửi lệnh duyệt/);assert.match(bg.innerHTML,/data-f-go>✓Duyệt hồ sơ/);
  await events.click({target:{closest:s=>s==='[data-f-go]'?{}:null}});
  assert.deepEqual(jobs,[]);assert.equal(calls.length,1);
  assert.equal(calls[0].expect.tong_duyet,450000);   // tổng duyệt TPAX đang lưu, không phải 300.000 sửa trên app
  // chưa rõ loại tờ trình: mặc định không ghi, có công tắc tự bật
  f.st.c.hanh_dong='';rec.detail.qua_trinh_xu_ly=[];bg.removed=false;f.st.busy='';
  f.ctx.dgDone();assert.match(bg.innerHTML,/role="switch" data-f-write>/);assert.match(bg.innerHTML,/Đang tắt: chỉ gửi lệnh duyệt/);
  events.change({target:{matches:s=>s==='[data-f-write]',checked:true}});
  assert.match(bg.innerHTML,/role="switch" data-f-write checked/);assert.match(bg.innerHTML,/Thay đổi giá <em>1/);
});
test('b271: khóa sửa giá khi không ghi phương án, lệnh lưu giá chỉ đi khi hồ sơ đang 06',()=>{
  assert.match(source,/const dgPriceRo=so=>\{if\(dgRo\(so\)\)return true;const w=dgWrite\(so\);return !w\.write&&w\.sure;\};/);
  assert.match(source,/function dgOpen\(id\)\{[\s\S]{0,200}const ro=dgPriceRo\(so\);/);
  assert.match(source,/if\(!st\.lines\.length\|\|dgPriceRo\(so\)\)return;/);
  assert.match(source,/if\(kind==='dg_save'&&!\/\\\/06\$\/\.test\(String\(r\.data\.ma\|\|''\)\)\)throw Error/);
  assert.match(source,/await dgGuard\(openSo,kind\)/);
  assert.match(source,/guard:\{hanh_dong:st\.c\.hanh_dong\|\|'',loai_trinh:wm\.k,vai_tro:'Duyệt chính',ma_trang_thai:'TPAX\/TTHS\/06'/);
  const f=fixture();f.st.c.hanh_dong='BOI_THUONG_BAO_LANH';f.st.lines[0].a.son=0;f.st.lines[0].ok=true;
  const h=f.ctx.dgHtml({});assert.equal(f.st.lines[0].a.son,450000);assert.equal(f.st.lines[0].ok,false);   // bỏ nháp, hiện giá TPAXassert.match(h,/Không ghi phương án lên TPAX/);assert.match(h,/Chỉ duyệt/);assert.match(h,/data-dg-reset disabled/);
});
test('b273: tờ trình phương án kèm bồi thường, bảo lãnh vẫn sửa và ghi PASC',()=>{
  const f=fixture();f.st.c.hanh_dong='PHUONG_AN_BOI_THUONG_BAO_LANH';
  const h=f.ctx.dgHtml({});assert.doesNotMatch(h,/Không ghi phương án lên TPAX/);assert.doesNotMatch(h,/data-dg-reset disabled/);assert.match(h,/<b>Hoàn tất<\/b><small>\d+\/\d+ đã duyệt/);
});

test('b285: Phối hợp/kiểm tra ngoài LV2 thì chỉ xem giá, nói rõ lý do và vẫn có nút duyệt hồ sơ',()=>{
  const {bg,l,click}=fixture({role:'Phối hợp/kiểm tra'});
  assert.match(bg.innerHTML,/Phối hợp\/kiểm tra trên tờ trình này/);
  assert.match(bg.innerHTML,/Chỉ xem giá/);assert.match(bg.innerHTML,/data-dg-approveall/);
  assert.doesNotMatch(bg.innerHTML,/data-dg-ok|data-dg-ret/);
  const before=D.sum(l.a);click('data-dg-q',{dgQ:'15'});assert.equal(D.sum(l.a),before);assert.equal(D.discount(l),45000);
  assert.doesNotMatch(fixture().bg.innerHTML,/data-dg-approveall|tp-dg-whyro/);
  assert.doesNotMatch(fixture({approved:true,role:'Phối hợp/kiểm tra'}).bg.innerHTML,/data-dg-approveall|tp-dg-whyro/);
});
