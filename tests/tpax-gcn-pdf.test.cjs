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
