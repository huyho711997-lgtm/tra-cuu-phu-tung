// b371: hạn mức Antigravity qua máy trung gian
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const U=require('../server/case-web-push/windows/ai-usage.cjs'),{patch}=require('../tools/tpax-ai-usage/install.cjs');
const tpaxAi=require('../server/case-web-push/windows/tpax-ai-worker.cjs');
const RAW=JSON.stringify({status:'SUCCESS',command:{name:'usage',data:{groups:[
  {name:'Gemini Models',buckets:[{window:'weekly',remaining_fraction:0.838,reset_time:'2027-01-03T01:04:40Z'},{window:'5h',remaining_fraction:0.914,reset_time:'2026-12-27T17:31:42Z'}]},
  {name:'Claude and GPT models',buckets:[{window:'weekly',remaining_fraction:0.9458,reset_time:'2027-01-01T03:07:05Z'},{window:'5h',remaining_fraction:0.928,reset_time:'2026-12-27T18:36:42Z'}]}]}}});
const run=async a=>a[0]==='--version'?'1.6.4':RAW;
function fakeDb(jobs){
  return {jobs,puts:[],async raw(p,o={}){
    const s=p.split('/tpaxAi')[1].split('/').filter(Boolean);
    if(!s.length)return Object.fromEntries(Object.keys(jobs).map(k=>[k,true]));
    if(o.method==='PUT'){jobs[s[0]][s[1]]=o.body;this.puts.push(o.body);return o.body;}
    return jobs[s[0]]?.[s[1]]??null;
  }};
}
const CX={rateLimits:{primary:{usedPercent:25,windowDurationMins:300,resetsAt:1798390000},secondary:{usedPercent:18,windowDurationMins:10080,resetsAt:1798700000}}};
const NOW=1798380000000,ID=NOW+'_0123456789abcdef';
test('đọc đúng 4 mức từ đầu ra agy; chặn bản agy cũ để không tốn hạn mức',async()=>{
  const d=U.parseUsage(RAW);
  assert.deepEqual(d.g.map(x=>x[0]),[91,84]);assert.deepEqual(d.c.map(x=>x[0]),[93,95]);
  assert.ok(JSON.stringify(d).length<=300);
  assert.ok(U.versionOk('1.6.4')&&U.versionOk('2.0.0')&&!U.versionOk('1.1.10')&&!U.versionOk(''));
  const calls=[];
  await assert.rejects(U.readUsage(async a=>{calls.push(a[0]);return '1.0.6';}),{code:'OLD'});
  assert.deepEqual(calls,['--version']);
  await assert.rejects(U.readUsage(async()=>{throw Object.assign(Error('x'),{code:'ENOENT'});}),{code:'NOAGY'});
});
test('bộ theo dõi chỉ xử lý lượt tasco-usage còn mới, một lần',async()=>{
  const db=fakeDb({[ID]:{model:'tasco-usage'},[(NOW-3600000)+'_0123456789abcdef']:{model:'tasco-usage'},[(NOW+1)+'_0123456789abcdef']:{model:'gemini-3-flash'}});
  const w=U.watcher({db,base:'/b',run,rpc:async()=>CX,clock:()=>NOW});
  await w.tick();await w.tick();
  assert.deepEqual(db.puts.map(p=>p.st),['run','done']);
  assert.equal(JSON.parse(db.jobs[ID].state.msg).g[0][0],91);
  assert.equal(tpaxAi.parseJob(ID,{so:'usage',model:'tasco-usage',files:{0:{id:'usage00000',name:'usage'}},prompts:{dk:'usage'}}),null);
});
test('trình cài chỉ thêm một dòng, chạy lại không chèn thêm',()=>{
  const src="async function main(){\r\n x();\r\n tpaxAi.watcher({db,base,log}).start();\r\n}\r\n";
  const out=patch(src);
  assert.equal(out.split('\r\n').length,src.split('\r\n').length+1);assert.match(out,/ai-usage\.cjs/);assert.equal(patch(out),null);
  assert.throws(()=>patch('const a=1;'),/Chưa sửa gì/);
});
test('khung app: hiện 4 thanh, cảnh báo sắp hết, báo lỗi rõ',()=>{
  const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
  const a=src.indexOf('  const AI_IC='),ctx={I:{reo:''},esc:v=>String(v)};vm.createContext(ctx);
  vm.runInContext(src.slice(a,src.indexOf('  async function anSettings(){',a))+';this.h=aiQuotaHtml;',ctx);
  const h=ctx.h({data:U.parseUsage(RAW),at:Date.now(),busy:false,err:''});
  assert.equal(h.match(/tp-q-row/g).length,4);assert.doesNotMatch(h,/Codex/);
  assert.match(ctx.h({data:{...U.parseUsage(RAW),x:U.parseCodex(CX)},at:Date.now()}),/Codex · GPT[\s\S]*75%[\s\S]*82%/);assert.match(h,/91%/);assert.match(h,/Claude &amp; GPT/);
  assert.match(ctx.h({data:{v:1,g:[[8,0],[27,0]]},at:Date.now(),err:''}),/is-low[\s\S]*is-mid/);
  assert.match(ctx.h({data:null,err:'OFF'}),/đang tắt/);
});
test('Codex: bắt tay app-server, đổi sang phần trăm còn lại, một nguồn lỗi vẫn giữ nguồn kia',async()=>{
  const fake="require('readline').createInterface({input:process.stdin}).on('line',l=>{const m=JSON.parse(l);if(m.id===1)console.log(JSON.stringify({id:1,result:{}}));if(m.id===2)console.log(JSON.stringify({id:2,result:"+JSON.stringify(CX)+"}));});";
  assert.deepEqual(U.parseCodex(await U.codexRpc(process.execPath,['-e',fake],8000)).map(x=>x[0]),[75,82]);
  await assert.rejects(U.codexRpc('',[]),{code:'NOCODEX'});
  const both=await U.readAll(run,async()=>CX);assert.ok(JSON.stringify(both).length<=300);
  const onlyAgy=await U.readAll(run,async()=>{throw Object.assign(Error(),{code:'LOGIN'});});
  assert.equal(onlyAgy.xe,'LOGIN');assert.equal(onlyAgy.g[0][0],91);
  const onlyCx=await U.readAll(async()=>{throw Object.assign(Error(),{code:'ENOENT'});},async()=>CX);
  assert.equal(onlyCx.ae,'NOAGY');assert.equal(onlyCx.x.length,2);
});
