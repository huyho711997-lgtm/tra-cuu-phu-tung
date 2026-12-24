// b224: hủy trình rồi trình lại thì tờ trình đổi mã; app phải đọc bản mới, không duyệt bằng mã cũ
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../tasco-tpax-dg.js'),src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const V=(bt,at,hd)=>({so_hs:'S',so_id:'9',bt,at,hanh_dong:hd,hang_muc:[],bang_gia:{},tinh_toan:{ls_duyet:{}}});
function fx({job,approve}={}){
  const db={'dg:S':V('1','2026-12-24T16:01:00Z','PHUONG_AN')},jobs=[],s={db,jobs,lastJob:job};
  const client={from:t=>{let k='';const q={select:()=>q,in:()=>q,order:()=>q,eq:(c,v)=>{if(c==='k')k=v;return q;},limit:async()=>({data:s.lastJob?[s.lastJob]:[]}),maybeSingle:async()=>({data:t==='tpax_catalog'?(db[k]?{v:db[k]}:null):{ma:'TPAX/TTHS/06',trang_thai:'Chờ duyệt PASC'}})};return q;}};
  const rec={data:{ma_trang_thai:'TPAX/TTHS/06'}},st={loaded:false,lines:[],conf:[],vuEdit:[],docs:{}};
  const ctx={client,openSo:'S',dvTab:'duyet',recBySo:{S:rec},rows:[{so_hs:'S',trang_thai:'Chờ duyệt PASC'}],clean:String,plain:D.fold,esc:String,stPaint(){},dgGet:()=>st,DG:()=>D,DGI:{},syPull(){},dgPaint(){},loadExtra:async()=>true,Map,Date,
    dgJob:async(k,c)=>{jobs.push([k,c]);if(k==='dg_load'){db['dg:S']=V('2','2026-12-24T17:20:00Z','PHUONG_AN_BOI_THUONG');return {ok:true,msg:'Đã đọc 1 hạng mục.'};}return approve||{ok:true};}};
  vm.createContext(ctx);vm.runInContext(take('  const stCode=','  const stBack=')+take('  const isWaitingApproval=','  const pendingStatuses')+take('  async function dgLoad(','  /* Nguồn TPAX đã đổi')+take('  async function dgFetch(){','  const dgLine=')+take('  function dgStage(','  /* b160: tra kho')+';this.load=dgLoad;this.fetch=dgFetch;this.gone=dgGone;this.ro=dgRo;this.html=dgHtml;',ctx);
  return {ctx,st,s};
}
const RE={id:'j1',created_at:'2026-12-24T17:16:55Z'};
test('trình lại sau lúc đọc: khóa duyệt, bỏ lệnh duyệt lại cũ, đọc bản mới thì mở',async()=>{
  const f=fx({job:RE});f.st.retry={payload:{bt:'1'}};await f.ctx.load('S');assert.equal(f.st.stale,'j1');assert.equal(f.st.retry,null);assert.equal(f.ctx.ro('S'),true);
  const h=f.ctx.html({});assert.match(h,/đã được trình lại/);assert.doesNotMatch(h,/data-dg-done|data-dg-reapprove/);
  await f.ctx.fetch();assert.equal(f.st.stale,'');assert.equal(f.st.c.bt,'2');assert.equal(f.ctx.ro('S'),false);assert.equal(D.approvalChoices({},f.st.c).def,'pasc_bt');
});
test('chưa trình lại: giữ nguyên',async()=>{const f=fx({job:{id:'j0',created_at:'2026-12-24T16:00:00Z'}});f.st.retry={payload:{bt:'1'}};await f.ctx.load('S');assert.equal(f.st.stale,'');assert.ok(f.st.retry);assert.equal(f.ctx.ro('S'),false);});
test('trình lại trực tiếp trên TPAX: lỗi không thấy tờ trình thì tự đọc bản mới; lỗi khác giữ nguyên',async()=>{
  const f=fx();await f.ctx.load('S');assert.equal(await f.ctx.gone('S','Chưa duyệt, chưa gửi gì lên TPAX: Không thấy tờ trình này trong danh sách Phê duyệt.'),true);assert.equal(f.st.c.bt,'2');assert.match(f.st.msg,/vừa đọc bản mới/);
  assert.equal(await f.ctx.gone('S','Tiền bồi thường trên TPAX khác app'),false);
});
test('loại duyệt theo đúng loại đã trình',()=>{
  const r=nd=>({detail:{qua_trinh_xu_ly:[{nd}]}}),k=(nd,c)=>D.approvalChoices(r(nd),c||{}).options.map(o=>o.k);
  assert.deepEqual(k('Trình phê duyệt giá khắc phục tổn thất kèm bồi thường'),['pasc_bt','pasc']);assert.deepEqual(k('Trình phê duyệt giá khắc phục tổn thất kèm bồi thường, bảo lãnh'),['pasc_bt_bl','pasc']);
  assert.deepEqual(k('Trình phê duyệt chi phí bồi thường'),['bt']);assert.deepEqual(k('Trình phê duyệt chi phí bồi thường kèm bảo lãnh'),['bt_bl']);assert.deepEqual(k('Trình phê duyệt bảo lãnh'),['bl']);
  assert.deepEqual(k('Trình phê duyệt giá khắc phục tổn thất',{hanh_dong:'PHUONG_AN_BOI_THUONG'}),['pasc_bt','pasc']);
  assert.equal(D.approvalChoices(r('Trình phê duyệt giá khắc phục tổn thất kèm bồi thường'),{}).guarantee('pasc_bt'),false);
  assert.match(D.jobMsg('dg_approve','Loại duyệt app chọn không khớp tờ trình trên TPAX, chưa duyệt.'),/1\.35\.122/);
});
