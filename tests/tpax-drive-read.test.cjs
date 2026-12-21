'use strict';
/* Bổ sung từ ảnh trên Drive: tối đa 5 ảnh cùng lúc, ảnh treo không chặn cả lượt, lỗi thì thử lại 1 lần, "Đọc lại" chỉ gọi AI cho ảnh lỗi. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),vm=require('vm'),path=require('path');

function load(){
  let src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  const T0="const AN_T={dl:40000,read:90000,cls:60000};";
  assert.ok(src.includes(T0),'hạn chót từng bước phải khai báo ở AN_T');
  src=src.replace(T0,"const AN_T={dl:300,read:400,cls:300};").replace('setTimeout(r,1500)','setTimeout(r,20)');
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={an,anRun,anApply,AN_PAR,set(o){openSo=o.so;rows=o.rows;client=o.client;}};\n  root.TascoTpaxClaims={');
  const noop=()=>{};
  const document={querySelector:()=>null,querySelectorAll:()=>[],addEventListener:noop,documentElement:{classList:{add:noop,remove:noop,contains:()=>false}},hidden:false};
  const win={document,location:{href:'https://x.test/mobile'},history:{replaceState:noop,state:null},navigator:{},MutationObserver:class{observe(){}},addEventListener:noop,
    setTimeout,clearTimeout,setInterval:(f,ms)=>{const t=setInterval(f,ms);t.unref();return t;},clearInterval,URL:Object.assign(class extends URL{},{createObjectURL:()=>'blob:x'}),File,Blob,AbortController,DOMException,console,
    createImageBitmap:async()=>{throw Error('no bitmap');}};
  win.window=win;vm.createContext(win);vm.runInContext(src,win);return win;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const names=['IMG_01','IMG_02','IMG_03','IMG_04','IMG_05','IMG_06','IMG_07','IMG_08','IMG_09','IMG_10'];

test('ảnh treo/lỗi không chặn cả lượt, tối đa 5 ảnh cùng lúc, có thử lại và đọc lại ảnh lỗi',async()=>{
  const win=load(),T=win.__t;
  assert.equal(T.AN_PAR,5);
  const files=names.map(n=>({drive_file_id:n,name:n+'.jpeg',mime:'image/jpeg',size:3e6}));
  const q=data=>{const o={select:()=>o,eq:()=>o,like:()=>o,order:()=>o,limit:()=>Promise.resolve({data,error:null}),upsert:()=>Promise.resolve({}),delete:()=>o};return o;};
  T.set({so:'SO1',rows:[{so_hs:'SO1',bien_xe:'47A41545'}],client:{from:t=>t==='tpax_claim_files'?q(files):q([])}});
  T.an.miss=['gplx_so'];
  let inflight=0,maxIn=0,calls={};
  win.TascoDrive={download:async id=>{if(id==='IMG_04')await new Promise(()=>{});await sleep(5);return new Blob(['x'],{type:'image/jpeg'});}};
  win.TascoAsk={readDocument:async(file,opt)=>{
    const n=file.name.replace('.jpg','');calls[n]=(calls[n]||0)+1;inflight++;maxIn=Math.max(maxIn,inflight);
    try{
      if(n==='IMG_09')await new Promise(()=>{});   // AI treo, không tôn trọng signal
      await sleep(20);
      if(n==='IMG_06'&&calls[n]<=2)throw Error('Chưa đọc được giấy tờ (mô hình phản hồi quá lâu)');   // lỗi lượt đầu
      if(opt.classify)return {type:'cls',kind:'other',side:'',fields:{}};
      return {type:'other',fields:{}};
    }finally{inflight--;}
  }};
  await T.anRun();
  assert.equal(T.an.st,'done');
  assert.ok(maxIn<=5,'không quá 5 ảnh gọi AI cùng lúc, thấy '+maxIn);
  const st=Object.fromEntries(T.an.items.map(x=>[x.name.replace('.jpeg',''),x.st]));
  assert.equal(st.IMG_04,'err','tải Drive treo -> báo lỗi, không treo cả lượt');
  assert.equal(st.IMG_09,'err','AI treo -> báo lỗi sau hạn chót');
  assert.equal(st.IMG_06,'ok','lỗi lượt đầu được thử lại và đọc được');
  assert.equal(T.an.failN,2);
  assert.equal(calls.IMG_09,2,'ảnh quá giờ chỉ thử lại 1 lần, không gọi thêm lệnh nhận dạng');
  calls={};await T.anRun();
  assert.deepEqual(Object.keys(calls),['IMG_09'],'đọc lại chỉ gọi AI cho ảnh lỗi, ảnh đã đọc lấy từ bộ nhớ đệm');
});

/* b99: giấy tờ đã có trên TPAX không bị đề xuất đẩy lại, kể cả khi danh sách ảnh TPAX trong app đã hết hạn một phần */
function fakeClient({files,jobAt,tpax,log}){
  const chain=(table)=>{const o={_t:table,_f:{}};
    o.select=()=>o;o.eq=(k,v)=>{o._f[k]=v;return o;};o.like=()=>o;o.order=()=>o;o.in=()=>o;o.upsert=()=>Promise.resolve({});o.delete=()=>o;
    o.limit=()=>{if(table==='tpax_claim_files')return Promise.resolve({data:files,error:null});
      if(table==='tpax_jobs')return Promise.resolve({data:jobAt?[{created_at:new Date(jobAt).toISOString()}]:[],error:null});return Promise.resolve({data:[],error:null});};
    o.insert=row=>{log.push(row.kind);const r={select:()=>r,single:()=>Promise.resolve({data:{id:'job-'+log.length},error:null})};return r;};
    o.maybeSingle=()=>Promise.resolve({data:{status:'done',result:'ok'}});
    return o;};
  return {from:chain,rpc:(fn)=>{log.push('rpc:'+fn);return Promise.resolve({data:tpax,error:null});},storage:{from:()=>({upload:()=>Promise.resolve({})})}};
}
const docPhoto=nhom=>({loai:'TL',nhom_anh:nhom,ten_file:nhom});
const allDocs=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];

