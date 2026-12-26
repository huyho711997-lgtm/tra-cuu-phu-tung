'use strict';
/* b303: tab Tổn thất và Giấy tờ mở trình xem ảnh nguyên bản; Duyệt giá giữ khung đối chiếu */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8').replace(/\r/g,'');
test('b303: chỉ tab Tổn thất, Giấy tờ mở ảnh không kèm khung đối chiếu',()=>{
  const body=src.slice(src.indexOf('  function phOpen(bt,ctx,extra){'),src.indexOf('    const cur=()=>items.find',src.indexOf('  function phOpen(bt,ctx,extra){')));
  const run=(tab,extra)=>{let opt,att,watched=false;
    const ov={},ph={list:[{bt:1}]},root={TascoTpaxCmp:{attach:(_,o)=>{att=o;return {};}}};
    new Function('window','document','root','ph','dvTab','openSo','recBySo','phItem','ttRenamePhoto','reqOf','PDF_K','pdfItems','phDocReview','phDocAct','phDirGet','phDirSet','phViewerClean','phDocWatch','client','tpRefreshRelay','phWait','phQuote',body+'}\nreturn phOpen;')(
      {TascoPhotoViewer:{open:o=>{opt=o;}}},{getElementById:()=>ov,createElement:()=>({setAttribute(){},querySelector:()=>({})})},root,ph,tab,'HS',{HS:{}},x=>({id:'tpax-'+x.bt}),x=>x,()=>null,[],()=>[],()=>({}),()=>{},()=>0,()=>{},()=>{},()=>{watched=true;},null,null,null,null)('1',null,extra);
    return {info:!!opt.docInfo,plain:att.plain,watched};};
  for(const tab of ['dg','ho_so'])assert.deepEqual(run(tab),{info:false,plain:true,watched:false});
  assert.deepEqual(run('duyet'),{info:true,plain:false,watched:true});
  assert.equal(run('dg',{info:()=>({})}).info,true);
});
