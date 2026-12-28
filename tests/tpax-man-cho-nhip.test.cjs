const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8');
const code=src.slice(src.indexOf('  const TP_PILL_OK='),src.indexOf('  async function loadExtra(so,'));
const css=fs.readFileSync('tasco-tpax-claims.css','utf8');
// b399: màn chờ rời màn có hiệu ứng, tác vụ nối tiếp không làm thẻ chớp, đổi chữ có hiệu ứng.
function setup(){
  const timers=new Map();let n=0,now=1000;
  const cls=()=>{const s=new Set();return {add:(...a)=>a.forEach(x=>s.add(x)),remove:(...a)=>a.forEach(x=>s.delete(x)),contains:x=>s.has(x),has:s};};
  const title={textContent:'',classList:cls(),offsetWidth:0};
  const box={hidden:true,classList:cls(),addEventListener(){},querySelector:q=>q==='[data-tp-load-title]'?title:q==='[data-tp-load-hide]'?{addEventListener(){}}:null};
  const sheet={inert:false};
  const el={querySelector:q=>q==='[data-tp-load]'?box:q==='.rb-sheet'?sheet:null,appendChild(){}};
  const ctx={document:{createElement:()=>({dataset:{},setAttribute(){},querySelector:()=>({}),remove(){}})},root:{},openSo:'S1',dEl:()=>el,
    Date:{now:()=>now},clearTimeout:id=>timers.delete(id),setTimeout:(f,ms)=>{timers.set(++n,{f,at:now+ms});return n;}};
  vm.createContext(ctx);vm.runInContext(code+';this.begin=tpLoadBegin;',ctx);
  const tick=ms=>{now+=ms;for(const [k,t] of [...timers].sort((a,b)=>a[1].at-b[1].at)){if(t.at<=now&&timers.has(k)){timers.delete(k);t.f();}}};
  return {begin:l=>ctx.begin('S1',l),tick,box,sheet,title};
}
test('tải xong: mở khóa ngay, thẻ rời màn có hiệu ứng rồi mới ẩn',()=>{
  const t=setup(),stop=t.begin('Đang tải hồ sơ');t.tick(1000);stop();
  assert.equal(t.sheet.inert,false);assert.equal(t.box.hidden,false);
  t.tick(100);assert.ok(t.box.classList.contains('is-leaving'));
  t.tick(400);assert.equal(t.box.hidden,true);assert.ok(!t.box.classList.contains('is-leaving'));
});
test('tác vụ nối tiếp ngay thì thẻ đứng yên, không rời màn',()=>{
  const t=setup(),a=t.begin('Đang tải hồ sơ');t.tick(1000);a();const b=t.begin('Đang lấy ảnh từ TPAX');
  t.tick(500);assert.equal(t.box.hidden,false);assert.ok(!t.box.classList.contains('is-leaving'));
  assert.equal(t.title.textContent,'Đang lấy ảnh từ TPAX');assert.ok(t.title.classList.contains('is-swap'));b();
});
test('tải rất nhanh thì tắt luôn, không chớp hiệu ứng rời màn',()=>{
  const t=setup(),a=t.begin('Đang tải hồ sơ');t.tick(50);a();assert.equal(t.box.hidden,true);
});
test('CSS: cùng nhịp màn khởi động và tôn trọng giảm chuyển động',()=>{
  const b=css.slice(css.indexOf('/* b399'));
  assert.match(b,/tpLdOrbit 2\.6s linear infinite/);assert.match(b,/tpLdHalo 3\.2s/);assert.match(b,/tpLdInd 1\.6s cubic-bezier\(\.65,0,\.35,1\)/);
  assert.match(b,/\.is-leaving/);assert.match(b,/prefers-reduced-motion:reduce/);assert.doesNotMatch(b,/#5ed6ca/i);
});