test('giấy tờ đã có trên TPAX thì không đề xuất đẩy; danh sách cũ thì nhờ máy trung gian lấy lại trước',async()=>{
  const win=load(),T=win.__t,log=[];
  const files=['GCN','TBTN','BB'].map(n=>({drive_file_id:n,name:n+'.jpeg',mime:'image/jpeg',size:1e5}));
  T.set({so:'SO2',rows:[{so_hs:'SO2',bien_xe:'47A41545'}],client:fakeClient({files,jobAt:Date.now()-40*60000,tpax:allDocs.filter(x=>x!=='Báo giá').map(docPhoto),log})});
  T.an.miss=[];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  const kind={GCN:'insurance',TBTN:'notice',BB:'minutes'};
  win.TascoAsk={readDocument:async(file,opt)=>{const n=file.name.replace('.jpg','');if(opt.classify)return {type:'cls',kind:kind[n],side:'',fields:{}};return {type:'other',fields:{}};}};
  await T.anRun();
  assert.ok(log.includes('photos_list'),'danh sách TPAX cũ 40 phút -> phải lấy lại từ TPAX trước khi kết luận thiếu');
  assert.deepEqual([...T.an.wantDocs],['bg'],'chỉ Báo giá thật sự thiếu trên TPAX');
  assert.deepEqual(Object.keys(T.an.res.docs),[],'không đề xuất đẩy GCN/Thông báo/Biên bản đã có trên TPAX');
});

