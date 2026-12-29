'use strict';
/* b424: PDF báo giá trên TPAX hiện ô PDF ở tab Giấy tờ và Duyệt giấy tờ (trước đây sysPdfStatus('bg') luôn n:0 nên không có ô xem) */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const js=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const D=require('../tasco-tpax-dg.js'),G=require('../tasco-tpax-gcn.js');
const code='S-BG-1';
const load=(rec,list=[])=>{
  const ctx={root:{TascoTpaxGcn:G},recBySo:{[code]:rec},ph:{so:code,list,busy:false},reqOf:x=>/Báo giá/i.test(x.nhom_anh||'')?{k:'bg'}:null,isDocPh:x=>x.loai==='TL',docOf:x=>/Báo giá/i.test(x.nhom_anh||'')?{k:'bg'}:null,xOf:()=>null,
    phBtn:x=>'<button data-bt="'+x.bt+'"></button>',DOCMA:{bg:'19'},REQ_ALL:[{k:'bg',l:'Báo giá'}],DG:()=>D,dgGet:()=>({docs:{}}),TI:{hop_dong:'<svg/>'},I:{chev:'<svg/>',edit:'<svg/>'},DGI:{ok:'<svg/>',warn:'<svg/>',shield:'<svg/>'},esc:String,pdfVerified:new Map(),Date};
  vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('  const dgReq='),js.indexOf('  /* Mở bản nháp lý do;')),ctx);return ctx;
};
const filed={detail:{ho_so_giay_to:[{ma_hs:'TPAX/GTTL/19',ten:'Báo giá',trang_thai:'D',trang_thai_xoa:'K',chon:1}]}};
test('b424: mục Báo giá đã bổ sung, chưa lấy PDF: có tài liệu nhưng chưa có ô (giống TB/BB b258)',()=>{
  const c=load(filed),p=c.sysPdfStatus(code,'bg');
  assert.equal(p.present,true);assert.equal(p.n,0);
  const h=c.dgDocsHtml(code,false);assert.doesNotMatch(h,/data-gcn-pdf="bg"/);assert.match(h,/TPAX đã bổ sung tài liệu/);
});
test('b424: đã lấy được PDF báo giá thì hiện ô PDF bấm mở được, kể cả khi trạng thái D chưa đồng bộ',()=>{
  for(const rec of [filed,{detail:{ho_so_giay_to:[]}}]){
    const c=load(rec);c.pdfVerified.set(code+'|bg',{n:2,at:Date.now()});
    const p=c.sysPdfStatus(code,'bg');assert.equal(p.present,true);assert.equal(p.n,2);
    const h=c.dgDocsHtml(code,false);assert.match(h,/data-gcn-pdf="bg"/);assert.match(h,/Xem PDF báo giá/);assert.match(h,/2 PDF trên TPAX/);assert.match(h,/2 tệp/);
  }
});
test('b424: PDF báo giá lấy quá 20 phút thì không còn tính, ảnh báo giá vẫn hiện cạnh ô PDF',()=>{
  const c=load({detail:{ho_so_giay_to:[]}},[{bt:7,loai:'TL',nhom_anh:'Báo giá'}]);c.pdfVerified.set(code+'|bg',{n:1,at:Date.now()-21*60000});
  assert.equal(c.sysPdfStatus(code,'bg').n,0);
  c.pdfVerified.set(code+'|bg',{n:1,at:Date.now()});
  const h=c.dgDocsHtml(code,false);assert.match(h,/data-bt="7"/);assert.match(h,/data-gcn-pdf="bg"/);
});
test('b424: PDF báo giá dùng chung đường PDF hệ thống: tự lấy khi mục đã bổ sung mà không có ảnh, dựng trang trong trình xem ảnh',()=>{
  assert.match(js,/const PDF_K=\['tb','bb','gcn','bg'\]/);
  assert.match(js,/k==='bg'\?docFiled\(so,k\)/);
  assert.match(js,/ph\.pdfAbsent=at\?PDF_K\.filter/);
  assert.match(js,/if\(PDF_K\.includes\(type\)&&!r\.cached\)\{pdfVerified\.set\(key/);
  assert.equal(G.TYPES.bg,'Báo giá');assert.equal(G.matches('bg','bao-gia-gara.pdf'),true);
});
