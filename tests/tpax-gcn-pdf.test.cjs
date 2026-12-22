const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const G=require('../tasco-tpax-gcn.js'),R=require('../tools/tpax-gcn-pdf/contract-pdf-relay.js');
const code='TPAX/XCG-01/2026/0000000',id='synthetic',raw='%PDF-1.7\nsynthetic-only',docs=[{name:'GCN mẫu',data:btoa(raw)}];
async function fixture(){
 const keys=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']);
 const pub=await crypto.subtle.exportKey('jwk',keys.publicKey);
 return {pub,req:{so:code,id,key:keys.privateKey,at:Date.now()}};
}
test('PDF gốc giữ nguyên byte, kết quả hàng đợi chỉ là bản mã; ràng buộc đúng hồ sơ và job',async()=>{
 const {pub,req}=await fixture(),envelope=await R.seal(pub,docs,code,id);
 assert(!JSON.stringify(envelope).includes(docs[0].data));
 const out=await G.decrypt(req,envelope);assert.equal(Buffer.from(out[0].buffer).toString(),raw);assert.equal(out[0].name,'GCN mẫu');
 await assert.rejects(G.decrypt({...req,so:code+'1'},envelope));
 await assert.rejects(G.decrypt({...req,id:'other'},envelope));
 await assert.rejects(R.seal(pub,[{name:'GCN',data:btoa('not a pdf')}],code,id),/PDF/);
 await assert.rejects(G.decrypt(req,{...envelope,docs:[{...envelope.docs[0],name:'khác'}]}));
});
test('poll đúng job đã tạo, chỉ tải bản mã khi done, dọn kết quả sau đọc',async()=>{
 const {pub,req}=await fixture(),envelope=await R.seal(pub,docs,code,id),calls=[];
 let n=0;
 const client={from(){const x={select(fields){calls.push(['select',fields]);this.fields=fields;return this;},update(v){calls.push(['update',v]);return this;},eq(k,v){calls.push([k,v]);return this;},maybeSingle:async function(){return {data:this.fields==='status,result'?{status:++n===1?'running':'done'}:{changes:{envelope}}};}};return x;}};
 const out=await G.poll(client,req,{tries:3,interval:0});
 assert.equal(Buffer.from(out.docs[0].buffer).toString(),raw);
 assert.deepEqual(calls.filter(x=>x[0]==='select').map(x=>x[1]),['status,result','status,result','status,changes']);
 assert(calls.some(x=>x[0]==='update'&&Object.keys(x[1].changes).length===0));
 assert(calls.some(x=>x[0]==='so_hs'&&x[1]===code));
});
test('đang chờ không lấy file hoặc tạo thêm lệnh, đóng không gửi yêu cầu đọc',async()=>{
 const {req}=await fixture();let n=0;
 const client={from(){n++;return {select(){return this;},eq(){return this;},maybeSingle:async()=>({data:{status:'pending'}})};}};
 assert((await G.poll(client,req,{tries:1,interval:0})).waiting);
 assert((await G.poll(client,req,{active:()=>false})).closed);assert.equal(n,1);
});
test('nút chỉ thuộc phần hợp đồng, PDF gốc mở bằng bộ xem cục bộ không dùng đường dẫn Drive',()=>{
 const js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),html=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
 assert.match(js,/title==='Hợp đồng bảo hiểm'\?'<button[^>]+data-gcn-pdf>/);
 assert.match(html,/function openPrivatePdf\(name,buffer,id\)/);assert.match(html,/if\(privateBuffer\)\{[\s\S]*showPdfPages\(st,privateBuffer\)/);
 assert.match(html,/isEvalSupported:false/);assert.match(html,/privateBuffer\?'':`<button/);
});
test('PDF hệ thống: đúng loại BBGD/TB, không tính biên bản hiện trường và không dùng GCN thay PDF yêu cầu',async()=>{
 const {pub,req}=await fixture();
 const b=[{name:'Biên bản giám định',data:btoa(raw)}],t=[{name:'Thông báo tai nạn và yêu cầu bồi thường',data:btoa(raw)}];
 const bb=await R.seal(pub,b,code,id,'bb'),tb=await R.seal(pub,t,code,id,'tb');
 assert.equal((await G.decrypt({...req,type:'bb'},bb))[0].name,b[0].name);
 assert.equal((await G.decrypt({...req,type:'tb'},tb))[0].name,t[0].name);
 await assert.rejects(G.decrypt({...req,type:'tb'},bb),/đúng loại/);
 await assert.rejects(G.decrypt({...req,type:'bb'},await R.seal(pub,docs,code,id)),/đúng loại/);
 assert.equal(G.matches('bb','Biên bản giám định hiện trường'),false);
 assert.equal(G.matches('tb','Thông báo tai nạn và yêu cầu bồi thường'),true);
});
test('TPAX báo đã bổ sung: tính sự hiện diện riêng, không tự đánh dấu hợp lệ và không nói có ảnh',()=>{
 const D=require('../tasco-tpax-dg.js'),vm=require('node:vm'),js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
 const complete={trang_thai:'D',trang_thai_xoa:'K',chon:1},rec={detail:{ho_so_giay_to:[{ten:'Biên bản giám định  ',...complete},{ten:'Thông báo tai nạn và yêu cầu bồi thường',...complete},{ten:'Biên bản giám định hiện trường',...complete}]}};
 assert(G.supplemented(rec,'bb'));assert(G.supplemented(rec,'tb'));
 assert(!G.supplemented({detail:{ho_so_giay_to:[{ten:'Biên bản giám định hiện trường',...complete}]}},'bb'));
 assert(!G.supplemented({detail:{ho_so_giay_to:[{ten:'Biên bản giám định',...complete,trang_thai_xoa:'C'}]}},'bb'));
 const ctx={root:{TascoTpaxGcn:G},recBySo:{[code]:rec},ph:{so:code,list:[],busy:false},reqOf(){},isDocPh(){},REQ_ALL:[{k:'tb',l:'Thông báo tai nạn'},{k:'bb',l:'Biên bản giám định'}],
 DG:()=>D,dgGet:()=>({docs:{bb:{m:'bad',note:'Thiếu người tham gia'}}}),TI:{hop_dong:'<svg/>'},I:{chev:'<svg/>',edit:'<svg/>'},DGI:{ok:'<svg/>',warn:'<svg/>',shield:'<svg/>'},esc:String};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('  const dgReq='),js.indexOf('  /* Mở bản nháp lý do;')),ctx);
 const h=ctx.dgDocsHtml(code,false);assert.match(h,/data-gcn-pdf="tb"/);assert.match(h,/data-gcn-pdf="bb"/);assert.match(h,/TPAX đã bổ sung tài liệu/);assert.doesNotMatch(h,/Chưa có ảnh trên TPAX|1 ảnh trên TPAX/);assert.match(h,/Thiếu người tham gia/);assert.equal(ctx.dgDocs(code).miss.length,0);assert.equal(ctx.dgDocs(code).ok,0);
});
