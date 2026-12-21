'use strict';
/* b98: AI đọc hồ sơ TPAX chạy tiếp khi rời hồ sơ và báo khi xong (thẻ báo trong app / thông báo hệ thống khi app ở nền). */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),vm=require('vm'),path=require('path');

function load(opt={}){
  let src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  src=src.replace("const AN_T={dl:40000,read:90000,cls:60000};","const AN_T={dl:300,read:400,cls:300};").replace('setTimeout(r,1500)','setTimeout(r,20)');
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={an,anRun,anSummary,set(o){openSo=o.so;rows=o.rows;client=o.client;if(o.tab)dvTab=o.tab;if(o.ov)ov=o.ov;},get open(){return openSo;}};\n  root.TascoTpaxClaims={');
  const noop=()=>{};
  const shown=[];
  const document={querySelector:()=>null,querySelectorAll:()=>[],addEventListener:noop,documentElement:{classList:{add:noop,remove:noop,contains:()=>false}},hidden:!!opt.hidden};
  const reg={showNotification:async(t,o)=>{shown.push({t,o});}};
  const win={document,location:{href:'https://x.test/tra-cuu-phu-tung/mobile'},history:{replaceState:noop,state:null},
    navigator:{serviceWorker:{getRegistration:async()=>reg,addEventListener:noop}},Notification:{permission:opt.perm||'granted'},
    MutationObserver:class{observe(){}},addEventListener:noop,
    setTimeout,clearTimeout,setInterval:(f,ms)=>{const t=setInterval(f,ms);t.unref();return t;},clearInterval,URL:Object.assign(class extends URL{},{createObjectURL:()=>'blob:x'}),File,Blob,AbortController,DOMException,console,
    createImageBitmap:async()=>{throw Error('no bitmap');}};
  win.window=win;vm.createContext(win);vm.runInContext(src,win);win.__shown=shown;return win;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const q=data=>{const o={select:()=>o,eq:()=>o,like:()=>o,order:()=>o,limit:()=>Promise.resolve({data,error:null}),upsert:()=>Promise.resolve({}),delete:()=>o,then:undefined};return o;};
function setup(win,{n=4,failIds=[]}={}){
  const files=Array.from({length:n},(_,i)=>({drive_file_id:'IMG_'+i,name:'IMG_'+i+'.jpeg',mime:'image/jpeg',size:3e6}));
  win.__t.set({so:'TPAX/XCG-01/2026/0006469',rows:[{so_hs:'TPAX/XCG-01/2026/0006469',bien_xe:'47A-415.45'}],client:{from:t=>t==='tpax_claim_files'?q(files):q([])},tab:'bo_sung'});
  win.__t.an.miss=['gplx_so'];
  win.TascoDrive={download:async()=>{await sleep(5);return new Blob(['x'],{type:'image/jpeg'});}};
  win.TascoAsk={readDocument:async(file,o)=>{await sleep(15);if(failIds.some(id=>file.name.startsWith(id)))throw Error('Chưa đọc được giấy tờ');if(o.classify)return {type:'cls',kind:'other',side:'',fields:{}};return {type:'other',fields:{}};}};
}

test('rời hồ sơ giữa chừng: lượt đọc vẫn chạy xong và hiện thẻ báo trong app',async()=>{
  const win=load(),T=win.__t;setup(win,{n:6,failIds:['IMG_2']});
  const run=T.anRun();
  await sleep(10);T.set({so:'',rows:[{so_hs:'TPAX/XCG-01/2026/0006469',bien_xe:'47A-415.45'}],client:{from:()=>q([])}});   // đóng hồ sơ
  await run;
  assert.equal(T.an.st,'done','đóng hồ sơ không làm dừng lượt đọc');
  assert.equal(T.an.items.filter(x=>x.st==='ok'||x.st==='err').length,6);
  assert.equal(T.an.lastNotice.how,'banner');
  assert.match(T.an.lastNotice.m.body,/^47A-415\.45 · Đọc được 5\/6 ảnh, 1 ảnh lỗi\./);
  assert.equal(T.an.lastNotice.m.title,'AI đọc xong, còn 1 ảnh lỗi');
  assert.equal(win.__shown.length,0,'app đang mở thì không bắn thông báo hệ thống');
});

test('đang xem đúng hồ sơ ở tab Bổ sung: không báo thêm',async()=>{
  const win=load(),T=win.__t;setup(win);
  win.document.querySelector=s=>s==='.tp-detail'?{querySelector:()=>null,querySelectorAll:()=>[]}:null;
  T.set({so:'TPAX/XCG-01/2026/0006469',rows:[{so_hs:'TPAX/XCG-01/2026/0006469',bien_xe:'47A-415.45'}],client:{from:t=>t==='tpax_claim_files'?q([{drive_file_id:'A',name:'A.jpg',mime:'image/jpeg',size:1}]):q([])},tab:'bo_sung',ov:{hidden:false}});
  await T.anRun();
  assert.equal(T.an.st,'done');
  assert.equal(T.an.lastNotice.how,'none');
  assert.equal(win.__shown.length,0);
});

test('app ở nền: bắn thông báo hệ thống, bấm vào mở đúng hồ sơ',async()=>{
  const win=load({hidden:true}),T=win.__t;setup(win,{n:3});
  await T.anRun();await sleep(5);
  assert.equal(T.an.lastNotice.how,'system');
  assert.equal(win.__shown.length,1);
  const {t,o}=win.__shown[0];
  assert.equal(t,'AI đã đọc xong hồ sơ TPAX');
  assert.equal(o.tag,'tasco-tpax-ai-TPAX/XCG-01/2026/0006469');
  assert.deepEqual({...o.data},{tascoTpaxAi:true,so:'TPAX/XCG-01/2026/0006469'});
  assert.match(o.body,/Đọc được 3\/3 ảnh\. Chưa thấy mục nào khớp phần còn thiếu\./);
});

test('chưa cho phép thông báo: không lỗi, vẫn giữ để báo khi quay lại app',async()=>{
  const win=load({hidden:true,perm:'denied'}),T=win.__t;setup(win,{n:2});
  await T.anRun();await sleep(5);
  assert.equal(win.__shown.length,0);
  assert.equal(T.an.lastNotice.how,'system');
});

test('đang đọc hồ sơ A thì hồ sơ B không chạy chồng',async()=>{
  const win=load(),T=win.__t;setup(win,{n:4});
  const run=T.anRun();await sleep(5);
  T.set({so:'B/1',rows:[{so_hs:'TPAX/XCG-01/2026/0006469',bien_xe:'47A-415.45'},{so_hs:'B/1',bien_xe:'47B'}],client:{from:()=>q([])}});
  let toast='';win.toast=t=>{toast=t;};
  await T.anRun();
  assert.match(toast,/AI đang đọc hồ sơ 47A-415\.45/);
  await run;assert.equal(T.an.so,'TPAX/XCG-01/2026/0006469');assert.equal(T.an.st,'done');
});

test('tóm tắt: lỗi, không có ảnh mới, có thông tin chờ duyệt',()=>{
  const T=load().__t,base={so:'S/1',plate:'47A-1',total:0,read:0,fail:0,skip:0,fields:0,docs:0,err:''};
  assert.equal(T.anSummary({...base,err:'Chưa đăng nhập AI'}).tone,'err');
  assert.match(T.anSummary({...base,skip:8}).body,/Không có ảnh mới, 8 ảnh đã xử lý trước đó\./);
  assert.match(T.anSummary({...base,plate:'S/1'}).body,/^Hồ sơ S\/1 · Chưa có ảnh giấy tờ nào trên Drive\./);
  assert.match(T.anSummary({...base,total:5,read:5,fields:2,docs:3}).body,/Đọc được 5\/5 ảnh\. 2 thông tin và 3 ảnh giấy tờ chờ bạn duyệt\./);
});

test('service worker: bấm thông báo mở đúng hồ sơ, chặn số hồ sơ lạ',async()=>{
  for(const hasWindow of [true,false]){
    const ev={},calls=[];
    const sw={TascoCaseNotice:{},registration:{scope:'https://example.test/tra-cuu-phu-tung/'},
      clients:{matchAll:async()=>hasWindow?[{url:'https://example.test/tra-cuu-phu-tung/mobile',focus:async()=>{},postMessage:m=>calls.push(m)}]:[],openWindow:async u=>calls.push(u)},
      addEventListener:(name,fn)=>ev[name]=fn};
    vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8'),{self:sw,URL,importScripts(){}});
    let p,closed=0;
    ev.notificationclick({notification:{close(){closed++;},data:{tascoTpaxAi:true,so:'TPAX/XCG-01/2026/0006469'}},waitUntil:x=>p=x});await p;
    if(hasWindow)assert.deepEqual({...calls[0]},{type:'TASCO_OPEN_TPAX_AI',so:'TPAX/XCG-01/2026/0006469'});
    else assert.equal(calls[0],'https://example.test/tra-cuu-phu-tung/mobile?tpax-ai=TPAX%2FXCG-01%2F2026%2F0006469');
    p=null;ev.notificationclick({notification:{close(){closed++;},data:{tascoTpaxAi:true,so:'https://evil.test/x?y'}},waitUntil:x=>p=x});
    assert.equal(p,null,'số hồ sơ không hợp lệ thì không mở gì');assert.equal(calls.length,1);assert.equal(closed,2);
  }
});
