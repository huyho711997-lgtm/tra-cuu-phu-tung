'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const ROOT=path.join(__dirname,'..'),src=fs.readFileSync(path.join(ROOT,'tasco-tpax-claims.js'),'utf8'),html=fs.readFileSync(path.join(ROOT,'mobile.html'),'utf8');
const code=src.slice(src.indexOf('  const UP_PAR='),src.indexOf('  const upPlate='))+src.slice(src.indexOf('  const upRedo='),src.indexOf('  /* vài trăm tệp × 10 luồng'));
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const files=(n,p='a')=>Array.from({length:n},(_,i)=>new File(['x'.repeat(50)],p+i+'.jpg',{type:'image/jpeg'}));
function app({upload,status}={}){
  const T={rows:[],painted:[],auth:null,run:0,max:0,closed:0};
  const up=upload||(async(b,o)=>{T.run++;T.max=Math.max(T.max,T.run);o.onProgress(1,50);await wait(6);T.run--;if(o.signal.aborted)throw {code:'ABORTED'};return {id:o.name,name:o.name,size:50};});
  const client={auth:{getUser:async()=>({data:{user:{email:'a@b.c'}}}),onAuthStateChange:f=>{T.auth=f;return {data:{}};}},from:()=>({insert:async r=>{T.rows.push(r);return {error:null};}})};
  const root={TascoDrive:{status:status||(async()=>({connected:true})),upload:up}},doc={hidden:false,addEventListener(){}};
  const api=new Function('root','client','document','navigator','localStorage','T',"let openSo='A';const paintFiles=s=>T.painted.push(s),upPaint=()=>{},upSoon=()=>{},udPeek=()=>{};"+code+'\nupView={shut(){T.closed++;}};return {upAdd,upStop,upAgain,upSweep,upActive,upJobs,upRedo,upCnt,UP_PAR,go:s=>{openSo=s;}};')(root,client,doc,{},{getItem:()=>null},T);
  const idle=async()=>{for(let i=0;i<500&&api.upActive();i++)await wait(5);await wait(5);};
  return {...api,T,idle};
}
test('nhiều lượt chạy lần lượt, không vượt số luồng, đổi hồ sơ giữa chừng vẫn ghi đúng hồ sơ',async()=>{
  const a=app();a.upAdd('A','ton_that',files(25),false);a.upAdd('B','ho_so',files(8,'b'),false);a.go('B');assert.ok(a.upActive());
  await a.idle();
  assert.equal(a.T.rows.filter(r=>r.so_hs==='A'&&r.category==='ton_that').length,25);assert.equal(a.T.rows.filter(r=>r.so_hs==='B'&&r.category==='ho_so').length,8);
  assert.ok(a.T.max<=a.UP_PAR);assert.deepEqual(a.T.painted,['B'],'chỉ làm mới danh sách của hồ sơ đang mở');
  assert.ok(a.upJobs.every(j=>j.items.every(x=>x.f===null)),'tải xong thì nhả tệp gốc');a.upSweep();assert.equal(a.upJobs.length,0);
});
test('lượt có lỗi được giữ lại và chỉ tải tiếp tệp lỗi',async()=>{
  let bad=true,n=0;const a=app({upload:async(b,o)=>{n++;o.onProgress(1,50);if(o.name==='a1.jpg'&&bad)throw Error('mạng');return {id:o.name,name:o.name,size:50};}});
  const j=a.upAdd('A','ho_so',files(4),false);await a.idle();assert.equal(a.upCnt(j,'err'),1);a.upSweep();assert.equal(a.upJobs.length,1);
  bad=false;a.upAgain(j);await a.idle();assert.equal(n,5);assert.equal(a.T.rows.length,4);a.upSweep();assert.equal(a.upJobs.length,0);
});
test('hủy lượt đang chờ không ảnh hưởng lượt đang chạy; chưa nối Drive thì báo lý do trên từng tệp',async()=>{
  const a=app();a.upAdd('A','ho_so',files(12),false);const k=a.upAdd('A','ho_so',files(3,'k'),false);a.upStop(k);await a.idle();
  assert.equal(a.T.rows.length,12);assert.equal(a.upRedo(k).length,3);
  const b=app({status:async()=>({connected:false})}),j=b.upAdd('A','ho_so',files(2),false);await b.idle();
  assert.ok(j.items.every(x=>x.st==='err'&&/chưa kết nối Google Drive/.test(x.msg)));
});
test('đăng xuất hoặc đổi tài khoản thì dừng và bỏ hết; làm mới phiên cùng tài khoản thì không',async()=>{
  for(const [ev,s,stop] of [['SIGNED_OUT',null,true],['SIGNED_IN',{user:{id:'u2'}},true],['TOKEN_REFRESHED',{user:{id:'u1'}},false]]){
    const a=app();a.upAdd('A','ho_so',files(40),false);a.T.auth('INITIAL_SESSION',{user:{id:'u1'}});await wait(12);a.T.auth(ev,s);
    if(stop){assert.equal(a.upJobs.length,0);assert.equal(a.T.closed,1);await wait(40);assert.ok(a.T.rows.length<40);}
    else{await a.idle();assert.equal(a.T.rows.length,40);}
  }
});
test('đóng bảng không hủy tải; nút cập nhật app hỏi trước khi ngắt',()=>{
  const shut=/const shut=\(\)=>\{.*\};/.exec(src.slice(src.indexOf('function upSheet(')))[0];
  assert.doesNotMatch(shut,/abort|upStop/);
  const upd=html.slice(html.indexOf('async function tascoUpdateApp'),html.indexOf('window.TascoVersion'));
  assert.ok(upd.indexOf('TascoDriveQueue')>0&&upd.indexOf('TascoDriveQueue')<upd.indexOf("dataset.busy = '1'"));
});