test('đủ giấy tờ trên TPAX và không thiếu thông tin thì không đọc ảnh',async()=>{
  const win=load(),T=win.__t,log=[];let read=0;
  T.set({so:'SO3',rows:[{so_hs:'SO3',bien_xe:'47A41545'}],client:fakeClient({files:[{drive_file_id:'A',name:'A.jpeg',mime:'image/jpeg',size:1}],jobAt:Date.now()-60000,tpax:allDocs.map(docPhoto),log})});
  T.an.miss=[];
  win.TascoDrive={download:async()=>new Blob(['x'])};win.TascoAsk={readDocument:async()=>{read++;return {type:'other',fields:{}};}};
  await T.anRun();
  assert.equal(log.includes('photos_list'),false,'danh sách còn mới thì không gửi lệnh lấy lại');
  assert.equal(read,0);
  assert.equal(T.an.st,'done');
  assert.match(T.an.msg,/đã có đủ trên TPAX/);
});

/* b100: ngày đăng kiểm viết bằng chữ / thiếu ở lần đọc đầu */
test('ocrToNotice đọc được ngày đăng kiểm viết chữ và nhiều kiểu số',()=>{
  const V=require('../scene-vtt.js');
  const dk=t=>V.ocrToNotice(JSON.stringify({type:'inspection',inspection:{number:'X1',validFrom:t,validTo:'14/01/2028'}})).fields.dkTu;
  assert.equal(dk('Đắk Lắk, ngày 15 tháng 1 năm 2026'),'15/01/2026');
  assert.equal(dk('15/1/2026'),'15/01/2026');
  assert.equal(dk('2026-01-15'),'15/01/2026');
  assert.equal(dk('15/01/26'),'15/01/2026');
  assert.equal(dk('không rõ'),undefined);
});

test('giấy kiểm định thiếu ngày thì AI đọc riêng 2 ngày một lần rồi đề xuất điền',async()=>{
  const win=load(),T=win.__t,log=[],asks=[];
  const allDocs2=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];
  T.set({so:'SO4',rows:[{so_hs:'SO4',bien_xe:'47A41545'}],client:fakeClient({files:[{drive_file_id:'DK',name:'IMG_7395.jpeg',mime:'image/jpeg',size:1}],jobAt:Date.now()-60000,tpax:allDocs2.map(docPhoto),log})});
  T.an.miss=['dangkiem_so','dangkiem_hieu_luc','dangkiem_het_han'];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  win.TascoAsk={readDocument:async(file,opt)=>{asks.push(opt.focus||opt.classify&&'cls'||'read');
    if(opt.focus==='dkDates')return {type:'inspection',fields:{dkTu:'15/01/2026',dkDen:'14/01/2028'}};
    return {type:'inspection',fields:{dkSo:'VA-4076673',bienSo:'47A41545'}};}};
  await T.anRun();
  assert.deepEqual(asks,['read','dkDates']);
  const f=T.an.res.fields;
  assert.equal(f.dangkiem_hieu_luc?.value,'15/01/2026');
  assert.equal(f.dangkiem_het_han?.value,'14/01/2028');
  asks.length=0;await T.anRun();
  assert.deepEqual(asks,[],'đã hỏi riêng ngày rồi thì lần sau dùng kết quả đã lưu, không hỏi lại');
});

/* b101: nút "Đọc lại" phải gọi AI đọc lại thật, không chỉ hiện lại kết quả cũ */
test('Đọc lại (fresh) gọi AI cho mọi ảnh; đọc thường dùng lại kết quả đã lưu',async()=>{
  const win=load(),T=win.__t,log=[];let reads=0;
  const docs=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];
  const files=['A','B','C'].map(n=>({drive_file_id:n,name:n+'.jpeg',mime:'image/jpeg',size:1}));
  T.set({so:'SO5',rows:[{so_hs:'SO5',bien_xe:'47A41545'}],client:fakeClient({files,jobAt:Date.now()-60000,tpax:docs.map(docPhoto),log})});
  T.an.miss=['gplx_so'];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  win.TascoAsk={readDocument:async(file,opt)=>{reads++;return opt.classify?{type:'cls',kind:'other',side:'',fields:{}}:{type:'other',fields:{}};}};
  await T.anRun();const first=reads;assert.ok(first>=3);
  reads=0;await T.anRun();assert.equal(reads,0,'đọc thường: dùng lại kết quả đã lưu');
  reads=0;await T.anRun({fresh:true});assert.equal(reads,first,'Đọc lại: AI đọc lại cả 3 ảnh');
  assert.ok(T.an.items.every(x=>!/đã đọc trước đó/.test(x.txt)));
});

