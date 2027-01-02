/* b487: Nguồn hồ sơ TPAX cho màn Báo cáo (Tuần / KPI tháng / Năm GĐV).
   Máy trung gian (extension TPAX) đẩy danh sách hồ sơ Zone lên Supabase, bảng public.tpax_claims (mỗi 5 phút).
   Bộ tính báo cáo vẫn là WeeklyReportEngine / KpiZoneCalc của webapp giám định (một nguồn logic duy nhất);
   file này chỉ ĐỔI mỗi dòng TPAX sang đúng dạng hồ sơ mà hai bộ tính đó đọc (các trường của pending_claims):
     trangThai (mã trạng thái webapp), ngayMoHs, gdvTiepNhan/gdvHo, toTrinhNgayDuyet, ngayNhanDuHoSo, ngayThanhToan,
     giamDinhHienTruong, tenGaraVietTat, loaiHoSo (TNDS/VCX), ttbtSoTienBoiThuong, ttbtTongSoTienBoiThuong, duPhongBoiThuong, uocThietHai.
   Quy ước TPAX (đọc từ dữ liệu thật 02/01/2027): ngày trong detail.ho_so dạng "yyyymmdd", "30000101" = chưa có;
   hien_truong 'D' = có giám định hiện trường, 'K' = không; lh_nv VCX_MAIN / TNDS_BB_N / TNDS_BB_TS.
   "Chuyển ĐNTT" của báo cáo tuần đọc ngày ở trường ngayNhanDuHoSo: lấy ngay_chuyen_tt (ngày hồ sơ chuyển sang đề nghị thanh toán,
   chỉ có ở Chờ duyệt ĐNTT / Kế toán duyệt / Đã thanh toán). ngay_nhan_hs của TPAX có ngay từ bước Đã GĐCT nên không dùng cho chỉ số này.
   Chỉ đọc, không ghi gì lên Supabase. Phần thuần có test tests/tpax-report.test.cjs; phần mạng ở cuối. */
