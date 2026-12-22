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
