// b433: tab Duyệt giá — nút "Tải lại" phương án mới nhất từ TPAX trong khối Hạng mục.
// Chỉ đọc (dg_load), giữ phần đã chỉnh của dòng còn lại, báo dòng mới / đổi / bị bỏ và bắt duyệt lại dòng mới, dòng đổi.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const D=require('../tasco-tpax-dg.js'),src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i));};
const H=(stt,hm,ten,pa,vt,son)=>({stt,hang_muc:hm,ten_hang_muc:ten,thay_the_sc:pa,muc_do_ten:'',lh_nv:'VCX',so_id_doi_tuong:'1',
  tien_vtu_dx:vt,tien_vtu_duyet:vt,tien_nhan_cong_dx:0,tien_nhan_cong_duyet:0,tien_khac_dx:son,tien_khac_duyet:son});
const V=(at,hm)=>({so_hs:'S',so_id:'9',bt:'1',at,hanh_dong:'PHUONG_AN',hang_muc:hm,bang_gia:{},tinh_toan:{ls_duyet:{}}});
const V1=V('2026-12-30T01:00:00Z',[H(1,'A','Lazang trước phải','T',1748664,0),H(2,'B','Lốc lạnh','S',0,300000),H(3,'C','Lốp trước phải','T',1472322,0),H(4,'E','Gương chiếu hậu trái','T',900000,0)]);
// TPAX đổi: B sửa chữa -> thay thế, C đổi tiền đề xuất, E bị bỏ, thêm F
const V2=V('2026-12-30T04:10:00Z',[H(1,'A','Lazang trước phải','T',1748664,0),H(2,'B','Lốc lạnh','T',2500000,0),H(3,'C','Lốp trước phải','T',1600000,0),H(5,'F','Cản trước','T',3200000,0)]);

test('reloadDiff: mới thêm, bị bỏ, đổi phương án, đổi đề xuất; dòng không đổi đếm riêng',()=>{
  const a=D.toRows(V1),b=D.toRows(V2);a[3].ok=true;
  const d=D.reloadDiff(D.snapRows(a),b);
  assert.deepEqual(d.added.map(x=>x.name),['Cản trước']);
  assert.deepEqual(d.removed.map(x=>[x.name,x.wasOk]),[['Gương chiếu hậu trái',true]]);
  assert.deepEqual(d.changed.map(x=>[x.name,x.why.join()]),[['Lốc lạnh','pa,dx'],['Lốp trước phải','dx']]);
  assert.deepEqual(d.changed[0].pa,['S','T']);assert.deepEqual(d.changed[1].dx,[1472322,1600000]);
  assert.equal(d.same,1);assert.equal(D.reloadCount(d),4);
  assert.equal(D.reloadCount(D.reloadDiff(D.toRows(V1),D.toRows(V1))),0);
});
test('reloadDiff không coi phần anh đã chỉnh là thay đổi của TPAX',()=>{
  const a=D.toRows(V1);D.setAmount(a[0],'vt',1500000);a[0].ok=true;
  assert.equal(D.reloadCount(D.reloadDiff(a,D.toRows(V1))),0);
});
test('applyWork: dòng đã chỉnh giá mà TPAX đổi thì hỏi giữ giá; dòng chỉ bấm duyệt thì bỏ dấu duyệt, không hỏi',()=>{
  const a=D.toRows(V1);D.setAmount(a[2],'vt',1400000);a[2].ok=true;a[1].ok=true;
  const b=D.toRows(V2),conf=D.applyWork(b,D.workOf(a));
  assert.deepEqual(conf.map(x=>x.name),['Lốp trước phải']);assert.equal(b[1]._work,undefined);assert.equal(b[1].ok,false);
});
test('reloadMark: bỏ dấu đã duyệt ở dòng mới / dòng đổi, kể cả dòng đang chờ chọn giữ giá',()=>{
  const b=D.toRows(V2);b.forEach(l=>{l.ok=true;});b[2]._work={ok:true,a:{vt:1500000}};b[2].ok=false;
  const d=D.reloadDiff(D.toRows(V1),b),n=D.reloadMark(b,d);
  assert.equal(n,2);   // B và F (C đang chờ chọn giữ giá)
  assert.equal(b[0].ok,true);assert.equal(b[1].ok,false);assert.equal(b[3].ok,false);
  assert.equal(b[2]._work.ok,false);D.useWork(b[2]);assert.equal(b[2].ok,false);assert.equal(b[2].a.vt,1500000);
});

