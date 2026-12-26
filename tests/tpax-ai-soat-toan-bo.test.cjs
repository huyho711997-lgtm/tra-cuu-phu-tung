'use strict';
/* b297: soát toàn bộ giấy tờ chạy song song, tự giảm luồng khi máy trung gian bận, đọc lại ảnh lỗi */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8').replace(/\r/g,'');
const part=src.slice(src.indexOf('  const allS=new Map();'),src.indexOf('  /* Nút và bảng kết quả soát toàn bộ'));
function make({read,hs=false}={}){
  const REQ=[{k:'gplx',re:/g/},{k:'dk',re:/d/},{k:'dkx',re:/x/}];
  const list=[];for(const k of ['gplx','dk','dkx'])for(let i=0;i<4;i++)list.push({bt:k+i,k,thumb:'t'});
  const st={running:0,max:0,calls:0,saved:null},chkS=new Map(),dg={};
  const root={TascoAsk:{readDocument:async(f,o)=>{st.running++;st.calls++;st.max=Math.max(st.max,st.running);await new Promise(r=>setTimeout(r,5));try{return await (read?read(f,o,st):{type:'x',fields:o.check?{'Biển số':'47A1'}:{a:1}});}finally{st.running--;}}}};
  const env={REQ,ph:{list},chkAble:()=>true,chkS,openSo:'S',chkRow:null,document:{getElementById:()=>null},Event:class{},dgPaint:()=>{},pdfItems:()=>[],PDF_K:['tb','bb','gcn'],sysPdfStatus:()=>({}),pdfLoad:null,
    isDocPh:()=>true,reqOf:x=>({k:x.k}),phDocInfo:()=>({title:'T',rows:[{l:'Biển số',v:'47A1'}]}),chkParts:r=>[[r.l,r.v]],CHK_MAX:8,AN_PAR:5,anLimit:f=>f(),AN_T:{},AN_FATAL:/đăng nhập AI/,AN_BUSY:/trả lỗi 429/,anMsg:e=>e.message,anShrink:async b=>b,
    cloudOf:()=>({view:'u'}),phFullFor:null,fetch:async()=>({ok:true,blob:async()=>({type:'image/jpeg'})}),File:class{},root,tpToast:()=>{},hsOn:()=>hs,
    hsState:()=>({ds:{rows:[{k:'gplx',photos:[{x:list[0]},{x:list[1]}]}]}}),HS:()=>({AI_KEYS:['gplx']}),dgGet:()=>dg,client:{from:()=>({upsert:async v=>{st.saved=v;return {};}})}};
  const api=new Function(...Object.keys(env),part+';return {chkAll,chkRun,allS};')(...Object.values(env));
  return {...api,st,chkS,dg};
}
test('b297: đọc mọi loại giấy tờ trong một lượt, đúng 5 luồng cùng lúc',async()=>{
  const a=make();await a.chkAll('S');
  assert.equal(a.st.calls,12);assert.equal(a.st.max,5);
  for(const k of ['gplx','dk','dkx']){const s=a.chkS.get('S|'+k);assert.equal(s.busy,false);assert.equal(s.done,4);assert.equal(s.reads.length,4);}
  assert.equal(a.allS.get('S').done,12);assert.equal(a.allS.get('S').busy,false);
});
test('b297: máy trung gian bận thì giảm luồng và đọc lại đúng một lần',async()=>{
  let n=0;const a=make({read:()=>{if(++n===1)throw Error('mô hình trả lỗi 429');return {fields:{'Biển số':'47A1'}};}});
  await a.chkAll('S');
  assert.equal(a.st.calls,13);assert.equal(a.allS.get('S').lim,2);assert.equal([...a.chkS.values()].reduce((t,s)=>t+s.fail,0),0);
});
test('b297: lỗi đăng nhập AI thì dừng cả lượt, không treo',async()=>{
  const a=make({read:()=>{throw Error('Hãy đăng nhập AI nghiệp vụ');}});await a.chkAll('S');
  assert.ok(a.st.calls<=5);assert.match(a.allS.get('S').msg,/đăng nhập AI/);assert.ok([...a.chkS.values()].every(s=>!s.busy));
});
test('b297: hồ sơ bồi thường chờ duyệt thì lưu luôn kết quả đối chiếu TPAX',async()=>{
  const a=make({hs:true});await a.chkAll('S');
  assert.equal(a.st.calls,14);assert.equal(a.st.saved.k,'hsai:S');assert.equal(a.st.saved.v.by.gplx.length,2);
});
