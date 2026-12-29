// b421: app ghi mô hình đọc giấy tờ đang chọn để extension soát LV2 dùng cùng mô hình
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8').replace(/\r\n/g,'\n'),mob=fs.readFileSync(require.resolve('../mobile.html'),'utf8');
const a=src.indexOf('  async function publishDocModel('),code=src.slice(a,src.indexOf("  root.addEventListener?.('tasco:doc-model'",a));
function run(cur,spec={provider:'antigravity',model:'gemini-3-flash'}){
  const saved=[],client={from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:cur})})}),upsert:async row=>{saved.push(row);}})};
  const ctx={client,Date,root:{TascoAsk:{docJobSpec:async()=>{if(!spec)throw Error('chưa đăng nhập');return spec;}}}};
  vm.createContext(ctx);vm.runInContext(code+';this.f=publishDocModel;',ctx);return {f:ctx.f,saved};
}
test('chọn mô hình thì ghi đè; mở danh sách chỉ ghi khi chưa có',async()=>{
  const x=run({k:'ai:doc-model'});await x.f(false);assert.equal(x.saved.length,0);await x.f(true);
  assert.equal(x.saved[0].k,'ai:doc-model');assert.deepEqual({...x.saved[0].v},{provider:'antigravity',model:'gemini-3-flash'});
  const y=run(null);await y.f(false);assert.equal(y.saved.length,1);
});
test('chưa đăng nhập AI thì bỏ qua, không lỗi',async()=>{const x=run(null,null);await x.f(true);assert.equal(x.saved.length,0);});
test('đổi mô hình trên app phát tín hiệu',()=>assert.match(mob,/dispatchEvent\?\.\(new Event\('tasco:doc-model'\)\)/));
