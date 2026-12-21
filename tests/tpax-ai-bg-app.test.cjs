'use strict';
/* b103: app giao lượt đọc cho máy trung gian (thoát app vẫn chạy), mở lại thì dùng kết quả đã lưu, không gọi AI lần nữa. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),vm=require('vm'),path=require('path');

function load(){
  let src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  src=src.replace("const AN_T={dl:40000,read:90000,cls:60000};","const AN_T={dl:300,read:400,cls:300};").replace('setTimeout(r,1500)','setTimeout(r,20)')
    .replace('setTimeout(r,2500)','setTimeout(r,15)').replace('const BG_ACK=20000','const BG_ACK=120');
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={an,anRun,bgGet,bgSet,get bgOff(){return bgOff;},set(o){openSo=o.so;rows=o.rows;client=o.client;if(o.tab)dvTab=o.tab;}};\n  root.TascoTpaxClaims={');
  const noop=()=>{},store=new Map();
  const document={querySelector:()=>null,querySelectorAll:()=>[],addEventListener:noop,documentElement:{classList:{add:noop,remove:noop,contains:()=>false}},hidden:false};
  const win={document,location:{href:'https://x.test/mobile'},history:{replaceState:noop,state:null},navigator:{},MutationObserver:class{observe(){}},addEventListener:noop,
    setTimeout,clearTimeout,setInterval:(f,ms)=>{const t=setInterval(f,ms);t.unref();return t;},clearInterval,URL:Object.assign(class extends URL{},{createObjectURL:()=>'blob:x'}),File,Blob,AbortController,AbortSignal,DOMException,console,crypto:globalThis.crypto,
    localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
    createImageBitmap:async()=>{throw Error('no bitmap');}};
  win.window=win;vm.createContext(win);vm.runInContext(src,win);return win;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Firebase REST giả: cây dữ liệu trong bộ nhớ */
