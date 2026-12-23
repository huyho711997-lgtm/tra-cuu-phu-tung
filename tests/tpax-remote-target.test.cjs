'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),P=require('../tasco-remote-push.js');
const A='TPAX/XCG-01/2026/0001759',B='TPAX/XCG-01/2026/0008687';
const kase={bienSo:'50H71348',trangThai:'Đã điền',thongTinVuTonThat:{maVuTonThat:A,ngayVTT:'03/12/2026 04:55'}};
const rows=[{so_hs:B,so_id:22,bien_xe:'50H71348',ngay_tai_nan:'2026-12-20',in_zone:true},{so_hs:A,so_id:11,bien_xe:'50H-713.48',ngay_tai_nan:'2026-12-03',in_zone:true}];
test('đích khớp biển số, ngày và số hồ sơ; khác mã/ngày yêu cầu xác nhận',()=>{
 const a=P.targetIdentity(kase,rows[1]),b=P.targetIdentity(kase,rows[0]);
 assert.equal(a.conflict,false);assert.equal(b.conflict,true);
 assert.equal(P.targetIdentity(kase,{...rows[0],bien_xe:'50H71349'}),null);
 assert.equal(P.targetIdentity(kase,{...rows[0],in_zone:false}),null);
 assert.equal(P.targetIdentity(kase,{...rows[0],so_id:null}),null);
 assert.equal(P.sameTarget(b,P.targetIdentity(kase,{...rows[0],so_id:99})),false);
 assert.equal(P.sameTarget(b,P.targetIdentity({...kase,thongTinVuTonThat:{...kase.thongTinVuTonThat,ngayVTT:'20/12/2026'}},rows[0])),false);
});
test('rpFind liệt kê cả 2 dù mã VTT đã lưu; rpPrepare yêu cầu chọn rõ ràng trước khi đọc mục đích',async()=>{
 const js=fs.readFileSync('tasco-tpax-claims.js','utf8');
 const part=js.slice(js.indexOf("  const RP_CASE_COLS="),js.indexOf("  function rpHtml("));
 const api={from:()=>({select(){return this;},eq(){return this;},ilike(){return this;},order(){return this;},range(){return Promise.resolve({data:rows});}})};
 const ctx={RP:()=>P,client:api,rpPaint:()=>{},Array};
 vm.runInNewContext(part,ctx);
 const f=await ctx.rpFind(kase);assert.equal(f.list.length,2);assert.equal(f.source.linked,A);
 const m={src:{kase},so:'',target:null};await ctx.rpPrepare(m);assert.equal(m.st,'pick');assert.equal(m.so,'');assert.equal(m.target,null);
 assert.match(js,/if\(m\.st!=='ready'\|\|!m\.relay\?\.ok\|\|!m\.target/);
 assert.match(js,/if\(!await rpCheckTarget\(m\)\).*chưa đẩy dữ liệu/);
});
test('relay khóa app cũ và lệnh khác biển số/mã/ngày, không động lệnh thường',async()=>{
 const src=fs.readFileSync('tools/tpax-remote-target/guard.js','utf8'),ctx={};vm.runInNewContext(src,ctx);
 const good={...P.targetIdentity(kase,rows[0]),confirmed:true,override:true};
 const job={kind:'tt_photo',so_hs:B,changes:{src:'remote:case',target:good}};
 let reads=0,request=async()=>{reads++;return [rows[0]];};
 await ctx.verifyRemoteTarget(job,request,{});
 await assert.rejects(ctx.verifyRemoteTarget({...job,changes:{src:'remote:case'}},request,{}));
 await assert.rejects(ctx.verifyRemoteTarget({...job,changes:{src:'remote:case',target:{...good,override:false}}},request,{}));
 await assert.rejects(ctx.verifyRemoteTarget(job,async()=>[{...rows[0],so_id:99}],{}));
 await assert.rejects(ctx.verifyRemoteTarget(job,async()=>[{...rows[0],bien_xe:'50H71349'}],{}));
 await ctx.verifyRemoteTarget({kind:'doc_upload',changes:{}},async()=>{throw Error('must not read')},{});
 assert.equal(reads,2);
});

test('metadata kiểm chứng không đi vào payload sửa tai nạn, đối chiếu lại ID ngay tại handler',()=>{
 const ctx={};vm.runInNewContext(fs.readFileSync('tools/tpax-remote-target/guard.js','utf8'),ctx);
 const job={kind:'accident_edit',changes:{src:'remote:case',target:{so_id:'22'},ten_lxe:'Mẫu'}};
 assert.equal(JSON.stringify(ctx.remoteAccidentChanges(job)),JSON.stringify({ten_lxe:'Mẫu'}));
 ctx.verifyRemoteSoId(job,22);assert.throws(()=>ctx.verifyRemoteSoId(job,11));
 const ordinary={kind:'accident_edit',changes:{ten_lxe:'Mẫu'}};
 assert.equal(ctx.remoteAccidentChanges(ordinary),ordinary.changes);ctx.verifyRemoteSoId(ordinary,11);
});
