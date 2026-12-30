'use strict';
// b438: phần Hoàn ứng hiện trường dùng cùng ngôn ngữ trang chủ (thẻ 26px, khối navy, thanh 3 màu, dòng như bảng Thông báo), có chế độ tối.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('mobile.html','utf8');
const src=html.slice(html.indexOf('<script id="tascoReimb">')+24,html.indexOf('</script>',html.indexOf('<script id="tascoReimb">')));
const css=html.slice(html.indexOf('<style id="reimbHuCss">'),html.indexOf('</style>',html.indexOf('<style id="reimbHuCss">')));
const now=new Date(2026,11,30,10).getTime();
const it=(bs,km,tr,fee,ex={})=>({bienSo:bs,soHSBT:'HSBT/'+bs,datetime:'2026-12-29T15:30',distanceKm:km,vehicle:'Phương tiện cá nhân',travelCost:tr,perDiem:0,hotelCost:0,calcResult:{finalCost:fee,isAfterHours:false,isWeekendOrHoliday:false},...ex});
const ROWS={A:{id:'HT_A',gdvUid:'u1',gdvName:'Hồ Quang Huy',createdAt:now,status:'pending',totalAmount:736000,items:[it('47A-123.45',42,336000,200000,{routeMap:{url:'https://x/y.jpg',km:42.3}}),it('47C-208.11',18,0,200000)]},
  B:{id:'HT_B',gdvUid:'u1',gdvName:'Hồ Quang Huy',createdAt:now-86400e3*40,status:'paid',totalAmount:300000,items:[it('50H-494.10',12,0,100000)]}};
function boot(){
  const appended=[],listeners={};
  const node=()=>({innerHTML:'',hidden:false,className:'',dataset:{},style:{},setAttribute(){},addEventListener(){},querySelector:()=>null,querySelectorAll:()=>[],remove(){},classList:{add(){},remove(){},toggle(){}}});
  const document={documentElement:{classList:{add(){},remove(){}}},body:{appendChild:x=>appended.push(x)},createElement:node,getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:(t,f)=>{(listeners[t]=listeners[t]||[]).push(f);}};
  const fetch=async url=>({ok:true,json:async()=>String(url).includes('/users/')?{role:'admin',displayName:'Hồ Quang Huy'}:ROWS});
  const ctx={window:{},document,fetch,localStorage:{getItem:()=>'',setItem(){}},navigator:{},setTimeout,clearTimeout,requestAnimationFrame:f=>f(),console,URL,Blob:function(){},File:function(){},Image:function(){}};
  vm.createContext(ctx);vm.runInContext(src,ctx);return {R:ctx.window.TascoReimb,appended,listeners};
}
const api={me:()=>({uid:'u1',name:'Hồ Quang Huy',email:'h@x'}),url:async p=>'https://db'+p+'.json',claims:()=>({}),pickDate(){}};
const tick=()=>new Promise(r=>setTimeout(r,20));
test('danh sách theo màn Hồ sơ TPAX: ô tìm, 4 nút lọc, thẻ Tạo phiếu, dòng cập nhật, mỗi phiếu một thẻ',async()=>{
  const {R}=boot(),host={innerHTML:'',querySelector:()=>null};
  R.paint(host,api);await tick();
  const h=host.innerHTML;
  assert.match(h,/class="dr-search hu-sbar"/);
  for(const v of ['all','new','paid','rejected'])assert.match(h,new RegExp('data-rb="flt" data-v="'+v+'"'));
  assert.match(h,/class="hu-entry" data-rb="new"/);assert.match(h,/736\.000 đ chờ duyệt/);assert.match(h,/2 phiếu/);assert.match(h,/data-rb="reload"/);
  assert.match(h,/<div class="dr-card hu-dc"><button type="button" class="dr-main" data-rb="open" data-id="HT_A"/);
  assert.match(h,/<b class="dr-plate">47A-123\.45<\/b><em class="hu-more-n">\+1 vụ<\/em>/);
  assert.match(h,/class="dr-st" style="--h:38">Chờ duyệt/);assert.match(h,/class="dr-st" style="--h:150">Đã duyệt/);
  assert.match(h,/2 vụ · tổng 60 km/);assert.match(h,/Giám định 29\/12/);
  assert.match(html,/#reimbSection \.ws-journey-hero\{min-height:0;padding:calc\(12px \+ env\(safe-area-inset-top,0px\)\) 20px 42px/);
  assert.match(html,/<h2 id="reimbPageTitle" tabindex="-1">Hoàn ứng\.<\/h2><p id="rbLead">/);
});
test('chi tiết phiếu: khối navy tổng tiền, 4 ô thao tác, vụ có thẻ lộ trình',async()=>{
  // mở chi tiết qua sự kiện click của module
  const {R:R2,appended:ap2,listeners:L2}=boot(),h2={innerHTML:'',querySelector:()=>null};R2.paint(h2,api);await tick();
  const btn={dataset:{rb:'open',id:'HT_A'}};L2.click[0]({target:{closest:()=>btn}});
  const ov=ap2.pop();assert.ok(ov,'mở bảng chi tiết');
  assert.match(ov.className,/\bhu\b/);
  for(const k of ['hu-next','hu-acts','data-rb="edit"','data-rb="xlsx"','data-rb="print"','data-rb="del"','data-rb="rview-d"','Lộ trình 42,3 km','HO|Hồ Quang Huy'])assert.ok(new RegExp(k).test(ov.innerHTML),k);
});
test('lập phiếu: hai bước, công tắc giữ lớp rb-tog, tổng tạm tính ở chân màn',async()=>{
  const {R,appended,listeners}=boot(),host={innerHTML:'',querySelector:()=>null};
  R.paint(host,api);await tick();
  // openForm tạo lớp phủ; nội dung được vẽ vào .rb-sheet nên kiểm tra mã nguồn hàm vẽ
  assert.match(src,/class="rb-tog hu-swr" data-rb="tog"/);
  assert.match(src,/<div class="hu-steps" aria-hidden="true"><i class="on"><\/i>/);
  assert.match(src,/<strong id="rbPv">/);assert.match(src,/'rbBk1'/);
  assert.match(src,/ov.className='rb-ov rb-formov hu'/);
  void appended;void listeners;
});
test('CSS: dùng biến màu của app nên chế độ tối đúng, có tông trang chủ',()=>{
  assert.match(css,/\.hu-card\{[^}]*border-radius:26px;background:var\(--ws-surface\)/);
  assert.match(css,/\.hu-next\{[^}]*linear-gradient\(155deg,#213a61,#152743\)/);
  assert.match(css,/html\.dark \.hu-next/);assert.match(css,/html\.dark #reimbSection,html\.dark \.hu\{--hu-navy:#cdebef/);
  assert.match(css,/\.rb-ov\.hu>\.hu-sheet\{[^}]*background:var\(--ws-bg\)/);
  assert.doesNotMatch(css,/\.hu-card\{[^}]*#fff/);
  assert.match(css,/prefers-reduced-motion:reduce/);
});
test('tên trang thống nhất "Hoàn ứng"',()=>{
  assert.match(html,/reimb:'Hoàn ứng hiện trường'/);
});