function fakeFirebase(tree){
  const seg=p=>p.split('/').filter(Boolean).map(decodeURIComponent);
  const get=p=>seg(p).reduce((o,k)=>o&&typeof o==='object'?o[k]:undefined,tree);
  const set=(p,v)=>{const s=seg(p),last=s.pop();let o=tree;for(const k of s)o=o[k]||(o[k]={});if(v===undefined)delete o[last];else o[last]=v;};
  const calls=[];
  async function fetch(url,init={}){
    const u=new URL(url),p=u.pathname.replace(/\.json$/,''),m=init.method||'GET';calls.push([m,p]);
    const res=v=>({ok:true,status:200,json:async()=>v===undefined?null:v,body:{cancel:async()=>{}}});
    if(m==='PUT'){const v=JSON.parse(init.body);if(v.at&&v.at['.sv'])v.at=Date.now();set(p,v);return res(v);}
    if(m==='DELETE'){set(p,undefined);return res(null);}
    const v=get(p);if(u.searchParams.get('shallow')==='true')return res(v&&typeof v==='object'?Object.fromEntries(Object.keys(v).map(k=>[k,true])):v);
    return res(v);
  }
  return {fetch,calls,get,set};
}
function fakeClient({files,seenRows}){
  const chain=table=>{const o={};
    o.select=()=>o;o.eq=()=>o;o.like=()=>o;o.order=()=>o;o.in=()=>o;o.upsert=()=>Promise.resolve({});o.delete=()=>o;
    o.limit=()=>Promise.resolve({data:table==='tpax_claim_files'?files:table==='tpax_ai_seen'?seenRows.slice():table==='tpax_jobs'?[{created_at:new Date().toISOString()}]:[],error:null});
    o.insert=()=>{const r={select:()=>r,single:()=>Promise.resolve({data:{id:'j'},error:null})};return r;};
    o.maybeSingle=()=>Promise.resolve({data:{status:'done'}});return o;};
  const allDocs=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];
  return {from:chain,rpc:()=>Promise.resolve({data:allDocs.map(n=>({loai:'TL',nhom_anh:n,ten_file:n})),error:null}),
    auth:{getSession:async()=>({data:{session:{access_token:'SUPA.TOKEN.X',expires_at:Math.floor(Date.now()/1000)+3600}}}),refreshSession:async()=>({data:{}})}};
}
const SO='TPAX/XCG-01/2026/0006469';
function setup(win,{heartbeat=Date.now(),files}={}){
  files=files||['GPLX','DK'].map(n=>({drive_file_id:'DRIVE_'+n+'_000001',name:n+'.jpeg',mime:'image/jpeg',size:1e5}));
  const tree={caseWebPushWindows:{OWNER:{config:{publicKey:'B',heartbeat}}}},fb=fakeFirebase(tree),seenRows=[];
  win.fetch=fb.fetch;
  win.TascoWeekly={askBridge:async()=>({me:()=>({uid:'OWNER'}),url:async p=>'https://fb.test'+p+'.json'})};
  let reads=0;
  win.TascoAsk={readDocument:async()=>{reads++;return {type:'license',fields:{gplxSo:'790123456789'}};},
    docJobSpec:async()=>({uid:'OWNER',provider:'antigravity',model:'gemini-4-hydrogen-xhigh',prompts:{ocr:'O',cls:'C',dk:'D'}})};
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  const client=fakeClient({files,seenRows});
  win.__t.set({so:SO,rows:[{so_hs:SO,bien_xe:'47A41545'}],client,tab:'bo_sung'});
  win.__t.an.miss=['gplx_so','gplx_hang','dangkiem_so'];
  return {fb,seenRows,files,reads:()=>reads};
}
/* máy trung gian giả: thấy lượt mới thì "đọc", lưu kết quả vào tpax_ai_seen và ghi trạng thái xong */
function fakeWorker(fb,seenRows,{fail=[]}={}){
  let stop=false;
  (async()=>{
    while(!stop){
      const jobs=fb.get('/caseWebPushWindows/OWNER/tpaxAi')||{};
      for(const [id,j] of Object.entries(jobs)){
        if(j.state)continue;
        const items={};
        Object.entries(j.files).forEach(([i,f])=>{
          if(fail.includes(f.id)){items[i]={st:'err',txt:'AI đọc ảnh quá 150 giây chưa xong'};return;}
          seenRows.push({drive_file_id:f.id,processed:false,result:{type:'license',fields:{gplxSo:'790123456789',gplxHang:'B2'},engine:'máy trung gian'}});items[i]={st:'ok',txt:'Đã đọc'};
        });
        const n=Object.keys(j.files).length;
        fb.set('/caseWebPushWindows/OWNER/tpaxAi/'+id+'/state',{st:'done',done:n,total:n,read:n-fail.length,fail:fail.length,at:Date.now(),items});
      }
      await sleep(5);
    }
  })();
  return ()=>{stop=true;};
}

test('giao lượt cho máy trung gian, kết quả về thì dùng luôn, app không gọi AI',async()=>{
  const win=load(),T=win.__t,{fb,seenRows,reads}=setup(win);
  const stop=fakeWorker(fb,seenRows,{fail:['DRIVE_DK_000001']});
  await T.anRun();stop();
  assert.equal(reads(),0,'app không tự gọi AI khi máy trung gian đã đọc');
  assert.equal(T.an.st,'done');
  assert.equal(T.an.res.fields.gplx_so.value,'790123456789');
  const job=Object.entries(fb.get('/caseWebPushWindows/OWNER/tpaxAi'))[0];
  assert.match(job[0],/^[0-9]{13}_[a-f0-9]{16}$/);
  assert.equal(job[1].so,SO);assert.equal(job[1].model,'gemini-4-hydrogen-xhigh');assert.equal(job[1].token,'SUPA.TOKEN.X');
  assert.deepEqual(Object.values(job[1].files).map(f=>f.id),['DRIVE_GPLX_000001','DRIVE_DK_000001']);
  const dk=T.an.items.find(x=>x.name==='DK.jpeg');
  assert.equal(dk.st,'err');assert.match(dk.txt,/150 giây/,'ảnh máy trung gian chưa đọc được: báo đúng lý do, không thử lại trong app');
  assert.equal(T.bgGet(SO),null,'xong thì xoá lượt chờ');
  assert.equal(T.an.sum.bg,true);
});

