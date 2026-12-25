// b246: iOS không trả khung hiển thị về chỗ cũ sau khi đóng bàn phím -> thanh menu dưới kẹt giữa màn hình
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=/<script id="tascoViewportGuard">([\s\S]*?)<\/script>/.exec(fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8'))[1];
function fx(ua='TascoApp/4'){
  const cls=new Set(),st={},root={clientWidth:396,clientHeight:859,get className(){return [...cls].join(' ');},classList:{add:c=>cls.add(c),remove:c=>cls.delete(c),toggle:(c,v)=>v?cls.add(c):cls.delete(c)},style:{setProperty:(k,v)=>{st[k]=v;},removeProperty:k=>{delete st[k];}}};
  const on={},vv={offsetTop:0,scale:1,addEventListener:(n,f)=>{on[n]=f;}},timers=[],document={documentElement:root,body:{},activeElement:null,hidden:false,addEventListener(){}};
  const ctx={document,navigator:{userAgent:ua},requestAnimationFrame:f=>{f();return 0;},setTimeout:f=>timers.push(f),clearTimeout(){},MutationObserver:class{observe(){}},scrollY:900,scrollX:0,addEventListener(){}};
  ctx.window=ctx;ctx.visualViewport=vv;ctx.scrollTo=o=>{ctx.moved=o.top;vv.offsetTop=Math.max(0,vv.offsetTop-(ctx.scrollY-o.top));ctx.scrollY=o.top;};
  vm.createContext(ctx);vm.runInContext(src,ctx);
  return {ctx,vv,root,cls,st,document,scroll:()=>on.scroll(),settle:()=>{timers.length=0;ctx.TascoViewportGuard.settle();timers.slice().forEach(f=>f());}};
}
test('kẹt 293px khi không gõ: dời thanh menu và thanh che đồng hồ, hết kẹt thì gỡ',()=>{
  const f=fx();f.vv.offsetTop=293;f.scroll();assert.ok(f.cls.has('vp-shift'));assert.equal(f.st['--vp-top'],'293px');assert.equal(f.st['--vp-bottom'],'293px');
  f.vv.offsetTop=0;f.scroll();assert.ok(!f.cls.has('vp-shift'));assert.deepEqual(f.st,{});
});
test('đang gõ hoặc đang phóng to thì không can thiệp; ô chọn ngày, tệp không tính là gõ',()=>{
  const f=fx();f.vv.offsetTop=293;f.document.activeElement={tagName:'INPUT',type:'text'};f.cls.add('kb-open');f.settle();assert.ok(!f.cls.has('vp-shift'));assert.ok(f.cls.has('kb-open'));
  f.document.activeElement={tagName:'INPUT',type:'file'};f.settle();assert.ok(f.cls.has('vp-shift'));assert.ok(!f.cls.has('kb-open'));
  f.vv.scale=1.5;f.scroll();assert.ok(!f.cls.has('vp-shift'));
});
test('trang đang khóa vì mở bảng: kéo khung về, đóng bảng thì trả đúng chỗ cũ; đã sang trang khác thì thôi',()=>{
  const f=fx();f.vv.offsetTop=293;f.cls.add('rb-lock');f.settle();assert.equal(f.vv.offsetTop,0);assert.equal(f.ctx.scrollY,607);assert.ok(!f.cls.has('vp-shift'));
  f.cls.delete('rb-lock');f.settle();assert.equal(f.ctx.scrollY,900);
  f.vv.offsetTop=293;f.cls.add('tp-lock');f.settle();f.ctx.scrollY=0;f.cls.delete('tp-lock');f.settle();assert.equal(f.ctx.scrollY,0);
});
test('chiều cao khung bị co: chỉ bù trong app iPhone, Safari có thanh địa chỉ co giãn nên bỏ qua',()=>{
  const f=fx();f.scroll();f.root.clientHeight=566;f.scroll();assert.equal(f.st['--vp-bottom'],'293px');assert.equal(f.st['--vp-top'],'0px');
  const g=fx('Safari');g.scroll();g.root.clientHeight=780;g.scroll();assert.ok(!g.cls.has('vp-shift'));
});
