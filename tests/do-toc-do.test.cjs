const test=require('node:test'),assert=require('node:assert');
const S=require('../tasco-tpax-speed.js');
function client(states){let i=0;return {from(){const q={insert:()=>q,select:()=>q,eq:()=>q,single:async()=>({data:{id:'j1'}}),maybeSingle:async()=>({data:states[Math.min(i++,states.length-1)]})};return q;}};}
const j=(status,o)=>({status,result:typeof o==='string'?o:JSON.stringify(o),done_at:'2026-12-28T02:00:00Z'});
test('b381 đo tốc độ: đi qua từng bước rồi giữ kết quả',async()=>{
  const s=S.fresh(),steps=[];
  await S.run(client([j('running',{v:'speed1',step:'down',ping:23}),j('done',{v:'speed1',ping:23,down:52.3,up:18.7})]),s,()=>steps.push(s.step),{wait:async()=>{}});
  assert.ok(steps.includes('down'));assert.equal(s.busy,false);assert.equal(s.data.down,52.3);assert.equal(S.grade(s.data),'Mạng tốt');
  assert.match(S.view(s),/52,3/);assert.match(S.view(s),/Đo lại/);
});
test('b381 đo tốc độ: máy không nhận lệnh hoặc báo lỗi thì hiện lý do',async()=>{
  const a=S.fresh();let t=0;
  await S.run(client([{status:'pending',result:null}]),a,()=>{},{wait:async()=>{},now:()=>(t+=40000)});
  assert.match(a.err,/chưa nhận lệnh/);assert.equal(a.busy,false);
  const b=S.fresh();await S.run(client([j('error','Mạng quá chậm hoặc đứng, không đo được.')]),b,()=>{},{wait:async()=>{}});
  assert.match(S.view(b),/không đo được/);
});
