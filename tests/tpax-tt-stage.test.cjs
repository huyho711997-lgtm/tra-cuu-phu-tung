// b244: nút "Thêm hạng mục" theo trạng thái hồ sơ
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const s=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const cut=(a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const code=cut('  function ttNewStage(','  /* Trạng thái đổi khi đang mở tab')+cut('  async function ttNew(','    const objs=ttObjects(rec)')+"calls.push('form');}";
function fx(n,{back=true}={}){
  const calls=[],rec={data:{ma_trang_thai:n&&'TPAX/TTHS/'+n}};
  const ctx={calls,openSo:'S',lastRec:rec,backBusy:'',I:{plus:'+',lock:'LOCK',reo:'REO',chev:'CHEV'},esc:String,stCode:r=>String(r?.data?.ma_trang_thai||''),document:{querySelector:()=>null},tpToast:m=>calls.push('toast'),stSheet:()=>calls.push('sheet'),
    caseBack:async o=>{calls.push('back:'+o.q);if(back)rec.data.ma_trang_thai='TPAX/TTHS/04';return back;}};
  vm.createContext(ctx);vm.runInContext(code+';this.go=ttNew;this.btn=ttNewBtn;',ctx);return {ctx,calls,btn:()=>ctx.btn(rec)};
}
test('04: thêm được ngay, không có dòng nhắc',async()=>{const f=fx('04');assert.doesNotMatch(f.btn(),/<small|disabled/);await f.ctx.go();assert.deepEqual(f.calls,['form']);});
test('05: hỏi mở lại giám định, TPAX đổi xong mới mở bảng thêm',async()=>{
  const f=fx('05');assert.match(f.btn(),/Cần mở lại giám định/);await f.ctx.go();assert.deepEqual(f.calls,['back:Mở lại giám định để thêm hạng mục?','form']);
  const g=fx('05',{back:false});await g.ctx.go();assert.equal(g.calls.length,1);
});
test('06: mở bảng trạng thái, không tự hủy trình',async()=>{const f=fx('06');assert.match(f.btn(),/hủy trình trước/);await f.ctx.go();assert.deepEqual(f.calls,['sheet']);});
test('02, 03 khóa nút; từ 07 và hồ sơ hủy thì ẩn',()=>{
  for(const n of ['02','03',''])assert.match(fx(n).btn(),/disabled/);
  for(const n of ['07','08','09','11','12','14','15','17'])assert.equal(fx(n).btn(),'');
});
test('b265: thẻ hành động: icon theo trạng thái, khoá có icon khoá, chỉ bấm được mới có mũi tên',()=>{
  const b=n=>fx(n).btn();
  assert.match(b('04'),/class="tp-tt-new is-open"/);assert.match(b('04'),/tp-tt-new-ic[^>]*>\+<\/i>/);assert.match(b('04'),/tp-tt-new-go[^>]*>CHEV/);
  assert.match(b('05'),/is-reopen has-sub/);assert.match(b('05'),/>REO<\/i>/);assert.match(b('05'),/CHEV/);
  assert.match(b('06'),/is-trinh has-sub/);assert.match(b('06'),/>LOCK<\/i>/);assert.match(b('06'),/CHEV/);assert.doesNotMatch(b('06'),/disabled/);
  for(const n of ['02','03','']){assert.match(b(n),/>LOCK<\/i>/);assert.doesNotMatch(b(n),/CHEV|tp-tt-new-go/);}
  assert.doesNotMatch(b('04'),/undefined/);
});
