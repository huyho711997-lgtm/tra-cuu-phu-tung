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
 DG:()=>D,dgGet:()=>({docs:{bb:{m:'bad',note:'Thiếu người tham gia'}}}),TI:{hop_dong:'<svg/>'},I:{chev:'<svg/>',edit:'<svg/>'},DGI:{ok:'<svg/>',warn:'<svg/>',shield:'<svg/>'},esc:String,pdfVerified:new Map(),Date};
 vm.createContext(ctx);vm.runInContext(js.slice(js.indexOf('  const dgReq='),js.indexOf('  /* Mở bản nháp lý do;')),ctx);
 // b258: TPAX báo đã bổ sung nhưng chưa lấy được tệp thì chưa hiện ô PDF
 const before=ctx.dgDocsHtml(code,false);assert.doesNotMatch(before,/data-gcn-pdf/);assert.match(before,/TPAX đã bổ sung tài liệu/);
 for(const k of ['tb','bb'])ctx.pdfVerified.set(code+'|'+k,{n:1,at:Date.now()});
 const h=ctx.dgDocsHtml(code,false);assert.match(h,/data-gcn-pdf="tb"/);assert.match(h,/data-gcn-pdf="bb"/);assert.match(h,/1 PDF trên TPAX/);assert.doesNotMatch(h,/Chưa có ảnh trên TPAX|1 ảnh trên TPAX/);assert.match(h,/Thiếu người tham gia/);assert.equal(ctx.dgDocs(code).miss.length,0);assert.equal(ctx.dgDocs(code).ok,0);
});
// b463: chưa có đường dẫn GCN lưu sẵn -> đi qua lệnh contract_pdf như cũ
const noLink={select(){return this;},eq(){return this;},async maybeSingle(){return {data:null};}};
const tick=()=>new Promise(r=>setImmediate(r));
test('mở lại PDF trong cùng hồ sơ dùng RAM; yêu cầu đang chạy dùng chung; tải mới lấy lại bản gốc',async()=>{
 const {pub,req}=await fixture();
 let inserts=0,fetches=0,release;
 const gate=new Promise(r=>release=r);
 let envelope;
 const client={from(t){if(t==='tpax_catalog')return noLink;return {insert(v){this.payload=v;inserts++;return this;},select(fields){this.fields=fields;return this;},eq(){return this;},update(){return this;},async single(){await gate;envelope=await R.seal(this.payload.changes.publicKey,docs,this.payload.so_hs,id,'gcn');return {data:{id}};},async maybeSingle(){if(this.fields==='status,result')return {data:{status:'done'}};fetches++;return {data:{changes:{envelope}}};}};}};
 let now=Date.now();const cache=G.sessionCache({now:()=>now,ttl:5000});
 const a=cache.load(client,'user',code,'gcn'),b=cache.load(client,'user',code,'gcn');
 assert.equal(a,b);release();assert.equal((await a).docs.length,1);
 assert.equal((await cache.load(client,'user',code,'gcn')).cached,true);
 assert.equal(inserts,1);assert.equal(fetches,1);
 cache.leave();cache.select('user',code+'1');assert.equal(cache.get('gcn'),null);cache.select('user',code);assert.equal((await cache.load(client,'user',code,'gcn')).cached,true);assert.equal(inserts,1);
 await cache.load(client,'user',code,'gcn',{refresh:true});assert.equal(inserts,2);
 now+=5001;assert.equal(cache.get('gcn'),null);
 await cache.load(client,'user',code,'gcn');assert.equal(inserts,3);
 cache.select('other-user',code);assert.equal(cache.get('gcn'),null);
 await cache.load(client,'other-user',code,'gcn');assert.equal(inserts,4);
 cache.clear();assert.equal(cache.get('gcn'),null);
});
test('đóng hồ sơ trong lúc lấy PDF không nạp lại bản rõ vào cache',async()=>{
 let release;const gate=new Promise(r=>release=r);let reads=0;
 const client={from(t){if(t==='tpax_catalog')return noLink;return {insert(){return this;},select(){return this;},async single(){await gate;return {data:{id}};},eq(){return this;},async maybeSingle(){reads++;return {data:{status:'done'}};}};}};
 const cache=G.sessionCache(),p=cache.load(client,'user',code,'gcn');await tick();cache.clear();release();
 assert((await p).closed);assert.equal(reads,0);assert.equal(cache.get('gcn'),null);
});
test('PDF lane: tái dùng đúng tab hồ sơ đã chuẩn bị, hồ sơ khác phải mở tab mới',async()=>{
 const f=await fixture(),code2=code+'1';let created=0,opened=0,removed=[],activeCase='',envelopes=[];
 const tabs=new Map();
 global.chrome={tabs:{async create({url}){const tab={id:++created,url,status:'loading',active:false};tabs.set(tab.id,tab);return tab;},async get(id){return tabs.get(id);},async remove(id){removed.push(id);tabs.delete(id);}},scripting:{async executeScript({target,func,args}){let result;switch(func.name){case 'ready':result=true;break;case 'openCase':opened++;activeCase=args[0];result={ok:true};break;case 'sameCase':result=activeCase===args[0];break;case 'readCerts':result={docs:[{name:args[0]==='bb'?'Biên bản giám định':'Thông báo tai nạn',data:btoa(raw)}]};break;default:throw Error(func.name);}return [{result}];}}};
 const run=(type,so)=>R.run({id,so_hs:so,created_at:new Date().toISOString(),changes:{publicKey:f.pub,documentType:type}},[{id:99}],{request:async()=>[{so_id:'123'}],auth:{}},async(_,p)=>envelopes.push(p.changes.envelope));
 try{
  assert.match(await run('bb',code),/Mở phiên/);assert.equal(created,1);assert.equal(opened,1);
  assert.match(await run('tb',code),/Phiên nhanh/);assert.equal(created,1);assert.equal(opened,1);
  assert.equal((await G.decrypt({...f.req,type:'tb'},envelopes[1]))[0].name,'Thông báo tai nạn');
  assert.match(await run('bb',code2),/Mở phiên/);assert.equal(created,2);assert.equal(opened,2);assert.deepEqual(removed,[1]);
 }finally{delete global.chrome;}
});
test('chỉ chuẩn bị đúng BB/TB của hồ sơ đang mở, không mở viewer tự động',()=>{
 const js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),f=js.slice(js.indexOf('  async function gcnPrefetch'),js.indexOf('  function gcnOpen'));
 assert.match(f,/const active=\(\)=>!!el&&dEl\(\)===el&&openSo===so&&!document.hidden/);
 assert.match(f,/!reviewing&&\(!ph.listAt/);
 // b220: GCN theo hợp đồng chỉ tự lấy khi đang xem giấy tờ; BB/TB vẫn chỉ khi TPAX báo đã bổ sung.
 assert.match(f,/PDF_K.filter\(k=>\(k==='gcn'\?reviewing&&hasContract\(\):k==='bg'\?docFiled\(so,k\):G.supplemented\(rec,k\)\)/);
 assert.match(f,/!\['gcn','bg'\].includes\(k\)\|\|ph.pdfAbsent.includes\(k\)/);assert.match(js,/ph.pdfAbsent=at\?PDF_K.filter\(k=>!meta.some/);
 assert.match(f,/gcnCache.load\(client,owner,so,k\)/);assert.doesNotMatch(f,/openPrivatePdf/);
});
test('rời hồ sơ chỉ hủy yêu cầu đọc đang pending bằng đúng job, không chạm job running',async()=>{
 let release;const gate=new Promise(r=>release=r),writes=[];
 const client={from(t){if(t==='tpax_catalog')return noLink;return {insert(){return this;},select(){return this;},async single(){await gate;return {data:{id}};},update(v){writes.push({v,eq:[]});this.w=writes.at(-1);return this;},eq(k,v){this.w?.eq.push([k,v]);return this;},async maybeSingle(){throw Error('Không được đọc sau khi rời hồ sơ');}};}};
 const cache=G.sessionCache(),p=cache.load(client,'user',code,'gcn');await tick();cache.leave();release();
 assert((await p).closed);assert.equal(writes.length,1);assert.deepEqual(writes[0].eq,[['id',id],['kind','contract_pdf'],['so_hs',code],['status','pending']]);assert.equal(writes[0].v.status,'error');assert.deepEqual(writes[0].v.changes,{});
});
// 1.35.118: hồ sơ chưa trình duyệt không có trong màn Phê duyệt
const fakeService=(files,log=[],so=code)=>class{async postData(u,b){log.push([u,b]);const ok=d=>({state_info:{status:'OK'},data_info:d});
 if(u.endsWith('layThongTinChiTietHoSo'))return ok({ho_so:{so_hs:so,so_id:123,so_id_hd:77,so_id_dt:88,ma_doi_tac:'TASCO',ma_chi_nhanh:'TPAX',ma_chi_nhanh_ql:'CN1'}});
 if(u.endsWith('getfilesthumnail'))return ok(files);return ok({extension:'.pdf',duong_dan:btoa(raw)});}};
const GCN={loai:'GCN',extension:'.pdf',ma_file:'E_CERT_88',nhom_anh:'Giấy chứng nhận điện tử'};
test('đọc thẳng GCN theo hợp đồng; TB/BB theo hồ sơ, không nhầm biên bản hiện trường; chặn hồ sơ khác',async()=>{
 global.window=globalThis;const log=[];
 try{
  global.Service=fakeService([GCN,{loai:'GCN',extension:'.jpg',nhom_anh:'Ảnh'}],log);
  const r=await R.directDocs(code,'123','gcn');assert.equal(r.docs.length,1);assert.equal(atob(r.docs[0].data),raw);
  assert.deepEqual(log[1][1],{ma_doi_tac:'TASCO',ma_chi_nhanh:'CN1',so_id:77,so_id_dt:88,pm:'BH'});assert.equal(log[2][1].pm,'API');
  global.Service=fakeService([{bt:5,extension:'.pdf',nhom_anh:'Biên bản giám định hiện trường'}]);
  assert.match((await R.directDocs(code,'123','bb')).error,/chưa có PDF Biên bản giám định/);
  global.Service=fakeService([{bt:6,extension:'.pdf',nhom_anh:'Thông báo tai nạn'}],log);
  assert.equal((await R.directDocs(code,'123','tb')).docs.length,1);assert.deepEqual(log.at(-1)[1],{so_id:123,bt:6});
  global.Service=fakeService([GCN],[],code+'9');assert.match((await R.directDocs(code,'123','gcn')).error,/khác hồ sơ/);
 }finally{delete global.window;delete global.Service;}
});
test('GCN đọc thẳng không mở tab; TB của hồ sơ chưa trình chuyển sang đọc thẳng; không có thì báo rõ',async()=>{
 const f=await fixture();let created=0,envelope=null,out={docs};const live=new Set();
 global.chrome={tabs:{async create({url}){const t=200+ ++created;live.add(t);return {id:t,url};},async get(t){return {id:t,url:'https://claim.tpax.vn/Manager/Approved',status:'complete'};},async remove(t){live.delete(t);}},scripting:{async executeScript({target,func}){
  if(func.name==='directDocs')return [{result:target.tabId===98?{skip:true}:out}];
  return [{result:func.name==='ready'?true:{notFound:true,error:'chưa trình'}}];}}};
 const run=type=>R.run({id,so_hs:code,created_at:new Date().toISOString(),changes:{publicKey:f.pub,documentType:type}},[{id:98},{id:99}],{request:async()=>[{so_id:'123'}],auth:{}},async(_,p)=>{envelope=p.changes.envelope;});
 try{
  assert.match(await run('gcn'),/Đọc trực tiếp/);assert.equal(created,0);assert.equal((await G.decrypt(f.req,envelope))[0].name,'GCN mẫu');
  assert.match(await run('tb'),/Thông báo tai nạn PDF.*Đọc trực tiếp/);assert.equal(live.size,0);
  out={error:'TPAX chưa có PDF Biên bản giám định của hồ sơ này.'};await assert.rejects(run('bb'),/chưa có PDF Biên bản/);assert.equal(live.size,0);
 }finally{delete global.chrome;}
});
test('b392: nhớ câu "Không thấy PDF hệ thống" 10 phút theo hồ sơ + loại; Lấy lại thì hỏi lại; lỗi khác không nhớ',async()=>{
 let inserts=0,msg='Không thấy PDF hệ thống: Thông báo tai nạn.';
 const client={from(){return {insert(){inserts++;return this;},select(f){this.f=f;return this;},eq(){return this;},update(){return this;},async single(){return {data:{id:'x'+inserts}};},async maybeSingle(){return {data:{status:'error',result:msg}};}};}};
 let now=Date.now();const cache=G.sessionCache({now:()=>now});
 assert.equal((await cache.load(client,'u',code,'tb')).failed,true);assert.equal(inserts,1);
 const again=await cache.load(client,'u',code,'tb');assert.equal(again.cached,true);assert.match(again.message,/Không thấy PDF/);assert.equal(inserts,1);
 assert.equal((await cache.load(client,'u',code,'bb')).failed,true);assert.equal(inserts,2);   // loại khác hỏi riêng
 await cache.load(client,'u',code,'tb',{refresh:true});assert.equal(inserts,3);
 now+=10*60000;await cache.load(client,'u',code,'tb');assert.equal(inserts,4);
 msg='Máy trung gian chưa mở TPAX.';await cache.load(client,'u',code,'gcn');await cache.load(client,'u',code,'gcn');assert.equal(inserts,6);
});
