/* b331: chuỗi "Cập nhật giá mới": kiểm tra trước, mở lại, lưu, tạo phương án; dừng đúng bước */
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','tasco-tpax-claims.js'),'utf8');
const i=src.indexOf('  async function updatePrice(so,on){'),j=src.indexOf('  /* Số liệu cho bảng xác nhận */',i);
function setup({code='TPAX/TTHS/05',closed=true,blocked=false,back=[true,true],save=['ok','ok']}={}){
  const log=[],st={s:{lines:[]}},v={busy:'',gara:''},rec={code,data:{}},state={closed};
  const ctx={openSo:'A',rows:[],recBySo:{A:rec},backMsg:'TPAX từ chối.',stCode:r=>r.code,rvGet:()=>st,rvLoad:async()=>{},pvGet:()=>v,
    RV:()=>({pascPlan:()=>({}),pascPush:(_,s)=>{const g=s.garas[0];return {gara:g,ok:!blocked&&!g.closed,issues:blocked?['TPAX có giá ngoài bản nháp.']:[]};}}),
    pvLoad:async()=>{log.push('load');v.snap={garas:[{closed:state.closed}]};},
    caseBack:async()=>{const ok=back.shift();log.push('back:'+rec.code.slice(-2));if(ok){if(rec.code.endsWith('05')){rec.code='TPAX/TTHS/04';state.closed=false;}else rec.code='TPAX/TTHS/05';}return ok;},
    pvSave:async(_,f)=>{const r=save.shift();log.push('save:'+f);v.mk=r;v.msg=r==='ok'?'xong':'lỗi ghi';}};
  vm.createContext(ctx);vm.runInContext(src.slice(i,j),ctx);
  return {log,run:()=>vm.runInContext("updatePrice('A',()=>{})",ctx)};
}
test('báo giá đã kết thúc: mở lại, kết thúc giám định, lưu rồi mới tạo phương án',async()=>{
  const t=setup(),r=await t.run();assert.equal(r.ok,true);
  assert.deepEqual(t.log,['load','back:05','back:04','load','save:false','save:true']);
});
test('còn điểm chặn: dừng ở kiểm tra, không mở lại, không ghi',async()=>{
  const t=setup({blocked:true}),r=await t.run();assert.equal(r.ok,false);assert.match(r.msg,/Chưa ghi gì/);assert.deepEqual(t.log,['load']);
});
test('kết thúc lại giám định lỗi: báo rõ; chạy tiếp chỉ làm phần còn thiếu',async()=>{
  const t=setup({back:[true,false]}),r=await t.run();assert.equal(r.step,1);assert.match(r.msg,/Chờ giám định chi tiết/);assert.ok(!t.log.some(x=>x.startsWith('save')));
  const u=setup({code:'TPAX/TTHS/04',closed:false,back:[true]});assert.equal((await u.run()).ok,true);
  assert.deepEqual(u.log,['load','back:04','load','save:false','save:true']);
});
test('lưu giá lỗi: không kết thúc báo giá',async()=>{
  const t=setup({save:['err']}),r=await t.run();assert.equal(r.step,2);assert.ok(!t.log.includes('save:true'));
});
