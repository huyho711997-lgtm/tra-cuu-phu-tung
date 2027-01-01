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
/* b455: màn duyệt hồ sơ gọn và mượt — 2 bước Giấy tờ → Giá, lọc một hàng, tổng gọn, Giảm giá / Khấu hao chung hàng có hàng % bên dưới */
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
test('2 bước Giấy tờ → Giá có số thứ tự, viên nền trượt theo bước',()=>{
  const {ctx,st}=fixture();st.view='giay';ctx.dgDocsHtml=()=>'';
  let h=ctx.dgHtml({});
  assert.match(h,/<div class="tp-dg-view tp-dg-steps" role="tablist" aria-label="Phần duyệt" style="--s:0">/);
  assert.match(h,/data-dg-view="giay" aria-selected="true"><i class="tp-st-n" aria-hidden="true">1<\/i><span class="tp-st-t"><b>Giấy tờ<\/b>/);
  assert.match(h,/<u class="tp-st-link" aria-hidden="true"><\/u><button type="button" role="tab" data-dg-view="gia" aria-selected="false"><i class="tp-st-n" aria-hidden="true">2<\/i><span class="tp-st-t"><b>Duyệt giá<\/b><small class="is-wait">0\/1 đã duyệt<\/small>/);
  st.view='gia';h=ctx.dgHtml({});assert.match(h,/style="--s:1"/);assert.match(h,/data-dg-view="gia" aria-selected="true"/);
  assert.match(css,/\.tp-dg-steps::before\{[^}]*transform:translateX\(calc\(var\(--s,0\)\*\(100% \+ 22px\)\)\)/);
});
test('phần giá: phương án TPAX một dòng, lọc + Đã chỉnh chung hàng chip có số, kho thu thành nút chọn',()=>{
  const {ctx,st}=fixture();st.view='gia';
  const h=ctx.dgHtml({gara:'Gara mẫu'});
  assert.match(h,/<div class="tp-dg-fl tp-dg-chips" role="group" aria-label="Lọc loại hạng mục"><button type="button" data-dg-f="all" aria-pressed="true">Tất cả<em>1<\/em><\/button>/);
  assert.match(h,/data-dg-f="son" aria-pressed="false">Sơn<em>1<\/em>/);assert.match(h,/data-dg-f="vt" aria-pressed="false">Phụ tùng<em>0<\/em>/);
  assert.match(h,/<label class="tp-dg-onlych"><input type="checkbox" role="switch" data-dg-onlych>/);
  assert.doesNotMatch(h,/tp-dg-switch|tp-dg-kho-head/);
  // thứ tự: tiêu đề → phương án TPAX → chip → kho → danh sách
  const at=k=>h.indexOf(k);assert.ok(at('tp-dg-listhead')<at('data-dg-reload')&&at('data-dg-reload')<at('tp-dg-chips')&&at('tp-dg-chips')<at('tp-kho-dd')&&at('tp-kho-dd')<at('tp-dg-ls'));
  assert.equal((h.match(/data-dg-kho=/g)||[]).length,3);
});
test('tổng: mặc định 3 số chính, bảng chi tiết ẩn; bấm Xem chi tiết mở tại chỗ',()=>{
  const {ctx,st}=fixture();st.view='gia';
  let h=ctx.dgHtml({});
  assert.match(h,/<div class="tp-dg-tsum"><div class="tp-dg-tsum-g"><div><small>Tổng duyệt<\/small><b>450\.000<\/b><\/div><div class="is-ded"><small>Giảm · khấu trừ<\/small><b>− 45\.000<\/b><\/div><div class="is-main"><small>Bồi thường<\/small><b>405\.000<i>đ<\/i><\/b><\/div><\/div><button type="button" class="tp-dg-tmore" data-dg-tot aria-expanded="false"><span>Xem chi tiết<\/span>/);
  assert.match(h,/<dl class="tp-rv-tot tp-dg-tot" hidden>/);
  st.totOpen=true;h=ctx.dgHtml({});assert.match(h,/<dl class="tp-rv-tot tp-dg-tot is-open">/);assert.match(h,/aria-expanded="true"><span>Thu gọn<\/span>/);
  assert.match(source,/const tb=e\.target\.closest\('\[data-dg-tot\]'\);if\(tb\)\{[^}]*st\.totOpen=!st\.totOpen;/);
});
test('khung duyệt dòng: Giảm giá và Khấu hao chung hàng, hàng % bên dưới; Sửa chữa thì Khấu hao chỉ xem',()=>{
  const s=fixture();
  assert.match(s.bg.innerHTML,/<section class="tp-dg-adjust tp-adj" aria-label="Điều chỉnh giảm giá và khấu hao"><div class="tp-adj-row"><div class="tp-adj-cell tp-adj-d"><span class="tp-adj-l">Giảm giá<\/span>/);
  assert.match(s.bg.innerHTML,/tp-adj-k is-ro"><span class="tp-adj-l">Khấu hao<\/span><small class="tp-adj-kd">Chỉ khi thay thế<\/small>/);
  assert.equal((s.bg.innerHTML.match(/data-dg-q=/g)||[]).length,4);assert.doesNotMatch(s.bg.innerHTML,/data-dg-khq|tp-dg-q-tabs|Giảm nhanh<\/span>/);
  const t=fixture({pa:'T'});
  assert.match(t.bg.innerHTML,/tp-adj-k is-edit"><span class="tp-adj-l">Khấu hao<\/span><small class="tp-adj-kd" aria-label="Tiền khấu hao">[\d.]+ đ<\/small>/);
  assert.equal((t.bg.innerHTML.match(/data-dg-khq=/g)||[]).length,4);
  assert.match(t.bg.innerHTML,/data-dg-khq="20" aria-pressed="true"/);   // fixture đặt khấu hao 20%
  const lk=fixture({pa:'T',locked:true});assert.doesNotMatch(lk.bg.innerHTML,/tp-adj-drawer/);
});
test('% khấu hao chọn nhanh ghi đúng vào dòng, bấm lại mức đang chọn thì về 0',async()=>{
  const t=fixture({pa:'T'});
  await t.click('data-dg-khq',{dgKhq:'10'});assert.equal(t.l.kh,.1);
  await t.click('data-dg-khq',{dgKhq:'10'});assert.equal(t.l.kh,0);
  await t.click('data-dg-q',{dgQ:'15'});assert.equal(D.quickOn(t.l),15);
  assert.equal(t.dirty(),3);
});
test('mở / gọn hàng %: nhớ ô đang mở qua lần vẽ lại, đổi dòng thì gọn; CSS hàng dưới trượt ra',()=>{
  assert.match(source,/const adjSet=k=>\{dgAdj=k;/);
  assert.match(source,/if\(t\.matches\('input\[data-dg-d\]'\)\)adjSet\('d'\);else if\(t\.matches\('input\[data-dg-kh\]'\)\)adjSet\('kh'\);/);
  assert.match(source,/if\(dgAdj&&!e\.target\.closest\?\.\('\.tp-adj'\)\)adjSet\(null\);/);
  assert.match(source,/l=n;bg\._id=nid;dgAdj=null;paint\(\);/);
  assert.match(css,/\.tp-adj\.is-d \.tp-adj-drawer,\.tp-adj\.is-kh \.tp-adj-drawer\{max-height:60px;margin-top:10px;opacity:1\}/);
  assert.match(css,/\.tp-adj\.is-d \.tp-adj-q\.is-d button,\.tp-adj\.is-kh \.tp-adj-q\.is-k button\{opacity:1;transform:none;pointer-events:auto\}/);
});
test('thanh tab có viên trượt, tab đổi thì hiện mờ dần và nhớ chỗ cuộn; khung đầu gọn; tải nền gộp một lần vẽ',()=>{
  assert.match(source,/bar\.style\.setProperty\('--i',String\(Math\.max\(0,i\)\)\);bar\.classList\.toggle\('is-noind',i<0\);/);
  assert.match(source,/p\.classList\.add\('tp-dp-in'\)/);
  assert.match(source,/const m=body\._sc\|\|\(body\._sc=\{\}\);if\(prev&&prev!==k\)m\[prev\]=body\.scrollTop;/);
  assert.match(source,/class="rb-hero rm-dv-hero tp-hero is-gon"/);
  assert.match(css,/\.tp-detail \.rm-dtabs\.tp-tabs-five::after\{[^}]*transform:translateX\(calc\(var\(--i,0\)\*\(100% \+ 3px\)\)\)/);
  assert.match(css,/\.tp-hero\.is-gon \.tp-hq-slot\{display:none\}/);
  assert.match(source,/st\.soat=x\.data\.v;if\(openSo===so\)dgPaintSoon\(\);/);
  assert.match(css,/html\.dark \.tp-rv-tot \.is-sum dd\{color:#fff\}/);
  const m=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
  for(const f of ['tasco-tpax-claims.js?v=464-bang-trang-thai','tasco-tpax-claims.css?v=464-bang-trang-thai','tasco-tpax-erp.js?v=455-duyet-gon'])assert.ok(m.includes(f),f);
});
test('ảnh cấp đơn một dòng: tên, trạng thái (lỗi ở dòng phụ), nút Lấy',()=>{
  const E=fs.readFileSync(require.resolve('../tasco-tpax-erp.js'),'utf8');
  assert.match(E,/<span class="tp-cd-tt"><b>Ảnh cấp đơn<\/b><small'\+\(st\.err\?' class="is-err" role="alert"':''\)\+'>'\+esc\(sub\)\+'<\/small><\/span>/);
  assert.doesNotMatch(E,/<p class="tp-cd-err"/);
});
