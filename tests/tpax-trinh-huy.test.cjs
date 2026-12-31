// b456: Trình hủy hồ sơ từ nhãn trạng thái (giống nút #btnHuyHoSo của TPAX): lý do bắt buộc, hỏi lại, lệnh case_cancel, trạng thái chờ duyệt hủy
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const a=src.indexOf('  const ST_IC={'),code=src.slice(a,src.indexOf('  function edBar(){',a));
const TEN={'02':'Chờ giám định hiện trường','04':'Chờ giám định chi tiết','07':'Đã duyệt PASC','11':'Đã duyệt bảo lãnh','17':'HSBT hủy'};
function el(){const o={hidden:false,disabled:false,value:'',textContent:'',className:'',classList:{toggle(){}},dataset:{},focus(){},setSelectionRange(){},addEventListener(t,f){(o.on[t]=o.on[t]||[]).push(f);},on:{}};return o;}
function fx(n,{yes=true,detail={},job=async()=>({ok:true,msg:'Đã trình hủy hồ sơ, chờ lãnh đạo duyệt.'})}={}){
  const tt=n&&'TPAX/TTHS/'+n,jobs=[],msgs=[],asked=[],chip={outerHTML:''},pend=el();
  const rec={data:{ma_trang_thai:tt},detail:{ho_so:{ma_trang_thai:tt,so_id:7},...detail}},rows=[{so_hs:'TPAX/XCG-01/2026/0001',bien_xe:'47A61238',trang_thai:TEN[n]}];
  const sheets=[];
  const mk=()=>{const parts={'[data-hy-nd]':el(),'[data-hy-n]':el(),'[data-hy-go]':el(),'[data-hy-go] span':el(),'[data-m]':el()};const bg={innerHTML:'',isConnected:true,parts,on:{},
    addEventListener(t,f){bg.on[t]=f;},querySelector:s=>parts[s]||null,querySelectorAll:()=>[],remove(){bg.isConnected=false;}};sheets.push(bg);return bg;};
  const ctx={dgGet:()=>({}),openSo:rows[0].so_hs,lastRec:rec,recBySo:{[rows[0].so_hs]:rec},rows,edSec:-1,esc:String,svg:x=>x,I:{x:'',chev:'<svg/>'},swipeClose(){},setTab(){},
    askDel:async o=>{asked.push(o);return yes;},dgJob:async(k,c)=>{jobs.push([k,c]);return job();},edMsg(){},edPaint(){},dgPaint(){},tpToast:t=>msgs.push(t),rpPickerViewport:()=>()=>{},
    dEl:()=>({querySelector:s=>s==='[data-hy-pend]'?pend:chip}),loadExtra(){},setTimeout(){},document:{querySelector:()=>null,createElement:mk,body:{appendChild(){}}}};
  vm.createContext(ctx);vm.runInContext(code+';this.chip=stChipHtml;this.sheet=stSheet;this.hy=hySheet;this.pend=hyPend;this.can=hyCan;this.paint=hyPaint;',ctx);
  return {ctx,jobs,msgs,asked,chip,pend,rec,rows,sheets,so:rows[0].so_hs};
}
const type=(f,v)=>{const b=f.sheets.at(-1),ta=b.parts['[data-hy-nd]'];ta.value=v;ta.on.input.forEach(g=>g());return b;};
const go=async b=>{b.on.click({stopPropagation(){},target:{closest:s=>s==='[data-hy-go]'?{}:null}});for(let i=0;i<10;i++)await new Promise(r=>setImmediate(r));};
test('chỉ trình hủy được ở bước 02 tới 07, không ở 11, 17',()=>{
  for(const n of ['02','04','07'])assert.equal(fx(n).ctx.can(fx(n).so),true);
  for(const n of ['11','17',''])assert.equal(fx(n).ctx.can(fx(n).so),false);
  const f=fx('02');assert.match(f.ctx.chip(f.rows[0]),/^<button[^>]*data-st-open/);
});
test('bảng trạng thái có dòng Trình hủy ở cuối; bước không lùi được chỉ hiện trạng thái hiện tại',()=>{
  const f=fx('07');f.ctx.sheet();const h=f.sheets[0].innerHTML;assert.match(h,/data-st-hy/);assert.match(h,/Đã duyệt PASC <em>Hiện tại/);assert.doesNotMatch(h,/data-st-back/);
  const g=fx('04');g.ctx.sheet();assert.match(g.sheets[0].innerHTML,/data-st-back[^]*data-st-hy/);
});
test('lý do bắt buộc (ít nhất 5 ký tự, tối đa 200), hỏi lại rồi mới gửi case_cancel',async()=>{
  const f=fx('04');f.ctx.hy(f.so);const b=f.sheets[0];assert.match(b.innerHTML,/maxlength="200"/);assert.match(b.innerHTML,/Hồ sơ chưa hủy ngay/);
  type(f,'abc');assert.equal(b.parts['[data-hy-go]'].disabled,true);
  type(f,'  Khách   không yêu cầu bồi thường ');assert.equal(b.parts['[data-hy-go]'].disabled,false);
  await go(b);
  assert.equal(f.asked.length,1);assert.equal(f.asked[0].no,'Quay lại');assert.equal(f.asked[0].quote,'Khách không yêu cầu bồi thường');assert.match(f.asked[0].title,/47A61238/);
  assert.deepEqual(JSON.parse(JSON.stringify(f.jobs)),[['case_cancel',{nd:'Khách không yêu cầu bồi thường',from:'TPAX/TTHS/04',so_id:7}]]);
  assert.equal(b.isConnected,false);assert.ok(f.ctx.pend(f.so));assert.equal(f.ctx.can(f.so),false);
  assert.match(f.ctx.chip(f.rows[0]),/Chờ duyệt hủy/);
});
test('bấm Quay lại thì không gửi gì',async()=>{
  const f=fx('04',{yes:false});f.ctx.hy(f.so);const b=type(f,'Khách tự sửa xe');await go(b);assert.equal(f.jobs.length,0);assert.equal(b.isConnected,true);
});
test('máy chủ hoặc extension chưa có lệnh: báo rõ, giữ bảng, không đánh dấu chờ duyệt',async()=>{
  const f=fx('04',{job:async()=>{throw Error('Máy chủ chưa nhận loại lệnh này.');}});f.ctx.hy(f.so);const b=type(f,'Khách tự sửa xe');await go(b);
  assert.match(b.parts['[data-m]'].textContent,/migration b456/);assert.equal(b.isConnected,true);assert.equal(f.ctx.pend(f.so),null);
  const g=fx('04',{job:async()=>({ok:false,msg:'Extension trên máy trung gian chưa có lệnh Duyệt giá này. Cần…'})});g.ctx.hy(g.so);const c=type(g,'Khách tự sửa xe');await go(c);
  assert.match(c.parts['[data-m]'].textContent,/docs\/tpax-trinh-huy\.md/);
});
test('đọc trạng thái chờ duyệt hủy từ TPAX: nd_huy + nhật ký trình; đã xóa phê duyệt hay trả lại thì thôi',()=>{
  const log=nd=>({qua_trinh_xu_ly:[{nd,ten:'Hồ Quang Huy',ngay:'31/12/2026 20:52'},{nd:'Trình phê duyệt hủy hồ sơ do: KH tự làm',ten:'Hồ Quang Huy',ngay:'31/12/2026 20:52'}]});
  const f=fx('04',{detail:log('Trình phê duyệt hủy hồ sơ do: KH tự làm')});f.rec.detail.ho_so.nd_huy='KH tự làm';
  assert.equal(f.ctx.pend(f.so).nd,'KH tự làm');f.ctx.paint(f.so);assert.equal(f.pend.hidden,false);assert.match(f.pend.innerHTML,/Hồ Quang Huy trình lúc 31\/12\/2026 20:52/);
  const g=fx('04',{detail:log('Hồ sơ X đã xóa phê duyệt hủy hồ sơ: ')});g.rec.detail.ho_so.nd_huy='KH tự làm';assert.equal(g.ctx.pend(g.so),null);
  const h=fx('04',{detail:log('Trả lại hồ sơ soát xét - Trình duyệt huỷ hồ sơ (level 5)')});h.rec.detail.ho_so.nd_huy='KH tự làm';assert.equal(h.ctx.pend(h.so),null);
  const k=fx('17');k.rec.detail.ho_so.nd_huy='KH tự làm';assert.equal(k.ctx.pend(k.so),null);
  const m=fx('04');m.ctx.paint(m.so);assert.equal(m.pend.hidden,true);
});
