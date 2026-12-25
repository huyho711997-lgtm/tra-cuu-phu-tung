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
    else add('pv',pv.length?'bad':'ok',pv.length?'Có vụ chưa thuộc phạm vi bảo hiểm':'Thuộc phạm vi bảo hiểm',(pv[0]||vu).ten_pham_vi||(pv[0]||vu).ly_do||'Giám định viên chưa kết luận.');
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
    const th=list(d.thu_huong),sum=th.reduce((s,x)=>s+money(x.tien),0),bl=/BAO_LANH/.test((v?.hanh_dong||'')+(v?.loai||''));
    if(!th.length)add('th','warn','Chưa có đơn vị thụ hưởng','Cần có trước khi thanh toán'+(bl?' và phát hành bảo lãnh':'')+'.');
    else{
      const noTk=th.filter(x=>clean(x.pttt)==='CK'&&!clean(x.tk_cmt)),off=bt&&Math.abs(sum-bt)>1,gara=th.some(x=>clean(x.dvi_th)==='GARA');
      add('th',noTk.length||off||(bl&&!gara)?'warn':'ok',noTk.length?'Thụ hưởng thiếu số tài khoản':off?'Tiền thụ hưởng chưa khớp tiền bồi thường':bl&&!gara?'Trình bảo lãnh nhưng thụ hưởng không phải gara':'Thụ hưởng khớp tiền bồi thường',th.map(x=>clean(x.ten)+': '+fmt(money(x.tien))+' đ').join('; ')+(off?'. Bồi thường '+fmt(bt)+' đ.':'.'));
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
        const vals=good.map(r=>clean(r.fields[f])).filter(Boolean);if(!vals.length||!clean(sys))continue;
        const eq=x=>isDay?day(x)===day(sys):f==='gplxHang'?norm(sys).includes(norm(x))||norm(x).includes(norm(sys)):f==='gcnTnSo'?norm(sys).endsWith(norm(x))||norm(x).endsWith(norm(sys)):norm(x)===norm(sys);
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
  return {isClaim,isLoai:v=>CLAIM_LOAI.test(v?.loai||''),needRead,waiting,expect,docs,checks,aiCompare,verdict,when,money,fmt,keyOf,NEED,AFTER,AI_KEYS,TYPE};
});
