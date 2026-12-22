const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));

function env(){
  const styles={position:'',top:'',left:'',right:'',width:'',overflow:''};const box={style:{overflow:''},scrollTop:340};
  const cls=new Set();const listeners={};
  const body={style:styles};
  let scrolled=null;
  const root={scrollY:1200,scrollX:0,scrollTo:(x,y)=>{scrolled=[x,y];},visualViewport:null,innerWidth:390,innerHeight:800,
    addEventListener(){},removeEventListener(){},requestAnimationFrame:f=>{f();return 1;},cancelAnimationFrame(){},getComputedStyle:()=>({overflowY:'visible'})};
  const document={body,documentElement:{classList:{add:c=>cls.add(c),remove:c=>cls.delete(c)}},querySelectorAll:()=>[box]};
  const bg={style:{setProperty(){}},classList:{add:c=>cls.add('bg:'+c),toggle(){}},addEventListener:(k,f,o)=>{listeners[k]={f,o};},removeEventListener:k=>{delete listeners[k];}};
  const ctx={root,document};vm.createContext(ctx);
  vm.runInContext(take('  let tpLock=null;','  function rpPickItem('),ctx);
  return {ctx,styles,box,cls,bg,listeners,scrolled:()=>scrolled};
}
test('b154: mở bảng nhập khoá cuộn nền, đóng thì trả đúng vị trí',()=>{
  const e=env();
  const stop=e.ctx.rpPickerViewport(e.bg);
  assert.equal(e.styles.position,'fixed');assert.equal(e.styles.top,'-1200px');assert.equal(e.styles.overflow,'hidden');
  assert.equal(e.box.style.overflow,'hidden');
  assert.ok(e.cls.has('tp-scroll-locked')&&e.cls.has('bg:tp-lock-bg'));
  assert.equal(e.listeners.touchmove.o.passive,false);
  stop();
  assert.equal(e.styles.position,'');assert.equal(e.styles.top,'');assert.equal(e.box.style.overflow,'');assert.equal(e.box.scrollTop,340);
  assert.deepEqual(e.scrolled(),[0,1200]);assert.ok(!e.cls.has('tp-scroll-locked'));assert.equal(e.listeners.touchmove,undefined);
});
test('b154: hai bảng lồng nhau chỉ mở khoá khi đóng bảng cuối',()=>{
  const e=env();
  const a=e.ctx.rpPickerViewport(e.bg),b=e.ctx.rpPickerViewport(e.bg);
  a();assert.equal(e.styles.position,'fixed');
  a();assert.equal(e.styles.position,'fixed');
  b();assert.equal(e.styles.position,'');
});
test('b154: kéo trên lớp mờ bị chặn, không cuộn trang nền',()=>{
  const e=env();e.ctx.rpPickerViewport(e.bg);
  let prevented=false;
  e.listeners.touchstart.f({touches:[{clientY:300}]});
  e.listeners.touchmove.f({touches:[{clientY:200}],target:e.bg,cancelable:true,preventDefault:()=>{prevented=true;}});
  assert.equal(prevented,true);
});
test('b154: kiểu lớp mờ phủ toàn màn hình',()=>{
  const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
  assert.match(css,/\.dr-sheet-bg\.tp-lock-bg\{[^}]*box-shadow:0 0 0 100vmax/);
});