function fx({fail}={}){
  const db={'dg:S':V1},jobs=[],ups=[];
  const client={from:t=>{let k='';const q={select:()=>q,in:()=>q,order:()=>q,gte:()=>q,eq:(c,v)=>{if(c==='k')k=v;return q;},limit:async()=>({data:[]}),
    maybeSingle:async()=>({data:t==='tpax_catalog'?(db[k]?{v:db[k]}:null):{ma:'TPAX/TTHS/06',trang_thai:'Chờ duyệt PASC'}}),
    upsert:async x=>{ups.push(x);db[x.k]=x.v;return {};}};return q;}};
  const rec={data:{ma_trang_thai:'TPAX/TTHS/06'}},st={loaded:false,lines:[],conf:[],vuEdit:[],docs:{},f:'all',onlyCh:false,kho:'',wh:new Map()};
  let painted=0;
  const ctx={client,openSo:'S',dvTab:'duyet',recBySo:{S:rec},rows:[{so_hs:'S',trang_thai:'Chờ duyệt PASC'}],clean:String,plain:D.fold,esc:String,stPaint(){},dgGet:()=>st,DG:()=>D,
    DGI:{sync:'↻',warn:'!',ok:'✓',ret:'↩',lock:'♙',zalo:'◯',shield:'✓'},TI:{ho_so:'',duyet:''},syPull(){},dgPaint(){painted++;},loadExtra:async()=>true,Map,Set,Date,
    dgDirty(){ctx.dirty=(ctx.dirty||0)+1;},dgRo:()=>false,
    dgJob:async(k,c)=>{jobs.push(k);if(k==='dg_load'){if(fail)return {ok:false,msg:fail};db['dg:S']=V2;return {ok:true,msg:'Đã đọc 4 hạng mục.'};}return {ok:true};}};
  vm.createContext(ctx);
  vm.runInContext(take('  const stCode=','  const stBack=')+take('  const isWaitingApproval=','  const pendingStatuses')+take('  async function dgLoad(','  /* Nguồn TPAX đã đổi')+take('  async function dgFetch(','  const dgLine=')+';this.load=dgLoad;this.fetch=dgFetch;',ctx);
  return {ctx,st,db,jobs,ups,painted:()=>painted};
}
test('Tải lại: chỉ gửi dg_load, giữ giá đã chỉnh ở dòng còn lại, bắt duyệt lại dòng đổi, báo đủ 3 loại',async()=>{
  const f=fx();await f.ctx.load('S');
  const A=f.st.lines[0];D.setAmount(A,'vt',1600000);A.ok=true;f.st.lines[1].ok=true;f.st.lines[3].ok=true;
  f.db['dgw:S']={at:'2026-12-30T02:00:00Z',bt:'1',work:D.workOf(f.st.lines),vuEdit:[]};
  await f.ctx.fetch({manual:true});
  assert.deepEqual(f.jobs,['dg_load']);                       // không ghi gì lên TPAX
  const by=n=>f.st.lines.find(l=>l.name===n);
  assert.equal(by('Lazang trước phải').ok,true);assert.equal(D.sum(by('Lazang trước phải').a),1600000);
  assert.equal(by('Lốc lạnh').ok,false);assert.equal(by('Cản trước').ok,false);
  assert.equal(f.st.rl.added.length,1);assert.equal(f.st.rl.removed.length,1);assert.equal(f.st.rl.changed.length,2);
  assert.equal(f.st.rl.removed[0].wasOk,true);assert.equal(f.st.rl.at,'2026-12-30T04:10:00Z');
  assert.equal(f.st.conf.length,0);                          // Lốc lạnh chỉ được bấm duyệt, không chỉnh giá: không hỏi giữ giá
  assert.equal(f.ctx.dirty,1);                               // lưu lại bản làm dở (dấu đã duyệt đã bỏ)
  assert.equal(f.st.msg||'','');assert.equal(f.st.busy,'');assert.equal(f.st.rlErr,'');
});
test('Tải lại mà TPAX không đổi: báo không có thay đổi, không bỏ dấu duyệt',async()=>{
  const f=fx();await f.ctx.load('S');f.st.lines[0].ok=true;
  f.ctx.dgJob=async k=>{f.jobs.push(k);return {ok:true,msg:'ok'};};
  await f.ctx.fetch({manual:true});
  assert.equal(f.st.rl,null);assert.ok(f.st.rlNone>0);assert.equal(f.ctx.dirty||0,0);
});
test('Tải lại lỗi: báo ngay tại thanh phương án, giữ nguyên dữ liệu đang duyệt',async()=>{
  const f=fx({fail:'Máy trung gian không phản hồi.'});await f.ctx.load('S');f.st.lines[0].ok=true;
  await f.ctx.fetch({manual:true});
  assert.equal(f.st.rlErr,'Máy trung gian không phản hồi.');assert.equal(f.st.lines.length,4);assert.equal(f.st.lines[0].ok,true);assert.equal(f.st.msg||'','');
});
test('lệnh đọc tự động (không phải bấm Tải lại) giữ cách báo cũ',async()=>{
  const f=fx();await f.ctx.load('S');await f.ctx.fetch();
  assert.match(f.st.msg,/^✓ Đã đọc 4 hạng mục/);assert.equal(f.st.rl,undefined);
});

