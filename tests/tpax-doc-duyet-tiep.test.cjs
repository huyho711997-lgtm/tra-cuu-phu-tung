'use strict';
/* b278: Duyệt / lưu lý do Chưa hợp lệ xong thì tự chuyển sang giấy tờ kế còn Chờ duyệt */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const part=src.slice(src.indexOf('  function phDocNext('),src.indexOf('  /* mở ảnh trước khi đọc xong'));
const REQ=[{k:'gplx',l:'Bằng lái xe'},{k:'dkx',l:'Đăng ký xe'},{k:'dk',l:'Đăng kiểm xe'},{k:'tb',l:'Thông báo tai nạn'}];
const make=(o={})=>{
  const st={loaded:true,docs:o.docs||{}},calls=[],timers=[],notes=[],hold={};
  const mkOv=()=>{const ov={isConnected:true,cls:new Set(),added:[],classList:{add:c=>{ov.cls.add(c);ov.added.push(c);},remove:c=>ov.cls.delete(c)},dispatchEvent:()=>{}};return ov;};
  let ov=mkOv();
  const doc={getElementById:()=>ov};
  const list=[{bt:1,k:'gplx'},{bt:2,k:'dk'},{bt:3,k:'dk'},{bt:4,k:'tb'}];
  const fn=new Function('phDocInfo','reqOf','ph','openSo','dgGet','hsOn','hsRow','dgDocs','docRo','DG','dgDocDirty','dgPaint','dgDocReason','document','Event','dgReq','isDocPh','phOpen','setTimeout','tpToast','pdfHas',
    part+';return {phDocReview,phDocAct,phDocPending};');
  const api=fn(()=>({title:'x',rows:[]}),x=>({k:x?.k}),{list},'S',()=>st,()=>false,null,
    ()=>({rows:REQ.map(q=>({k:q.k,mark:st.docs[q.k]?.m||''}))}),()=>false,
    ()=>({setDocMark:(m,k,v)=>{const c=m[k]||{};return {...m,[k]:{...c,m:c.m===v?'':v}};}}),()=>calls.push('save'),()=>{},
    (k,opt)=>{calls.push('reason:'+k);hold.after=opt?.after;},doc,class{},()=>REQ,()=>true,
    (bt,c)=>{calls.push('open:'+c.join());ov=mkOv();},(f)=>timers.push(f),t=>calls.push('toast:'+t),(so,k)=>false);
  const view={close:()=>calls.push('close'),notice:t=>notes.push(t)};
  const flush=()=>{while(timers.length)timers.shift()();};
  return {...api,st,calls,notes,flush,view,ov:()=>ov,get reasonAfter(){return hold.after;}};
};
test('b278: bấm Duyệt thì báo rồi trượt sang giấy tờ kế còn Chờ duyệt',()=>{
  const a=make();const first=a.ov();
  a.phDocAct('S','doc-ok|gplx',a.view);
  assert.equal(a.st.docs.gplx.m,'ok');assert.deepEqual(a.notes,['Đã duyệt. Sang Đăng kiểm xe']);
  assert.ok(!a.calls.some(c=>c.startsWith('open:')),'chờ một nhịp cho thấy nhãn Đã duyệt');
  a.flush();
  assert.ok(first.cls.has('tp-doc-out'));assert.ok(a.calls.includes('open:2,3'));assert.ok(a.ov().added.includes('tp-doc-in'));assert.ok(!a.ov().cls.has('tp-doc-in'),'gỡ lớp sau khi trượt xong');
});
test('b278: bỏ qua giấy tờ đã duyệt / chưa hợp lệ, chỉ sang mục còn Chờ duyệt',()=>{
  const a=make({docs:{dk:{m:'ok'}}});
  a.phDocAct('S','doc-ok|gplx',a.view);a.flush();
  assert.ok(a.calls.includes('open:4'));
});
test('b278: Bỏ duyệt thì đứng yên, không chuyển',()=>{
  const a=make({docs:{gplx:{m:'ok'}}});
  a.phDocAct('S','doc-ok|gplx',a.view);a.flush();
  assert.equal(a.st.docs.gplx.m,'');assert.ok(!a.calls.some(c=>c.startsWith('open:')));assert.deepEqual(a.notes,[]);
});
test('b278: hết giấy tờ chờ duyệt thì báo đã soát xong và đóng trình xem',()=>{
  const a=make({docs:{dk:{m:'ok'},tb:{m:'bad'}}});
  a.phDocAct('S','doc-ok|gplx',a.view);
  assert.deepEqual(a.notes,['Đã soát hết giấy tờ cần duyệt.']);a.flush();
  assert.ok(a.calls.includes('close'));assert.ok(!a.calls.some(c=>c.startsWith('open:')));
});
test('b278: người dùng bấm Bỏ duyệt trong lúc chờ chuyển thì huỷ chuyển',()=>{
  const a=make();
  a.phDocAct('S','doc-ok|gplx',a.view);a.phDocAct('S','doc-ok|gplx',a.view);a.flush();
  assert.ok(!a.calls.some(c=>c.startsWith('open:')));
});
test('b278: Chưa hợp lệ: lưu lý do xong mới mở giấy tờ kế còn Chờ duyệt',()=>{
  const a=make();
  a.phDocAct('S','doc-bad|gplx',a.view);
  assert.deepEqual(a.calls,['close','reason:gplx']);assert.equal(typeof a.reasonAfter,'function');
  a.st.docs.gplx={m:'bad'};a.reasonAfter();
  assert.ok(a.calls.includes('open:2,3'));
  const b=make({docs:{dk:{m:'ok'},tb:{m:'ok'}}});b.phDocAct('S','doc-bad|gplx',b.view);b.reasonAfter();
  assert.ok(b.calls.includes('toast:Đã soát hết giấy tờ cần duyệt.'));
});
test('b278: trình xem truyền notice cho nút đối chiếu; CSS trượt dùng translate',()=>{
  const html=fs.readFileSync(path.join(__dirname,'..','mobile.html'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
  assert.ok(html.includes("options.onDocAction?.(button.dataset.act,{close,notice})"));
  assert.match(css,/tp-doc-out \.viewer-image[^{]*\{[^}]*translate:/);assert.match(css,/@keyframes tp-doc-in/);
  assert.ok(src.includes('opt?.after?.();'));
});
