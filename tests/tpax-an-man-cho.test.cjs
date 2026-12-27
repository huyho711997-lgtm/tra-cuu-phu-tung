const test=require('node:test'),assert=require('node:assert'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8');
const code=src.slice(src.indexOf('  const TP_PILL_OK='),src.indexOf('  async function loadExtra(so,'));

function setup(){
  const timers=new Map();let n=0,pill=null,click;
  const span={textContent:''},icon={innerHTML:''},title={textContent:''};
  const box={hidden:true,addEventListener(){},querySelector:q=>q==='[data-tp-load-title]'?title:q==='[data-tp-load-hide]'?{addEventListener:(_,f)=>{click=f;}}:null};
  const sheet={inert:false};
  const el={querySelector:q=>q==='[data-tp-load]'?box:q==='.rb-sheet'?sheet:q==='[data-tp-pill]'?pill:null,appendChild:x=>{pill=x;}};
  const document={createElement:()=>({dataset:{},setAttribute(){},querySelector:q=>q==='i'?icon:span,remove(){pill=null;}})};
  const ctx={document,root:{},openSo:'S1',dEl:()=>el,clearTimeout:id=>timers.delete(id),setTimeout:(f)=>{timers.set(++n,f);return n;}};
  vm.createContext(ctx);vm.runInContext(code+';this.begin=tpLoadBegin;',ctx);
  return {begin:l=>ctx.begin('S1',l),hide:()=>click(),flush:()=>{for(const [k,f] of timers){timers.delete(k);f();}},box,sheet,span,pill:()=>pill};
}
test('ẩn màn chờ: mở khóa hồ sơ, tải xong báo rồi tự tắt',()=>{
  const t=setup(),stop=t.begin('Đang tải ảnh hồ sơ');
  assert.equal(t.sheet.inert,true);
  t.hide();
  assert.equal(t.box.hidden,true);assert.equal(t.sheet.inert,false);assert.equal(t.span.textContent,'Đang tải ảnh');
  const next=t.begin('Đang lấy ảnh từ TPAX');stop();
  assert.equal(t.sheet.inert,false);assert.equal(t.pill().dataset.state,'run');
  next();
  assert.equal(t.span.textContent,'Ảnh đã sẵn sàng');assert.equal(t.pill().dataset.state,'ok');
  t.flush();assert.equal(t.pill(),null);
  t.begin('Đang tải hồ sơ');assert.equal(t.sheet.inert,true,'lần tải mới lại hiện màn chờ');
});
test('tải lỗi khi đang ẩn thì viên báo lỗi',()=>{
  const t=setup(),a=t.begin('Đang tải hồ sơ'),b=t.begin('Đang tải ảnh hồ sơ');
  t.hide();a(true);b();
  assert.equal(t.pill().dataset.state,'bad');assert.equal(t.span.textContent,'Chưa tải được');
});
test('không ẩn thì không hiện viên nhỏ',()=>{
  const t=setup(),stop=t.begin('Đang tải hồ sơ');stop();stop();
  assert.equal(t.pill(),null);assert.equal(t.sheet.inert,false);assert.equal(t.box.hidden,true);
});
