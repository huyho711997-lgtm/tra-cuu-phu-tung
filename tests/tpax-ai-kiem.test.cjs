const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8').replace(/\r/g,'');
const block=src.slice(src.indexOf('  const CHK_MAX=8'),src.indexOf('  async function chkRun'));
const ctx={root:{tascoAiAllowed:()=>true,TascoAsk:{readDocument(){}}}};vm.createContext(ctx);
vm.runInContext(block+';this.api={chkRow,chkApply,chkS};',ctx);
const {chkRow,chkApply,chkS}=ctx.api;
const R=(l,v,s='ok')=>({l,v,s,n:''});
test('AI kiểm tra: khớp, lệch, không thấy, hồ sơ chưa có',()=>{
  const reads=[{'Họ tên lái xe':'NGUYEN VAN HOA','Số GPLX':'660201002311','Hạng GPLX':'C','Ngày cấp':'13/2/2025','Có giá trị đến':'13/02/2031'},{}];
  assert.equal(chkRow(R('Họ tên lái xe','NGUYỄN VĂN HÒA'),reads).ai,'ok');
  assert.equal(chkRow(R('Số GPLX - hạng','660201002311 - Hạng C'),reads).ai,'ok');
  assert.equal(chkRow(R('Số GPLX - hạng','660201002311 - Hạng B2'),reads).ai,'bad');
  assert.equal(chkRow(R('Ngày cấp','13/02/2025'),reads).ai,'ok');
  const bad=chkRow(R('Có giá trị đến','13/02/2030'),reads);assert.equal(bad.s,'warn');assert.match(bad.n,/13\/02\/2031/);
  assert.equal(chkRow(R('Biển số','64H00907'),reads).ai,'none');
  assert.equal(chkRow(R('Ngày cấp',''),reads).ai,'bad');
});
test('AI kiểm tra: khung có nút, kết quả tổng hợp; không sửa giá trị hồ sơ',()=>{
  const d={title:'Đăng kiểm',rows:[R('Biển số','47A-788.66')]};
  assert.equal(chkApply('S','dk',d).check.label,'AI soát');
  chkS.set('S|dk',{busy:false,reads:[{'Biển số':'47A78866'}],fail:0,more:0});
  const out=chkApply('S','dk',d);assert.equal(out.check.sum,'1 ô khớp');assert.equal(out.rows[0].v,'47A-788.66');assert.equal(d.rows[0].n,'');
});
test('mọi nút trên khung đối chiếu đều có biểu tượng (không còn ô vuông đặc)',()=>{
  const css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
  assert.match(css,/button::before\{content:var\(--has-ic,none\)/);
  for(const k of ['ret','ok','unlock','next'])assert.ok(css.includes('button[data-act="'+k+'"]{--has-ic'),k);
  for(const k of ['doc-bad','doc-ok','doc-next'])assert.ok(css.includes('button[data-act^="'+k+'"]{--has-ic'),k);
  assert.ok(css.includes("button.is-ai{--has-ic"));
});
