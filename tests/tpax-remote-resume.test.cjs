'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync('tasco-tpax-claims.js','utf8');
const part=src.slice(src.indexOf('  async function rpAgain('),src.indexOf('  /* b111: mốc'));
const item={ix:0,name:'Mẫu kiểm thử',code:'T-1',so_id_doi_tuong:'OBJ',lh_nv:'VCX',photos:['p'],exists:false};
const row={id:'old-job',kind:'tt_photo',status:'pending',changes:{ten_goc:item.name,hang_muc:item.code,so_id_doi_tuong:'OBJ'}};
function fixture({inflight=[[],[]],receipts,queueError=false,watch='timeout'}={}){
  let time=0,staged=0,queued=0,notices=0,queries=0,prepared=0,gets=0,records=[];
  const m={src:{id:'synthetic',kase:{},photo:async()=>{staged++;return 'test-blob'}},so:'TEST-SO',target:{so_hs:'TEST-SO'},relay:{ok:true},prereq:{},st:'ready',plan:{docs:[],losses:[item],fields:[]},have:new Set(),sel:{},push:{},bg:{querySelector:()=>null}};
  let ctx={RP:()=>({picked:()=>({docs:[],fields:[],losses:[item]})}),rpRun:new Set(),rpPrereqOK:()=>true,rpPaint:()=>{},rpCheckTarget:async()=>true,rpRelay:async()=>({ok:true}),rpCheckPrereq:async()=>true,rpHave:async()=>({docs:new Set(),tt:new Set()}),rpNotice:async()=>{notices++},rpPushed:async()=>{if(queueError)throw Error('read failed');return receipts||{docs:new Set(),tt:new Set(),fields:new Set()}},rpPlainName:x=>x.toLowerCase(),rpPrepare:async m=>{prepared++;m.st='ready';},tpToast:()=>{},anMsg:e=>e.message||String(e),openSo:'',Date:{now:()=>time},setTimeout:fn=>{time+=2000;fn()},client:{storage:{from:()=>({upload:async()=>({})})},from:()=>({select(cols){this.cols=cols;return this},eq(k,v){(this.filters??={})[k]=v;return this},in(k,v){(this.filters??={})[k]=v;return this},neq(k,v){this.other=true;return this},limit(){return Promise.resolve({data:[]})},order(){queries++;return Promise.resolve({data:inflight.shift()||[]})},insert(x){queued++;records.push(x);return this},single(){return Promise.resolve({data:{id:'new-job'}})},then(resolve){gets++;if(watch==='timeout'){time+=41*60000;return resolve({data:[]})}return resolve({data:[{id:'old-job',status:'done'},{id:'new-job',status:'done'}]})}})}};
  vm.runInNewContext(part,ctx);return {m,ctx,stats:()=>({staged,queued,notices,queries,prepared,gets,records}),setWatch:v=>watch=v};
}
test('time out then Xem tiến độ reuses the exact job ID; no second queue or upload',async()=>{
  const f=fixture();await f.ctx.rpGo(f.m);assert.equal(f.m.st,'done');assert.equal(f.m.resume.jobs.size,1);assert.equal(f.m.resume.jobs.has('new-job'),true);
  assert.equal(f.stats().queued,1);assert.equal(f.stats().staged,1);assert.equal(f.stats().notices,1);
  f.setWatch('done');await f.ctx.rpAgain(f.m);assert.equal(f.m.st,'done');assert.equal(f.m.resume,null);assert.equal(f.m.push['l:0'].st,'ok');
  assert.equal(f.stats().queued,1);assert.equal(f.stats().staged,1);assert.equal(f.stats().notices,1);
});
test('existing same-target pending jobs block all staging, even if they arrive during preflight',async()=>{
  for(const inflight of [[ [row] ],[[],[row]]]){
    const f=fixture({inflight,watch:'done'});await f.ctx.rpGo(f.m);assert.equal(f.m.push['l:0'].st,'ok');assert.equal(f.stats().staged,0);assert.equal(f.stats().queued,0);assert.equal(f.stats().notices,0);
  }
});
test('receipt already done or receipt read error never uploads from stale ready screen',async()=>{
 for(const opts of [{receipts:{docs:new Set(),tt:new Set([item.name.toLowerCase()]),fields:new Set()}},{queueError:true}]){
   const f=fixture(opts);await f.ctx.rpGo(f.m);assert.equal(f.stats().staged,0);assert.equal(f.stats().queued,0);
 }
});
test('all pending jobs, including older than six hours, are read; terminal retry prepares afresh',async()=>{
  const f=fixture({inflight:[[row]]});assert.equal((await f.ctx.rpInflight('TEST-SO','synthetic')).length,1);
  f.m.st='done';f.m.push={'l:0':{st:'err'}};await f.ctx.rpAgain(f.m);assert.equal(f.stats().prepared,1);assert.equal(f.m.retrying,true);assert.equal(f.stats().queued,0);
  assert.match(src,/m\.resume\?'<button[^\n]+Xem tiến độ/);assert.doesNotMatch(src.slice(src.indexOf('async function rpInflight'),src.indexOf('function rpAttach')),/\.gte\(/);
});