/* b102: thông tin TPAX đã có vẫn hiện cho người dùng thấy AI đã đọc, kèm khớp/khác TPAX */
test('ngày đăng kiểm TPAX đã có: không đề xuất điền, nhưng hiện là đã có và báo khác nếu lệch',async()=>{
  const win=load(),T=win.__t,log=[];
  const docs=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];
  T.set({so:'SO6',rows:[{so_hs:'SO6',bien_xe:'47A41545'}],client:fakeClient({files:[{drive_file_id:'DK',name:'IMG_7395.jpeg',mime:'image/jpeg',size:1}],jobAt:Date.now()-60000,tpax:docs.map(docPhoto),log})});
  T.an.miss=['dangkiem_so'];
  T.an.all=[{k:'dangkiem_so',v:''},{k:'dangkiem_hieu_luc',v:'15/01/2026'},{k:'dangkiem_het_han',v:'14/01/2027'}];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  win.TascoAsk={readDocument:async()=>({type:'inspection',fields:{dkSo:'VA-4076673',dkTu:'15/01/2026',dkDen:'14/01/2028',bienSo:'47A41545'}})};
  await T.anRun({fresh:true});
  assert.deepEqual(Object.keys(T.an.res.fields),['dangkiem_so']);
  assert.equal(T.an.res.known.dangkiem_hieu_luc.same,true);
  assert.equal(T.an.res.known.dangkiem_het_han.same,false);
  assert.equal(T.an.res.known.dangkiem_het_han.tpax,'14/01/2027');
  assert.match(T.an.msg,/2 thông tin AI đọc được đã có sẵn trên TPAX \(1 khác ảnh/);
});

/* b105: máy trung gian quá tải (429) khi chạy nhiều ảnh cùng lúc: app giảm số ảnh mỗi lượt, thử lại và đọc được hết */
test('quá tải thì tự giảm số ảnh chạy cùng lúc, lượt thử lại đọc được hết và ghi rõ lý do',async()=>{
  const win=load(),T=win.__t,log=[];let inflight=0,seen429=0;
  const docs=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];
  const files=names.map(n=>({drive_file_id:n,name:n+'.jpeg',mime:'image/jpeg',size:1}));
  T.set({so:'SO7',rows:[{so_hs:'SO7',bien_xe:'47A41545'}],client:fakeClient({files,jobAt:Date.now()-60000,tpax:docs.map(docPhoto),log})});
  T.an.miss=['gplx_so'];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  const msgs=[];
  win.TascoAsk={readDocument:async(file,opt)=>{inflight++;try{
    await sleep(10);
    if(inflight>2){seen429++;throw Error('Chưa đọc được giấy tờ (gpt-6.1-terra trả lỗi 429). Kiểm tra kết nối AI rồi thử lại.');}
    await sleep(20);return opt.classify?{type:'cls',kind:'other',side:'',fields:{}}:{type:'other',fields:{}};
  }finally{inflight--;}}};
  const p=T.anRun({fresh:true});
  const iv=setInterval(()=>T.an.items.forEach(x=>{if(/^Sẽ thử lại/.test(x.txt))msgs.push(x.txt);}),5);
  await p;clearInterval(iv);
  assert.ok(seen429>0);
  assert.equal(T.an.failN,0,'lượt thử lại chạy ít ảnh hơn nên đọc được hết');
  assert.ok(T.an.items.every(x=>x.st==='ok'));
  assert.ok(msgs.some(t=>/quá tải \(429\)/.test(t)),'dòng chờ thử lại ghi rõ lý do');
});
