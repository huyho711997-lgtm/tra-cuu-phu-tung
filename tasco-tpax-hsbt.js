/* Duyệt hồ sơ bồi thường / bảo lãnh (b232): phân loại chứng từ, đối chiếu điều kiện, kết luận. Chỉ tính toán, không gọi mạng.
   Nguồn: tpax_claims.detail (đồng bộ từ TPAX), tờ trình tpax_catalog k='dg:', đánh giá chứng từ k='dgd:', AI đọc ảnh k='hsai:'. */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxHsbt=api;})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const clean=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  const fold=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  const num=v=>{if(typeof v==='number')return Number.isFinite(v)?v:0;const n=Number(String(v??'').replace(/[^\d.-]/g,''));return Number.isFinite(n)?n:0;};
  /* Tiền TPAX: số, "16055500", "531,000,000" */
  const money=v=>typeof v==='number'?v:num(String(v??'').replace(/,/g,''));
  const fmt=n=>Math.round(n||0).toLocaleString('vi-VN');
  const list=v=>Array.isArray(v)?v:[];
  const code=v=>String(v||'').trim().toUpperCase();
  const norm=v=>String(v||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/Đ/g,'D').replace(/[^A-Z0-9]/g,'');
  /* "09:30 02/12/2026", "02/12/2026 09:30", "02/12/2026" -> số phút để so sánh; end = hết ngày khi không có giờ */
  function when(v,end){
    const s=String(v||''),d=/(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);if(!d)return 0;
    const h=/(\d{1,2}):(\d{2})/.exec(s.replace(d[0],' ')),t=Date.UTC(+d[3],+d[2]-1,+d[1],h?+h[1]:end?23:0,h?+h[2]:end?59:0);
    return Number.isFinite(t)?t/60000:0;
  }
  const dayOf=v=>(/\d{1,2}\/\d{1,2}\/\d{4}/.exec(String(v||''))||[''])[0];

  /* ---------- Loại tờ trình ---------- */
  const CLAIM_LOAI=/BOI_THUONG|BAO_LANH/;
  const stNo=c=>(/^TPAX\/TTHS\/(\d+)$/.exec(code(c))||[])[1]||'';
  /* 08 chờ duyệt HSBT, 10 chờ duyệt bảo lãnh. Tờ trình phương án kèm bồi thường (loai DUYET_GIA) vẫn duyệt ở màn Duyệt giá */
  const waiting=c=>['08','10'].includes(stNo(c));
  function isClaim(v,status,trinhK){
    if(waiting(status))return true;
    if(+stNo(status)<=6)return false;   // 06 chờ duyệt phương án và các bước trước: luôn là màn Duyệt giá
    if(v&&v.loai)return CLAIM_LOAI.test(v.loai);
    return ['bt','bl','bt_bl'].includes(trinhK);
  }
  /* Bản tờ trình trên app là của bước phương án trước đó: phải đọc tờ trình bồi thường mới duyệt được */
  const needRead=(v,status)=>waiting(status)&&!CLAIM_LOAI.test(v?.loai||'');
  function expect(v){
    const t=v?.tinh_toan||{},ct=list(t.ls_duyet_ct),tt=list(t.ls_duyet_ttoan),add=k=>tt.reduce((a,x)=>a+num(x[k]),0);
    return {tong_duyet:ct.reduce((a,x)=>a+num(x.tien_vtu_duyet)+num(x.tien_nhan_cong_duyet)+num(x.tien_khac_duyet),0),tien_bt:add('tong_tien_bt_gom_vat')||add('tong_tien_bt')};
  }

  /* ---------- Chứng từ ----------
     k trùng với danh sách giấy tờ của phần Duyệt giấy tờ để dùng chung đánh giá đã có; mã khác lấy k = 'x'+số */
  const KEY={'01':'tb','03':'gplx','04':'dkx','05':'dk','06':'gcn','14':'bb','15':'sk','16':'lop','17':'tem','18':'lop','19':'bg','51':'ht'};
  const NEED=[['gplx','Bằng lái xe'],['dk','Đăng kiểm xe'],['dkx','Đăng ký xe'],['gcn','Giấy chứng nhận bảo hiểm'],['tb','Thông báo tai nạn và yêu cầu bồi thường'],['bb','Biên bản giám định'],['bg','Báo giá, dự toán sửa chữa'],['sk','Số khung'],['tem','Tem đăng kiểm'],['tc','Ảnh tổng thể'],['lop','Ảnh thông số lốp, số máy']];
  const SOFT=['ht','tc','lop','tem'];   // nên có, thiếu thì nhắc chứ không coi là thiếu chứng từ
  /* Hợp đồng, nghiệm thu, hóa đơn, quyết toán, thu hồi vật tư: chỉ có sau khi sửa xe, TPAX yêu cầu trước khi thanh toán */
  const AFTER=['40','41','42','43','59','60'];
  const gt=c=>(/^TPAX\/GTTL\/(\d+)/.exec(code(c))||[])[1]||'';
  const XE=['53','54','55','56','57','58'];
  const keyOf=no=>XE.includes(no)?'tc':KEY[no]||(no?'x'+no:'');
  /* photos: [{bt, ma_file, k, ten}] với k do màn hình nhận ra theo tên khi ảnh không có mã */
  function docs(rec,photos,marks,have){
    const d=rec?.detail||{},map=new Map(),after=[],loose=[];
    const row=(k,l)=>{if(!map.has(k))map.set(k,{k,l:clean(l),photos:[],tpax:false,want:false,ngay:'',soft:SOFT.includes(k),tpaxNote:''});return map.get(k);};
    /* b234: ảnh hiện trường (GTTL/51) nằm trước ảnh tổng thể. Hồ sơ TPAX ghi có giám định hiện trường (hien_truong = D) thì nhắc khi chưa có ảnh;
       hồ sơ không giám định hiện trường (K) thì chỉ hiện mục này khi có ảnh */
    const isHt=p=>p.k==='ht'||gt(p.ma_file)==='51',ht=d.ho_so?.hien_truong==='D'||list(photos).some(isHt);
    NEED.forEach(([k,l])=>{if(k==='tc'&&ht)row('ht','Ảnh hiện trường').want=true;row(k,l).want=true;});
    list(d.ho_so_giay_to).forEach(x=>{
      const no=gt(x.ma_hs),done=x.trang_thai==='D',asked=x.trang_thai==='K';if(!no||(!done&&!asked))return;
      if(AFTER.includes(no)&&!done){after.push(clean(x.ten));return;}
      const r=row(keyOf(no),x.ten);
      if(done){r.tpax=true;r.ngay=r.ngay||clean(x.ngay_bs);r.tpaxNote=r.tpaxNote||clean(x.ghi_chu);}else if(!KEY[no])r.want=true;
      if(String(x.hop_le)==='1')r.tpaxOk=true;
    });
    list(photos).forEach(p=>{const no=gt(p.ma_file),k=no?keyOf(no):p.k;if(k)row(k,p.ten||'Giấy tờ khác').photos.push(p);else loose.push(p);});
    if(loose.length)Object.assign(row('x0','Ảnh chưa phân loại'),{photos:loose,soft:true});
    const rows=[...map.values()].map(r=>{
      const m=marks?.[r.k]||{},mark=m.m==='ok'||m.m==='bad'?m.m:'',has=r.photos.length>0||r.tpax||!!have?.[r.k];
      return {...r,have:has,mark,note:clean(m.note),st:mark||(r.k==='x0'?'soft':has?'wait':r.soft?'soft':'no')};
    });
    const by=s=>rows.filter(r=>r.st===s);
    return {rows,after:[...new Set(after)],ok:by('ok'),bad:by('bad'),miss:by('no'),soft:by('soft'),wait:by('wait')};
  }

  /* ---------- Đối chiếu điều kiện ----------
     st: ok đạt | bad cần xử lý | warn cần xem | na chưa có dữ liệu */
  /* Lần duyệt phương án mới nhất trong nhật ký (mới nhất đứng đầu). Tờ trình gộp "giá … kèm bồi thường" khi duyệt chỉ ghi
     "Duyệt bồi thường: số tiền", nên phải xem dòng trình ngay trước đó. paE = dòng quyết định cuối (duyệt hoặc xóa duyệt) */
  function planOf(q){
    for(let i=0;i<q.length;i++){
      const f=fold(q[i].nd);
      if(/xoa phe duyet phuong an/.test(f))return {pa:null,paE:q[i]};
      if(/^duyet phuong an/.test(f))return {pa:q[i],paE:q[i]};
      if(/^duyet boi thuong/.test(f)){const t=q.slice(i+1).find(e=>/^trinh phe duyet/.test(fold(e.nd)));if(t&&/gia khac phuc/.test(fold(t.nd)))return {pa:q[i],paE:q[i]};}
    }
    return {pa:null,paE:null};
  }
  const CAR=/^(B|C|D|E|F)/;
  function checks(rec,v){
    const d=rec?.detail||{},h=d.ho_so||{},out=[],add=(k,st,t,s)=>out.push({k,st,t,s:clean(s)});
    if(!rec?.detail)return [{k:'none',st:'na',t:'Chưa có dữ liệu chi tiết của hồ sơ',s:'Bấm Đồng bộ ngay ở nút ba chấm rồi mở lại.'}];
    const vus=list(d.ds_vu_tt),vu=vus[0]||{},xrT=vu.ngay_xr||h.ngay_xr,xr=when(xrT),ngay=dayOf(xrT);
    // Hợp đồng
    const hl=String(h.hieu_luc||'').split(/\s+-\s+/),a=when(hl[0]),b=when(hl[1],true);
    if(!xr||!a||!b)add('hl','na','Hiệu lực hợp đồng','Chưa đủ ngày để so. Hiệu lực: '+(clean(h.hieu_luc)||'chưa có')+'.');
    else add('hl',xr>=a&&xr<=b?'ok':'bad',xr>=a&&xr<=b?'Tổn thất trong thời hạn bảo hiểm':'Tổn thất ngoài thời hạn bảo hiểm','Xảy ra '+clean(xrT)+', hiệu lực '+clean(h.hieu_luc)+'.');
    const phi=clean(h.thanh_toan_phi);
    if(!phi)add('phi','na','Phí bảo hiểm','TPAX chưa có thông tin thu phí.');
    else{
      const paid=/đã tt phí|đã thanh toán/i.test(phi),thu=[...phi.matchAll(/Đã thu [\d.,]+ ngày (\d{2}\/\d{2}\/\d{4})/g)].map(m=>m[1]),late=xr&&thu.find(x=>when(x)>xr);
      add('phi',!paid?'bad':late?'warn':'ok',!paid?'Phí bảo hiểm chưa thanh toán đủ':late?'Phí thu sau ngày xảy ra tổn thất':'Đã thanh toán phí bảo hiểm',late?'Thu ngày '+late+', tổn thất ngày '+ngay+'.':thu.length?'Thu ngày '+[...new Set(thu)].join(', ')+'.':phi.slice(0,160));
    }
    // Phạm vi
    const pv=vus.filter(x=>String(x.pham_vi)!=='1');
    if(!vus.length)add('pv','na','Phạm vi bảo hiểm','Chưa có thông tin vụ tổn thất.');
    else{const pt=pv.length?'Có vụ chưa thuộc phạm vi bảo hiểm':'Thuộc phạm vi bảo hiểm',x=pv[0]||vu,ps=[x.ten_pham_vi,x.ly_do].map(clean).filter(y=>y&&fold(y)!==fold(pt));   // b394: không lặp lại tiêu đề
      add('pv',pv.length?'bad':'ok',pt,ps.join('. ')||(pv.length?'Giám định viên chưa ghi lý do.':'Theo kết luận của giám định viên'+(vus.length>1?' cho '+vus.length+' vụ':'')+'.'));}
    // Lái xe, đăng kiểm: xét từng vụ
    vus.forEach((x,i)=>{
      const at=when(x.ngay_xr||h.ngay_xr),n=vus.length>1?' (vụ '+(i+1)+')':'',hang=code(x.gplx_hang).replace(/\s/g,'');
      const g1=when(x.gplx_hieu_luc),g2=when(x.gplx_het_han,true),free=/khong|vo thoi han/.test(fold(x.gplx_het_han));
      if(!clean(x.gplx_so)||(!g2&&!free)||!hang)add('gplx'+i,'bad','Thông tin bằng lái chưa đủ'+n,'Thiếu '+[!clean(x.gplx_so)&&'số',!hang&&'hạng',!g2&&!free&&'ngày hết hạn'].filter(Boolean).join(', ')+' trên TPAX.');
      else{
        const out_=at&&((g1&&at<g1)||(g2&&at>g2)),wrong=!hang.split(/[,;/]/).some(y=>CAR.test(y));
        const biz=/kinh doanh|kdvt|khach|bus/.test(fold(h.loai_xe))&&!/khong/.test(fold(h.loai_xe)),b1=biz&&hang.split(/[,;/]/).every(y=>/^(B1|A\d?|A)$/.test(y));
        add('gplx'+i,out_||wrong?'bad':b1?'warn':'ok',(out_?'Bằng lái không còn hiệu lực lúc tổn thất':wrong?'Hạng bằng lái không lái được ô tô':b1?'Hạng B1 với xe kinh doanh vận tải, cần xem lại':'Bằng lái còn hiệu lực lúc tổn thất')+n,clean(x.ten_lxe)+' · hạng '+hang+' · '+(clean(x.gplx_hieu_luc)||'?')+' đến '+clean(x.gplx_het_han)+'.');
      }
      const k1=when(x.dangkiem_hieu_luc),k2=when(x.dangkiem_het_han,true);
      if(!k2)add('dk'+i,'bad','Thông tin đăng kiểm chưa đủ'+n,'TPAX chưa có ngày hết hạn đăng kiểm.');
      else{const o=at&&((k1&&at<k1)||at>k2);add('dk'+i,o?'bad':'ok',(o?'Đăng kiểm không còn hiệu lực lúc tổn thất':'Đăng kiểm còn hiệu lực lúc tổn thất')+n,(clean(x.dangkiem_so)?clean(x.dangkiem_so)+' · ':'')+(clean(x.dangkiem_hieu_luc)||'?')+' đến '+clean(x.dangkiem_het_han)+'.');}
    });
    // Báo tổn thất
    const tb=when(h.ngay_tb);if(xr&&tb){const n=Math.floor((tb-xr)/1440);add('tb',tb<xr?'bad':n>5?'warn':'ok',tb<xr?'Ngày báo tổn thất trước ngày xảy ra':n>5?'Báo tổn thất sau '+n+' ngày':'Báo tổn thất kịp thời','Xảy ra '+clean(xrT)+', báo '+clean(h.ngay_tb)+'.'+(n>5?' Xem đã áp giảm trừ báo chậm chưa.':''));}
    // Tiền
    const q=list(d.qua_trinh_xu_ly),{pa,paE}=planOf(q),paT=pa?money((/:\s*([\d.,]+)/.exec(clean(pa.nd))||[])[1]):0;
    const e=v&&CLAIM_LOAI.test(v.loai||'')?expect(v):null,bt=e?e.tien_bt:money(h.so_tien);
    /* TPAX chỉ trả 30 dòng nhật ký mới nhất: hồ sơ dài thì dòng duyệt phương án có thể nằm ngoài, không kết luận là thiếu */
    if(pa)add('pa','ok','Phương án sửa chữa đã được duyệt',fmt(paT)+' đ, ngày '+clean(pa.ngay)+'.');
    else if(!paE&&q.length>=30)add('pa','na','Chưa thấy dòng duyệt phương án','App chỉ giữ 30 dòng nhật ký mới nhất. Mở Lịch sử hồ sơ để kiểm tra.');
    else add('pa','bad',paE?'Phê duyệt phương án đã bị xóa':'Phương án sửa chữa chưa được duyệt',paE?'Ngày '+clean(paE.ngay)+'.':'Nhật ký TPAX chưa có dòng duyệt phương án.');
    if(pa&&paT&&bt)add('tien',bt>paT+1?'bad':'ok',bt>paT+1?'Tiền bồi thường cao hơn phương án đã duyệt':'Tiền bồi thường không vượt phương án đã duyệt','Bồi thường '+fmt(bt)+' đ, phương án '+fmt(paT)+' đ.');
    const gia=money(h.gia_tri);if(gia&&bt)add('stbh',bt>gia?'bad':'ok',bt>gia?'Vượt số tiền bảo hiểm':'Trong số tiền bảo hiểm','Số tiền bảo hiểm '+fmt(gia)+' đ.');
    // Thụ hưởng
    /* b394: tách hai kiểm tra (thông tin chuyển khoản / số tiền) để lỗi này không che lỗi kia, và ghi rõ hai số + chênh lệch.
       Số so: tờ trình đang duyệt (tong_tien_bt_gom_vat) hoặc tiền bồi thường hồ sơ. Dòng thụ hưởng có VAT thì TPAX ghi tien = tien_chua_vat + tien_thue,
       còn tiền bồi thường hồ sơ là trước VAT, nên khớp với một trong hai tổng là khớp. TPAX ghi 0 đ = chưa phân bổ tiền, báo riêng. */
    const th=list(d.thu_huong),bl=/BAO_LANH/.test((v?.hanh_dong||'')+(v?.loai||''));
    if(!th.length)add('th','warn','Chưa có đơn vị thụ hưởng','Cần có trước khi thanh toán'+(bl?' và phát hành bảo lãnh':'')+'.');
    else{
      const noTk=th.filter(x=>clean(x.pttt)==='CK'&&!clean(x.tk_cmt)),gara=th.some(x=>clean(x.dvi_th)==='GARA');
      const pre=x=>{const t=money(x.tien),tx=money(x.tien_thue),cv=money(x.tien_chua_vat);return cv||Math.max(0,t-tx);};
      const sum=th.reduce((a,x)=>a+money(x.tien),0),sumPre=th.reduce((a,x)=>a+pre(x),0),vat=th.reduce((a,x)=>a+money(x.tien_thue),0);
      const who=th.map(x=>(clean(x.ten)||'Chưa có tên')+': '+fmt(money(x.tien))+' đ'+(money(x.tien_thue)?' (chưa VAT '+fmt(pre(x))+' đ, thuế '+fmt(money(x.tien_thue))+' đ)':'')).join('; ');
      add('th',noTk.length||(bl&&!gara)?'warn':'ok',noTk.length?'Thụ hưởng thiếu số tài khoản':bl&&!gara?'Trình bảo lãnh nhưng thụ hưởng không phải gara':'Thụ hưởng đủ thông tin chuyển khoản',
        noTk.length?noTk.map(x=>clean(x.ten)||'Chưa có tên').join(', ')+' chuyển khoản nhưng chưa có số tài khoản.':who+'.');
      if(bt){
        const src=e?'tờ trình':'hồ sơ',dA=sum-bt,dP=sumPre-bt,dd=Math.abs(dP)<Math.abs(dA)?dP:dA,ok=Math.abs(dA)<=1||Math.abs(dP)<=1;
        if(!sum)add('tht','warn','Thụ hưởng đang ghi 0 đ, bồi thường '+fmt(bt)+' đ','TPAX chưa phân bổ tiền cho đơn vị thụ hưởng ('+who+'). Tiền bồi thường theo '+src+': '+fmt(bt)+' đ. Kiểm tra lại số tiền thụ hưởng trên TPAX.');
        else add('tht',ok?'ok':'warn',ok?'Thụ hưởng khớp tiền bồi thường':'Thụ hưởng '+fmt(dd===dP&&vat?sumPre:sum)+' đ '+(dd>0?'cao':'thấp')+' hơn bồi thường '+fmt(bt)+' đ, chênh '+fmt(Math.abs(dd))+' đ',
          who+'. Tiền bồi thường theo '+src+': '+fmt(bt)+' đ.'+(ok&&vat&&Math.abs(dP)<=1&&Math.abs(dA)>1?' Thụ hưởng gồm thuế VAT '+fmt(vat)+' đ.':''));
      }
    }
    const kh=clean(h.kh_xac_nhan_pabt);if(/chua xac nhan/.test(fold(kh)))add('kh','na','Khách hàng chưa xác nhận phương án bồi thường','Theo trạng thái xác nhận trên TPAX.');
    const ls=list(d.lich_su_ton_that).filter(x=>clean(x.so_hs)!==clean(h.so_hs));if(ls.length)add('ls','warn','Xe có '+ls.length+' hồ sơ tổn thất khác','Kiểm tra trùng vị trí hư hỏng: '+ls.slice(0,3).map(x=>clean(x.so_hs)).join(', ')+'.');
    if(clean(h.canh_bao_nd))add('cb','warn','TPAX có cảnh báo',h.canh_bao_nd);
    const rank={bad:0,warn:1,na:2,ok:3};
    return out.map((x,i)=>({...x,i})).sort((x,y)=>rank[x.st]-rank[y.st]||x.i-y.i);
  }

  /* ---------- AI đọc ảnh so với TPAX ----------
     ai.by = {gplx:[{type, fields}]...}. Chỉ gợi ý, không tự đánh dấu hợp lệ. */
  const TYPE={gplx:'license',dk:'inspection',dkx:'registration',gcn:'insurance'};
  const AI_KEYS=Object.keys(TYPE);
  function aiCompare(rec,ai){
    const d=rec?.detail||{},h=d.ho_so||{},vu=list(d.ds_vu_tt)[0]||{},plate=h.doi_tuong||rec?.bien_xe,out={};
    const day=v=>when(dayOf(v)),SAME={
      gplx:[['gplxSo','Số bằng lái',vu.gplx_so],['laiXe','Tên lái xe',vu.ten_lxe],['gplxHang','Hạng',vu.gplx_hang],['gplxDen','Ngày hết hạn',vu.gplx_het_han,1]],
      dk:[['bienSo','Biển số',plate],['soKhung','Số khung',h.so_khung],['dkSo','Số đăng kiểm',vu.dangkiem_so],['dkDen','Ngày hết hạn',vu.dangkiem_het_han,1]],
      dkx:[['bienSo','Biển số',plate],['soKhung','Số khung',h.so_khung],['chuXe','Chủ xe',h.chu_xe]],
      gcn:[['gcnTnSo','Số GCN',h.gcn],['bienSo','Biển số',plate],['soKhung','Số khung',h.so_khung]]};
    for(const k of AI_KEYS){
      const rs=list(ai?.by?.[k]);if(!rs.length)continue;
      const good=rs.filter(r=>r.fields&&Object.keys(r.fields).length),rows=[];
      if(!good.length){out[k]={st:'na',rows:[{st:'na',t:'AI chưa đọc được ảnh này'}]};continue;}
      if(!good.some(r=>r.type===TYPE[k]))rows.push({st:'bad',t:'Ảnh có thể không đúng loại giấy tờ'});
      for(const [f,l,sys,isDay] of SAME[k]){
        /* b304: số đăng kiểm là số seri tem, giá trị có "/" là số phiếu; chữ T/V/X cuối biển số chỉ là màu biển */
        const vals=good.map(r=>clean(r.fields[f])).filter(x=>x&&!(f==='dkSo'&&x.includes('/')));if(!vals.length||!clean(sys))continue;
        const bs=x=>norm(x).replace(/[^a-z0-9]/gi,'').replace(/^(\d{2}[a-z]{1,2}\d{4,6})[tvx]$/i,'$1');
        const eq=x=>f==='bienSo'?bs(x)===bs(sys):isDay?day(x)===day(sys):f==='gplxHang'?norm(sys).includes(norm(x))||norm(x).includes(norm(sys)):f==='gcnTnSo'?norm(sys).endsWith(norm(x))||norm(x).endsWith(norm(sys)):norm(x)===norm(sys);
        rows.push(vals.some(eq)?{st:'ok',t:l+' khớp'}:{st:'bad',t:l+' khác: ảnh '+vals[0]+', TPAX '+(isDay?dayOf(sys):clean(sys))});
      }
      out[k]={st:rows.some(r=>r.st==='bad')?'bad':rows.length?'ok':'na',rows:rows.length?rows:[{st:'na',t:'Ảnh không có mục nào để so'}]};
    }
    return out;
  }

  /* ---------- Kết luận ---------- */
  const low=t=>/^(GCN|TPAX)/.test(t)?t:t.charAt(0).toLowerCase()+t.slice(1);
  function verdict(ds,cs,ai){
    const fix=[...ds.miss.map(r=>'Thiếu '+low(r.l)),...ds.bad.map(r=>r.l+': '+(r.note||'chưa hợp lệ')),...cs.filter(c=>c.st==='bad').map(c=>c.t)];
    const see=[...cs.filter(c=>c.st==='warn').map(c=>c.t),...Object.entries(ai||{}).filter(([k,x])=>x.st==='bad'&&!['ok','bad'].includes(ds.rows.find(r=>r.k===k)?.st)).map(([k,x])=>(ds.rows.find(r=>r.k===k)?.l||k)+': '+x.rows.find(r=>r.st==='bad').t),...ds.soft.map(r=>r.k==='x0'?r.photos.length+' ảnh chưa phân loại':'Chưa có '+low(r.l))];
    const st=fix.length?'bad':ds.wait.length?'wait':see.length?'warn':'ok';
    return {st,fix,see,wait:ds.wait.map(r=>r.l),clear:!fix.length&&!ds.wait.length,
      t:st==='bad'?'Còn '+fix.length+' vấn đề cần xử lý':st==='wait'?'Còn '+ds.wait.length+' chứng từ chưa soát':st==='warn'?'Đủ chứng từ, còn '+see.length+' điểm lưu ý':'Đủ điều kiện duyệt'};
  }
  /* ---------- Cảnh báo khi Hoàn tất duyệt giá (b266) ----------
     Chỉ để người duyệt biết: không chặn Lưu & duyệt, không đổi giá, không ghi TPAX.
     o = {rec (tpax_claims), lines (dòng Duyệt giá, TascoTpaxDg.toRows), bk (TascoTpaxDg.breakdown), c (TascoTpaxDg.caseOf), vuEdit, wh:[{name,over}], now (ms)}
     Trả [{k, lv:'bad'|'warn'|'na', t, s}], nghiêm trọng trước. 'na' = chưa đủ dữ liệu để kết luận, không đoán. */
  const GPLX_SOFT=/^Thông tin/;
  const lineAmt=l=>l&&l.a?num(l.a.vt)+num(l.a.nc)+num(l.a.son)+num(l.a.x):0;
  const names=(ls,n=3)=>ls.slice(0,n).map(l=>clean(l.name)||'Hạng mục').join(', ')+(ls.length>n?' và '+(ls.length-n)+' hạng mục khác':'');
  const pct=x=>(Math.round(x*1000)/10).toLocaleString('vi-VN')+'%';
  /* ---------- Trạng thái phí bảo hiểm (b268) ----------
     Một cách đọc dòng "Thanh toán phí" của TPAX cho cả cảnh báo Hoàn tất duyệt giá (dgAlerts) và thẻ phí cạnh nút "Hợp đồng".
     phi = ho_so.thanh_toan_phi (có thể kèm HTML, nhiều đoạn "[Kỳ 1] ..."), xr = phút xảy ra tổn thất (when), now = ms (giờ địa phương coi như UTC).
     st: 'none' không có dữ liệu, 'unknown' không đọc được, 'unpaid' còn đoạn chưa TT, 'paid' đã TT hết. */
  function phiState(phi,xr,now){
    phi=clean(phi);if(!phi)return {st:'none'};
    const segs=phi.split(/(?=\[[^\]]+\])/).map(s=>s.trim()).filter(Boolean);
    const NO=/chưa tt phí|chưa thanh toán/i,YES=/đã tt phí|đã thanh toán/i,unpaid=segs.filter(s=>NO.test(s));
    if(!segs.some(s=>NO.test(s)||YES.test(s)))return {st:'unknown',text:phi};
    if(unpaid.length){
      const s=unpaid[0],lb=(/^\[([^\]]+)\]/.exec(s)||[])[1]||'',due=(/Thời hạn TT (\d{1,2}\/\d{1,2}\/\d{4})/i.exec(s)||[])[1]||'',must=(/Phải thu ([\d.,]+)/i.exec(s)||[])[1]||'',got=(/Đã thu ([\d.,]+)/i.exec(s)||[])[1]||'';
      const late=!!(due&&xr&&when(due,true)<xr),overNow=due&&!late&&now?now/60000>when(due,true):null;
      return {st:'unpaid',text:phi,lb,due,must,got,late,overNow};
    }
    /* Đã TT: ngày thu sau ngày tổn thất (lateP) hoặc sau thời hạn thanh toán (lateDue) */
    const thu=[...phi.matchAll(/Đã thu [\d.,]+ ngày (\d{1,2}\/\d{1,2}\/\d{4})/gi)].map(m=>m[1]);
    const lateP=(xr&&thu.find(x=>when(x)>xr))||'';
    const lateDue=segs.map(s=>{const d=(/Thời hạn TT (\d{1,2}\/\d{1,2}\/\d{4})/i.exec(s)||[])[1],t=(/Đã thu [\d.,]+ ngày (\d{1,2}\/\d{1,2}\/\d{4})/i.exec(s)||[])[1];return d&&t&&when(t)>when(d,true)?{due:d,thu:t}:null;}).find(Boolean)||null;
    return {st:'paid',text:phi,thu,lateP,lateDue};
  }
  /* Thẻ phí cạnh nút "Hợp đồng" ở tab Thông tin. Trả null khi không có hoặc không đọc được dữ liệu (không hiện thẻ, không đoán). */
  function phiTag(rec,now){
    const d=rec?.detail||{},h=d.ho_so||{},vu=list(d.ds_vu_tt)[0]||{},xrT=vu.ngay_xr||h.ngay_xr,xr=when(xrT);
    const ps=phiState(h.thanh_toan_phi??rec?.data?.thanh_toan_phi,xr,now);
    if(ps.st==='unpaid'){
      const why=ps.late?'Quá hạn thanh toán '+ps.due+' trước ngày tổn thất':ps.overNow===true?'Đã quá hạn thanh toán '+ps.due:ps.due?'Thời hạn thanh toán '+ps.due:'TPAX ghi chưa thanh toán phí';
      return {k:'bad',t:'Chưa TT phí',s:(ps.lb?ps.lb+': ':'')+why+(ps.must?'. Phải thu '+fmt(money(ps.must))+' đ, đã thu '+fmt(money(ps.got))+' đ':'')};
    }
    if(ps.st==='paid'){
      if(ps.lateP)return {k:'warn',t:'Đã TT phí muộn',late:true,s:'Thu phí ngày '+ps.lateP+', sau ngày tổn thất '+clean(xrT)};
      if(ps.lateDue)return {k:'warn',t:'Đã TT phí muộn',late:true,s:'Thu phí ngày '+ps.lateDue.thu+', quá thời hạn thanh toán '+ps.lateDue.due};
      return {k:'ok',t:'Đã TT phí',s:'Đã thanh toán phí bảo hiểm'+(ps.thu.length?' ngày '+ps.thu[ps.thu.length-1]:'')};
    }
    return null;
  }
  /* ---------- Nghiệp vụ hồ sơ: VCX hay TNDS (b268) ----------
     Theo nghiệp vụ chính của hồ sơ (ho_so.lh_nv / ma_nv_ct, hoặc lh_nv ở danh sách) và nghiệp vụ của các hạng mục tổn thất.
     Không tính danh sách nghiệp vụ của hợp đồng (detail.lh_nv) vì hợp đồng thường mua kèm nhiều loại. Trả null khi không xác định. */
  function lhGroup(rec,r){
    const d=rec?.detail||{},h=d.ho_so||{},g={vcx:false,tnds:false};
    const add=v=>{const m=code(v);if(/^VCX/.test(m))g.vcx=true;else if(/^TNDS/.test(m)&&!/(^|_)HH(_|$)/.test(m))g.tnds=true;};
    add(h.lh_nv||h.ma_nv_ct||rec?.data?.lh_nv||r?.lh_nv);
    list(rec?.ton_that).forEach(x=>add(x?.lh_nv));
    if(g.vcx&&g.tnds)return {k:'both',t:'VCX · TNDS',s:'Hồ sơ có cả vật chất xe và trách nhiệm dân sự'};
    if(g.vcx)return {k:'vcx',t:'VCX',s:'Bảo hiểm vật chất xe'};
    if(g.tnds)return {k:'tnds',t:'TNDS',s:'Bảo hiểm trách nhiệm dân sự'};
    return null;
  }
  function dgAlerts(o){
    const rec=o?.rec,d=rec?.detail||{},h=d.ho_so||{},bk=o?.bk||{},out=[];
    const add=(k,lv,t,s)=>out.push({k,lv,t,s:clean(s)});
    if(!rec?.detail)return [{k:'none',lv:'na',t:'Chưa có dữ liệu chi tiết của hồ sơ',s:'Đồng bộ hồ sơ rồi mở lại để xem cảnh báo.'}];
    const lines=list(o.lines).filter(l=>l&&!l.returned&&lineAmt(l)>0);
    const vus=list(d.ds_vu_tt),xrT=(vus[0]||{}).ngay_xr||h.ngay_xr,xr=when(xrT);
    /* Giảm trừ: tổng hai khoản giảm trừ (theo % từng dòng hoặc số TPAX đang lưu) so với phần sau giảm giá, khấu hao */
    const gtAmt=list(bk.other).filter(x=>x.k==='tong_tien_giam_tru'||x.k==='tong_tien_giam_tru_loi').reduce((a,x)=>a+num(x.v),0);
    const base=Math.max(0,num(bk.duyet)-num(bk.giam)-num(bk.kh)),gtRate=base?gtAmt/base:0;
    const gtText=gtAmt>0?'Giảm trừ đang áp '+fmt(gtAmt)+' đ ('+pct(gtRate)+')':'Chưa áp giảm trừ';

    // 1. Không giám định hiện trường, có thay thế phụ tùng nhưng không giảm trừ (ho_so.hien_truong: D có, K không)
    const ht=String(h.hien_truong||'').trim().toUpperCase(),repl=lines.filter(l=>l.pa==='T');
    if(ht==='K'&&repl.length){
      if(gtAmt<=0)add('ht_gt','bad','Không có hiện trường, thay thế phụ tùng nhưng chưa giảm trừ',repl.length+' hạng mục thay thế: '+names(repl)+'. TPAX ghi không giám định hiện trường.');
      else{const miss=repl.filter(l=>!(num(l.gt)+num(l.gtl)>0));if(miss.length&&lines.some(l=>num(l.gt)+num(l.gtl)>0))add('ht_gt','warn','Có hạng mục thay thế chưa áp giảm trừ',names(miss)+'. Hồ sơ không có hiện trường.');}
    }

    // 2. Phí bảo hiểm (ho_so.thanh_toan_phi: "... Chưa TT phí" / "Đã TT phí" / "Đã thanh toán (100%)"), đọc chung với thẻ phí ở tab Thông tin (phiState)
    const ps=phiState(h.thanh_toan_phi,xr,o.now);
    if(ps.st==='none')add('phi','na','Phí bảo hiểm','TPAX chưa có thông tin thu phí.');
    else if(ps.st==='unknown')add('phi','na','Phí bảo hiểm','Chưa đọc được trạng thái thu phí trên TPAX.');
    else if(ps.st==='unpaid'){
      const {lb,due,must,got,late,overNow}=ps;
      add('phi','bad','Chưa nộp phí bảo hiểm',(lb?lb+': ':'')+(must?'phải thu '+fmt(money(must))+' đ, đã thu '+fmt(money(got))+' đ. ':'')+
        (due?'Thời hạn thanh toán '+due+(late?', đã quá hạn trước ngày tổn thất.':overNow===true?', đã quá hạn.':overNow===false?', còn trong thời hạn.':'.'):'TPAX ghi chưa thanh toán phí.'));
    }else if(ps.lateP)add('phi','warn','Phí thu sau ngày xảy ra tổn thất','Thu phí ngày '+ps.lateP+', tổn thất '+clean(xrT)+'.');

    // 3. Khai báo muộn quá 5 ngày mà giảm trừ chưa đủ 10% (ngày thông báo ho_so.ngay_tb so với ngày xảy ra)
    const tb=when(h.ngay_tb);
    if(!xr||!tb)add('tb','na','Thời gian khai báo','Chưa đủ ngày xảy ra và ngày thông báo để so.');
    else if(tb<xr)add('tb','bad','Ngày thông báo trước ngày xảy ra','Xảy ra '+clean(xrT)+', thông báo '+clean(h.ngay_tb)+'.');
    else{const n=Math.floor((tb-xr)/1440);if(n>5&&gtAmt+1<base*0.1)add('tb','bad','Khai báo muộn '+n+' ngày nhưng chưa giảm trừ 10%','Xảy ra '+clean(xrT)+', thông báo '+clean(h.ngay_tb)+'. '+gtText+'.');}

    // 4. Khấu trừ: số vụ (ls_duyet_pt_ad_thue_mien_thuong.so_vu, số đã sửa trên app nếu có)
    const groups=list(o.c?.vu),vuN=groups.reduce((a,g)=>{const e=list(o.vuEdit).find(x=>x.lh_nv===g.lh_nv&&x.sdt===g.sdt);return a+(e?num(e.so_vu):num(g.so_vu));},0);
    if(groups.length){
      if(num(bk.duyet)>3000000&&vuN===1)add('vu','warn','Hồ sơ trên 3 triệu chỉ khấu trừ 1 vụ','Tổng duyệt '+fmt(bk.duyet)+' đ, khấu trừ '+fmt(bk.mt)+' đ. Xem lại số vụ va chạm.');
      if(vus.length>1&&vuN<vus.length)add('vu_n','bad','TPAX có '+vus.length+' vụ tổn thất nhưng khấu trừ '+vuN+' vụ','Mỗi vụ thường có một mức khấu trừ riêng.');
    }
    const mths=money(h.mien_thuong_hs);
    if(String(h.khau_tru||'').toUpperCase()==='C'&&mths>0){
      if(!num(bk.mt))add('mt','bad','Hợp đồng có khấu trừ nhưng chưa trừ','Mức khấu trừ '+fmt(mths)+' đ/vụ theo hợp đồng.');
      else{const low=list(bk.mtRows).filter(r=>r.so_vu&&r.per+1<mths);if(low.length)add('mt','warn','Khấu trừ mỗi vụ thấp hơn hợp đồng','Đang trừ '+fmt(low[0].per)+' đ/vụ, hợp đồng '+fmt(mths)+' đ/vụ.');}
    }

    // 5. Suy luận thêm cho người duyệt, chỉ khi có dữ liệu
    const hl=String(h.hieu_luc||'').split(/\s+-\s+/),a=when(hl[0]),b=when(hl[1],true);
    if(xr&&a&&b){
      if(xr<a||xr>b)add('hl','bad','Tổn thất ngoài thời hạn bảo hiểm','Xảy ra '+clean(xrT)+', hiệu lực '+clean(h.hieu_luc)+'.');
      else{const n=Math.floor((xr-a)/1440);if(n<=15)add('hl','warn','Tổn thất '+(n?n+' ngày':'ngay trong ngày')+' sau khi bảo hiểm bắt đầu','Hiệu lực từ '+clean(hl[0])+', xảy ra '+clean(xrT)+'. Xem kỹ tình trạng xe lúc cấp đơn.');}
    }else add('hl','na','Hiệu lực hợp đồng','Chưa đủ ngày để so.');
    checks(rec,null).forEach(x=>{
      if(!/^(gplx|dk|pv)/.test(x.k)&&x.k!=='ls'&&x.k!=='cb')return;
      if(x.st==='bad')add(x.k,GPLX_SOFT.test(x.t)?'warn':'bad',x.t,x.s);else if(x.st==='warn')add(x.k,'warn',x.t,x.s);
    });
    const gia=money(h.gia_tri);
    if(gia>0){
      if(num(bk.bt)>gia)add('stbh','bad','Số tiền bồi thường vượt số tiền bảo hiểm','Bồi thường '+fmt(bk.bt)+' đ, số tiền bảo hiểm '+fmt(gia)+' đ.');
      else if(num(bk.duyet)>=gia*0.75)add('ttb','warn','Chi phí từ 75% giá trị xe','Tổng duyệt '+fmt(bk.duyet)+' đ, giá trị '+fmt(gia)+' đ. Cân nhắc tổn thất toàn bộ.');
    }
    const wh=list(o.wh).filter(x=>x&&num(x.over)>0);
    if(wh.length)add('wh','warn',wh.length+' hạng mục V.tư cao hơn giá kho','Cao hơn tổng '+fmt(wh.reduce((s,x)=>s+num(x.over),0))+' đ: '+names(wh)+'.');
    const rank={bad:0,warn:1,na:2};
    return out.map((x,i)=>({...x,i})).sort((x,y)=>rank[x.lv]-rank[y.lv]||x.i-y.i).map(({i,...x})=>x);
  }
  return {isClaim,isLoai:v=>CLAIM_LOAI.test(v?.loai||''),needRead,waiting,expect,docs,checks,aiCompare,verdict,dgAlerts,phiState,phiTag,lhGroup,when,money,fmt,keyOf,NEED,AFTER,AI_KEYS,TYPE};
});
