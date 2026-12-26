/* b233: tab Làm PASC mở / khóa theo trạng thái hồ sơ */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const R=require('../tasco-tpax-review.js'),src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i+5));};
const line={id:'l1',ten_bg:'Cản trước',loai:'PT',sl:1,tien:1000000,duyet:900000,hang_muc:'H1',ten_hm:'Cản trước',so_id_doi_tuong:'1',lh_nv:'V',phu:false,kh:0,ch:''};
function app(no,t,lines=[]){
  const rec={gara:'Gara mẫu',data:{ma_trang_thai:no?'TPAX/TTHS/'+no:'',trang_thai:t},detail:{ho_so:{}},ton_that:[]},calls=[];
  const st={s:lines.length?{lines,gg:0}:null,loaded:true,saved:'',busy:'',msg:'',ref:new Map()};
  const ctx={root:{TascoTpaxTrinh:require('../tasco-tpax-trinh.js')},RV:()=>R,rvGet:()=>st,openSo:'S',recBySo:{S:rec},rows:[{so_hs:'S',trang_thai:t}],clean:x=>String(x??'').trim(),esc:String,rvBgPhotos:()=>[{}],RVI:{},DGI:{lock:'🔒'},
    pvGet:()=>({busy:'',snap:{},gara:''}),pvPaint(){},rvPaint(){calls.push('paint');},dEl:()=>null,rvAi(){calls.push('ai');},rvEdit(){calls.push('edit');},rvDone(){calls.push('done');},plOpen(){calls.push('plan');},rvLoad(){},rvPush(){calls.push('push');},dgJob:async k=>{calls.push(k);return {ok:true};}};
  vm.createContext(ctx);vm.runInContext(take('  const stCode=','  const stBack=')+take('  function rvStage(','  async function rvLoad(')+take('  function rvRefHtml(','  function rvPaint(')+take('  function rvHandle(','  function rvInput('),ctx);
  const click=attr=>ctx.rvHandle({target:{closest:s=>s==='[data-dv]'?{}:s.split(',').includes('['+attr+']')?{dataset:{}}:null}});
  return {ctx,rec,st,calls,click,h:()=>ctx.rvHtml(rec)};
}
const WRITE=/data-rv-(ai|pick|add|done|plan|push|fill)\b/;
test('trạng thái: ≤04 chỉ nháp, 05 mở, từ 06 và hồ sơ hủy thì khóa; thiếu mã thì để mở',()=>{
  const k=(n,t='x')=>app(n,t).ctx.rvStage('S').k;
  assert.deepEqual(['02','03','04'].map(n=>k(n)),['draft','draft','draft']);assert.equal(k('05'),'open');assert.equal(k(''),'open');
  for(const n of ['06','07','08','09','10','11','12','14','15'])assert.equal(k(n),'lock',n);
  assert.equal(k('17','HSBT hủy'),'lock');assert.equal(k('04','Đã từ chối'),'lock');
});
test('Chờ duyệt HSBT: không còn nút làm PASC, có đường sang phần duyệt; bấm lọt cũng không chạy',()=>{
  const a=app('08','Chờ duyệt HSBT'),h=a.h();
  assert.match(h,/Đã qua bước làm PASC/);assert.match(h,/Chờ duyệt HSBT/);assert.match(h,/data-go-tab="duyet"/);assert.doesNotMatch(h,WRITE);assert.doesNotMatch(h,/data-st-open|Chưa có báo giá/);
  for(const b of ['data-rv-ai','data-rv-add','data-rv-done','data-rv-plan','data-rv-push','data-rv-edit'])assert.equal(a.click(b),true);
  assert.deepEqual([...new Set(a.calls)],['paint']);
});
test('Chờ duyệt PASC: cho hủy trình để sửa; có bản nháp thì chỉ xem',()=>{
  const h=app('06','Chờ duyệt PASC',[line]).h();
  assert.match(h,/data-st-open/);assert.match(h,/Bản nháp trên app/);assert.match(h,/data-rv-edit="l1"[^>]* disabled/);assert.match(h,/Chỉ xem/);assert.doesNotMatch(h,WRITE);assert.doesNotMatch(h,/data-rv-gg/);
});
test('Hồ sơ hủy: khóa, không dẫn sang phần duyệt',()=>{const h=app('17','HSBT hủy').h();assert.match(h,/không còn xử lý/);assert.doesNotMatch(h,/data-go-tab|data-st-open/);});
test('Chờ giám định chi tiết: lập nháp được, nút đẩy và trình bị khóa; 05 thì mở',()=>{
  const d=app('04','Chờ giám định chi tiết',[line]).h();assert.match(d,/Mới lập nháp được/);assert.match(d,/data-rv-done disabled/);assert.match(d,/data-rv-plan disabled/);assert.match(d,/data-rv-push>/);
  const a=app('05','Đã giám định chi tiết',[line]),o=a.h();assert.doesNotMatch(o,/Mới lập nháp được|data-rv-done disabled|data-rv-plan disabled/);a.click('data-rv-done');assert.deepEqual(a.calls,['done']);
});
test('b316: Đã duyệt PASC / HSBT có nút trình ngay trong thẻ ở tab Làm PASC',()=>{
  const h=app('07','Đã duyệt PASC',[line]).h();assert.match(h,/data-bt-open>Trình bồi thường/);assert.match(h,/Xem duyệt giá/);assert.match(h,/aria-current="step"/);
  assert.match(app('09','Đã duyệt HSBT').h(),/data-bt-open>Trình bảo lãnh/);
  assert.doesNotMatch(app('08','Chờ duyệt HSBT').h(),/data-bt-open/);
});
