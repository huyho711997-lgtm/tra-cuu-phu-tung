'use strict';
/* b299: "Chưa hợp lệ" có sẵn câu ghi chú theo đúng ô AI thấy lệch */
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8').replace(/\r/g,'');
const ctx={root:{tascoAiAllowed:()=>true,TascoAsk:{readDocument(){}}}};vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('  const CHK_MAX=8'),src.indexOf('  /* b297:'))+';this.api={chkRow,chkTexts,chkAsk,chkFields};',ctx);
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
test('b304: chữ T/V/X cuối biển số vẫn khớp; khác số vẫn báo lệch',()=>{
  for(const s of ['47B-395.82T','47B-395.82','47B 39582 V'])assert.equal(chkRow(R('Biển số','47B39582'),[{'Biển số':s}]).ai,'ok',s);
  assert.equal(chkRow(R('Biển số','47B39582'),[{'Biển số':'47B-395.83T'}]).ai,'bad');
});
test('b304: hỏi AI đúng số seri tem, bỏ giá trị là số phiếu',()=>{
  const ask=ctx.api.chkAsk('Số đăng kiểm');assert.match(ask,/Số seri tem/);assert.equal(ctx.api.chkAsk('Biển số'),'Biển số');
  assert.deepEqual({...ctx.api.chkFields({[ask]:'26KĐG/023764/4701D'},['Số đăng kiểm'])},{});
  assert.deepEqual({...ctx.api.chkFields({[ask]:'VB-2646014','Biển số':'47B1'},['Số đăng kiểm','Biển số'])},{'Số đăng kiểm':'VB-2646014','Biển số':'47B1'});
});
test('b304: đối chiếu duyệt hồ sơ cũng không báo lệch hai trường hợp này',()=>{
  const H=require('../tasco-tpax-hsbt.js'),rec={detail:{ho_so:{doi_tuong:'47B39582'},ds_vu_tt:[{dangkiem_so:'VB-2646014'}]}};
  const out=H.aiCompare(rec,{by:{dk:[{type:'inspection',fields:{bienSo:'47B-395.82T',dkSo:'26KĐG/023764/4701D'}}]}});
  assert.equal(out.dk.st,'ok',JSON.stringify(out.dk));
});
