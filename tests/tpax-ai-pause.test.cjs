'use strict';
/* b104: thoát app giữa lúc AI đọc (iPhone tạm dừng app): ảnh đang đọc không bị báo lỗi, mở lại app thì đọc tiếp. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),vm=require('vm'),path=require('path');

function load(){
  let src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  src=src.replace("const AN_T={dl:40000,read:90000,cls:60000};","const AN_T={dl:300,read:400,cls:300};").replace('setTimeout(r,1500)','setTimeout(r,20)').replace('setTimeout(r,800)','setTimeout(r,10)');
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={an,anRun,anBgResume,set(o){openSo=o.so;rows=o.rows;client=o.client;}};\n  root.TascoTpaxClaims={');
  const noop=()=>{},store=new Map(),ls={};
  const document={querySelector:()=>null,querySelectorAll:()=>[],hidden:false,documentElement:{classList:{add:noop,remove:noop,contains:()=>false}},
    addEventListener:(t,f)=>{(ls[t]||(ls[t]=new Set())).add(f);},removeEventListener:(t,f)=>{ls[t]?.delete(f);}};
  const fire=t=>[...(ls[t]||[])].forEach(f=>f());
  const win={document,location:{href:'https://x.test/mobile'},history:{replaceState:noop,state:null},navigator:{},MutationObserver:class{observe(){}},addEventListener:noop,
    setTimeout,clearTimeout,setInterval:(f,ms)=>{const t=setInterval(f,ms);t.unref();return t;},clearInterval,URL:Object.assign(class extends URL{},{createObjectURL:()=>'blob:x'}),File,Blob,AbortController,AbortSignal,DOMException,console,crypto:globalThis.crypto,
    localStorage:{getItem:k=>store.has(k)?store.get(k):null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},
    createImageBitmap:async()=>{throw Error('no bitmap');}};
  win.window=win;vm.createContext(win);vm.runInContext(src,win);
  win.__hide=h=>{document.hidden=h;fire('visibilitychange');};win.__store=store;return win;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function client(files,seenRows=[]){
  const chain=table=>{const o={};o.select=()=>o;o.eq=()=>o;o.like=()=>o;o.order=()=>o;o.in=()=>o;o.upsert=row=>{if(table==='tpax_ai_seen'&&row.result)seenRows.push({drive_file_id:row.drive_file_id,result:row.result,processed:false});return Promise.resolve({});};o.delete=()=>o;
    o.limit=()=>Promise.resolve({data:table==='tpax_claim_files'?files:table==='tpax_ai_seen'?seenRows.slice():table==='tpax_jobs'?[{created_at:new Date().toISOString()}]:[],error:null});
    o.insert=()=>{const r={select:()=>r,single:()=>Promise.resolve({data:{id:'j'},error:null})};return r;};o.maybeSingle=()=>Promise.resolve({data:{status:'done'}});return o;};
  const all=['Bằng lái xe','Đăng kiểm xe','Đăng ký xe','Số khung','Tem đăng kiểm','Báo giá','Giấy chứng nhận bảo hiểm','Thông báo tai nạn','Biên bản giám định'];
  return {from:chain,rpc:()=>Promise.resolve({data:all.map(n=>({loai:'TL',nhom_anh:n,ten_file:n})),error:null}),auth:{getSession:async()=>({data:{}})}};
}
const SO='TPAX/XCG-01/2026/0008865';
const files=['IMG_7395','IMG_7396','IMG_7397','IMG_7398'].map(n=>({drive_file_id:n+'_drive',name:n+'.jpeg',mime:'image/jpeg',size:1e5}));

test('thoát app giữa lúc đọc: không báo lỗi ảnh nào, mở lại app thì đọc tiếp cho xong',async()=>{
  const win=load(),T=win.__t,seenRows=[];
  T.set({so:SO,rows:[{so_hs:SO,bien_xe:'47A41545'}],client:client(files,seenRows)});
  T.an.miss=['gplx_so','dangkiem_so','chu_xe_x'];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  const calls={};let hidOnce=false;
  win.TascoAsk={readDocument:async(file,o)=>{
    const n=file.name.replace('.jpg','');calls[n]=(calls[n]||0)+1;
    if(!hidOnce&&n==='IMG_7396'){hidOnce=true;win.__hide(true);}        // người dùng thoát app lúc đang đọc ảnh thứ 2
    if(win.document.hidden){await sleep(30);throw Error('Chưa đọc được giấy tờ (mô hình phản hồi quá lâu)');}  // iPhone dừng app: lệnh hỏng
    await sleep(5);
    if(o.classify)return {type:'cls',kind:'other',side:'',fields:{}};
    return n==='IMG_7395'?{type:'license',fields:{gplxSo:'790123456789'}}:{type:'other',fields:{}};
  }};
  const run=T.anRun();
  await sleep(150);
  assert.equal(T.an.st,'running','đang ở nền: lượt đọc chờ, không kết thúc bằng lỗi');
  assert.equal(T.an.items.some(x=>x.st==='err'),false,'không ảnh nào bị báo đỏ khi app ở nền');
  assert.ok(T.an.items.some(x=>/mở lại app sẽ đọc tiếp/.test(x.txt)));
  assert.ok(win.__store.get('tasco_tpax_ai_local').includes(SO),'đánh dấu lượt đang đọc dở để mở lại app đọc tiếp');
  win.__hide(false);                                                       // mở lại app
  await run;
  assert.equal(T.an.st,'done');
  assert.equal(T.an.items.filter(x=>x.st==='err').length,0);
  assert.equal(T.an.failN,0);
  assert.ok(calls.IMG_7396>=2,'ảnh bị dừng được đọc lại sau khi mở app');
  assert.equal(win.__store.get('tasco_tpax_ai_local'),'{}','xong thì bỏ dấu đọc dở');
});

test('iPhone tắt hẳn app giữa chừng: mở lại hồ sơ thì tự đọc tiếp, ảnh đã đọc không gọi AI lại',async()=>{
  const win=load(),T=win.__t,seenRows=[{drive_file_id:'IMG_7395_drive',processed:false,result:{type:'license',fields:{gplxSo:'790123456789'}}}];
  win.__store.set('tasco_tpax_ai_local',JSON.stringify({[SO]:Date.now()-60000}));
  T.set({so:SO,rows:[{so_hs:SO,bien_xe:'47A41545'}],client:client(files,seenRows)});
  T.an.miss=['gplx_so','dangkiem_so'];
  win.TascoDrive={download:async()=>new Blob(['x'],{type:'image/jpeg'})};
  const calls=[];
  win.TascoAsk={readDocument:async(file,o)=>{calls.push(file.name);await sleep(2);return o.classify?{type:'cls',kind:'other',side:'',fields:{}}:{type:'other',fields:{}};}};
  T.anBgResume(SO);
  await sleep(20);
  for(let i=0;i<100&&T.an.st==='running';i++)await sleep(10);
  assert.equal(T.an.st,'done');
  assert.equal(calls.some(n=>n.startsWith('IMG_7395')),false,'ảnh đã đọc trước khi app bị tắt lấy từ kết quả đã lưu');
  assert.ok(calls.length>0);
  T.anBgResume(SO);await sleep(10);assert.equal(T.an.st,'done','mỗi lần mở app chỉ tự đọc tiếp một lần');
});
