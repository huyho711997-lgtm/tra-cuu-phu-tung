'use strict';
/* b299: "Chưa hợp lệ" có sẵn câu ghi chú theo đúng ô AI thấy lệch */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8').replace(/\r/g,'');
const ctx={root:{tascoAiAllowed:()=>true,TascoAsk:{readDocument(){}}}};vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('  const CHK_MAX=8'),src.indexOf('  /* b297:'))+';this.api={chkRow,chkTexts};',ctx);
const {chkRow,chkTexts}=ctx.api,R=(l,v)=>({l,v,s:'ok',n:''});
test('b299: một ô lệch: câu nêu giá trị hai bên và câu đề nghị sửa',()=>{
  const rows=[chkRow(R('Ngày cấp','03/04/2023'),[{'Ngày cấp':'05/04/2023'}])];
  assert.deepEqual(Array.from(chkTexts(rows)),['Ngày cấp: hồ sơ ghi 03/04/2023, giấy tờ ghi 05/04/2023','Đề nghị sửa Ngày cấp thành 05/04/2023 theo giấy tờ']);
});
test('b299: nhiều ô lệch có câu gộp; ô khớp không sinh câu; không câu nào quá 200 ký tự',()=>{
  const reads=[{'Gara':'x'.repeat(150),'Ước tổn thất':'5000000','Biển số':'47A1'}];
  const t=Array.from(chkTexts([chkRow(R('Gara','Gara A'),reads),chkRow(R('Ước tổn thất','4.000.000'),reads),chkRow(R('Biển số','47A1'),reads)]));
  assert.equal(t[0],'Thông tin lệch giấy tờ: Gara, Ước tổn thất');assert.ok(t.every(x=>x.length<=200&&!x.includes('Biển số')));assert.equal(chkTexts([]).length,0);
});
