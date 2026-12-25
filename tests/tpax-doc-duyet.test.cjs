'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const part=src.slice(src.indexOf('  function phDocReview('),src.indexOf('  /* mở ảnh trước khi đọc xong'));
const make=(o)=>{const st={loaded:o.loaded!==false,docs:{}},calls=[];
  const api=new Function('phDocInfo','reqOf','ph','openSo','dgGet','hsOn','hsRow','dgDocs','docRo','DG','dgDocDirty','dgPaint','dgDocReason','document','Event',part+';return {phDocReview,phDocAct};')(
    ()=>({title:'Bằng lái xe',rows:[]}),()=>({k:'gplx'}),{list:[{bt:1}]},'S',()=>st,()=>false,null,()=>({rows:[{k:'gplx',mark:st.docs.gplx||''}]}),()=>!!o.ro,
    ()=>({setDocMark:(m,k,v)=>({...m,[k]:m[k]===v?'':v})}),()=>calls.push('save'),()=>{},k=>calls.push('reason:'+k),{getElementById:()=>null},class{});
  return {...api,st,calls};};
test('b256: ảnh giấy tờ có nút Duyệt, bấm thì lưu đánh giá, bấm lại thì bỏ',()=>{
  const a=make({});
  assert.deepEqual(a.phDocReview('S',{bt:1}).actions.map(x=>x.label),['Chưa hợp lệ','Duyệt']);
  a.phDocAct('S','doc-ok|gplx',{close(){}});
  assert.equal(a.st.docs.gplx,'ok');assert.deepEqual(a.calls,['save']);
  assert.equal(a.phDocReview('S',{bt:1}).tag,'Đã duyệt');
  a.phDocAct('S','doc-ok|gplx',{close(){}});assert.equal(a.st.docs.gplx,'');
});
test('b256: chưa tải đánh giá thì khoá nút; hồ sơ không chờ duyệt thì không có nút và không ghi',()=>{
  assert.equal(make({loaded:false}).phDocReview('S',{bt:1}).actions[0].off,true);
  const a=make({ro:true});
  assert.equal(a.phDocReview('S',{bt:1}).actions,undefined);
  a.phDocAct('S','doc-ok|gplx',{close(){}});assert.deepEqual(a.calls,[]);
});
