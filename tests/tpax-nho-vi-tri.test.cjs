'use strict';
/* b298: app bị iOS đóng khi chạy nền thì mở lại đúng màn Hồ sơ TPAX, hồ sơ và tab đang xem */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8').replace(/\r/g,'');
const part=src.slice(src.indexOf("  const POS_KEY="),src.indexOf('  function noticeReady('));
function make(saved){
  const store={tasco_last_view:JSON.stringify({view:'home',email:'A@x.vn',at:Date.now()})};if(saved)store.tasco_tpax_pos=JSON.stringify(saved);
  const log=[],body={scrollTop:0};
  const env={localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},ov:{hidden:true,scrollTop:0},rows:[{so_hs:'S1'}],document:{addEventListener(){},removeEventListener(){}}};
  const code=`let openSo='',dvTab='tai_nan',q='',gdv='',sts=new Set(),pendingOnly=false;let gdvInit=false;const dgS={},dgGet=s=>dgS[s]||(dgS[s]={view:'giay'});
    const dEl=()=>openSo?{querySelector:()=>body}:null,open=()=>{ov.hidden=false;log.push('open');},openDetail=s=>{openSo=s;log.push('detail:'+s);},setTab=k=>{dvTab=k;log.push('tab:'+k);};
    ${part}
    return {posSave,posGo,read:posRead,boot:()=>resume,done:()=>{resume=null;},state:()=>({openSo,dvTab,q,sts:[...sts],view:dgS[openSo]?.view})};`;
  const api=new Function('localStorage','ov','rows','document','log','body',code)(env.localStorage,env.ov,env.rows,env.document,log,body);
  return {...api,store,log,env,body};
}
test('b298: lưu hồ sơ, tab, bộ lọc và vị trí cuộn; mở lại đúng chỗ',()=>{
  const a=make({at:Date.now(),email:'a@x.vn',so:'S1',tab:'duyet',dg:'gia',y:240,list:80,q:'47a',gdv:'',sts:['Chờ'],pending:false});
  const p=a.boot();assert.equal(p.so,'S1');a.done();a.posGo(p);
  assert.deepEqual(a.log,['open','detail:S1','tab:duyet']);assert.equal(a.body.scrollTop,240);
  assert.deepEqual(a.state(),{openSo:'S1',dvTab:'duyet',q:'47a',sts:['Chờ'],view:'gia'});
  a.body.scrollTop=300;a.posSave();const s=JSON.parse(a.store.tasco_tpax_pos);
  assert.equal(s.so,'S1');assert.equal(s.tab,'duyet');assert.equal(s.y,300);assert.equal(s.email,'a@x.vn');
});
test('b298: quá 12 giờ thì không khôi phục; đang chờ khôi phục thì không ghi đè',()=>{
  assert.equal(make({at:Date.now()-13*3600000,so:'S1'}).boot(),null);
  const a=make({at:Date.now(),so:'S1',email:'a@x.vn'}),before=a.store.tasco_tpax_pos;a.env.ov.hidden=false;a.posSave();assert.equal(a.store.tasco_tpax_pos,before);
});
test('b298: người dùng đóng màn Hồ sơ TPAX thì xóa; thông báo được ưu tiên hơn khôi phục',()=>{
  assert.ok(src.includes('localStorage.removeItem(POS_KEY)'));assert.ok(src.includes('function noticeOpen(so,tab){noticeSeq++;resume=null;'));
});