test('máy trung gian không chạy (nhịp tim cũ): app tự đọc như trước và nói lý do',async()=>{
  const win=load(),T=win.__t,{fb,reads}=setup(win,{heartbeat:Date.now()-20*60000});
  await T.anRun();
  assert.ok(reads()>0);assert.equal(fb.get('/caseWebPushWindows/OWNER/tpaxAi'),undefined);
  assert.match(T.bgOff,/^Máy trung gian chưa sẵn sàng: bộ gửi thông báo trên máy trung gian đang tắt..*giữ app mở/);
});

test('máy trung gian không nhận lượt: huỷ lượt, app tự đọc',async()=>{
  const win=load(),T=win.__t,{fb,reads}=setup(win);
  await T.anRun();
  assert.ok(reads()>0);
  assert.deepEqual(Object.keys(fb.get('/caseWebPushWindows/OWNER/tpaxAi')||{}),[],'lượt không ai nhận bị xoá');
  assert.match(T.bgOff,/^Máy trung gian không nhận lượt đọc: bộ gửi .*chưa cập nhật bản mới \(git pull\) hoặc chưa khởi động lại/);
});

test('mở lại app sau khi đã thoát: lượt đã xong thì hiện kết quả ngay, không gọi AI',async()=>{
  const win=load(),T=win.__t,{fb,seenRows,reads}=setup(win);
  const id='1790000000000_0123456789abcdef';
  fb.set('/caseWebPushWindows/OWNER/tpaxAi/'+id,{so:SO,files:{0:{id:'DRIVE_GPLX_000001',name:'GPLX.jpeg'},1:{id:'DRIVE_DK_000001',name:'DK.jpeg'}},state:{st:'done',done:2,total:2,read:2,fail:0,at:Date.now(),items:{0:{st:'ok',txt:'Đã đọc'},1:{st:'ok',txt:'Đã đọc'}}}});
  seenRows.push({drive_file_id:'DRIVE_GPLX_000001',processed:false,result:{type:'license',fields:{gplxSo:'790123456789',gplxHang:'B2'}}},{drive_file_id:'DRIVE_DK_000001',processed:false,result:{type:'cls',kind:'inspection',side:'',fields:{}}});
  T.bgSet(SO,id);
  await T.anRun({so:SO,job:id});
  assert.equal(reads(),0);assert.equal(T.an.st,'done');
  assert.equal(T.an.res.fields.gplx_hang.value,'B2');
  assert.equal(T.bgGet(SO),null);
});

test('mô hình không chạy qua máy trung gian (không phải Antigravity): app tự đọc',async()=>{
  const win=load(),T=win.__t,{reads}=setup(win);
  win.TascoAsk.docJobSpec=async()=>({uid:'OWNER',provider:'gemini',model:'x',prompts:{ocr:'O',cls:'C',dk:'D'}});
  await T.anRun();
  assert.ok(reads()>0);assert.match(T.bgOff,/^Máy trung gian chưa sẵn sàng: mô hình đang chọn không phải Antigravity/);
});

/* b106: app tự đọc trên điện thoại (không qua máy trung gian) vẫn có thông báo đẩy + dòng trong chuông như "Hoàn thành giám định từ xa" */
test('app tự đọc xong: nhờ máy trung gian gửi thông báo đẩy (lượt báo, không kèm phiên đăng nhập)',async()=>{
  const win=load(),T=win.__t,{fb,reads}=setup(win);
  win.TascoAsk.docJobSpec=async()=>({uid:'OWNER',provider:'gemini',model:'x',prompts:{ocr:'O',cls:'C',dk:'D'}});
  await T.anRun();await sleep(30);
  assert.ok(reads()>0);
  const jobs=Object.entries(fb.get('/caseWebPushWindows/OWNER/tpaxAi')||{});
  assert.equal(jobs.length,1,'đúng một lượt báo');
  const [id,j]=jobs[0];
  assert.match(id,/^[0-9]{13}_[a-f0-9]{16}$/);
  assert.equal(j.model,'tasco-notice');assert.equal(j.so,SO);assert.equal(j.token,undefined,'lượt báo không gửi phiên đăng nhập');
  assert.match(j.prompts.cls,/^read=2;total=2;fail=0;err=0$/);
  assert.deepEqual(Object.values(j.files).map(f=>f.id),['DRIVE_GPLX_000001','DRIVE_DK_000001']);
  assert.equal(T.an.lastNotice.pushed,true);
});

