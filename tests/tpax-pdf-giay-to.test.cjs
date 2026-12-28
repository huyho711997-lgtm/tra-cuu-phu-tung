// b388: Báo giá, Thông báo tai nạn, Biên bản giám định nhận cả ảnh lẫn PDF. PDF đi nguyên bản, không qua nén ảnh;
// extension cũ không hiểu PDF thì báo lỗi rõ ràng, không báo xong giả và không tải nhầm PDF thành ảnh .jpg.
'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const P=require('../tasco-tpax-push.js'),src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.css'),'utf8');
const wait=ms=>new Promise(r=>setTimeout(r,ms)),till=async(f,m)=>{for(let i=0;i<600&&!f();i++)await wait(5);assert.ok(f(),m||'quá giờ chờ');};
function world(){
  const W={db:new Map(),jobs:[],files:new Map(),ups:0,fail:null};
  W.store={all:async()=>[...W.db.values()].map(x=>structuredClone(x)),put:async v=>{W.db.set(v.id,structuredClone(v));},del:async k=>{W.db.delete(k);}};
  W.client={storage:{from:b=>({upload:async(p,blob,o)=>{assert.equal(b,'tpax-cache');W.ups++;await wait(1);const e=W.fail?.(p);if(e)return {error:e};W.files.set(p,{size:blob.size,type:blob.type,ct:o.contentType});return {};}})},
    from:()=>({insert:async j=>{if(W.jobs.some(x=>x.id===j.id))return {error:{code:'23505'}};W.jobs.push({...j,status:'pending',result:''});return {error:null};},
      select:()=>({eq:(k,v)=>({maybeSingle:async()=>({data:W.jobs.find(x=>x.id===v)||null})}),in:async(k,v)=>({data:W.jobs.filter(x=>v.includes(x.id)).map(x=>({id:x.id,status:x.status,result:x.result}))})})})};
  W.relay=(st,msg)=>W.jobs.filter(x=>x.status==='pending').forEach(x=>{x.status=st;x.result=msg;});
  return W;
}
const all=[];test.afterEach(()=>all.splice(0).forEach(q=>q.stop()));
function app(W){const ev=[],q=P.create({client:()=>W.client,store:W.store,every:6,delay:[3,3,3],on:(n,e)=>ev.push([n,e.id])});all.push(q);return {q,n:k=>ev.filter(x=>x[0]===k).length};}
const pdfBuf=n=>new TextEncoder().encode('%PDF-1.7\n'+'x'.repeat(n)).buffer;
const MSG='Extension chưa nhận tệp PDF.';
const pdfItem=(id,n)=>({id,so:'TPAX/XCG-01/2026/0001759',label:'Báo giá',kind:'doc_upload',pdf:true,mime:'application/pdf',ext:'.pdf',per:3,expect:'pdf',expectMsg:MSG,
  names:Array.from({length:n},(_,i)=>'Bao gia '+(i+1)+'.pdf'),bufs:Array.from({length:n},(_,i)=>pdfBuf(10+i)),changes:paths=>({k:'bg',ma:'TPAX/GTTL/19',label:'Báo giá',paths})});

