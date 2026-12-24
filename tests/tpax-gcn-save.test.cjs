// b225: lưu PDF GCN theo hợp đồng vào mục "Giấy chứng nhận bảo hiểm" trên TPAX
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const G=require('../tasco-tpax-gcn.js'),js=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8'),SO='S';
const cut=(a,b)=>{const i=js.indexOf(a);assert.ok(i>=0,a);return js.slice(i,js.indexOf(b,i));};
function fx({job={ok:true,msg:'Đã lưu 1 PDF giấy chứng nhận.'},giay=[],n=1,obs=[{dt:'5',lh:'VCX_MAIN'}],err=null}={}){
  const s={jobs:[],toast:[],paint:0,extra:0};let go;const gate=new Promise(r=>go=r);
  const client={from:()=>({insert:x=>{s.jobs.push(x);return {select:()=>({single:async()=>err?{error:err}:{data:{id:1}}})};}})};
  const ctx={client,root:{TascoTpaxGcn:G},openSo:SO,lastRec:null,rows:[{so_hs:SO,gcn:'VCX1'}],recBySo:{[SO]:{detail:{ho_so_giay_to:giay}}},ttObjects:()=>obs,phWait:async()=>{await gate;return job;},ckPaint(){s.paint++;},tpToast:t=>s.toast.push(t),loadExtra(){s.extra++;},TI:{hop_dong:''},I:{chev:'',up:''},esc:String,Date,Map,Set};
  vm.createContext(ctx);vm.runInContext(cut('  const gcnPull=new Map();','  async function gcnSession(').replace('const gcnPull=new Map();','var gcnPull=new Map(),pdfVerified=new Map();')+cut('  function sysPdfStatus(','  function dgDocHave(')+';this.save=gcnSave;this.btn=()=>sysPdfButton("S","gcn");this.st=()=>sysPdfStatus("S","gcn");',ctx);
  if(n)ctx.pdfVerified.set(SO+'|gcn',{n,at:Date.now()});return {ctx,s,go};
}
test('bấm lưu: gửi một lệnh đúng mục, bấm liên tiếp không gửi thêm, xong thì ẩn nút',async()=>{
  const f=fx();assert.match(f.ctx.btn(),/data-gcn-save/);const p=f.ctx.save();f.ctx.save();assert.match(f.ctx.btn(),/Đang lưu lên TPAX/);assert.match(f.ctx.btn(),/disabled/);f.go();await p;
  assert.deepEqual(JSON.parse(JSON.stringify(f.s.jobs)),[{kind:'doc_upload',so_hs:'S',changes:{k:'gcn',ma:'TPAX/GTTL/06',label:'Giấy chứng nhận bảo hiểm',src:'contract_gcn'}}]);
  assert.doesNotMatch(f.ctx.btn(),/data-gcn-save/);assert.match(f.ctx.btn(),/Đã lưu vào mục/);assert.equal(f.ctx.st().present,true);assert.equal(f.s.extra,1);assert.equal(f.s.toast.length,1);
});
test('lỗi: giữ nút để lưu lại kèm lý do; extension cũ báo cần 1.35.123; không phải quản trị',async()=>{
  const f=fx({job:{ok:false,msg:'Không có ảnh hợp lệ để tải lên.'}});f.go();await f.ctx.save();assert.match(f.ctx.btn(),/Lưu lại lên TPAX[\s\S]*1\.35\.123/);assert.equal(f.ctx.st().filed,false);
  const g=fx({err:{message:'new row violates row-level security policy'}});await g.ctx.save();assert.match(g.ctx.btn(),/Chỉ tài khoản quản trị/);
});
test('ẩn nút khi TPAX đã có tài liệu ở mục, hoặc hợp đồng không có PDF; hồ sơ nhiều đối tượng thì gắn xe bảo hiểm',async()=>{
  const d=fx({n:0,giay:[{ma_hs:'TPAX/GTTL/06',trang_thai:'D',trang_thai_xoa:'K'}]});assert.doesNotMatch(d.ctx.btn(),/data-gcn-save/);assert.equal(d.ctx.st().present,true);
  assert.match(fx({n:0,giay:[{ma_hs:'TPAX/GTTL/06',trang_thai:'C'},{ma_hs:'TPAX/GTTL/05',trang_thai:'D'}]}).ctx.btn(),/data-gcn-save/);
  const e=fx({n:0});e.ctx.gcnPull.set('S',{state:'error',msg:'TPAX chưa có PDF'});assert.doesNotMatch(e.ctx.btn(),/data-gcn-save/);
  const m=fx({obs:[{dt:'5',lh:'VCX_MAIN'},{dt:'6',lh:'TNDS'}]});m.go();await m.ctx.save();assert.equal(m.s.jobs[0].changes.so_id_doi_tuong,'5');
});
