/* Màn duyệt hồ sơ bồi thường trên app (b131), giữ đúng các chức năng của "Màn hình duyệt hồ sơ" trên extension TPAX.
   Phần thuần, không đụng DOM/mạng (test được bằng Node): 9 giấy tờ bắt buộc, đánh giá hợp lệ + ghi chú nhanh, kiểm tra
   Thông tin tai nạn / Đánh giá tổn thất khớp giấy tờ, bảng duyệt giá, gán nơi sửa hàng loạt, tin Zalo, điều kiện Hoàn tất.
   Nguồn dữ liệu: dòng tpax_claims (detail do extension đồng bộ mỗi 5 phút, ton_that) + khung duyệt giá (tpax_catalog k=price:<số hồ sơ>). */
(function(root,factory){
  const m=factory();
  if(typeof module==='object'&&module.exports)module.exports=m;
  else root.TascoTpaxReview=m;
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const plain=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim();
  const clean=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  const num=v=>{if(v==null||v==='')return null;const n=typeof v==='number'?v:Number(String(v).replace(/[^\d.-]/g,''));return Number.isFinite(n)?n:null;};
  const fmt=n=>n==null?'—':Math.round(n).toLocaleString('vi-VN');

  /* 9 giấy tờ bắt buộc, cùng danh sách và thứ tự với tab "Duyệt giấy tờ" của extension (giay-to-bat-buoc.js).
     ma: mã mục "Hồ sơ giấy tờ" TPAX/GTTL/xx (mặt sau xx-1 gộp chung). */
  const REQ=[
    {k:'gplx',ma:'03',l:'Bằng lái xe'},
    {k:'dk',ma:'05',l:'Đăng kiểm xe'},
    {k:'dkx',ma:'04',l:'Đăng ký xe'},
    {k:'sk',ma:'15',l:'Số khung'},
    {k:'tem',ma:'17',l:'Tem đăng kiểm'},
    {k:'bg',ma:'19',l:'Báo giá'},
    {k:'gcn',ma:'06',l:'Giấy chứng nhận bảo hiểm'},
    {k:'tb',ma:'01',l:'Thông báo tai nạn'},
    {k:'bb',ma:'14',l:'Biên bản giám định'}
  ];
  /* Ghi chú nhanh (chạm là điền). "Chưa có bằng lái VNeID" là lựa chọn người dùng yêu cầu thêm ở extension (14/12). */
  const NOTES={
    _:['Ảnh mờ, cần chụp lại','Thiếu mặt sau','Không đúng xe trong hồ sơ','Ảnh bị cắt, không đủ thông tin'],
    gplx:['Chưa có bằng lái VNeID','Bằng lái hết hạn','Hạng bằng không phù hợp loại xe','Thiếu mặt sau','Ảnh mờ, cần chụp lại'],
    dk:['Đăng kiểm hết hạn','Thiếu mặt sau','Ảnh mờ, cần chụp lại'],
    dkx:['Thiếu mặt sau','Biển số không khớp hồ sơ','Ảnh mờ, cần chụp lại'],
    sk:['Số khung không khớp đăng ký','Ảnh mờ, không đọc được số'],
    tem:['Tem hết hạn','Ảnh mờ, không đọc được số tem'],
    bg:['Báo giá chưa có dấu gara','Báo giá chưa đủ hạng mục','Báo giá không rõ đơn giá'],
    gcn:['GCN hết hiệu lực','GCN không đúng xe'],
    tb:['Thiếu chữ ký','Thông tin chưa khớp hồ sơ'],
    bb:['Thiếu chữ ký','Thông tin chưa khớp hồ sơ']
  };
  const notesFor=k=>NOTES[k]||NOTES._;
  const baseMa=ma=>{const m=/GTTL\/(\d+)/.exec(String(ma||''));return m?m[1]:'';};
  const yes=v=>v===1||v==='1'||v===true;
  const no=v=>v===0||v==='0'||v===false;

  /* Trạng thái từng giấy tờ bắt buộc theo detail.ho_so_giay_to (trang_thai D = đã bổ sung, C = chưa, K = không yêu cầu;
     hop_le 1/0/null) và đánh giá đang làm dở trên app (rv.docs[k] = {st:'ok'|'bad'|'', note}). */
  function docs(rec,rv){
    const list=Array.isArray(rec?.detail?.ho_so_giay_to)?rec.detail.ho_so_giay_to:[];
    const r=rv&&rv.docs||{};
    return REQ.map(q=>{
      const rows=list.filter(x=>x&&x.trang_thai_xoa!=='C'&&baseMa(x.ma_hs)===q.ma);
      const got=rows.filter(x=>x.trang_thai==='D');
      const tp=got.some(x=>no(x.hop_le))?'bad':got.length&&got.every(x=>yes(x.hop_le))?'ok':'';
      const tpNote=got.map(x=>clean(x.ghi_chu)).filter(Boolean).join('; ');
      const mine=r[q.k]||{};
      const st=mine.st!==undefined&&mine.st!==null?mine.st:tp;
      const note=mine.note!==undefined?String(mine.note||''):tpNote;
      const have=got.length>0;
      const state=!have?'miss':st==='bad'?'bad':st==='ok'?'ok':'have';
      return {k:q.k,ma:q.ma,l:q.l,have,state,st,note,tp,tpNote,rows:got.map(x=>({ma:x.ma_hs,ten:clean(x.ten),hop_le:x.hop_le,ghi_chu:clean(x.ghi_chu),ngay:x.ngay_bs||''})),changed:(mine.st!==undefined&&(mine.st||'')!==(tp||''))||(mine.note!==undefined&&String(mine.note||'')!==tpNote)};
    });
  }
  /* Giấy tờ khác đã bổ sung trên TPAX (ngoài 9 mục bắt buộc), để người duyệt xem đủ */
  function otherDocs(rec){
    const req=new Set(REQ.map(q=>q.ma)),list=Array.isArray(rec?.detail?.ho_so_giay_to)?rec.detail.ho_so_giay_to:[];
    const seen=new Map();
    list.forEach(x=>{if(!x||x.trang_thai!=='D'||req.has(baseMa(x.ma_hs)))return;const t=clean(x.ten);if(t&&!seen.has(t))seen.set(t,{ma:x.ma_hs,ten:t,hop_le:x.hop_le});});
    return [...seen.values()];
  }

  /* ---------- ngày ---------- */
  function parseDate(s){
    s=String(s??'').trim();if(!s)return null;
    let m=/^(\d{4})(\d{2})(\d{2})$/.exec(s);if(m)return mk(+m[1],+m[2],+m[3]);
    m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);if(m)return mk(+m[1],+m[2],+m[3]);
    m=/(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);if(m)return mk(+m[3],+m[2],+m[1]);
    return null;
  }
  function mk(y,mo,d){if(y<1990||y>2200||mo<1||mo>12||d<1||d>31)return null;const t=Date.UTC(y,mo-1,d);return t;}
  /* "17/12/2025 - 17/12/2030" hoặc "14:11 20/12/2025 - 14:11 20/12/2026" */
  function parseRange(s){
    const p=String(s??'').split(/\s+-\s+/);if(p.length<2)return null;
    const a=parseDate(p[0]),b=parseDate(p.slice(1).join(' - '));
    return a||b?{from:a,to:b}:null;
  }
  const dmy=t=>{if(t==null)return '';const d=new Date(t);return String(d.getUTCDate()).padStart(2,'0')+'/'+String(d.getUTCMonth()+1).padStart(2,'0')+'/'+d.getUTCFullYear();};

  /* Giá trị đầu tiên có trong các nguồn (vụ tổn thất, ho_so, dòng danh sách) */
  function pick(rec,keys){
    const d=rec?.detail||{},vu=(Array.isArray(d.ds_vu_tt)&&d.ds_vu_tt[0])||{},srcs=[vu,d.ho_so||{},rec?.data||{}];
    for(const s of srcs)for(const k of keys){const v=s[k];if(v!=null&&v!==''&&typeof v!=='object'&&clean(v))return clean(v);}
    return '';
  }
  function info(rec){
    const g=k=>pick(rec,k);
    const tnDate=parseDate(g(['ngay_xr','ngay_xay_ra','ngay_tn']))??parseDate(rec?.ngay_tai_nan);
    const gplxR=parseRange(g(['thoi_han_gplx']))||{from:parseDate(g(['gplx_hieu_luc','gplx_ngay_cap'])),to:parseDate(g(['gplx_het_han','gplx_den']))};
    const dkR=parseRange(g(['thoi_han_dangkiem']))||{from:parseDate(g(['dangkiem_hieu_luc','dang_kiem_tu'])),to:parseDate(g(['dangkiem_het_han','dang_kiem_den']))};
    const gcnR=parseRange(g(['hieu_luc','hieu_luc_gcn','thoi_han_bh']));
    return {
      tnDate,gplxSo:g(['gplx_so','so_gplx']),gplxHang:g(['gplx_hang','hang_gplx']),gplx:gplxR,
      dkSo:g(['dangkiem_so','so_dang_kiem']),dk:dkR,gcn:gcnR,
      laiXe:g(['ten_lxe','ten_lai_xe']),diaDiem:g(['dia_diem','dia_diem_xr']),nguyenNhan:g(['nguyen_nhan']),
      bienXe:clean(rec?.bien_xe)||g(['bien_xe']),
      nsd:g(['ten_nsd']),nsdMail:g(['nsd']),nsdPhone:g(['dthoai_nsd']),
      gara:clean(rec?.gara)||g(['ten_gara'])
    };
  }

  /* ---------- kiểm tra hồ sơ (Thông tin tai nạn + Đánh giá tổn thất phải khớp giấy tờ) ----------
     Mỗi mục: {lv:'bad'|'warn', g:'docs'|'tn'|'tt', t:câu báo, tab:tab app để sửa}. Chỉ những quy tắc chắc chắn đúng;
     phần đối chiếu nội dung ảnh giấy tờ do AI làm (tab Bổ sung) và theo QUY-TAC-DUYET-HO-SO.md của extension. */
  function checks(rec,rv){
    const out=[],add=(lv,g,t,tab)=>out.push({lv,g,t,tab:tab||''});
    const ds=docs(rec,rv);
    ds.forEach(d=>{
      if(d.state==='miss')add('bad','docs',d.l+': chưa có trên TPAX.','duyet');
      else if(d.state==='bad')add('bad','docs',d.l+': chưa hợp lệ'+(d.note?' ('+d.note+')':'')+'.','duyet');
    });
    if(!rec?.detail){add('warn','tn','Chưa có chi tiết hồ sơ từ TPAX, extension sẽ đồng bộ sau vài phút.','tai_nan');return out;}
    const i=info(rec),tn=i.tnDate,when=tn!=null?' ('+dmy(tn)+')':'';
    if(tn==null)add('bad','tn','Chưa có ngày xảy ra tai nạn.','tai_nan');
    if(!i.diaDiem)add('warn','tn','Chưa có địa điểm xảy ra.','tai_nan');
    if(!i.nguyenNhan)add('warn','tn','Chưa có nguyên nhân tai nạn.','tai_nan');
    if(!i.gplxSo)add('bad','tn','Thông tin tai nạn chưa có số GPLX.','tai_nan');
    if(!i.gplx.to&&!i.gplx.from)add('warn','tn','Chưa có thời hạn GPLX.','tai_nan');
    else if(tn!=null){
      if(i.gplx.to!=null&&i.gplx.to<tn)add('bad','tn','GPLX hết hạn '+dmy(i.gplx.to)+', trước ngày tai nạn'+when+'.','tai_nan');
      if(i.gplx.from!=null&&i.gplx.from>tn)add('bad','tn','GPLX cấp ngày '+dmy(i.gplx.from)+', sau ngày tai nạn'+when+'.','tai_nan');
    }
    if(!i.dkSo)add('bad','tn','Thông tin tai nạn chưa có số đăng kiểm (số seri tem kiểm định).','tai_nan');
    if(!i.dk.to&&!i.dk.from)add('warn','tn','Chưa có thời hạn đăng kiểm.','tai_nan');
    else if(tn!=null){
      if(i.dk.to!=null&&i.dk.to<tn)add('bad','tn','Đăng kiểm hết hạn '+dmy(i.dk.to)+', trước ngày tai nạn'+when+'.','tai_nan');
      if(i.dk.from!=null&&i.dk.from>tn)add('bad','tn','Đăng kiểm từ ngày '+dmy(i.dk.from)+', sau ngày tai nạn'+when+'.','tai_nan');
    }
    if(i.gcn&&tn!=null){
      if((i.gcn.from!=null&&tn<i.gcn.from)||(i.gcn.to!=null&&tn>i.gcn.to))add('bad','tn','Ngày tai nạn'+when+' nằm ngoài hiệu lực bảo hiểm '+(i.gcn.from!=null?dmy(i.gcn.from):'?')+' - '+(i.gcn.to!=null?dmy(i.gcn.to):'?')+'.','tai_nan');
    }
    const tt=Array.isArray(rec.ton_that)?rec.ton_that:null;
    if(tt&&!tt.length)add('bad','tt','Chưa có hạng mục đánh giá tổn thất.','dg');
    (tt||[]).forEach(h=>{
      const ten=clean(h.ten)||'Hạng mục';
      if(/chua xac dinh/.test(plain(h.muc_do_ten))||!clean(h.muc_do))add('warn','tt',ten+': mức độ tổn thất chưa xác định.','dg');
      if(!clean(h.thay_the_sc))add('warn','tt',ten+': chưa chọn sửa chữa hay thay thế.','dg');
      if(!clean(h.chinh_hang))add('warn','tt',ten+': chưa chọn nơi sửa (chính hãng / không chính hãng).','dg');
    });
    return out;
  }

  /* ---------- duyệt giá ----------
     lines: hạng mục Đánh giá thiệt hại (ton_that) kèm giá. quote: khung duyệt giá (báo giá gara từng dòng) nếu extension đã gửi. */
  function price(rec){
    const tt=Array.isArray(rec?.ton_that)?rec.ton_that:[];
    const lines=tt.map((h,ix)=>({ix,ten:clean(h.ten)||'—',dt:clean(h.ten_doi_tuong),pa:clean(h.thay_the_sc_ten),k:h.thay_the_sc==='T'?'thay':h.thay_the_sc==='S'?'sua':'khac',
      ch:h.chinh_hang||'',chTen:clean(h.chinh_hang_ten),md:clean(h.muc_do_ten),sl:num(h.so_luong)??1,
      gd:num(h.gia_giam_dinh),dx:num(h.gia_duyet_dx),duyet:num(h.gia_duyet),giam:num(h.tien_giam_gia)}));
    const sum=k=>lines.reduce((a,x)=>a+(x[k]||0),0);
    const total={duyet:sum('duyet'),dx:sum('dx'),gd:sum('gd'),giam:sum('giam')};
    total.sau=total.duyet-total.giam;
    const ch={C:lines.filter(x=>x.ch==='C').length,K:lines.filter(x=>x.ch==='K').length};
    return {lines,total,ch};
  }
  /* Khung duyệt giá do extension gửi (tpax_catalog k='price:'+so_hs, v={at,src,lines:[…]}) */
  function quote(v){
    if(!v||!Array.isArray(v.lines))return null;
    const lines=v.lines.map((x,i)=>({
      id:String(x.id??x.stt??i+1),stt:num(x.stt)??i+1,ten:clean(x.ten_bg||x.ten),hm:clean(x.ten_hm||x.hang_muc_ten),hmMa:clean(x.hang_muc),
      loai:clean(x.loai_ten||x.loai),sl:num(x.so_luong)??1,gia:num(x.gia_bg??x.don_gia),tien:num(x.tien_bg??x.thanh_tien),
      kh:num(x.khau_hao_pt),khOn:x.khau_hao!==false&&(x.thay_the_sc==='T'||/thay|phu tung|phụ tùng/i.test(String(x.loai_ten||x.loai||''))),
      duyet:num(x.gia_duyet),ch:x.chinh_hang||'',md:clean(x.muc_do_ten),ai:!!x.ai,note:clean(x.ghi_chu)}));
    return {at:v.at||'',src:clean(v.src),gara:clean(v.gara),lines};
  }
  /* Thành tiền duyệt sau khấu hao (khấu hao chỉ áp cho phụ tùng thay mới) */
  function afterKh(l,khPct){const base=l.duyet??l.tien??((l.gia||0)*(l.sl||1));const k=khPct??l.kh;return base==null?null:Math.round(base*(1-(l.khOn&&k?k:0)/100));}
  /* Các dòng khung duyệt giá người dùng đã sửa (% khấu hao) để gửi lệnh price_save */
  function quoteDiff(q,edits){
    if(!q)return [];
    return q.lines.filter(l=>l.khOn&&edits&&edits[l.id]!==undefined&&(num(edits[l.id])||0)!==(l.kh||0)).map(l=>({id:l.id,stt:l.stt,ten_bg:l.ten,hang_muc:l.hmMa,khau_hao_pt:Math.max(0,Math.min(100,num(edits[l.id])||0))}));
  }
  /* Gán nơi sửa hàng loạt: các dòng tt_edit cần gửi (chỉ dòng đang khác) */
  function bulkPlan(rec,val){
    if(val!=='C'&&val!=='K')return [];
    const tt=Array.isArray(rec?.ton_that)?rec.ton_that:[];
    return tt.filter(h=>h&&h.hang_muc&&(h.chinh_hang||'')!==val).map(h=>({hang_muc:h.hang_muc,so_id_doi_tuong:String(h.so_id_doi_tuong??''),lh_nv:h.lh_nv,patch:{chinh_hang:val},before:{chinh_hang:h.chinh_hang||''}}));
  }

  /* ---------- Zalo ---------- */
  function zaloPhone(p){let d=String(p??'').replace(/\D/g,'');if(d.startsWith('84')&&d.length>=11)d='0'+d.slice(2);return /^0\d{9,10}$/.test(d)?d:'';}
  const zaloLink=p=>{const d=zaloPhone(p);return d?'https://zalo.me/'+d:'';};
  /* Tin gom giấy tờ thiếu / chưa hợp lệ (nút "Gửi Zalo" của Khung duyệt giá) */
  function zaloMsg(rec,rv,opt){
    const o=opt||{},i=info(rec),ds=docs(rec,rv);
    const miss=ds.filter(d=>d.state==='miss'),bad=ds.filter(d=>d.state==='bad');
    const L=[];
    L.push('Hồ sơ '+(i.bienXe||rec?.bien_xe||'')+(rec?.so_hs?' ('+rec.so_hs+')':'')+(i.gara?' - '+i.gara:''));
    if(!miss.length&&!bad.length&&!(o.extra||'').trim()){L.push('Giấy tờ đã đủ và hợp lệ.');return L.join('\n');}
    if(miss.length){L.push('Còn thiếu:');miss.forEach(d=>L.push('- '+d.l+(d.note?': '+d.note:'')));}
    if(bad.length){L.push('Chưa hợp lệ:');bad.forEach(d=>L.push('- '+d.l+(d.note?': '+d.note:'')));}
    if((o.extra||'').trim())L.push(String(o.extra).trim());
    L.push('Nhờ bổ sung giúp để hoàn thiện hồ sơ. Cảm ơn!');
    return L.join('\n');
  }
  /* Tin báo người trình sau khi duyệt (nút "Gửi người trình qua Zalo") */
  function submitterMsg(rec,opt){
    const o=opt||{},i=info(rec),p=price(rec);
    return ['Chào '+(i.nsd||'anh/chị')+',','Hồ sơ '+(i.bienXe||'')+(rec?.so_hs?' ('+rec.so_hs+')':'')+' đã được duyệt'+(p.total.duyet?' với số tiền '+fmt(o.amount??p.total.sau)+' đ':'')+'.',o.note?String(o.note):'',''].filter((x,ix,a)=>x||ix===a.length-1).join('\n').trim();
  }

  /* ---------- Hoàn tất ----------
     Trước khi tự điền "Đồng ý phê duyệt" và bấm Duyệt hồ sơ, cảnh báo nếu còn giấy tờ thiếu / chưa hợp lệ (như extension). */
  const APPROVE_TEXT='Đồng ý phê duyệt';
  function gate(rec,rv){
    const ds=docs(rec,rv),c=checks(rec,rv);
    const warn=[...ds.filter(d=>d.state==='miss').map(d=>d.l+' chưa có'),...ds.filter(d=>d.state==='bad').map(d=>d.l+' chưa hợp lệ')];
    const other=c.filter(x=>x.lv==='bad'&&x.g!=='docs').map(x=>x.t.replace(/\.$/,''));
    return {ok:!warn.length&&!other.length,warn,other};
  }
  /* Hồ sơ đang ở bước nào thì Hoàn tất / Gửi bảo lãnh có nghĩa (theo mã trạng thái TPAX/TTHS/xx) */
  function stage(rec){
    const ma=String(rec?.ma_trang_thai||'').split('/').pop(),t=plain(rec?.trang_thai);
    const n=Number(ma)||0;
    return {
      approvable:/cho duyet|da giam dinh chi tiet/.test(t)||[5,6,8,10,12].includes(n),
      guarantee:/da duyet (hsbt|bao lanh)/.test(t)||[9,11].includes(n),
      closed:/huy|ke toan duyet|da boi thuong/.test(t)||[14,17].includes(n)
    };
  }
  /* Lệnh doc_review gửi máy trung gian: chỉ các giấy tờ đã đổi so với TPAX */
  function reviewRows(rec,rv){
    return docs(rec,rv).filter(d=>d.changed&&d.have).map(d=>({k:d.k,ma:'TPAX/GTTL/'+d.ma,label:d.l,hop_le:d.st==='ok'?1:d.st==='bad'?0:null,ghi_chu:d.note||''}));
  }
  /* Quá trình xử lý (mới nhất trước) */
  function timeline(rec){
    const q=Array.isArray(rec?.detail?.qua_trinh_xu_ly)?rec.detail.qua_trinh_xu_ly:[];
    return q.map(x=>({nd:clean(x.nd),ten:clean(x.ten)||clean(x.nsd),ngay:clean(x.ngay)})).filter(x=>x.nd);
  }
  function payees(rec){
    const th=Array.isArray(rec?.detail?.thu_huong)?rec.detail.thu_huong:[];
    return th.map(x=>({ten:clean(x.ten),tien:num(x.tien),pttt:x.pttt==='CK'?'Chuyển khoản':x.pttt==='TM'?'Tiền mặt':clean(x.pttt),nh:clean(x.ten_ngan_hang),loai:clean(x.loai_hthi)}));
  }
  const KINDS=['doc_review','claim_approve','price_get','price_save','guarantee_send'];
  return {REQ,NOTES,notesFor,KINDS,APPROVE_TEXT,docs,otherDocs,parseDate,parseRange,dmy,info,checks,price,quote,afterKh,quoteDiff,bulkPlan,zaloPhone,zaloLink,zaloMsg,submitterMsg,gate,stage,reviewRows,timeline,payees,fmt};
});
