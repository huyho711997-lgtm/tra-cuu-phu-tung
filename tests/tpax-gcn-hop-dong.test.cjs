const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../tasco-tpax-gcn.js'),D=require('../tasco-tpax-dg.js');
const js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const code='TPAX/XCG-01/2026/0000001';
function load({gcn='',hd='',detailGcn='',verified=null,pull=null}={}){
  const ctx={root:{TascoTpaxGcn:G},rows:[{so_hs:code,gcn,so_hd:hd}],recBySo:{[code]:{detail:{ho_so:detailGcn?{gcn:detailGcn}:{}}}},ph:{so:code,list:[{bt:1}],busy:false},
    reqOf(){},isDocPh(){},REQ_ALL:[{k:'gcn',l:'Giấy chứng nhận bảo hiểm'}],DG:()=>D,dgGet:()=>({docs:{}}),
    TI:{hop_dong:'<svg/>'},I:{chev:'<svg/>',edit:'<svg/>'},DGI:{ok:'<svg/>',warn:'<svg/>',shield:'<svg/>'},esc:String,Date};
  vm.createContext(ctx);
  const a=js.indexOf('  const gcnPull=new Map();'),b=js.indexOf('  // Prepare only already-supplied');
  vm.runInContext(js.slice(a,b).replace('const gcnPull=new Map();','var gcnPull=new Map(),pdfVerified=new Map();'),ctx);
  if(verified)ctx.pdfVerified.set(code+'|gcn',verified);if(pull)ctx.gcnPull.set(code,pull);
  vm.runInContext(js.slice(js.indexOf('  const dgReq='),js.indexOf('  /* Mở bản nháp lý do;')),ctx);
  return ctx;
}
test('số GCN / số hợp đồng lấy từ dữ liệu đồng bộ, chi tiết hồ sơ ưu tiên hơn danh sách',()=>{
  assert.deepEqual({...load({gcn:'GCN-1',hd:'HD-1'}).contractGcn(code)},{gcn:'GCN-1',hd:'HD-1'});
  assert.equal(load({gcn:'GCN-1',detailGcn:'GCN-2'}).contractGcn(code).gcn,'GCN-2');
  assert.deepEqual({...load({gcn:'null',hd:' - '}).contractGcn(code)},{gcn:'',hd:''});
});
test('chưa lấy PDF thì vẫn Chưa có, có nút Lấy GCN từ hợp đồng kèm số GCN',()=>{
  const c=load({gcn:'GCN-1'}),p=c.sysPdfStatus(code,'gcn');
  assert.equal(p.present,false);assert.equal(p.no,'GCN-1');
  const h=c.sysPdfButton(code,'gcn');assert.match(h,/data-gcn-pdf="gcn"/);assert.match(h,/Lấy GCN từ hợp đồng/);assert.match(h,/Số GCN GCN-1/);
  assert.equal(c.dgDocs(code).miss.length,1);
});
test('đang tự lấy: nút báo đang lấy, chưa tính là có',()=>{
  const c=load({gcn:'GCN-1',pull:{state:'busy'}});
  assert.equal(c.sysPdfStatus(code,'gcn').busy,true);
  const h=c.sysPdfButton(code,'gcn');assert.match(h,/is-busy/);assert.match(h,/Đang lấy GCN từ hợp đồng/);assert.match(h,/aria-busy="true"/);
  assert.match(c.dgDocsHtml(code,false),/Đang lấy GCN từ hợp đồng/);
});
test('đã lấy được PDF: mục GCN tính là có, nút Xem GCN từ hợp đồng; không tự đánh dấu hợp lệ',()=>{
  const c=load({gcn:'GCN-1',verified:{n:1,at:Date.now()},pull:{state:'busy'}});
  const p=c.sysPdfStatus(code,'gcn');assert.equal(p.present,true);assert.equal(p.busy,false);
  assert.match(c.sysPdfButton(code,'gcn'),/Xem GCN từ hợp đồng/);
  const ds=c.dgDocs(code);assert.equal(ds.miss.length,0);assert.equal(ds.ok,0);
  assert.match(c.dgDocsHtml(code,false),/PDF giấy chứng nhận theo hợp đồng/);
});
test('lỗi: nút Lấy lại kèm lý do; bản đã lấy quá 20 phút không còn tính',()=>{
  const c=load({gcn:'GCN-1',pull:{state:'error',msg:'TPAX chưa có PDF giấy chứng nhận.'}});
  const h=c.sysPdfButton(code,'gcn');assert.match(h,/Lấy lại GCN từ hợp đồng/);assert.match(h,/TPAX chưa có PDF/);
  assert.equal(load({gcn:'GCN-1',verified:{n:1,at:Date.now()-21*60000}}).sysPdfStatus(code,'gcn').present,false);
});
test('tự lấy GCN khi đang xem giấy tờ, hồ sơ có hợp đồng và chưa có ảnh GCN; tab Giấy tờ hiện trạng thái',()=>{
  assert.match(js,/ph\.pdfAbsent=at\?PDF_K\.filter/);assert.match(js,/const PDF_K=\['tb','bb','gcn','bg'\]/);
  assert.match(js,/k==='gcn'\?reviewing&&hasContract\(\)/);
  assert.match(js,/'Có · PDF hợp đồng'/);
  assert.match(js,/for\(const k of \['tb','bb','gcn'\]\)if\(sysPdfStatus/);
  assert.match(css,/\.tp-sys-gcn\.is-ok\{/);
});