test('PDF gửi nguyên bản: đuôi .pdf, contentType PDF, tên tệp trong changes.files, paths rỗng để extension cũ không tải nhầm thành ảnh',async()=>{
  const W=world(),a=app(W);await a.q.start('u');await a.q.add(pdfItem('p1',4));await till(()=>W.jobs.length===2);
  assert.deepEqual(W.jobs.map(j=>j.changes.files.length),[3,1],'mỗi lệnh tối đa 3 PDF');
  for(const j of W.jobs){
    assert.equal(j.kind,'doc_upload');assert.equal(j.changes.ma,'TPAX/GTTL/19');assert.deepEqual(j.changes.paths,[]);
    for(const f of j.changes.files){assert.match(f.path,/^up\/TPAX_XCG-01_2026_0001759\/[A-Za-z0-9_-]+\.pdf$/);assert.equal(f.mime,'application/pdf');const s=W.files.get(f.path);assert.ok(s,'tệp có trong kho trước khi tạo lệnh');assert.equal(s.ct,'application/pdf');assert.equal(s.type,'application/pdf');}
  }
  assert.deepEqual(W.jobs.flatMap(j=>j.changes.files.map(f=>f.name)),['Bao gia 1.pdf','Bao gia 2.pdf','Bao gia 3.pdf','Bao gia 4.pdf']);
  W.relay('done','Đã tải 3 PDF vào Báo giá và xác nhận');await till(()=>a.n('done')===1);assert.equal(a.n('error'),0);assert.equal(W.db.size,0);
});
test('extension cũ bỏ qua PDF mà vẫn báo xong: coi là lỗi rõ ràng, không cần kiểm tra trùng trên TPAX',async()=>{
  const W=world(),a=app(W);await a.q.start('u');await a.q.add(pdfItem('p1',1));await till(()=>W.jobs.length===1);
  W.relay('done','Đã tải 0 ảnh vào Báo giá và xác nhận');await till(()=>a.n('error')===1);assert.equal(a.n('done'),0);
  const e=a.q.get('p1');assert.equal(e.msg,MSG);assert.equal(e.sure,true);
});
test('extension cũ báo lỗi vì thiếu ảnh: đổi sang câu dễ hiểu; lỗi thật của TPAX giữ nguyên',async()=>{
  let W=world(),a=app(W);await a.q.start('u');await a.q.add(pdfItem('p1',1));await till(()=>W.jobs.length===1);
  W.relay('error','Không có ảnh để tải');await till(()=>a.n('error')===1);assert.equal(a.q.get('p1').msg,MSG);
  W=world();a=app(W);await a.q.start('u');await a.q.add(pdfItem('p2',1));await till(()=>W.jobs.length===1);
  W.relay('error','TPAX từ chối tệp PDF quá lớn');await till(()=>a.n('error')===1);assert.equal(a.q.get('p2').msg,'TPAX từ chối tệp PDF quá lớn');
});
test('kho tạm không nhận PDF hoặc tệp quá lớn: báo ngay, không thử lại, không tạo lệnh',async()=>{
  const W=world(),a=app(W);W.fail=()=>({message:'mime type application/pdf is not supported'});await a.q.start('u');await a.q.add(pdfItem('p1',1));
  await till(()=>a.n('error')===1);assert.equal(W.ups,1,'không thử lại');assert.equal(W.jobs.length,0);assert.match(a.q.get('p1').msg,/PDF/);assert.equal(a.q.get('p1').sure,true);
});
test('ảnh vẫn đi như cũ: JPEG, paths đầy đủ, không có files',async()=>{
  const W=world(),a=app(W);await a.q.start('u');
  await a.q.add({id:'i1',so:'S1',label:'Báo giá',kind:'doc_upload',bufs:[new Uint8Array(20).buffer],changes:paths=>({k:'bg',ma:'TPAX/GTTL/19',paths})});
  await till(()=>W.jobs.length===1);const j=W.jobs[0];assert.equal(j.changes.paths.length,1);assert.equal(j.changes.files,undefined);assert.match(j.changes.paths[0],/\.jpg$/);assert.equal(W.files.get(j.changes.paths[0]).ct,'image/jpeg');
  W.relay('done','Đã tải 1 ảnh');await till(()=>a.n('done')===1);
});