function ui(){
  const v=V2,lines=D.toRows(v);
  const st={loaded:true,v,c:{...D.caseOf(v),hanh_dong:'PHUONG_AN',vai_tro:'Duyệt chính'},lines,kho:'',f:'all',onlyCh:false,conf:[],vuEdit:[],wh:new Map(),docs:{},view:'gia'};
  st.rl={...D.reloadDiff(D.toRows(V1),lines),at:v.at};
  const ctx={rows:[{so_hs:'S',trang_thai:'Chờ duyệt PASC'}],plain:D.fold,stPaint(){},openSo:'S',recBySo:{S:{data:{ma_trang_thai:'TPAX/TTHS/06'}}},root:{TascoTpaxReview:{info:()=>({})}},dgGet:()=>st,DG:()=>D,
    document:{querySelector:()=>null},ttEditing:()=>false,dgWarehouse(){},dgDirty(){},dgPaint(){},tpToast(){},Map,Set,Date,
    DGI:{repair:'',replace:'',ok:'✓',ret:'↩',warn:'!',sync:'↻',zalo:'◯',shield:'✓',lock:'♙'},I:{x:'×'},TI:{ho_so:'',duyet:''},esc:String,clean:String,ago:()=>''};
  vm.createContext(ctx);
  vm.runInContext(take('  const stCode=','  const stBack=')+take('  const isWaitingApproval=','  const pendingStatuses')+take('  function dgStage(','  function dgPaint()')+';this.html=dgHtml;this.readAt=dgReadAt;',ctx);
  return {ctx,st};
}
test('giao diện: thanh phương án có giờ đọc và nút Tải lại; thẻ thay đổi nhóm Mới / Đổi / Bị bỏ; nhãn trên từng hạng mục',()=>{
  const f=ui(),h=f.ctx.html({});
  assert.match(h,/class="tp-dg-src"[\s\S]*Phương án trên TPAX[\s\S]*Đọc lúc[\s\S]*data-dg-reload/);
  assert.match(h,/Phương án đã đổi 4 hạng mục[\s\S]*3 hạng mục cần duyệt lại/);
  assert.match(h,/tp-dg-rlg is-new[\s\S]*Cản trước[\s\S]*Thay thế · ĐX 3\.200\.000/);
  assert.match(h,/tp-dg-rlg is-ch[\s\S]*Lốc lạnh[\s\S]*Sửa chữa → Thay thế · ĐX 300\.000 → 2\.500\.000/);
  assert.match(h,/tp-dg-rlg is-del[\s\S]*Gương chiếu hậu trái/);
  assert.equal((h.match(/class="tp-dg-c[^"]*is-rl/g)||[]).length,3);
  assert.match(h,/<span class="tp-dg-rlt is-new">Mới thêm<\/span>Cản trước/);
  assert.match(h,/data-dg-rl-only aria-pressed="false">Chỉ xem 3 hạng mục cần duyệt lại/);
  f.st.rlOnly=true;const h2=f.ctx.html({});
  assert.match(h2,/<em class="tp-ck-n">3\/4<\/em>/);assert.doesNotMatch(h2,/data-dg-open="A\|VCX\|1#0"/);
  f.st.rl=null;f.st.rlErr='Máy trung gian không phản hồi.';const h3=f.ctx.html({});
  assert.match(h3,/tp-dg-src is-err[\s\S]*Máy trung gian không phản hồi\.[\s\S]*Thử lại/);assert.doesNotMatch(h3,/tp-dg-rlc/);
  f.st.rlErr='';f.st.rlNone=Date.now();assert.match(f.ctx.html({}),/tp-dg-src is-same[\s\S]*Không có thay đổi so với bản đang duyệt/);
});
test('nút Tải lại vẫn có ở tờ trình đã duyệt (chỉ đọc), khóa khi đang chạy lệnh khác',()=>{
  const f=ui();f.st.rl=null;f.st.c.approved=true;assert.match(f.ctx.html({}),/data-dg-reload aria-label="Tải lại phương án mới nhất từ TPAX">/);
  f.st.c.approved=false;f.st.busy='save';assert.match(f.ctx.html({}),/data-dg-reload aria-label="Tải lại phương án mới nhất từ TPAX" disabled/);
});
test('bấm Tải lại / ẩn thẻ / chỉ xem cần duyệt lại được nối vào bộ xử lý click',()=>{
  assert.match(src,/\[data-dg-reload\]'\)\)\{dgFetch\(\{manual:true\}\)/);
  assert.match(src,/\[data-dg-rl-x\]'\)\)\{const st=dgGet\(openSo\);st\.rl=null;st\.rlOnly=false;dgPaint\(\)/);
  assert.match(src,/\[data-dg-rl-only\]'\)\)\{const st=dgGet\(openSo\);st\.rlOnly=!st\.rlOnly;dgPaint\(\)/);
});
