// b423: chọn bên tham gia giám định trước khi kết thúc giám định (BEN_TG_GD)
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const B=require('../tasco-tpax-bentg.js');
const detail={ds_lan_gd:[{ma:2,stt:1},{ma:'1',stt:2}],ds_nguoi_tham_gia:[{lan_gd:1,dai_dien:'Chủ xe',ten:'Nguyễn A',dien_thoai:'0900000001'}],ho_so:{chu_xe:'NGUYỄN A',ten_lxe:'TRẦN B',dthoai_nsd:'0900000002'}};
test('chỉ lần chưa có người; chọn nhanh không trùng; kiểm tra họ tên và số',()=>{
  assert.deepEqual(B.missing(detail).map(l=>String(l.ma)),['2']);
  assert.deepEqual(B.people(detail).map(p=>p.dai_dien+' '+p.ten),['OWNER Nguyễn A','DRIVER TRẦN B']);
  const f={dai_dien:'OWNER',ten:'A',dien_thoai:'0900 000 001',tham_gia_gd:'GDCT'};
  assert.ok(B.valid(f));assert.ok(!B.valid({...f,ten:''}));assert.ok(!B.valid({...f,dien_thoai:'12'}));
});
const src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const code=src.slice(src.indexOf('  const ST_IC={'),src.indexOf('  function edBar(){'));
function fx(pick){
  const jobs=[],asked=[],rec={data:{ma_trang_thai:'TPAX/TTHS/04'},detail:{...detail,ho_so:{ma_trang_thai:'TPAX/TTHS/04'}}};
  const ctx={window:{TascoTpaxBenTg:{missing:B.missing,open:async()=>pick}},dgGet:()=>({}),openSo:'S',lastRec:rec,recBySo:{S:rec},rows:[],edSec:-1,esc:String,svg:x=>x,I:{},askDel:async o=>{asked.push(o);return true;},dgJob:async(k,c)=>{jobs.push(c);return {ok:false,msg:'TPAX không cho kết thúc giám định: BEN_TG_GD: x Chưa đổi gì.'};},edMsg(){},edPaint(){},dgPaint(){},tpToast(){},dEl:()=>({querySelector:()=>null}),loadExtra(){},setTimeout(){},document:{querySelector:()=>null}};
  vm.createContext(ctx);vm.runInContext(code+';this.go=caseBack;',ctx);return {ctx,jobs,asked};
}
test('còn thiếu thì mở bảng chọn và gửi kèm; đóng bảng thì không gửi',async()=>{
  const list=[{lan_gd:'2',ten:'A'}],a=fx(list);await a.ctx.go();assert.equal(a.asked.length,0);assert.deepEqual(a.jobs[0].ben_tg,list);
  const b=fx(null);await b.ctx.go();assert.equal(b.jobs.length,0);
});
