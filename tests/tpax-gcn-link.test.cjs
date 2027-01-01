const test=require('node:test'),assert=require('node:assert');
const G=require('../tasco-tpax-gcn.js');
const url='https://s3-han02.fptcloud.com/core-insurance-2/a.pdf';
function client(v,log){return {from(t){log.push(t);const q={select:()=>q,eq:()=>q,insert:()=>q,update:()=>q,single:async()=>({data:null,error:{message:'job'}}),maybeSingle:async()=>({data:v?{v}:null}),then:(a)=>Promise.resolve({}).then(a)};return q;}};}
const fresh=(extra={})=>({ver:1,at:new Date().toISOString(),docs:[{name:'Giấy chứng nhận điện tử',url}],...extra});
async function load(v,opt,body='%PDF-1.7'){const log=[],old=global.fetch;let n=0;global.fetch=async()=>{n++;return new Response(body);};
  try{const r=await G.sessionCache().load(client(v,log),'u','S','gcn',opt).catch(e=>({err:e.message}));return {r,n,log};}finally{global.fetch=old;}}
test('b463: có đường dẫn còn hạn thì tải thẳng, không tạo lệnh',async()=>{const {r,n,log}=await load(fresh());assert.equal(r.docs.length,1);assert.equal(n,1);assert.deepEqual(log,['tpax_catalog']);});
test('b463: hết hạn, sai kho, không phải PDF hoặc bấm lấy lại thì đi qua máy trung gian',async()=>{
  for(const [v,opt,body] of [[fresh({at:'2020-01-01T00:00:00Z'})],[fresh({docs:[{url:'https://example.com/a.pdf'}]})],[fresh(),undefined,'<html>'],[fresh(),{refresh:true}],[null]]){
    const {r,log}=await load(v,opt,body);assert.ok(r.err,'phải tạo lệnh');assert.ok(log.includes('tpax_jobs'));}
});