const seg=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i,'không thấy đoạn '+a);return src.slice(i,j);};
test('nút + của ba mục nhận ảnh và PDF; các mục khác chỉ nhận ảnh; ô PDF không bị bảng chọn ảnh native chặn',()=>{
  assert.match(src,/const PDF_DOC=new Set\(\['bg','tb','bb'\]\)/);
  const ck=seg('  function ckPaint(){','  function ttPhotoStrip(');
  assert.match(ck,/accept="'\+\(PDF_DOC\.has\(q\.k\)\?'image\/\*,application\/pdf,\.pdf':'image\/\*'\)/);
  assert.match(ck,/PDF_DOC\.has\(q\.k\)\?' data-pdf':''/);
  const pick=seg('  async function pickClick(','  document.addEventListener(\'click\',pickClick');assert.match(pick,/!inp\.hasAttribute\('data-pdf'\)/);
  const up=seg('  async function tpUpload(','  async function pdfCheck(');assert.doesNotMatch(up,/alert\(/);assert.match(up,/tpPdfUpload\(/);
});
test('kiểm tra PDF trước khi gửi: đúng đầu tệp %PDF-, không rỗng, không quá 10 MB; tên tệp an toàn',async()=>{
  const ctx=new Function(seg('  const PDF_DOC=','  async function tpUpload(')+seg('  async function pdfCheck(','  async function tpPdfUpload(')+'return {pdfCheck,pdfName,isPdfFile,PDF_MAX};')();
  const F=(name,bytes,type='application/pdf',size)=>({name,type,size:size??bytes.length,arrayBuffer:async()=>new Uint8Array(bytes).buffer});
  const ok=F('a.pdf',[...Buffer.from('%PDF-1.4 abc')]),fake=F('b.pdf',[...Buffer.from('<html>')]),empty=F('c.pdf',[]),big=F('d.pdf',[...Buffer.from('%PDF-')],'application/pdf',ctx.PDF_MAX+1);
  const r=await ctx.pdfCheck([ok,fake,empty,big]);assert.deepEqual(r.ok.map(x=>x.f.name),['a.pdf']);assert.equal(r.bad.length,3);assert.match(r.bad.join(' '),/không phải tệp PDF/);assert.match(r.bad.join(' '),/rỗng/);assert.match(r.bad.join(' '),/quá 10 MB/);
  assert.equal(ctx.pdfName('Báo giá: xe/47B?.PDF',0),'Báo giá xe 47B.pdf');assert.equal(ctx.pdfName('',1),'tai-lieu-2.pdf');
  assert.equal(ctx.isPdfFile({name:'x.pdf',type:''}),true);assert.equal(ctx.isPdfFile({name:'x.jpg',type:'image/jpeg'}),false);
});
test('ô PDF: đang gửi / lỗi / đã lên; đã lên bấm xem lại ngay trong app; huy hiệu đếm theo tệp',()=>{
  assert.match(src,/const pqBtn=x=>x\.pdf\?pdfTileBtn\(x\):/);
  const tile=new Function('esc',seg('  const pdfTileBtn=','  const pqBtn=')+'return pdfTileBtn;')(s=>String(s));
  assert.match(tile({pdf:true,name:'BG.pdf',st:'send',up:'p1'}),/tp-pdf-tile tp-pq is-wait" data-pq="p1"/);
  assert.match(tile({pdf:true,name:'BG.pdf',st:'error',up:'p1'}),/is-err[\s\S]*Lỗi/);
  assert.match(tile({pdf:true,name:'BG.pdf',st:'ok',pdfUp:'x-0'}),/data-pdfup="x-0"[\s\S]*<small>Xem<\/small>/);
  assert.match(src,/closest\('\[data-pdfup\]'\);if\(pu\)return pdfUpOpen/);
  assert.match(seg('  function pqDone(','  function pqRefresh('),/if\(e\.pdf\)\{pdfUpKeep\(e\)/);
  assert.match(seg('  function ckPaint(){','  function ttPhotoStrip('),/'Có · '\+tot\+unit/);
  assert.match(css,/\.tp-pdf-tile \.tp-pq-i\{/);assert.match(css,/html\.dark \.tp-pdf-tile\.tp-pq\.is-err/);
});
test('Báo giá đã bổ sung trên TPAX (PDF không có trong danh sách ảnh) vẫn tính là có',()=>{
  const f=new Function('recBySo','DOCMA',seg('  function docFiled(','  function sysPdfStatus(')+'return docFiled;');
  const rec={S:{detail:{ho_so_giay_to:[{ma_hs:'TPAX/GTTL/19',trang_thai:'D',trang_thai_xoa:'K'}]}}};
  assert.equal(f(rec,{bg:'19'})('S','bg'),true);assert.equal(f({S:{detail:{ho_so_giay_to:[{ma_hs:'TPAX/GTTL/19',trang_thai:'D',trang_thai_xoa:'C'}]}}},{bg:'19'})('S','bg'),false);assert.equal(f({},{bg:'19'})('S','bg'),false);
});

// b389: Làm PASC — "Đọc báo giá bằng AI" và "Ảnh từ máy" đọc được báo giá PDF
test('Ảnh từ máy nhận PDF và không bị bảng chọn ảnh native chặn; nút AI đếm cả PDF',()=>{
  assert.match(src,/<input type="file" accept="image\/\*,application\/pdf,\.pdf" multiple data-rv-file data-pdf hidden>/);
  assert.match(src,/bgPdf=typeof rvBgPdfs==='function'\?rvBgPdfs\(openSo\)\.length:0/);assert.match(src,/bgPdf\?bgPdf\+' PDF'/);
});
test('câu báo đúng khi chưa có nguồn: không còn nhắc nút "Chọn ảnh báo giá" không có trên màn; TPAX có tệp thì nói rõ là app chưa lấy được',()=>{
  const f=seg('  async function rvAi(','  /* b377:');assert.doesNotMatch(f,/Chọn ảnh báo giá/);assert.match(f,/docFiled\(so,'bg'\)/);assert.match(f,/ảnh hoặc PDF báo giá/);
});
test('PDF báo giá trên app: lấy từ PDF vừa đẩy và PDF còn trong hàng đợi, bỏ trùng; mục khác không lấy',()=>{
  const reqOf=x=>({nhom_anh:x.nhom_anh,k:x.nhom_anh==='Báo giá'?'bg':x.nhom_anh==='Biên bản giám định'?'bb':''});
  const b1=new Uint8Array(10).buffer,b2=new Uint8Array(20).buffer;
  const pdfUp=new Map([['S|bg',[{name:'BG.pdf',buf:b1}]],['S|bb',[{name:'BB.pdf',buf:b2}]]]);
  const pqQ={list:()=>[{pdf:true,label:'Báo giá',files:[{name:'BG.pdf'},{name:'BG2.pdf'}],bufs:[new Uint8Array(10).buffer,b2]},{pdf:true,label:'Biên bản giám định',files:[{name:'x.pdf'}],bufs:[b1]},{label:'Báo giá',bufs:[b1]}]};
  const fn=new Function('pdfUp','pqQ','reqOf',seg('  function rvBgPdfs(','  /* Trang PDF')+'return rvBgPdfs;')(pdfUp,pqQ,reqOf);
  assert.deepEqual(fn('S').map(x=>x.name),['BG.pdf','BG2.pdf']);
});
test('trang PDF thành ảnh cho AI: tối đa 10 trang, báo PDF hỏng hoặc có mật khẩu, bản app cũ chưa dựng được PDF thì báo rõ',async()=>{
  const mk=F=>new Function('root','rvDataUrl',seg('  const RV_MAX=','  const rvIsPdf=')+'return {rvPdfPages,RV_MAX};')({TascoForms:F},async u=>'jpg:'+u);
  const F={pdfImages:async(buf,max)=>{if(buf.byteLength===1)throw Object.assign(Error('x'),{name:'PasswordException'});if(buf.byteLength===2)throw Error('Invalid PDF');const n=buf.byteLength;return {pages:Array.from({length:Math.min(n,max)},(_,i)=>'p'+i),total:n};}};
  const {rvPdfPages,RV_MAX}=mk(F);assert.equal(RV_MAX,10);
  const r=await rvPdfPages([{name:'A.pdf',buf:new ArrayBuffer(14)},{name:'B.pdf',buf:new ArrayBuffer(3)}],10);
  assert.equal(r.imgs.length,10);assert.equal(r.total,14);assert.equal(r.read,10);assert.match(r.bad.join(),/B\.pdf \(đã đủ 10 trang\)/);assert.equal(r.imgs[0],'jpg:p0');
  const r2=await rvPdfPages([{name:'K.pdf',buf:new ArrayBuffer(1)},{name:'H.pdf',buf:new ArrayBuffer(2)},{name:'OK.pdf',buf:new ArrayBuffer(3)}],10);
  assert.deepEqual(r2.bad,['K.pdf (có mật khẩu)','H.pdf (không mở được)']);assert.equal(r2.imgs.length,3);
  await assert.rejects(mk({}).rvPdfPages([{name:'A.pdf',buf:new ArrayBuffer(3)}],10),/chưa đọc được PDF/);
});

// b390: lấy luôn PDF đang có trong mục Báo giá trên TPAX (contract_pdf loại 'bg', extension 1.35.166+) để AI đọc
const G=require('../tasco-tpax-gcn.js'),Relay=require('../tools/tpax-gcn-pdf/contract-pdf-relay.js');
test('loại bg: giải mã PDF mục Báo giá với tên tệp tuỳ ý, ràng buộc đúng loại; báo được tổng số PDF trong mục',async()=>{
  assert.equal(G.TYPES.bg,'Báo giá');
  const keys=await crypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},false,['encrypt','decrypt']);
  const pub=await crypto.subtle.exportKey('jwk',keys.publicKey),so='TPAX/XCG-01/2026/0009827',id='job-bg',req={so,id,type:'bg',key:keys.privateKey,at:Date.now()};
  const docs=[{name:'BG Thuan Phuc 47B10197.pdf',data:btoa('%PDF-1.7\nbao-gia')}];
  const env={...await Relay.seal(pub,docs,so,id,'bg'),total:8};
  const out=await G.decrypt(req,env);assert.equal(out[0].name,'BG Thuan Phuc 47B10197.pdf');
  await assert.rejects(G.decrypt({...req,type:'tb'},env),/loại/);   // không nhận nhầm sang loại khác
  let n=0;const client={from(){return {select(f){this.f=f;return this;},update(){return this;},eq(){return this;},then(r){r({});},maybeSingle:async function(){return {data:this.f==='status,result'?{status:++n>1?'done':'running'}:{changes:{envelope:env}}};}};}};
  const r=await G.poll(client,req,{tries:4,interval:0});assert.equal(r.docs.length,1);assert.equal(r.total,8);assert.equal(r.docs.total,8,'tổng đi theo mảng để bộ nhớ đệm giữ được');
});
test('Làm PASC: gửi lệnh bg khi TPAX ghi mục Báo giá đã bổ sung hoặc app chưa có nguồn nào; gộp và bỏ trùng theo nội dung; báo mới lấy N/M',()=>{
  const f=seg('  async function rvAi(','  /* b377:');
  assert.match(f,/askTpax=!files&&\(docFiled\(so,'bg'\)\|\|!photos\.length&&!pdfs\.length\)/);
  assert.match(f,/rvTpaxPdfs\(so,say\)/);assert.match(f,/rvPdfUniq\(pdfs\)/);assert.match(f,/mới lấy '\+t\.docs\.length/);
  assert.match(seg('  async function rvTpaxPdfs(','  /* Bỏ PDF trùng'),/gcnCache\.load\(client,owner,so,'bg'/);
});
test('bỏ PDF trùng theo nội dung, kể cả khi khác tên',async()=>{
  const uniq=new Function('crypto',seg('  async function rvPdfUniq(','  const rvIsPdf=')+'return rvPdfUniq;')(globalThis.crypto);
  const a=new TextEncoder().encode('%PDF-1 a').buffer,a2=new TextEncoder().encode('%PDF-1 a').buffer,b=new TextEncoder().encode('%PDF-1 b').buffer;
  assert.deepEqual((await uniq([{name:'A.pdf',buf:a},{name:'Bao gia.pdf',buf:a2},{name:'B.pdf',buf:b}])).map(x=>x.name),['A.pdf','B.pdf']);
});
