// b222: chỉ duyệt giá / giấy tờ khi hồ sơ đang chờ duyệt trên TPAX
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../tasco-tpax-dg.js'),src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i));};
function fx(n,ten,{db,approved=false}={}){
  const so='S',rec=n?{data:{ma_trang_thai:'TPAX/TTHS/'+n}}:{},inserted=[],st={loaded:true,v:{},c:{approved,vu:[]},lines:[],conf:[],vuEdit:[]};
  const q={select(){return q;},eq(){return q;},maybeSingle:async()=>({data:db}),insert(x){inserted.push(x);return q;},single:async()=>({data:{id:1}})};
  const ctx={openSo:so,recBySo:{S:rec},rows:[{so_hs:so,trang_thai:ten}],clean:String,plain:D.fold,esc:String,stPaint(){},dgGet:()=>st,DG:()=>D,DGI:{lock:''},client:{from:()=>q},phWait:async()=>({ok:true,msg:''})};
  vm.createContext(ctx);vm.runInContext(take('  const stCode=','  const stBack=')+take('  const isWaitingApproval=','  const pendingStatuses')+take('  async function dgJob(','  async function dgLoad(')+take('  function dgStage(','  /* b160: tra kho')+';this.stage=()=>dgStage("S").k;this.ro=()=>dgRo("S");this.job=dgJob;this.html=dgHtml;',ctx);
  return {ctx,inserted,rec};
}
test('phân bước theo trạng thái TPAX',()=>{
  for(const [n,t] of [['02','Chờ giám định hiện trường'],['04','Chờ giám định chi tiết'],['05','Đã giám định chi tiết']])assert.equal(fx(n,t).ctx.stage(),'early',t);
  for(const [n,t] of [['06','Chờ duyệt PASC'],['08','Chờ duyệt HSBT'],['10','Chờ duyệt bảo lãnh']]){const f=fx(n,t);assert.equal(f.ctx.stage(),'wait',t);assert.equal(f.ctx.ro(),false);}
  for(const [n,t] of [['07','Đã duyệt PASC'],['11','Đã duyệt bảo lãnh'],['12','Chờ duyệt ĐNTT'],['17','HSBT hủy'],['','']])assert.equal(fx(n,t).ctx.stage(),'view',t);
  assert.equal(fx('06','Chờ duyệt PASC',{approved:true}).ctx.ro(),true);
});
test('chưa trình: không vẽ danh sách, nút duyệt hay thanh Hoàn tất dù còn tờ trình cũ',()=>{
  const h=fx('04','Chờ giám định chi tiết').ctx.html({});assert.match(h,/Chưa tới bước duyệt/);assert.match(h,/không còn hiệu lực/);assert.doesNotMatch(h,/data-dg-done|data-dg-return|data-dgd-m|data-dg-pasc/);
  assert.match(fx('05','Đã giám định chi tiết').ctx.html({}),/data-dg-pasc/);
});
test('trạng thái đổi sau khi mở hồ sơ: lệnh ghi bị chặn trước khi gửi, đọc tờ trình vẫn được',async()=>{
  const f=fx('06','Chờ duyệt PASC',{db:{ma:'TPAX/TTHS/04',trang_thai:'Chờ giám định chi tiết'}});
  for(const k of ['dg_save','dg_approve','dg_return'])await assert.rejects(f.ctx.job(k,{}),/không ở bước chờ duyệt/);
  assert.equal(f.inserted.length,0);assert.equal(f.ctx.stage(),'early');
  await f.ctx.job('dg_load',{});assert.equal(f.inserted.length,1);
  const ok=fx('06','Chờ duyệt PASC',{db:{ma:'TPAX/TTHS/06',trang_thai:'Chờ duyệt PASC'}});await ok.ctx.job('dg_approve',{});assert.equal(ok.inserted.length,1);
});