(function(root,factory){
  const m=factory(root);
  if(typeof module==='object'&&module.exports)module.exports=m;
  else root.TascoTpaxReport=m;
})(typeof self!=='undefined'?self:this,function(root){
  'use strict';
  const plain=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim();

  /* Trạng thái TPAX → mã trạng thái webapp (WeeklyReportEngine.STATUS_LABEL). Ưu tiên tên trạng thái, rồi tới mã TPAX/TTHS/xx.
     "HSBT hủy" tương đương "Từ chối" của webapp: không tính phát sinh, không tính tồn. */
  const BY_NAME={
    'moi':'moi','cho giam dinh hien truong':'cho_giam_dinh_ht','da giam dinh hien truong':'da_giam_dinh_ht',
    'cho giam dinh chi tiet':'cho_gdct','da giam dinh chi tiet':'da_gdct','cho duyet pasc':'cho_duyet_pasc','da duyet pasc':'da_duyet_pasc',
    'cho duyet hsbt':'cho_duyet_hsbt','da duyet hsbt':'da_duyet_hsbt','da duyet bao lanh':'da_duyet_bao_lanh','cho duyet dntt':'cho_duyet_dntt',
    'cho ke toan duyet':'cho_kt_duyet','cho kt duyet':'cho_kt_duyet','ke toan duyet':'kt_duyet','kt duyet':'kt_duyet','da thanh toan':'da_thanh_toan',
    'hsbt huy':'tu_choi','huy':'tu_choi','tu choi':'tu_choi'
  };
  const BY_CODE={'01':'moi','02':'cho_giam_dinh_ht','03':'da_giam_dinh_ht','04':'cho_gdct','05':'da_gdct','06':'cho_duyet_pasc','07':'da_duyet_pasc',
    '08':'cho_duyet_hsbt','09':'da_duyet_hsbt','11':'da_duyet_bao_lanh','12':'cho_duyet_dntt','14':'kt_duyet','15':'da_thanh_toan','17':'tu_choi'};
  function statusKey(name,code){
    const n=plain(name);if(BY_NAME[n])return BY_NAME[n];
    const m=/TTHS\/(\d{2})\b/i.exec(String(code||''));if(m&&BY_CODE[m[1]])return BY_CODE[m[1]];
    return String(name||'').trim();   // trạng thái lạ: giữ nguyên chữ TPAX (bộ tính coi là phát sinh, chưa duyệt)
  }

  /* "20261229" / "2026-12-29" / "29/12/2026" → "2026-12-29"; "30000101", rỗng, năm lạ → "" */
  function ymd(v){
    const s=String(v??'').trim();if(!s)return '';
    let m=/^(\d{4})(\d{2})(\d{2})$/.exec(s)||/^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    let y,mo,d;
    if(m){y=+m[1];mo=+m[2];d=+m[3];}
    else if((m=/^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s))){y=+m[3];mo=+m[2];d=+m[1];}
    else return '';
    if(y<2000||y>2100||mo<1||mo>12||d<1||d>31)return '';
    const dt=new Date(Date.UTC(y,mo-1,d));if(dt.getUTCMonth()!==mo-1)return '';
    return y+'-'+String(mo).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  }
  const money=v=>{if(v===null||v===undefined||v==='')return 0;const n=Number(String(v).replace(/[^0-9.-]/g,''));return Number.isFinite(n)&&n>0?Math.round(n):0;};

  /* Tên GĐV: gộp theo tài khoản TPAX (cột gdv) → họ tên xuất hiện nhiều nhất, rồi đưa về đúng tên chuẩn của webapp
     (Hồ Quang Huy, Huỳnh Văn Phúc, Nguyễn Quang Huy_DL) để KPI Zone (so khớp đúng tên) và Báo cáo tuần cộng đúng người. */
  const GDV_CANON=['Hồ Quang Huy','Huỳnh Văn Phúc','Nguyễn Quang Huy_DL'];
  const gdvKey=v=>String(v||'').normalize('NFC').replace(/_(DL|HO|GDV)\s*$/i,'').replace(/\s+/g,' ').trim().toLowerCase();
  const CANON=new Map(GDV_CANON.map(n=>[gdvKey(n),n]));
  const canonGdv=n=>{const t=String(n||'').replace(/\s+/g,' ').trim();return CANON.get(gdvKey(t))||t;};
  function gdvNames(rows){
    const cnt={};
    for(const r of rows||[]){const a=String(r?.gdv||'').trim().toLowerCase(),t=String(r?.ten_gdv||'').trim();if(a&&t){(cnt[a]=cnt[a]||{})[t]=(cnt[a][t]||0)+1;}}
    const out=new Map();
    for(const a in cnt){const best=Object.keys(cnt[a]).sort((x,y)=>cnt[a][y]-cnt[a][x]||x.localeCompare(y,'vi'))[0];out.set(a,canonGdv(best));}
    return out;
  }

  /* Một dòng tpax_claims (cột phẳng + các trường ho_so đã tách sẵn, hoặc cả detail) → hồ sơ dạng webapp */
  function toClaim(r,names){
    const hs=r.detail&&r.detail.ho_so||{},pick=k=>r[k]!==undefined&&r[k]!==null?r[k]:hs[k];
    const acc=String(r.gdv||'').trim().toLowerCase();
    const gdv=(names&&names.get(acc))||canonGdv(r.ten_gdv||pick('ten_gdv')||'')||(acc?acc.split('@')[0]:'')||'Chưa phân công';
    const trangThai=statusKey(r.trang_thai,r.ma_trang_thai);
    const approve=ymd(pick('ngay_duyet_hs'))||ymd(pick('ngay_duyet_bl'));
    const paid=approve&&trangThai!=='tu_choi'?money(pick('tien_duyet')):0;
    const estimate=money(r.so_tien)||money(pick('uoc_ton_that'));
    /* b493: dự phòng = cột du_phong (dự phòng hiện tại trên TPAX, máy trung gian đọc hằng ngày) như 'Dự phòng bồi thường' của webapp:
       hồ sơ đã đóng (Kế toán duyệt, Đã thanh toán, hủy) có dự phòng 0. Chỉ khi chưa đọc được du_phong mới lấy ước tổn thất. */
    const reserve=r.du_phong!==null&&r.du_phong!==undefined&&r.du_phong!==''?money(r.du_phong):estimate;
    const lh=String(r.lh_nv||'').toUpperCase(),tnds=/TNDS/.test(lh);
    const ht=String(pick('hien_truong')||'').trim().toUpperCase();
    return {
      soHoSoBoiThuong:String(r.so_hs||''),bienSo:String(r.bien_xe||''),nguon:'tpax',
      trangThai,trangThaiTpax:String(r.trang_thai||''),
      ngayMoHs:ymd(r.ngay_mo),ngayTonThat:ymd(r.ngay_tai_nan),
      gdvTiepNhan:gdv,gdvHo:gdv,
      toTrinhNgayDuyet:approve,ngayNhanDuHoSo:ymd(pick('ngay_chuyen_tt')),ngayNhanHs:ymd(pick('ngay_nhan_hs')),ngayThanhToan:ymd(pick('ngay_thanh_toan')),
      giamDinhHienTruong:ht==='D'?'Có':ht==='K'?'Không':'',
      tenGaraVietTat:String(r.gara||''),
      loaiHoSo:tnds?'TNDS':'VCX',nghiepVu:lh,
      ttbtSoTienBoiThuong:paid?String(paid):'',ttbtTongSoTienBoiThuong:paid?String(paid):'',
      duPhongBoiThuong:reserve?String(reserve):'',uocThietHai:estimate?String(estimate):'',
      zoneBoiThuong:String(r.zone||'')
    };
  }
  /* rows → {claims:{so_hs: hồ sơ}, firstOpen:'yyyy-mm-dd' (ngày mở sớm nhất có trong dữ liệu), count}
     Chỉ hồ sơ còn trong danh sách TPAX (in_zone), giống màn Hồ sơ TPAX và số ở trang chủ. */
  function toClaims(rows){
    const list=(rows||[]).filter(r=>r&&r.so_hs&&r.in_zone!==false),names=gdvNames(list),claims={};let firstOpen='';
    for(const r of list){const c=toClaim(r,names);claims[c.soHoSoBoiThuong]=c;if(c.ngayMoHs&&(!firstOpen||c.ngayMoHs<firstOpen))firstOpen=c.ngayMoHs;}
    return {claims,firstOpen,count:Object.keys(claims).length};
  }

  /* ---------- phần mạng: đọc tpax_claims (chỉ cột cần cho báo cáo, không kéo cả detail ~8 KB/hồ sơ) ----------
     Lần đầu tải hết hồ sơ in_zone; các lần sau chỉ tải dòng có updated_at mới hơn (kể cả dòng vừa ra khỏi Zone để bỏ đi).
     Không mở Realtime (giữ egress Supabase trong gói miễn phí): màn Báo cáo tự đọc lại khi mở và khi quay lại app. */
  const COLS='so_hs,bien_xe,gara,gdv,ten_gdv,zone,trang_thai,ma_trang_thai,ngay_mo,ngay_tai_nan,so_tien,du_phong,lh_nv,in_zone,updated_at,'+
    'ngay_duyet_hs:detail->ho_so->>ngay_duyet_hs,ngay_duyet_bl:detail->ho_so->>ngay_duyet_bl,ngay_nhan_hs:detail->ho_so->>ngay_nhan_hs,ngay_chuyen_tt:detail->ho_so->>ngay_chuyen_tt,'+
    'ngay_thanh_toan:detail->ho_so->>ngay_thanh_toan,tien_duyet:detail->ho_so->>tien_duyet,uoc_ton_that:detail->ho_so->>uoc_ton_that,hien_truong:detail->ho_so->>hien_truong';
  const PAGE=1000,STALE_MS=3*60000;
  let getClient=null,map=new Map(),since='',loadedAt=0,pending=null,syncAt=null,ownerKey='';
  function configure(o){if(typeof o?.client==='function')getClient=o.client;}
  function reset(){map=new Map();since='';loadedAt=0;pending=null;syncAt=null;ownerKey='';}
  async function fetchRows(client,inc){
    const out=[];
    for(let s=0;;s+=PAGE){
      let q=client.from('tpax_claims').select(COLS);
      q=inc?q.gt('updated_at',since).order('updated_at',{ascending:true}):q.eq('in_zone',true).order('ngay_mo',{ascending:false});
      const r=await q.order('so_hs',{ascending:true}).range(s,s+PAGE-1);
      if(r.error)throw Object.assign(new Error(r.error.message||'TPAX'),{tpax:true,code:r.error.code});
      out.push(...(r.data||[]));if(!r.data||r.data.length<PAGE)break;
    }
    return out;
  }
  /* trả {claims,firstOpen,count,at,syncAt}; force = bỏ qua hạn 3 phút; owner = tài khoản app (đổi tài khoản thì tải lại từ đầu) */
  async function load({force=false,owner=''}={}){
    if(owner!==ownerKey){reset();ownerKey=owner;}
    if(!force&&loadedAt&&Date.now()-loadedAt<STALE_MS)return snapshot();
    if(pending)return pending;
    pending=(async()=>{
      const client=getClient&&getClient();if(!client)throw Object.assign(new Error('NOCLIENT'),{tpax:true});
      const inc=!!since,got=await fetchRows(client,inc);
      if(!inc)map=new Map();
      for(const r of got){if(r.in_zone===false)map.delete(r.so_hs);else map.set(r.so_hs,r);if(r.updated_at&&r.updated_at>since)since=r.updated_at;}
      try{const s=await client.from('tpax_sync_status').select('last_ok_at').eq('key','claims').maybeSingle();if(!s.error)syncAt=s.data?.last_ok_at||null;}catch(_){}
      loadedAt=Date.now();return snapshot();
    })();
    try{return await pending;}finally{pending=null;}
  }
  function snapshot(){const s=toClaims([...map.values()]);return {...s,at:loadedAt,syncAt};}

  /* b491: "Báo cáo số lượng xe & bồi thường mở trong tháng" — cùng cách tính với webapp (reports/reserves.js,
     getMonthlyOpenedClaimsData / getMonthlyOpenedChartData): hồ sơ có NGÀY MỞ trong tháng; tiền = dự phòng bồi thường;
     theo ngày, theo gara (kèm tiền duyệt HSBT có NGÀY DUYỆT trong tháng), theo GĐV, theo trạng thái.
     claims = toClaims().claims; approvedStatuses = chuỗi "a,b,c" của cấu hình báo cáo; statusLabel = {mã: nhãn} theo thứ tự quy trình. */
  const NO_GARA='Chưa xác định gara';
  function monthlyOpened(claims,{year,month,approvedStatuses='da_duyet_hsbt,da_duyet_bao_lanh,cho_duyet_dntt,cho_kt_duyet,kt_duyet,da_thanh_toan',statusLabel={}}={}){
    const ym=year+'-'+String(month).padStart(2,'0'),days=new Date(year,month,0).getDate(),approvedSet=new Set(String(approvedStatuses||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean));
    const blank=label=>({label,count:0,vcx:0,tnds:0,reserve:0,approved:0,approvedCount:0});
    const add=(b,c,r)=>{b.count++;if(c.loaiHoSo==='TNDS')b.tnds++;else b.vcx++;b.reserve+=r;};
    const num=v=>{const n=Number(String(v??'').replace(/[^0-9.-]/g,''));return Number.isFinite(n)&&n>0?n:0;};
    const gara=c=>String(c.tenGaraVietTat||'').trim()||NO_GARA;
    const day=[...Array(days)].map((_,i)=>blank(String(i+1))),gdvM=new Map(),garaM=new Map(),stM=new Map(),plates=new Set();
    let total=0,reserve=0,withReserve=0,approvedTotal=0,approvedCount=0;const vcx={count:0,reserve:0},tnds={count:0,reserve:0};
    for(const c of Object.values(claims||{})){
      if(!c)continue;
      if(String(c.ngayMoHs||'').slice(0,7)===ym){
        const r=num(c.duPhongBoiThuong),d=+c.ngayMoHs.slice(8,10);total++;reserve+=r;if(r>0)withReserve++;
        const p=String(c.bienSo||'').trim().toUpperCase();if(p)plates.add(p);
        (c.loaiHoSo==='TNDS'?tnds:vcx).count++;(c.loaiHoSo==='TNDS'?tnds:vcx).reserve+=r;
        if(day[d-1])add(day[d-1],c,r);
        const g=String(c.gdvTiepNhan||'').trim()||'Chưa phân công';if(!gdvM.has(g))gdvM.set(g,blank(g));add(gdvM.get(g),c,r);
        const ga=gara(c);if(!garaM.has(ga))garaM.set(ga,blank(ga));add(garaM.get(ga),c,r);
        const st=String(c.trangThai||'moi');if(!stM.has(st))stM.set(st,{...blank(c.trangThaiTpax||statusLabel[st]||st),key:st})/* tên trạng thái như trên TPAX, thứ tự theo quy trình webapp */;add(stM.get(st),c,r);
      }
      if(String(c.toTrinhNgayDuyet||'').slice(0,7)===ym&&approvedSet.has(String(c.trangThai||'').toLowerCase())){
        const a=num(c.ttbtTongSoTienBoiThuong),ga=gara(c);if(!garaM.has(ga))garaM.set(ga,blank(ga));const row=garaM.get(ga);row.approved+=a;row.approvedCount++;approvedTotal+=a;approvedCount++;
      }
    }
    const sum=(rows,label)=>rows.reduce((t,r)=>{['count','vcx','tnds','reserve','approved','approvedCount'].forEach(k=>t[k]+=r[k]);return t;},blank(label));
    let gdv=[...gdvM.values()].sort((a,b)=>b.count-a.count||b.reserve-a.reserve);if(gdv.length>10)gdv=gdv.slice(0,10).concat(sum(gdv.slice(10),'Khác'));
    const none=garaM.get(NO_GARA);let garaRows=[...garaM.values()].filter(r=>r!==none).sort((a,b)=>b.count-a.count||b.reserve-a.reserve||a.label.localeCompare(b.label,'vi'));
    const garaNamed=garaRows.length;if(garaRows.length>15)garaRows=garaRows.slice(0,15).concat(sum(garaRows.slice(15),'Khác'));if(none)garaRows.push(none);
    const order=Object.keys(statusLabel);const status=[...stM.values()].sort((a,b)=>{const i=order.indexOf(a.key),j=order.indexOf(b.key);return (i<0?999:i)-(j<0?999:j);});
    return {year,month,total,vehicles:plates.size,reserve,withReserve,avg:total?Math.round(reserve/total):0,vcx,tnds,approvedTotal,approvedCount,days:day,gdv,gara:garaRows,garaNamed,status};
  }

  return {statusKey,ymd,canonGdv,gdvNames,toClaim,toClaims,monthlyOpened,NO_GARA,configure,load,reset,COLS};
});
