'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const part=src.slice(src.indexOf('  function phDocNext('),src.indexOf('  /* mở ảnh trước khi đọc xong'));
const make=(o)=>{const st={loaded:o.loaded!==false,docs:{}},calls=[];
  const api=new Function('phDocInfo','reqOf','ph','openSo','dgGet','hsOn','hsRow','dgDocs','docRo','DG','dgDocDirty','dgPaint','dgDocReason','document','Event','dgReq','isDocPh','phOpen','root','pdfHas',part+';return {phDocReview,phDocAct};')(
    ()=>({title:'Bằng lái xe',rows:[]}),x=>({k:x?.k||'gplx'}),{list:[{bt:1,k:'gplx'},{bt:2,k:'dk'},{bt:3,k:'dk'}]},'S',()=>st,()=>false,null,()=>({rows:[{k:'gplx',mark:st.docs.gplx||''}]}),()=>!!o.ro,
    ()=>({setDocMark:(m,k,v)=>({...m,[k]:m[k]===v?'':v})}),()=>calls.push('save'),()=>{},k=>calls.push('reason:'+k),{getElementById:()=>null},class{},()=>[{k:'gplx'},{k:'dkx'},{k:'dk'}],()=>true,(bt,c)=>calls.push('open:'+c.join()),{},()=>false);
  return {...api,st,calls};};
test('b256: ảnh giấy tờ có nút Duyệt, bấm thì lưu đánh giá, bấm lại thì bỏ',()=>{
  const a=make({});
  assert.deepEqual(a.phDocReview('S',{bt:1}).actions.map(x=>x.label),['Chưa hợp lệ','Duyệt','Tiếp theo']);
  a.phDocAct('S','doc-ok|gplx',{close(){}});
  assert.equal(a.st.docs.gplx,'ok');assert.deepEqual(a.calls,['save']);
  assert.equal(a.phDocReview('S',{bt:1}).tag,'Đã duyệt');
  a.phDocAct('S','doc-ok|gplx',{close(){}});assert.equal(a.st.docs.gplx,'');
});
test('b256: chưa tải đánh giá thì khoá nút; hồ sơ không chờ duyệt thì không có nút và không ghi',()=>{
  assert.equal(make({loaded:false}).phDocReview('S',{bt:1}).actions[0].off,true);
  const a=make({ro:true});
  assert.deepEqual(a.phDocReview('S',{bt:1}).actions.map(x=>x.label),['Tiếp theo']);
  a.phDocAct('S','doc-ok|gplx',{close(){}});assert.deepEqual(a.calls,[]);
});
test('b257: Tiếp theo sang loại giấy tờ kế có ảnh, bỏ qua loại trống',()=>{
  const a=make({});let closed=0;
  a.phDocAct('S','doc-next|gplx',{close(){closed++;}});
  assert.equal(closed,1);assert.deepEqual(a.calls,['open:2,3']);
});
