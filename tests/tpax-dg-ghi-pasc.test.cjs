/* b271: chỉ ghi phương án (dg_save) khi đang duyệt PASC. Dữ liệu theo dạng thật của tờ trình dg: và tpax_claims, đã thay số. */
const test=require('node:test'),assert=require('node:assert/strict');
const D=require('../tasco-tpax-dg.js');
const rec=nd=>({detail:{qua_trinh_xu_ly:nd?[{nd}]:[]}});
const W=(hd,role,code,nd)=>D.writeMode(rec(nd),{hanh_dong:hd,vai_tro:role},code);
test('chỉ ghi khi tờ trình duyệt phương án thuần, đang 06 và mình là Duyệt chính',()=>{
  assert.deepEqual([W('PHUONG_AN','Duyệt chính','TPAX/TTHS/06').write,W('PHUONG_AN','Duyệt chính','TPAX/TTHS/06').sure],[true,true]);
});
test('b273: tờ trình phương án kèm bồi thường / bảo lãnh vẫn ghi PASC như PHUONG_AN',()=>{
  for(const hd of ['PHUONG_AN_BOI_THUONG_BAO_LANH','PHUONG_AN_BOI_THUONG','PHUONG_AN_BAO_LANH']){
    const w=W(hd,'Duyệt chính','TPAX/TTHS/06');assert.equal(w.write,true,hd);assert.equal(w.sure,true,hd);
    assert.equal(W(hd,'Phối hợp/kiểm tra','TPAX/TTHS/06').write,false,hd);
  }
  assert.match(W('PHUONG_AN_BOI_THUONG_BAO_LANH','Duyệt chính','TPAX/TTHS/06').why,/phương án kèm bồi thường, bảo lãnh với vai trò Duyệt chính/);
});
test('tờ trình chỉ bồi thường / bảo lãnh: không ghi, chắc chắn',()=>{
  for(const hd of ['BOI_THUONG_BAO_LANH','BOI_THUONG']){
    const w=W(hd,'Duyệt chính','TPAX/TTHS/06');assert.equal(w.write,false,hd);assert.equal(w.sure,true,hd);assert.match(w.why,/không ghi phương án/);
  }
});
test('Phối hợp/kiểm tra hoặc không ở 06: không ghi',()=>{
  const p=W('PHUONG_AN','Phối hợp/kiểm tra','TPAX/TTHS/06');assert.equal(p.write,false);assert.equal(p.sure,true);assert.match(p.why,/Phối hợp\/kiểm tra/);
  const s=W('PHUONG_AN','Duyệt chính','TPAX/TTHS/08');assert.equal(s.write,false);assert.equal(s.sure,true);
});
test('thiếu hanh_dong thì theo dòng Trình mới nhất trong nhật ký; thiếu hết thì chưa chắc, mặc định không ghi',()=>{
  assert.equal(W('','Duyệt chính','TPAX/TTHS/06','Trình phê duyệt giá khắc phục tổn thất').write,true);
  const kem=W('','Duyệt chính','TPAX/TTHS/06','Trình phê duyệt giá khắc phục tổn thất kèm bồi thường, bảo lãnh');assert.equal(kem.write,true);assert.equal(kem.src,'nhật ký hồ sơ');
  const bt=W('','Duyệt chính','TPAX/TTHS/06','Trình phê duyệt chi phí bồi thường kèm bảo lãnh');assert.equal(bt.write,false);assert.equal(bt.sure,true);
  for(const w of [W('','Duyệt chính','TPAX/TTHS/06'),W('PHUONG_AN','','TPAX/TTHS/06'),W('PHUONG_AN','Duyệt chính','')]){assert.equal(w.write,false);assert.equal(w.sure,false);}
});
test('asStored bỏ mọi sửa trên app: tổng và tiền bồi thường khớp số TPAX đang lưu',()=>{
  const v={hang_muc:[{hang_muc:'H',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',stt:1,ten_hang_muc:'Ốp bạc cản sau',thay_the_sc:'S',tien_vtu_dx:0,tien_vtu_duyet:0,tien_nhan_cong_dx:0,tien_nhan_cong_duyet:0,tien_khac_dx:350000,tien_khac_duyet:350000,tien_giam_gia:52500}],
    bang_gia:{vcx:{pt_giam_gia_khac:15}},tinh_toan:{ls_duyet:{},ls_duyet_ct:[{hang_muc:'H',lh_nv:'VCX_MAIN',so_id_doi_tuong:'1',tl_giam_gia_khac:15}],ls_duyet_pt_ad_thue_mien_thuong:[],ls_duyet_ttoan:[{tong_tien_bt:297500}]}};
  const L=D.toRows(v),c=D.caseOf(v);L[0].a.son=0;L[0].ok=true;L[0].pa='T';D.refresh(L[0]);
  const S=L.map(D.asStored);
  assert.equal(S[0].a.son,350000);assert.equal(S[0].pa,'S');assert.equal(S[0].ok,false);assert.equal(L[0].a.son,0);   // không đổi dòng gốc
  assert.equal(D.breakdown(S,c,null).bt,297500);
});

test('b286: cấp LV2 được sửa giá dù vai trò Phối hợp/kiểm tra; loại tờ trình và trạng thái vẫn chặn',()=>{
  const L=(hd,cap,code)=>D.writeMode(rec(),{hanh_dong:hd,vai_tro:'Phối hợp/kiểm tra',cap},code);
  assert.equal(L('PHUONG_AN',2,'TPAX/TTHS/06').write,true);
  assert.equal(L('PHUONG_AN',3,'TPAX/TTHS/06').write,false);
  assert.equal(L('BOI_THUONG',2,'TPAX/TTHS/06').write,false);
  assert.equal(L('PHUONG_AN',2,'TPAX/TTHS/09').write,false);
  assert.equal(D.caseOf({tinh_toan:{ls_duyet:{stt:2}}}).cap,2);
});
