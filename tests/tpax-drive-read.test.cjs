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
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={an,anRun,AN_PAR,set(o){openSo=o.so;rows=o.rows;client=o.client;}};\n  root.TascoTpaxClaims={');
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