function uploadFixture({error=false,files=1}={}){
  const el=()=>({hidden:false,disabled:false,dataset:{},classList:{toggle(){}},listeners:{},addEventListener(k,v){this.listeners[k]=v;}});
  const selectors=Object.fromEntries(['tm','tt','ti','tn','ts','track','tg','tc','tb','x'].map(k=>['[data-'+k+']',el()]));
  const bg={...el(),innerHTML:'',querySelector:k=>selectors[k],remove(){this.removed=true;}};
  const uploads=[],jobs=[],revoked=[],timers=[];
  let unlocked=0,refresh=0,resolveWait;
  const ctx={openSo:'TPAX/TEST',REQ:[{k:'bg',l:'Báo giá'}],DOCMA:{bg:'19'},recBySo:{'TPAX/TEST':{bien_xe:'TEST'}},rows:[],
    tpShrink:async f=>f,URL:{createObjectURL:()=> 'blob:test-'+Math.random(),revokeObjectURL:u=>revoked.push(u)},
    document:{createElement:()=>bg,body:{appendChild(){}}},I:{up:'<svg/>',x:'<svg/>',check:'<svg/>'},svg:()=>'<svg/>',esc:String,
    rpPickerViewport:()=>()=>unlocked++,client:{storage:{from:()=>({upload:async (...a)=>{uploads.push(a);return error?{error:{message:'permission'}}:{};}})},
      from:()=>({insert:j=>{jobs.push(j);return {select:()=>({single:async()=>({data:{id:'job-1'}})})};}})},
    phWait:()=>new Promise(r=>resolveWait=r),ph:{busy:false},phStart:()=>refresh++,setTimeout:f=>timers.push(f)};
  vm.createContext(ctx);vm.runInContext(take('  async function tpUpload(','  function ckPaint()'),ctx);
  return {bg,selectors,uploads,jobs,revoked,timers,unlocked:()=>unlocked,refresh:()=>refresh,
    async start(){await ctx.tpUpload('bg',Array.from({length:files},()=>({type:'image/jpeg'})));await new Promise(setImmediate);},
    async result(r){resolveWait(r);await new Promise(setImmediate);},
    clickClose(){bg.listeners.click({target:bg});}};
}
test('đẩy ảnh giấy tờ: bước chờ chỉ hiện trạng thái, không có nút hủy/đẩy giả; thành công tự đóng và tải lại',async()=>{
  const f=uploadFixture({files:2});await f.start();
  assert.match(f.bg.innerHTML,/Mục tải lên[\s\S]*Báo giá[\s\S]*2 ảnh[\s\S]*TPAX\/TEST/);
  assert.equal(f.selectors['[data-ts]'].dataset.state,'busy');
  assert.equal(f.selectors['[data-tn]'].textContent,'2/2');
  assert.equal(f.selectors['[data-tb]'].hidden,true);assert.equal(f.selectors['[data-x]'].hidden,true);
  f.clickClose();assert.equal(f.bg.removed,undefined);
  assert.equal(f.uploads.length,2);assert.equal(f.jobs.length,1);assert.equal(f.jobs[0].changes.ma,'TPAX/GTTL/19');
  await f.result({ok:true,msg:'Đã tải 2 ảnh'});
  assert.equal(f.selectors['[data-ts]'].dataset.state,'done');
  f.timers[0]();assert.equal(f.bg.removed,true);assert.equal(f.revoked.length,2);assert.equal(f.unlocked(),1);assert.equal(f.refresh(),1);
});
test('đẩy ảnh giấy tờ: lỗi hiện nút đóng/thử lại, không tự tạo thêm yêu cầu',async()=>{
  const f=uploadFixture({error:true});await f.start();
  assert.equal(f.selectors['[data-ts]'].dataset.state,'error');
  assert.match(f.selectors['[data-tm]'].textContent,/tránh tải trùng/);
  assert.equal(f.selectors['[data-tb]'].hidden,false);assert.equal(f.selectors['[data-tg]'].disabled,false);
  assert.equal(f.jobs.length,0);
  f.clickClose();assert.equal(f.revoked.length,1);assert.equal(f.unlocked(),1);
});
test('máy trung gian chưa xác nhận: hiện lỗi, không báo thành công hoặc tự gửi lại',async()=>{
  const f=uploadFixture();await f.start();await f.result({ok:false,msg:'Chờ quá lâu'});
  assert.equal(f.selectors['[data-ts]'].dataset.state,'error');
  assert.match(f.selectors['[data-tm]'].textContent,/Chờ quá lâu/);
  assert.equal(f.jobs.length,1);assert.equal(f.timers.length,0);
});
