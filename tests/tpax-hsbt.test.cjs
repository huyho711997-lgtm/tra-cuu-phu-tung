/* b232: Duyệt hồ sơ bồi thường / bảo lãnh. Dữ liệu dựng theo dạng thật của tpax_claims.detail, đã thay tên và số. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const H=require('../tasco-tpax-hsbt.js'),D=require('../tasco-tpax-dg.js'),src=fs.readFileSync(require.resolve('../tasco-tpax-claims.js'),'utf8');
const take=(a,b)=>{const i=src.indexOf(a);assert.ok(i>=0,a);return src.slice(i,src.indexOf(b,i+5));};
const G=(n,ten,trang_thai='D')=>({ma_hs:'TPAX/GTTL/'+n,ten,trang_thai,ngay_bs:'18/12/2026'});
const BT={loai:'XE_TRINH_DUYET_BOI_THUONG',hanh_dong:'BOI_THUONG_BAO_LANH',so_id:'9',bt:'88',tinh_toan:{ls_duyet:{},ls_duyet_ct:[{tien_vtu_duyet:10000000,tien_nhan_cong_duyet:0,tien_khac_duyet:500000}],ls_duyet_ttoan:[{tong_tien_bt_gom_vat:9000000}]}};
const rec=(o={})=>({bien_xe:'47A-000.01',data:{ma_trang_thai:'TPAX/TTHS/08'},detail:{
  ho_so:{so_hs:'S',hieu_luc:'10:00 04/07/2026 - 10:00 04/07/2027',ngay_xr:'13:30 13/12/2026',ngay_tb:'13/12/2026 15:01',so_tien:9000000,gia_tri:'500,000,000',loai_xe:'Xe chở người không kinh doanh vận tải',thanh_toan_phi:'<b>Đã thu 6,300,000 ngày 04/07/2026</b> Đã TT phí',doi_tuong:'47A00001',so_khung:'RLA123',chu_xe:'NGUYỄN VĂN A',gcn:'VCX2607/000001',...o.ho_so},
  ds_vu_tt:[{ngay_xr:'13:30 13/12/2026',pham_vi:'1',ten_pham_vi:'Thuộc phạm vi bảo hiểm',ten_lxe:'NGUYỄN VĂN A',gplx_so:'012345678901',gplx_hang:'B2',gplx_hieu_luc:'27/06/2023',gplx_het_han:'27/06/2033',dangkiem_so:'VA-1',dangkiem_hieu_luc:'16/06/2025',dangkiem_het_han:'15/06/2028',...o.vu}],
  ho_so_giay_to:o.gt||[G('01','Thông báo tai nạn'),G('03','Bằng lái xe'),G('04','Đăng ký xe'),G('05','Đăng kiểm xe'),G('06','Giấy chứng nhận bảo hiểm'),G('14','Biên bản giám định'),G('15','Số khung'),G('17','Tem đăng kiểm'),G('18','Thông số lốp'),G('19','Báo giá'),G('53','Ảnh bên lái trước xe'),G('40','Hợp đồng sửa chữa','K'),G('42','Hóa đơn điện tử','K'),G('21','Bản tường trình','C')],
  thu_huong:o.th||[{ten:'GARA A',tien:9000000,dvi_th:'GARA',pttt:'CK',tk_cmt:'x'}],
  qua_trinh_xu_ly:o.q||[{nd:'Trình phê duyệt chi phí bồi thường kèm bảo lãnh',ngay:'24/12/2026 14:01'},{nd:'Duyệt phương án khắc phục tổn thất :9,000,000',ngay:'24/12/2026 13:57'}]}});
const get=(r,k,v=BT)=>H.checks(r,v).find(x=>x.k===k);

test('nhận đúng loại tờ trình: phương án 06 luôn ở màn Duyệt giá, 08/10 là bồi thường',()=>{
  assert.equal(H.isClaim(BT,'TPAX/TTHS/06','bt_bl'),false);
  assert.equal(H.isClaim(null,'TPAX/TTHS/08',''),true);
  assert.equal(H.isClaim({loai:'XE_TRINH_DUYET_DUYET_GIA'},'TPAX/TTHS/07','pasc'),false);
  assert.equal(H.isClaim(BT,'TPAX/TTHS/11',''),true);
  for(const v of [null,{},{loai:'XE_TRINH_DUYET_DUYET_GIA'}])assert.equal(H.needRead(v,'TPAX/TTHS/08'),true);
  assert.equal(H.needRead(BT,'TPAX/TTHS/08'),false);
  assert.deepEqual(H.expect(BT),{tong_duyet:10500000,tien_bt:9000000});
});
test('chứng từ: giấy sau sửa chữa tách riêng, giấy TPAX yêu cầu thêm mà chưa có thì tính thiếu',()=>{
  let d=H.docs(rec(),[],{},{});
  assert.equal(d.miss.length,0);assert.deepEqual(d.after,['Hợp đồng sửa chữa','Hóa đơn điện tử']);assert.ok(!d.rows.some(r=>/tường trình/.test(r.l)));
  const gt=rec().detail.ho_so_giay_to.filter(x=>!/\/(05|53)$/.test(x.ma_hs)).concat(G('33','Biên bản công an','K'));
  d=H.docs(rec({gt}),[{bt:1,ma_file:'TPAX/GTTL/09',ten:'Biên bản hiện trường'},{bt:2,ma_file:null,k:'',ten:'Ảnh chưa phân loại'}],{x09:{m:'ok'},gplx:{m:'bad',note:'Mờ'}},{});
  assert.deepEqual(d.miss.map(r=>r.k),['dk','x33']);assert.deepEqual(d.soft.map(r=>r.k),['tc','x0']);assert.deepEqual(d.ok.map(r=>r.k),['x09']);
  const v=H.verdict(d,H.checks(rec(),BT),{});assert.equal(v.st,'bad');assert.ok(v.fix.includes('Bằng lái xe: Mờ'));assert.ok(v.fix.includes('Thiếu đăng kiểm xe'));assert.equal(v.clear,false);
});
test('điều kiện: hồ sơ sạch đạt hết, soát đủ thì đủ điều kiện duyệt',()=>{
  const cs=H.checks(rec(),BT);assert.deepEqual(cs.filter(c=>c.st!=='ok'),[]);
  const marks=Object.fromEntries(H.docs(rec(),[],{},{}).rows.map(r=>[r.k,{m:'ok'}]));
  const v=H.verdict(H.docs(rec(),[],marks,{}),cs,{});assert.equal(v.st,'ok');assert.equal(v.clear,true);
});
test('điều kiện: bắt đúng từng lỗi',()=>{
  assert.equal(get(rec({ho_so:{ngay_xr:'09:00 04/07/2026'},vu:{ngay_xr:'09:00 04/07/2026'}}),'hl').st,'bad');
  assert.equal(get(rec({ho_so:{ngay_xr:''},vu:{ngay_xr:''}}),'hl').st,'na');
  assert.equal(get(rec({vu:{dangkiem_het_han:'12/12/2026'}}),'dk0').st,'bad');
  assert.equal(get(rec({vu:{dangkiem_het_han:'13/12/2026'}}),'dk0').st,'ok','hết hạn đúng ngày tổn thất vẫn còn hiệu lực');
  assert.equal(get(rec({vu:{gplx_het_han:'12/12/2026'}}),'gplx0').st,'bad');
  assert.equal(get(rec({vu:{gplx_het_han:'Không thời hạn'}}),'gplx0').st,'ok');
  assert.equal(get(rec({vu:{gplx_hang:'A1'}}),'gplx0').st,'bad');
  assert.equal(get(rec({vu:{gplx_so:''}}),'gplx0').st,'bad');
  assert.equal(get(rec({vu:{gplx_hang:'B1'},ho_so:{loai_xe:'Xe chở người kinh doanh vận tải'}}),'gplx0').st,'warn');
  assert.equal(get(rec({vu:{pham_vi:'0',ten_pham_vi:'Ngoài phạm vi'}}),'pv').st,'bad');
  assert.equal(get(rec({ho_so:{thanh_toan_phi:'Phải thu 4,500,000 · Đã thu 0 · Quá hạn'}}),'phi').st,'bad');
  assert.equal(get(rec({ho_so:{thanh_toan_phi:'Đã thu 1 ngày 20/12/2026 Đã TT phí'}}),'phi').st,'warn');
  assert.equal(get(rec({ho_so:{gia_tri:'8,000,000'}}),'stbh').st,'bad');
  assert.equal(get(rec({th:[]}),'th').st,'warn');assert.equal(get(rec({th:[{ten:'A',tien:0,dvi_th:'GARA'}]}),'tht').st,'warn');
});
test('phương án đã duyệt: nhận cả tờ trình gộp, xóa duyệt, và nhật ký bị cắt 30 dòng',()=>{
  const gop=[{nd:'Duyệt bồi thường: 8,000,000',ngay:'a'},{nd:'Trình phê duyệt giá khắc phục tổn thất kèm bồi thường',ngay:'b'}];
  assert.equal(get(rec({q:gop}),'pa').st,'ok');assert.equal(get(rec({q:gop}),'tien').st,'bad');
  assert.equal(get(rec({q:[{nd:'Hồ sơ S đã được xóa phê duyệt phương án sửa chữa: '},...gop]}),'pa').st,'bad');
  assert.equal(get(rec({q:[{nd:'Mở hồ sơ'}]}),'pa').st,'bad');
  assert.equal(get(rec({q:Array(30).fill({nd:'Lưu ảnh'})}),'pa').st,'na');
});
test('AI đối chiếu chỉ gợi ý: khớp, lệch, sai loại giấy',()=>{
  const a=H.aiCompare(rec(),{by:{dk:[{type:'inspection',fields:{bienSo:'47A-000.01',dkDen:'15/06/2027'}}],gcn:[{type:'insurance',fields:{gcnTnSo:'000001'}}],dkx:[{type:'other',fields:{chuXe:'nguyen van a'}}],gplx:[{type:'other',fields:{}}]}});
  assert.equal(a.dk.st,'bad');assert.match(a.dk.rows[1].t,/15\/06\/2027, TPAX 15\/06\/2028/);assert.equal(a.gcn.st,'ok');assert.match(a.dkx.rows[0].t,/không đúng loại/);assert.equal(a.dkx.rows[1].st,'ok');assert.equal(a.gplx.st,'na');
});

test('ảnh hiện trường: có ảnh thì soát như chứng từ khác, đứng trước ảnh tổng thể',()=>{
  const ht=Array.from({length:8},(_,i)=>({bt:i+1,ma_file:'TPAX/GTTL/51',k:'',ten:'Ảnh hiện trường'}));
  for(const co of ['D','K']){
    const d=H.docs(rec({ho_so:{hien_truong:co}}),ht,{},{}),i=d.rows.findIndex(r=>r.k==='ht');
    assert.equal(d.rows[i].photos.length,8);assert.equal(d.rows[i].st,'wait');assert.equal(d.rows[i+1].k,'tc');
  }
  assert.deepEqual(H.docs(rec({ho_so:{hien_truong:'D'}}),[],{},{}).soft.map(r=>r.k),['ht'],'có giám định hiện trường mà chưa có ảnh: nhắc, không chặn');
  assert.ok(!H.docs(rec({ho_so:{hien_truong:'K'}}),[],{},{}).rows.some(r=>r.k==='ht'),'không giám định hiện trường thì không đòi');
});

function app(r,v,marks={}){
  const st={loaded:true,v,c:v?D.caseOf(v):null,lines:[],docs:marks,view:'giay',conf:[],vuEdit:[],wh:new Map(),busy:'',msg:''},sent=[],toast=[],L={};
  const bg={set innerHTML(x){this.h=x;},get innerHTML(){return this.h;},querySelector:()=>null,addEventListener:(k,f)=>L[k]=f,remove(){}};
  const ctx={openSo:'S',recBySo:{S:r},rows:[{so_hs:'S',trang_thai:'Chờ duyệt HSBT'}],root:{TascoTpaxHsbt:H},DG:()=>D,dgGet:()=>st,plain:D.fold,clean:x=>String(x??'').trim(),esc:String,isDocPh:()=>true,docOf:()=>null,xOf:()=>null,reqOf:()=>null,ph:{so:'S',list:[{bt:1}],busy:false},phBtn:()=>'',
    DGI:{},I:{},TI:{},stPaint(){},tpToast:m=>toast.push(m),dgPaint(){},dgFetch(){},dgGone:async()=>false,setTimeout:()=>0,swipeClose(){},document:{querySelector:()=>null,createElement:()=>bg,body:{appendChild(){}}},dgJob:async(k,c)=>{sent.push([k,c]);return {ok:true,msg:''};}};
  vm.createContext(ctx);vm.runInContext(take('  const stCode=','  const stBack=')+take('  const isWaitingApproval=','  const pendingStatuses')+take('  const capDuyet=','  function capHtml(')+take('  function dgStage(','  async function dgGuard(')+take('  const dgReq=','  /* Mở bản nháp lý do')+take('  /* ---------- b232','  function dgPaint(){')+take('  async function dgApprove(','  async function dgReapprove(')+'\n;Object.assign(globalThis,{hsOn,hsReady,hsNeedRead,docRo,dgRo,hsHtml,hsState,hsApprove})',ctx);
  return {ctx,st,sent,toast,L,bg};
}
const all=r=>Object.fromEntries(H.docs(r,[],{},{}).rows.map(x=>[x.k,{m:'ok'}]));
test('màn hình: chưa đọc tờ trình thì soát được nhưng không duyệt / trả được; giá luôn khóa',()=>{
  const r=rec(),a=app(r,{...BT,loai:'XE_TRINH_DUYET_DUYET_GIA',hanh_dong:'PHUONG_AN'});
  assert.equal(a.ctx.hsOn('S'),true);assert.equal(a.ctx.dgRo('S'),true);assert.equal(a.ctx.docRo('S'),false);assert.equal(a.ctx.hsReady('S'),false);
  const h=a.ctx.hsHtml('S','');assert.match(h.act,/data-dg-return disabled/);assert.match(h.act,/data-dg-fetch/);assert.doesNotMatch(h.act,/data-hs-go/);
  a.ctx.hsApprove();assert.equal(a.bg.h,undefined);
});
test('duyệt: còn vấn đề phải bật xác nhận; gửi đúng tiền và loại của tờ trình, không lưu giá; duyệt xong khóa lại',async()=>{
  const r=rec(),a=app(r,BT);a.ctx.hsApprove();
  assert.match(a.bg.h,/data-f-go disabled/);assert.match(a.bg.h,/data-f-ack/);
  const go={target:{closest:s=>s==='[data-f-go]'?{}:null}};
  await a.L.click(go);assert.equal(a.sent.length,0);
  a.L.change({target:{checked:true,matches:s=>s==='[data-f-ack]'}});assert.doesNotMatch(a.bg.h,/data-f-go disabled/);
  await a.L.click(go);assert.equal(a.sent.length,1);const [k,c]=a.sent[0];
  assert.equal(k,'dg_approve');assert.equal(c.loai_duyet,'bt_bl');assert.equal(c.loai_trinh,'bt_bl');assert.deepEqual({...c.expect},{tong_duyet:10500000,tien_bt:9000000});
  assert.equal(a.ctx.hsReady('S'),false);assert.doesNotMatch(a.ctx.hsHtml('S','').act,/data-hs-go|data-dg-return/);
});
test('duyệt: hồ sơ soát đủ thì không cần xác nhận thêm; tờ trình đổi giữa chừng thì dừng',async()=>{
  const r=rec(),a=app(r,BT,all(r));a.ctx.hsApprove();assert.doesNotMatch(a.bg.h,/data-f-ack|data-f-go disabled/);
  a.st.c={...a.st.c,bt:'99'};await a.L.click({target:{closest:s=>s==='[data-f-go]'?{}:null}});assert.equal(a.sent.length,0);assert.match(a.toast[0],/đã thay đổi/);
});
test('màn hình: ảnh hiện trường loại Toàn cảnh được đưa vào; duyệt cấp phối hợp không ghi là đã duyệt xong',()=>{
  const v={...BT,tinh_toan:{...BT.tinh_toan,ls_duyet:{ngay_duyet:'24/12/2026',nsd_duyet_ten:'Người A',phe_duyet:'Phối hợp/kiểm tra'}}},a=app(rec(),v);
  a.ctx.isDocPh=x=>x.loai==='TL';a.ctx.ph.list=[{bt:1,loai:'TC',ma_file:'TPAX/GTTL/51',nhom_anh:'Ảnh hiện trường'},{bt:2,loai:'TC',ma_file:null,nhom_anh:'Ảnh hiện trường'},{bt:3,loai:'TT',ma_file:'TPAX/HMTT/XCG/1',nhom_anh:'Hông xe'}];
  const s=a.ctx.hsState('S');assert.deepEqual(Array.from(s.ds.rows.find(r=>r.k==='ht').photos,p=>p.bt),[1,2]);
  const h=a.ctx.hsHtml('S','');assert.match(h.body,/Ảnh hiện trường<\/b><small>2 ảnh/);assert.match(h.top,/Đã duyệt bước phối hợp\/kiểm tra/);assert.match(h.top,/TPAX vẫn ghi/);assert.doesNotMatch(h.act,/data-hs-go/);
  v.tinh_toan.ls_duyet.phe_duyet='Phê duyệt';a.st.c=D.caseOf(v);assert.match(a.ctx.hsHtml('S','').top,/Hồ sơ bồi thường đã được duyệt/);
});
test('b235: đã duyệt cấp phối hợp mà hồ sơ còn chờ thì vẫn đánh dấu được chứng từ, không duyệt / trả lần nữa; hết chờ thì khóa',()=>{
  const v={...BT,tinh_toan:{...BT.tinh_toan,ls_duyet:{ngay_duyet:'24/12/2026',nsd_duyet_ten:'Người A',phe_duyet:'Phối hợp/kiểm tra'}}},r=rec(),a=app(r,v);
  a.ctx.ph.list=[{bt:1,loai:'TC',ma_file:'TPAX/GTTL/51',nhom_anh:'Ảnh hiện trường'},{bt:2,loai:'TC',ma_file:'TPAX/GTTL/53',nhom_anh:'Ảnh bên lái trước xe'}];
  let h=a.ctx.hsHtml('S','');assert.equal(a.ctx.docRo('S'),false);assert.equal(a.ctx.dgRo('S'),true);
  for(const k of ['ht','tc'])for(const m of ['ok','bad'])assert.match(h.body,new RegExp('data-dgd-m="'+k+'\\|'+m+'" aria-pressed="false">'));
  assert.doesNotMatch(h.act,/data-hs-go|data-dg-return/);assert.doesNotMatch(h.top,/Chỉ xem/);
  a.ctx.rows[0].trang_thai='Đã duyệt bảo lãnh';r.data.ma_trang_thai='TPAX/TTHS/11';
  h=a.ctx.hsHtml('S','');assert.equal(a.ctx.docRo('S'),true);assert.match(h.body,/data-dgd-m="ht\|ok" aria-pressed="false" disabled/);assert.match(h.top,/Chỉ xem/);
});
test('b235: banner nói rõ cấp đã duyệt và cấp đang chờ khi có dữ liệu cấp duyệt',()=>{
  const v={...BT,tinh_toan:{...BT.tinh_toan,ls_duyet:{ngay_duyet:'24/12/2026',nsd_duyet_ten:'Người A',phe_duyet:'Phối hợp/kiểm tra'}}},a=app(rec(),v);
  a.ctx.rows[0].duyet={cho:3,cap:[{c:2,ok:1},{c:3,n:6,cuoi:1}]};assert.match(a.ctx.hsHtml('S','').top,/Đã duyệt LV2, đang chờ LV3/);
});

test('b394: tiền thụ hưởng ghi rõ hai số và chênh; tính cả VAT; 0 đ báo riêng; thiếu tài khoản không che lệch tiền',()=>{
  // hồ sơ 47A28327 (0010692): TPAX ghi thụ hưởng gara 0 đ, tờ trình 12.469.120 đ
  const BT2={...BT,tinh_toan:{...BT.tinh_toan,ls_duyet_ttoan:[{tong_tien_bt_gom_vat:12469120}]}};
  const z=get(rec({th:[{ten:'CONG TY TNHH TOYOTA BUON MA THUOT',tien:0,tien_chua_vat:0,tien_thue:0,dvi_th:'GARA',pttt:'CK',tk_cmt:'1'}]}),'tht',BT2);
  assert.equal(z.st,'warn');assert.equal(z.t,'Thụ hưởng đang ghi 0 đ, bồi thường 12.469.120 đ');assert.match(z.s,/chưa phân bổ tiền.*theo tờ trình: 12\.469\.120 đ/);
  assert.equal(get(rec({th:[{ten:'G',tien:0,dvi_th:'GARA',pttt:'CK',tk_cmt:'1'}]}),'th',BT2).st,'ok');
  // tiền hồ sơ trước VAT, thụ hưởng gồm VAT (Kế toán duyệt): khớp
  const vat=get(rec({th:[{ten:'G',tien:'1,744,200',tien_chua_vat:'1615000',tien_thue:'129200',dvi_th:'GARA',pttt:'CK',tk_cmt:'1'}],ho_so:{so_tien:1615000}}),'tht',null);
  assert.equal(vat.st,'ok');assert.match(vat.s,/gồm thuế VAT 129\.200 đ/);assert.match(vat.s,/theo hồ sơ/);
  // lệch thật: ghi số và chênh
  const off=get(rec({th:[{ten:'G',tien:6245000,dvi_th:'GARA',pttt:'CK',tk_cmt:'1'}]}),'tht',{...BT,tinh_toan:{...BT.tinh_toan,ls_duyet_ttoan:[{tong_tien_bt_gom_vat:6213500}]}});
  assert.equal(off.t,'Thụ hưởng 6.245.000 đ cao hơn bồi thường 6.213.500 đ, chênh 31.500 đ');
  const lo=get(rec({th:[{ten:'A',tien:5000000,dvi_th:'GARA',pttt:'CK',tk_cmt:'1'},{ten:'B',tien:3000000,dvi_th:'KHACHHANG',pttt:'TM'}]}),'tht');
  assert.equal(lo.t,'Thụ hưởng 8.000.000 đ thấp hơn bồi thường 9.000.000 đ, chênh 1.000.000 đ');
  // thiếu số tài khoản và lệch tiền cùng lúc: cả hai đều hiện
  const r=rec({th:[{ten:'A',tien:100,dvi_th:'GARA',pttt:'CK',tk_cmt:''}]});
  assert.equal(get(r,'th').t,'Thụ hưởng thiếu số tài khoản');assert.equal(get(r,'tht').st,'warn');
  assert.equal(get(rec(),'tht').t,'Thụ hưởng khớp tiền bồi thường');assert.equal(get(rec(),'th').st,'ok');
});
