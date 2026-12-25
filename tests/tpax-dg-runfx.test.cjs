/* b267: hiệu ứng chờ máy trung gian duyệt khi bấm Lưu & duyệt, dùng lại lớp phủ "Đang đồng bộ hồ sơ". */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const html=fs.readFileSync(require.resolve('../mobile.html'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i+5));};
/* DOM giả: mỗi selector một phần tử; các bước lấy theo data-fx-step */
function fakeDom(){
  const els={},steps={},listeners={};let removed=false,appended=false;
  const el=()=>({textContent:'',className:'',innerHTML:''});
  const m={classList:{},tabIndex:0,attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,fn){listeners[k]=fn;},focus(){},
    get isConnected(){return appended&&!removed;},remove(){removed=true;},
    set innerHTML(h){this._h=h;for(const x of h.matchAll(/data-fx-step="([^"]+)"><i aria-hidden="true"><\/i><span>([^<]*)</g))steps[x[1]]={className:'is-wait',textContent:x[2]};},get innerHTML(){return this._h;},
    querySelector(s){const k=/data-fx-step="([^"]+)"/.exec(s);if(k)return steps[k[1]]||null;if(s==='[data-fx-step].is-run')return Object.values(steps).find(x=>x.className==='is-run')||null;return els[s]||(els[s]=el());},
    querySelectorAll(s){return s==='[data-fx-step]'?Object.values(steps):[];}};
  const toasts=[],timers=[];
  const ctx=vm.createContext({DGI:{shield:'<svg s/>'},svg:p=>'<svg>'+p+'</svg>',esc:s=>String(s),tpToast:t=>toasts.push(t),Date,String,Math,
    setInterval:()=>1,clearInterval(){},setTimeout:(fn,ms)=>{timers.push([fn,ms]);return 2;},clearTimeout(){},
    document:{body:{appendChild(){appended=true;}},createElement:()=>m}});
  vm.runInContext(take('  const DG_FX_NOOP=','  /* b137:'),ctx);
  return {ctx,m,els,steps,toasts,timers,click:(sel)=>listeners.click({target:{closest:s=>s===sel?{}:null}}),get removed(){return removed;},get appended(){return appended;}};
}
const S=[['save','Lưu giá duyệt lên TPAX'],['approve','Duyệt phương án kèm bồi thường, bảo lãnh'],['guar','Gửi bảo lãnh cho cố vấn dịch vụ']];

