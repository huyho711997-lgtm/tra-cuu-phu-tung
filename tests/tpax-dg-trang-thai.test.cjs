/* b275: duyệt xong thì nhãn trạng thái hồ sơ đổi ngay, theo trạng thái thật đọc lại từ TPAX (không tự đoán). */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),css=fs.readFileSync(require.resolve('../tasco-tpax-claims.css'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);const j=src.indexOf(b,i+5);assert.ok(j>i,b);return src.slice(i,j);};
const SO='TPAX/XCG-01/2026/0006782';
function setup(o={}){
  const log=[],toasts=[],row={so_hs:SO,trang_thai:'Chờ duyệt PASC'};
  const ctx={hyPend:()=>null,hyCan:()=>false,hyBusy:'',rows:[row],recBySo:{[SO]:{data:{ma_trang_thai:'TPAX/TTHS/06'}}},openSo:SO,BACK:{},I:{chev:''},esc:String,clean:s=>String(s||'').trim(),
    refreshOps:new Map(),dEl:()=>({}),tpToast:t=>toasts.push(t),tpRefreshControls(){},setTimeout:fn=>fn(),
    stPaint(){log.push('chip:'+ctx.stChipHtml(row));},tpRefreshHero(){log.push('hero:'+row.trang_thai);},
    tpRequestSourceSync:async(scope,so)=>{log.push('sync:'+scope+':'+so);log.push('during:'+ctx.stChipHtml(row));if(o.syncFail)throw Error('Máy trung gian chưa xác nhận');row.trang_thai=o.after||'Đã duyệt bảo lãnh';},
    load:async()=>{log.push('load');return true;},loadExtra:async(so,a,b)=>{log.push('extra:'+a+':'+b);return true;},
    client:{from:()=>{const seq=o.poll||[];return {select(){return this;},eq(){return this;},async maybeSingle(){const v=seq.length>1?seq.shift():seq[0];return {data:v||null,error:null};}};}}};
  vm.createContext(ctx);
  vm.runInContext(take("  let backBusy='';","  function stPaint(so){")+take('  async function dgStatusAfter(so){','  function tpRefreshHero(so){'),ctx);
  return {ctx,log,toasts,row};
}
test('duyệt xong: nhãn hiện "Đang cập nhật trạng thái…", máy trung gian đồng bộ đúng hồ sơ, rồi hiện trạng thái thật',async()=>{
  const {ctx,log,toasts,row}=setup();
  await ctx.dgStatusAfter(SO);
  assert.ok(log.some(x=>x.startsWith('during:')&&/Đang cập nhật trạng thái…/.test(x)&&/is-sync/.test(x)));
  assert.ok(log.includes('sync:case:'+SO));assert.ok(log.includes('load'));assert.ok(log.includes('extra:true:true'));
  assert.equal(row.trang_thai,'Đã duyệt bảo lãnh');assert.match(log.at(-1),/Đã duyệt bảo lãnh/);assert.doesNotMatch(log.at(-1),/is-sync/);
  assert.equal(ctx.refreshOps.size,0);assert.deepEqual(toasts,[]);
});
test('đồng bộ lỗi: hỏi lại trạng thái hồ sơ đến khi đổi, không tự đoán',async()=>{
  const {ctx,toasts,row}=setup({syncFail:true,poll:[{ma:'TPAX/TTHS/06',trang_thai:'Chờ duyệt PASC'},{ma:'TPAX/TTHS/11',trang_thai:'Đã duyệt bảo lãnh'}]});
  await ctx.dgStatusAfter(SO);
  assert.equal(row.trang_thai,'Đã duyệt bảo lãnh');assert.equal(ctx.recBySo[SO].data.ma_trang_thai,'TPAX/TTHS/11');assert.deepEqual(toasts,[]);
});
test('không đọc được trạng thái mới sau 2 phút: giữ trạng thái cũ và báo bấm Đồng bộ ngay',async()=>{
  const {ctx,toasts,row}=setup({syncFail:true,poll:[{ma:'TPAX/TTHS/06',trang_thai:'Chờ duyệt PASC'}]});
  await ctx.dgStatusAfter(SO);
  assert.equal(row.trang_thai,'Chờ duyệt PASC');assert.match(toasts[0],/Đồng bộ ngay/);assert.equal(ctx.refreshOps.size,0);
});
test('đang đồng bộ tay hồ sơ này thì không gửi thêm lệnh',async()=>{
  const {ctx,log}=setup();ctx.refreshOps.set(SO,'sync');await ctx.dgStatusAfter(SO);assert.ok(!log.some(x=>x.startsWith('sync:')));
});
test('nối vào luồng: duyệt và trả hồ sơ xong thì đọc lại trạng thái; tờ trình đã duyệt không hỏi giữ giá',()=>{
  assert.match(take('  async function dgApprove(so,fx){','  async function dgReapprove'),/if\(!w2\.ok\)throw[\s\S]*fx\?\.ok\('approve'\);\n    if\(typeof dgStatusAfter==='function'\)dgStatusAfter\(so\);/);
  assert.match(src,/await dgJob\('dg_return',\{\.\.\.target,ly_do:why,ly_do_ds:ds\},160\);if\(!w\.ok\)throw Error\(w\.msg\);if\(typeof dgStatusAfter==='function'\)dgStatusAfter\(so\);/);
  assert.match(src,/const conf=!ro&&st\.conf\.length\?/);
  assert.match(src,/if\(st\.c\?\.approved&&st\.conf\?\.length\)st\.conf=\[\];/);
  assert.match(css,/\.rm-st-chip\.is-sync>i\{animation:tpDot/);
});