test('app tự đọc khi bộ gửi đang tắt: không giao lượt báo, vẫn báo trong app',async()=>{
  const win=load(),T=win.__t,{fb}=setup(win,{heartbeat:Date.now()-20*60000});
  await T.anRun();await sleep(30);
  assert.equal(fb.get('/caseWebPushWindows/OWNER/tpaxAi'),undefined);
  assert.equal(T.an.lastNotice.how,'banner');assert.notEqual(T.an.lastNotice.pushed,true);
});

/* b107: máy trung gian bản cũ (có nhịp tim nhưng chưa có bộ đọc nền) không bao giờ nhận lượt */
test('mở lại app sau khi thoát mà lượt cũ không ai nhận: huỷ ngay và app tự đọc, không đứng ở Chờ máy trung gian',async()=>{
  const win=load(),T=win.__t,{fb,reads}=setup(win);
  const old=String(Date.now()-5*60000).padStart(13,'0')+'_0123456789abcdef';
  fb.set('/caseWebPushWindows/OWNER/tpaxAi/'+old,{so:SO,model:'m',files:{0:{id:'DRIVE_GPLX_000001',name:'GPLX.jpeg'},1:{id:'DRIVE_DK_000001',name:'DK.jpeg'}}});
  T.bgSet(SO,old);
  const t0=Date.now();
  await T.anRun({so:SO,job:old});
  assert.ok(Date.now()-t0<1500,'không chờ thêm khi lượt đã quá hạn nhận');
  assert.ok(reads()>0,'app tự đọc');
  assert.equal(T.an.st,'done');
  assert.equal(fb.get('/caseWebPushWindows/OWNER/tpaxAi/'+old),undefined,'lượt không ai nhận bị xoá');
  assert.equal(T.bgGet(SO),null);
  assert.match(T.bgOff,/không nhận lượt đọc/);
});

test('lần trước máy trung gian không nhận: lần sau app tự đọc luôn, không giao lượt nữa',async()=>{
  const win=load(),T=win.__t,{fb,reads}=setup(win);
  await T.anRun();   // lượt đầu không ai nhận
  const n=Object.keys(fb.get('/caseWebPushWindows/OWNER/tpaxAi')||{}).length;
  T.an.st='idle';await T.anRun({fresh:true});
  assert.ok(reads()>0);
  const jobs=Object.values(fb.get('/caseWebPushWindows/OWNER/tpaxAi')||{}).filter(j=>j.model!=='tasco-notice');
  assert.equal(jobs.length,0,'không giao lượt đọc mới cho máy trung gian đang không nhận');
  assert.match(T.bgOff,/không nhận lượt đọc/);
  void n;
});

test('máy trung gian ghi dấu đã nhận: app chờ tiếp, báo có thể thoát app',async()=>{
  const win=load(),T=win.__t,{fb,seenRows,reads}=setup(win);
  let stop=false;
  (async()=>{ // máy trung gian bản mới nhưng đọc chậm: nhận ngay, 300 ms sau mới xong
    while(!stop){const jobs=fb.get('/caseWebPushWindows/OWNER/tpaxAi')||{};
      for(const [id,j] of Object.entries(jobs))if(!j.state){fb.set('/caseWebPushWindows/OWNER/tpaxAi/'+id+'/state',{st:'run',done:0,total:2,read:0,fail:0,at:Date.now(),msg:'đã nhận'});
        setTimeout(()=>{seenRows.push({drive_file_id:'DRIVE_GPLX_000001',processed:false,result:{type:'license',fields:{gplxSo:'790123456789'}}},{drive_file_id:'DRIVE_DK_000001',processed:false,result:{type:'other',fields:{}}});
          fb.set('/caseWebPushWindows/OWNER/tpaxAi/'+id+'/state',{st:'done',done:2,total:2,read:2,fail:0,at:Date.now(),items:{0:{st:'ok',txt:'Đã đọc'},1:{st:'ok',txt:'Đã đọc'}}});},300);}
      await sleep(5);}
  })();
  await T.anRun();stop=true;
  assert.equal(reads(),0,'đã nhận thì không tự đọc dù quá hạn nhận lượt');
  assert.equal(T.an.st,'done');assert.equal(T.an.sum.bg,true);
});
