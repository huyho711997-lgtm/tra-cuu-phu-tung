// b212: lùi trạng thái hồ sơ (hủy trình PASC, mở lại giám định)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const a=src.indexOf('  const BACK={'),code=src.slice(a,src.indexOf('  function edBar(){',a));
function fx(tt,{yes=true,job=async()=>({ok:true,msg:'Đã hủy trình PASC, hồ sơ về "Đã giám định chi tiết".'})}={}){
  const jobs=[],msgs=[],asked=[],chip={},rec={detail:{ho_so:{ma_trang_thai:tt}}},rows=[{so_hs:'S',ma_trang_thai:tt}];
  const ctx={openSo:'S',lastRec:rec,rows,edSec:-1,askDel:async o=>{asked.push(o);return yes;},dgJob:async(k,c)=>{jobs.push([k,c]);return job();},edMsg:(t,k)=>msgs.push([t,k]),edPaint(){},tpToast:t=>msgs.push([t,'toast']),dEl:()=>({querySelector:()=>chip}),loadExtra(){},setTimeout(){}};
  vm.createContext(ctx);vm.runInContext(code+';this.go=caseBack;this.bar=backBar;',ctx);return {ctx,jobs,msgs,asked,chip,rec,rows};
}
test('chỉ hiện nút ở "Chờ duyệt PASC" và "Đã giám định chi tiết"',()=>{
  const {ctx}=fx('');const bar=t=>ctx.bar({detail:{ho_so:{ma_trang_thai:t}}});
  assert.match(bar('TPAX/TTHS/06'),/Hủy trình</);assert.match(bar('TPAX/TTHS/05'),/Mở lại giám định</);
  for(const t of ['TPAX/TTHS/04','TPAX/TTHS/07','TPAX/TTHS/15',''])assert.equal(bar(t),'');assert.equal(ctx.bar(null),'');
});
test('hỏi lại trước khi gửi; xong thì cập nhật trạng thái và hiện bước kế tiếp',async()=>{
  const f=fx('TPAX/TTHS/06');await f.ctx.go();assert.equal(f.asked.length,1);assert.deepEqual(JSON.parse(JSON.stringify(f.jobs)),[['case_back',{step:'trinh',from:'TPAX/TTHS/06'}]]);
  assert.equal(f.rows[0].trang_thai,'Đã giám định chi tiết');assert.equal(f.chip.textContent,'Đã giám định chi tiết');assert.match(f.ctx.bar(f.rec),/Mở lại giám định</);
  const n=fx('TPAX/TTHS/06',{yes:false});await n.ctx.go();assert.equal(n.jobs.length,0);
});
test('TPAX từ chối hoặc extension cũ: giữ trạng thái, báo lý do',async()=>{
  const f=fx('TPAX/TTHS/05',{job:async()=>({ok:false,msg:'TPAX không cho mở lại giám định: X'})});await f.ctx.go();assert.equal(f.rec.detail.ho_so.ma_trang_thai,'TPAX/TTHS/05');assert.equal(f.msgs.at(-1)[1],'err');
  const g=fx('TPAX/TTHS/05',{job:async()=>({ok:false,msg:'Extension trên máy trung gian chưa có lệnh Duyệt giá này. Cần…'})});await g.ctx.go();assert.match(g.msgs.at(-1)[0],/1\.35\.120/);
});
