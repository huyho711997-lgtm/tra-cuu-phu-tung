// b212/b222: lùi trạng thái hồ sơ (hủy trình PASC, mở lại giám định) từ nhãn trạng thái trên thẻ đầu
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const a=src.indexOf('  const ST_IC={'),code=src.slice(a,src.indexOf('  function edBar(){',a));
const TEN={'04':'Chờ giám định chi tiết','05':'Đã giám định chi tiết','06':'Chờ duyệt PASC','07':'Đã duyệt PASC','17':'HSBT hủy'};
function fx(n,{yes=true,job=async()=>({ok:true,msg:'Đã hủy trình PASC, hồ sơ về "Đã giám định chi tiết".'})}={}){
  const tt=n&&'TPAX/TTHS/'+n,jobs=[],msgs=[],asked=[],tabs=[],chip={outerHTML:''},rec={data:{ma_trang_thai:tt},detail:{ho_so:{ma_trang_thai:tt}}},rows=[{so_hs:'S',bien_xe:'50H71348',trang_thai:TEN[n]}];
  let click;const bg={addEventListener:(_,f)=>click=f,remove(){bg.gone=true;}};
  const dg={loaded:true},ctx={dgGet:()=>dg,openSo:'S',lastRec:rec,recBySo:{S:rec},rows,edSec:-1,esc:String,svg:x=>x,I:{x:'',chev:'<svg/>'},swipeClose(){},setTab:t=>tabs.push(t),askDel:async o=>{asked.push(o);return yes;},dgJob:async(k,c)=>{jobs.push([k,c]);return job();},edMsg:(t,k)=>msgs.push([t,k]),edPaint(){},dgPaint(){},tpToast:t=>msgs.push([t,'toast']),
    dEl:()=>({querySelector:()=>chip}),loadExtra(){},setTimeout(){},document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}}};
  vm.createContext(ctx);vm.runInContext(code+';this.go=caseBack;this.chip=stChipHtml;this.sheet=stSheet;this.hint=backBar;',ctx);
  return {ctx,jobs,msgs,asked,chip,rec,rows,bg,tabs,tap:s=>click({target:{closest:x=>x===s||null}})};
}
test('nhãn trạng thái bấm được ở bước giám định, trình PASC và bước còn trình hủy được (b455)',()=>{
  for(const n of ['04','05','06','07']){const f=fx(n);assert.match(f.ctx.chip(f.rows[0]),/^<button[^>]*data-st-open/);}
  for(const n of ['17','']){const f=fx(n);assert.match(f.ctx.chip(f.rows[0]),/^<em/);}
  assert.match(fx('07').ctx.chip({so_hs:'S',trang_thai:'Đã duyệt PASC'}),/is-ok/);assert.match(fx('17').ctx.chip({so_hs:'S',trang_thai:'HSBT hủy'}),/is-bad/);
});
test('bảng trạng thái: đánh dấu bước hiện tại, chỉ lùi đúng một bước',()=>{
  const n6=fx('06');n6.ctx.sheet();assert.equal((n6.bg.innerHTML.match(/data-st-back/g)||[]).length,1);assert.match(n6.bg.innerHTML,/data-st-back>.*?Đã giám định chi tiết/);assert.match(n6.bg.innerHTML,/disabled>.*?Chờ giám định chi tiết/);
  const n5=fx('05');n5.ctx.sheet();assert.match(n5.bg.innerHTML,/data-st-back>.*?Chờ giám định chi tiết/);n5.tap('[data-st-pasc]');assert.deepEqual(n5.tabs,['pasc']);assert.equal(n5.jobs.length,0);
  const n4=fx('04');n4.ctx.sheet();assert.match(n4.bg.innerHTML,/data-st-back>.*?Đã giám định chi tiết/);assert.equal((n4.bg.innerHTML.match(/data-st-back/g)||[]).length,1);assert.doesNotMatch(n4.bg.innerHTML,/data-st-pasc/);
  assert.match(fx('05').ctx.hint(fx('05').rec),/nhãn trạng thái/);assert.equal(fx('04').ctx.hint(fx('04').rec),'');
});
test('hỏi lại trước khi gửi; xong thì cập nhật trạng thái và nhãn',async()=>{
  const f=fx('06');await f.ctx.go();assert.equal(f.asked.length,1);assert.deepEqual(JSON.parse(JSON.stringify(f.jobs)),[['case_back',{step:'trinh',from:'TPAX/TTHS/06'}]]);
  assert.equal(f.rows[0].trang_thai,'Đã giám định chi tiết');assert.equal(f.rec.data.ma_trang_thai,'TPAX/TTHS/05');assert.match(f.chip.outerHTML,/Đã giám định chi tiết/);
  const n=fx('06',{yes:false});await n.ctx.go();assert.equal(n.jobs.length,0);
});
test('TPAX từ chối hoặc extension cũ: giữ trạng thái, báo lý do',async()=>{
  const f=fx('05',{job:async()=>({ok:false,msg:'TPAX không cho mở lại giám định: X'})});await f.ctx.go();assert.equal(f.rec.data.ma_trang_thai,'TPAX/TTHS/05');assert.equal(f.msgs.at(-1)[1],'err');assert.ok(f.msgs.some(m=>m[1]==='toast'));
  const g=fx('05',{job:async()=>({ok:false,msg:'Extension trên máy trung gian chưa có lệnh Duyệt giá này. Cần…'})});await g.ctx.go();assert.match(g.msgs.at(-1)[0],/1\.35\.120/);
});
test('b223 kết thúc giám định: nhắc hạng mục chưa đánh giá, gửi đúng bước, extension cũ báo cần 1.35.121',async()=>{
  const f=fx('04',{job:async()=>({ok:true,msg:'Đã kết thúc giám định, hồ sơ về "Đã giám định chi tiết".'})});f.rec.ton_that=[{muc_do_ten:'Vỡ'},{muc_do_ten:null}];await f.ctx.go();
  assert.match(f.asked[0].text,/^Còn 1 hạng mục chưa đánh giá/);assert.deepEqual(JSON.parse(JSON.stringify(f.jobs)),[['case_back',{step:'ket_thuc',from:'TPAX/TTHS/04'}]]);assert.equal(f.rec.data.ma_trang_thai,'TPAX/TTHS/05');
  const g=fx('04',{job:async()=>({ok:false,msg:'Bước lùi trạng thái không hợp lệ. Chưa đổi gì.'})});await g.ctx.go();assert.match(g.msgs.at(-1)[0],/1\.35\.121/);assert.equal(g.rec.data.ma_trang_thai,'TPAX/TTHS/04');
});
