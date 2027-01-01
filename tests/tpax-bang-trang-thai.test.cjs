// b464: bảng chuyển trạng thái hồ sơ TPAX dạng lộ trình (đã qua / hiện tại / bấm được / chưa tới), giữ nguyên hành vi lùi, tiến và trình hủy
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const a=src.indexOf('  const ST_IC={'),code=src.slice(a,src.indexOf('  function edBar(){',a));
const TEN={'02':'Đang giám định','04':'Chờ giám định chi tiết','05':'Đã giám định chi tiết','06':'Chờ duyệt PASC','07':'Đã duyệt PASC'};
function fx(n){
  const tt='TPAX/TTHS/'+n,rec={data:{ma_trang_thai:tt},detail:{ho_so:{ma_trang_thai:tt}}},rows=[{so_hs:'S',bien_xe:'47A61238',trang_thai:TEN[n]}],tabs=[],hy=[];
  let click;const bg={addEventListener:(_,f)=>click=f,remove(){bg.gone=true;}};
  const ctx={dgGet:()=>({}),openSo:'S',lastRec:rec,recBySo:{S:rec},rows,edSec:-1,esc:String,svg:x=>x,I:{x:'',chev:''},swipeClose(){},setTab:t=>tabs.push(t),askDel:async()=>false,dgJob:async()=>({ok:true}),edMsg(){},edPaint(){},dgPaint(){},tpToast(){},
    dEl:()=>({querySelector:()=>null}),loadExtra(){},setTimeout(){},document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}}};
  vm.createContext(ctx);vm.runInContext(code+';this.sheet=stSheet;',ctx);ctx.sheet();
  const h=bg.innerHTML,steps=[...h.matchAll(/<button type="button" class="rm-st-o tp-st-s ([^"]*)"[^>]*>(.*?)<\/button>/g)].map(m=>({c:m[1],t:m[0]}));
  return {h,steps,tabs,tap:s=>click({target:{closest:x=>x===s||null}})};
}
test('bước 1: hiện tại nổi bật, bước kế tiếp có nút Kết thúc GĐ, bước 3 chưa tới',()=>{
  const {h,steps}=fx('04');
  assert.match(h,/Bước 1\/3 trên TPAX/);assert.equal(steps.length,3);
  assert.match(steps[0].c,/is-on/);assert.match(steps[0].t,/aria-current="step"/);assert.match(steps[0].t,/Chờ giám định chi tiết <em>Hiện tại/);
  assert.match(steps[1].c,/is-next is-act/);assert.match(steps[1].t,/data-st-back>/);assert.match(steps[1].t,/tp-st-go is-fwd[^>]*>Kết thúc GĐ/);
  assert.match(steps[2].c,/is-todo/);assert.match(steps[2].t,/ disabled>/);assert.doesNotMatch(steps[2].t,/tp-st-go/);
});
test('bước 2: bước trước đã qua và mở lại được, bước PASC đi tới tab Làm PASC',()=>{
  const f=fx('05'),{steps}=f;
  assert.match(f.h,/Bước 2\/3 trên TPAX/);
  assert.match(steps[0].c,/is-done is-act/);assert.match(steps[0].t,/data-st-back>/);assert.match(steps[0].t,/class="tp-st-go"[^>]*>.*Mở lại/);
  assert.match(steps[1].c,/is-on/);assert.match(steps[2].c,/is-next is-act/);assert.match(steps[2].t,/data-st-pasc>/);assert.match(steps[2].t,/is-fwd[^>]*>Làm PASC/);
  f.tap('[data-st-pasc]');assert.deepEqual(f.tabs,['pasc']);
});
test('bước 3: hai bước trước đã qua, chỉ bước liền trước có Hủy trình',()=>{
  const {steps}=fx('06');
  assert.match(steps[0].c,/^is-done$/);assert.match(steps[0].t,/ disabled>/);
  assert.match(steps[1].c,/is-done is-act/);assert.match(steps[1].t,/Hủy trình/);assert.match(steps[2].c,/is-on/);
});
test('bước không lùi tiến được: chỉ một thẻ hiện tại, trình hủy vẫn ở cuối',()=>{
  const {h}=fx('07');
  assert.match(h,/tp-st-flow is-solo/);assert.match(h,/Trạng thái trên TPAX/);assert.match(h,/Đã duyệt PASC <em>Hiện tại/);assert.match(h,/tp-st-flow[^]*data-st-hy/);assert.doesNotMatch(h,/Mỗi lần chuyển một bước/);
});
test('CSS: chú thích không dùng lại .tp-st-n (số bước của tp-dg-steps), có bản tối và tắt chuyển động',()=>{
  const b=css.slice(css.indexOf('b464: bảng chuyển trạng thái'));
  assert.ok(b.length>100);assert.doesNotMatch(b,/\.tp-st-n[{ ]/);assert.match(b,/\.tp-st-note\{/);
  assert.match(b,/html\.dark \.tp-st-s\.is-on \.tp-st-node/);assert.match(b,/prefers-reduced-motion:reduce\)\{\.tp-st-sheet \.tp-st-flow \.tp-st-s\{animation:none/);
  assert.match(fs.readFileSync(require.resolve('../mobile.html'),'utf8'),/tasco-tpax-claims\.js\?v=464-bang-trang-thai/);
});
