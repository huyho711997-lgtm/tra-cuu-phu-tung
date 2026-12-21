'use strict';
/* b129: mở hồ sơ TPAX là máy trung gian tự kéo ảnh về làm nét cho mọi ảnh (lệnh photos_full mode medium theo lô),
   ưu tiên tab đang xem, ảnh nét thay vào chỗ ảnh thu nhỏ; lỗi thì dừng, không gửi lệnh liên tục; rời hồ sơ thì dừng. */
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('fs'),vm=require('vm'),path=require('path');

function load(){
  let src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
  src=src.replace('await new Promise(r=>setTimeout(r,every));','await new Promise(r=>setTimeout(r,2));');
  src=src.replace('  root.TascoTpaxClaims={','  root.__t={phLoad,shRun,get ph(){return ph;},get sh(){return sh;},set(o){openSo=o.so;client=o.client;if(o.tab)dvTab=o.tab;},close(){openSo=\'\';}};\n  root.TascoTpaxClaims={');
  const noop=()=>{};
  const document={querySelector:()=>null,querySelectorAll:()=>[],addEventListener:noop,hidden:false,documentElement:{classList:{add:noop,remove:noop,contains:()=>false}}};
  const win={document,location:{href:'https://x.test/mobile'},history:{replaceState:noop,state:null},navigator:{},MutationObserver:class{observe(){}},addEventListener:noop,
    setTimeout,clearTimeout,setInterval:(f,ms)=>{const t=setInterval(f,ms);t.unref();return t;},clearInterval,URL,File,Blob,AbortController,DOMException,console,
    localStorage:{getItem:()=>null,setItem:noop,removeItem:noop},createImageBitmap:async()=>{throw Error('no bitmap');}};
  win.window=win;vm.createContext(win);vm.runInContext(src,win);return win;
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const SO='TPAX/XCG-01/2026/0008865';
const LOW='a'.repeat(5000),SHARP='b'.repeat(30000),SMALL_SHARP='c'.repeat(12000);

/* Máy chủ giả: tpax_photos (thumb), tpax_jobs (lệnh); "máy trung gian" xử lý lệnh medium bằng cách thay thumb. */
function server(photos,{fail='',onJob}={}){
  const thumbs=new Map(photos.map(p=>[p.bt,LOW])),jobs=[];
  const sharpOf=bt=>photos.find(p=>p.bt===bt).small?SMALL_SHARP:SHARP;
  const meta=()=>photos.map((p,i)=>({loai:p.loai,pos:i,bt:p.bt,so_id_dt:'1',nhom_anh:p.n||'',ten_file:'',tl:thumbs.get(p.bt).length}));
  const from=t=>{
    const st={t,f:{}};const o={};
    o.select=()=>o;o.eq=(k,v)=>{st.f[k]=v;return o;};o.order=()=>o;
    o.in=(k,v)=>Promise.resolve({data:v.map(bt=>({bt,thumb:thumbs.get(bt)})),error:null});
    o.limit=()=>Promise.resolve({data:t==='tpax_jobs'?[{created_at:new Date().toISOString()}]:[],error:null});
    o.insert=row=>{const id='j'+jobs.length;jobs.push({id,...row,status:'pending'});onJob&&onJob(row);
      const j=jobs[jobs.length-1];
      setTimeout(()=>{if(fail){j.status='error';j.result=fail;return;}
        if(row.kind==='photos_full'&&row.changes.mode==='medium')row.changes.items.forEach(i=>thumbs.set(i.bt,sharpOf(i.bt)));
        j.status='done';j.result='Đã làm nét '+row.changes.items.length+' ảnh.';},3);
      const r={select:()=>r,single:()=>Promise.resolve({data:{id},error:null})};return r;};
    o.maybeSingle=()=>{const j=jobs.find(x=>x.id===st.f.id);return Promise.resolve({data:j?{status:j.status,result:j.result}:null});};
    return o;};
  const rpc=(n)=>Promise.resolve(n==='tpax_photos_meta'?{data:meta(),error:null}:{data:null,error:null});
  return {client:{from,rpc},jobs,thumbs};
}
const mk=(n,loai,extra={})=>Array.from({length:n},(_,i)=>({bt:(loai==='TT'?100:loai==='TL'?200:300)+i,loai,...extra}));
const until=async(f,ms=3000)=>{const t=Date.now();while(!f()){if(Date.now()-t>ms)throw Error('quá thời gian chờ');await sleep(5);}};

test('mở hồ sơ: tự làm nét toàn bộ ảnh theo lô 6, ưu tiên giấy tờ ở tab Giấy tờ, ảnh nét thay vào danh sách',async()=>{
  const win=load(),T=win.__t,photos=[...mk(8,'TT'),...mk(5,'TL'),...mk(2,'TC')],sv=server(photos);
  T.set({so:SO,client:sv.client,tab:'ho_so'});
  await T.phLoad(SO);
  await until(()=>!T.sh.on&&T.ph.list.every(x=>x.thumb===SHARP));
  const med=sv.jobs.filter(j=>j.kind==='photos_full'&&j.changes.mode==='medium');
  assert.equal(med.length,3,'15 ảnh -> 3 lô (6+6+3)');
  assert.ok(med.every(j=>j.changes.items.length<=6));
  assert.deepEqual([...med[0].changes.items.slice(0,5)].map(i=>i.bt),[200,201,202,203,204],'tab Giấy tờ: làm nét giấy tờ trước');
  assert.equal(new Set(med.flatMap(j=>j.changes.items.map(i=>i.bt))).size,15,'mỗi ảnh chỉ xin làm nét 1 lần');
  assert.ok(med.every(j=>j.so_hs===SO&&j.changes.items.every(i=>i.so_id_dt==='1')));
  assert.equal(sv.jobs.filter(j=>j.kind==='photos_list').length,0,'danh sách còn mới: không bắt máy trung gian lấy lại');
});

test('tab Tổn thất: làm nét ảnh hạng mục trước',async()=>{
  const win=load(),T=win.__t,sv=server([...mk(3,'TL'),...mk(7,'TT')]);
  T.set({so:SO,client:sv.client,tab:'dg'});
  await T.phLoad(SO);
  await until(()=>!T.sh.on&&T.ph.list.every(x=>x.thumb===SHARP));
  const first=sv.jobs.find(j=>j.changes.mode==='medium');
  assert.ok(first.changes.items.every(i=>i.bt>=100&&i.bt<200),'lô đầu toàn ảnh tổn thất');
});

test('ảnh giấy tờ sau khi làm nét vẫn nhỏ (< ngưỡng) được coi là nét, không xin làm nét lại vô hạn',async()=>{
  const win=load(),T=win.__t,sv=server(mk(4,'TL',{small:true}));
  T.set({so:SO,client:sv.client,tab:'ho_so'});
  await T.phLoad(SO);
  await until(()=>!T.sh.on&&T.ph.list.every(x=>x.thumb===SMALL_SHARP));
  await T.phLoad(SO);await sleep(30);
  assert.equal(sv.jobs.filter(j=>j.changes.mode==='medium').length,1,'chỉ 1 lệnh cho 4 ảnh, mở lại không gửi thêm');
});

test('máy trung gian báo lỗi (phiên TPAX hết hạn): dừng ngay, giữ lý do, không gửi lệnh liên tục',async()=>{
  const win=load(),T=win.__t,sv=server(mk(14,'TT'),{fail:'TPAX từ chối yêu cầu (mã 428)'});
  T.set({so:SO,client:sv.client,tab:'dg'});
  await T.phLoad(SO);
  await until(()=>!T.sh.on&&!!T.sh.err);
  assert.match(T.sh.err,/428/);
  await T.phLoad(SO);await sleep(30);
  assert.equal(sv.jobs.filter(j=>j.changes.mode==='medium').length,1,'lỗi thì không tự thử lại');
});

test('rời hồ sơ giữa chừng: dừng, không gửi thêm lô nào',async()=>{
  let n=0;const win=load(),T=win.__t,sv=server(mk(30,'TT'),{onJob:()=>{if(++n===1)T.close();}});
  T.set({so:SO,client:sv.client,tab:'dg'});
  await T.phLoad(SO);
  await until(()=>!T.sh.on);await sleep(30);
  assert.equal(sv.jobs.filter(j=>j.changes.mode==='medium').length,1);
});