test('chạy từng bước rồi xong: bước đang chạy quay, xong thì đánh dấu, tự đóng sau 1,8 giây',()=>{
  const f=fakeDom(),fx=f.ctx.dgFx(S);
  assert.ok(f.appended);assert.match(f.m.className,/tp-refresh-mask tp-dg-runfx/);assert.equal(f.m.attrs.role,'status');
  assert.match(f.m.innerHTML,/tp-load-card tp-dg-runcard is-busy[\s\S]*tp-load-orbit[\s\S]*<i><\/i>/);
  fx.run('save');assert.equal(f.steps.save.className,'is-run');assert.equal(f.els['[data-fx-title]'].textContent,'Đang lưu giá duyệt lên TPAX');
  fx.ok('save');fx.run('approve');assert.equal(f.steps.save.className,'is-ok');assert.equal(f.steps.approve.className,'is-run');
  fx.ok('approve');fx.done('Đã duyệt bồi thường 3.083.361 đ');
  assert.ok(Object.values(f.steps).every(x=>x.className==='is-ok'));
  assert.equal(f.els['.tp-dg-runcard'].className,'tp-load-card tp-dg-runcard is-ok');
  assert.equal(f.els['[data-fx-title]'].textContent,'Đã xong trên TPAX');assert.equal(f.els['[data-fx-sub]'].textContent,'Đã duyệt bồi thường 3.083.361 đ');
  assert.equal(f.timers.at(-1)[1],1800);assert.equal(f.removed,false);f.timers.at(-1)[0]();assert.equal(f.removed,true);
});
test('lỗi: bước đang chạy chuyển lỗi, giữ lớp phủ với câu lỗi và nút Đóng, không tự đóng',()=>{
  const f=fakeDom(),fx=f.ctx.dgFx(S);
  fx.run('save');fx.ok('save');fx.run('approve');fx.fail('TPAX chưa xác nhận duyệt.');
  assert.equal(f.steps.approve.className,'is-err');assert.equal(f.steps.guar.className,'is-wait');
  assert.equal(f.els['.tp-dg-runcard'].className,'tp-load-card tp-dg-runcard is-err');
  assert.equal(f.els['[data-fx-sub]'].textContent,'TPAX chưa xác nhận duyệt.');assert.equal(f.els['[data-fx-hide]'].textContent,'Đóng');
  assert.equal(f.timers.length,0);assert.equal(f.removed,false);
  fx.done('không được ghi đè');assert.equal(f.els['[data-fx-title]'].textContent,'Chưa xong trên TPAX');
  f.click('[data-fx-hide]');assert.equal(f.removed,true);
});
test('Chạy nền: ẩn lớp phủ khi còn chạy, báo trạng thái ở tab; lệnh không bị hủy',()=>{
  const f=fakeDom(),fx=f.ctx.dgFx(S.slice(0,2));fx.run('save');
  f.click('[data-fx-hide]');assert.equal(f.removed,true);assert.match(f.toasts[0],/vẫn đang làm/);
  fx.ok('save');fx.done('Xong');assert.equal(f.timers.length,0);   // đã ẩn thì không mở lại
});
test('không có DOM thật hoặc không có bước nào thì là bộ rỗng, không ném lỗi',()=>{
  const ctx=vm.createContext({DGI:{},svg:()=>'',esc:String,tpToast(){},document:{body:{appendChild(){throw Error('không được gắn')}},createElement:()=>({innerHTML:''})}});
  vm.runInContext(take('  const DG_FX_NOOP=','  /* b137:'),ctx);
  const fx=ctx.dgFx(S);for(const k of ['run','ok','done','fail','close'])assert.doesNotThrow(()=>fx[k]('save'));
  assert.equal(ctx.dgFx([]),vm.runInContext('DG_FX_NOOP',ctx));
});
test('nối vào luồng: Hoàn tất và Duyệt lại báo từng bước, lệnh gửi máy trung gian giữ nguyên',()=>{
  const done=take('  function dgDone(){','  /* b266:');
  assert.match(done,/const fx=dgFx\(\[/);assert.match(done,/fx\.run\('save'\)/);assert.match(done,/fx\.ok\('save'\)/);assert.match(done,/dgApprove\(so,fx\)/);assert.match(done,/fx\.done\(/);assert.match(done,/fx\.fail\(m\)/);
  assert.match(done,/dgJob\('dg_save'/);
  const ap=take('  async function dgApprove(so,fx){','  async function dgReapprove');
  assert.match(ap,/fx\?\.run\('approve'\)[\s\S]*dgJob\('dg_approve',r\.payload,160\)[\s\S]*fx\?\.ok\('approve'\)[\s\S]*fx\?\.run\('guar'\)[\s\S]*dgJob\('guarantee_send',\{\},200\)/);
  const re=take('  async function dgReapprove','  /* Trả hồ sơ');assert.match(re,/dgFx\(\[\['approve'/);assert.match(re,/fx\.fail/);
});
test('giao diện: dòng chờ trong tab quay icon, nút dưới đáy có hiệu ứng khi đang chạy, chế độ tối và giảm chuyển động',()=>{
  assert.match(src,/tp-dg-note is-'\+msgType\+\(msgType==='wait'&&st\.busy\?' is-run':''\)/);
  assert.match(src,/tp-dg-dock-done'\+\(\/\^\(save\|approve\|guar\)\$\/\.test\(st\.busy\|\|''\)\?' is-running':''\)/);
  assert.match(src,/st\.busy==='guar'\?'Đang gửi bảo lãnh…'/);
  for(const r of [/\.tp-dg-runsteps li\.is-run>i\{/,/\.tp-dg-runcard\.is-ok \.tp-load-orbit\{/,/\.tp-dg-runcard\.is-err \.tp-load-orbit\{/,/\.tp-dg-note\.is-wait\.is-run \.tp-dg-note-icon svg\{animation/,/\.tp-dg-dock-done\.is-running::after\{/,/prefers-reduced-motion:reduce\)\{\.tp-dg-runsteps/,/html\.dark \.tp-dg-dock \.tp-dg-dock-done\.is-running/])assert.match(css,r);
  /* bản sau (b268 trở đi) vẫn giữ tính năng này: chỉ cần js/css từ b267 trở lên */
  for(const f of ['js','css']){const m=new RegExp('tasco-tpax-claims\\.'+f+'\\?v=(\\d+)').exec(html);assert.ok(m&&+m[1]>=267,f);}
});
