/* Duyệt giá trên app (b134): làm lại đúng "Khung duyệt giá" của extension TPAX (duyet-gia.js, dg-api-page.js, kho-gia-cloud.js),
   theo bản mô tả đọc từ mã extension 1.35.88 (MO-TA-KHUNG-DUYET-GIA.md, 22/12/2026).
   Duyệt TỪNG HẠNG MỤC của tờ trình: 3 cột tiền V.tư / N.công / Sơn (đề xuất, duyệt, giảm %), giảm giá nhanh 5/10/15/20%,
   khấu hao % chỉ khi Thay thế, giá theo kho, đổi phương án T⇄S, Duyệt (khoá dòng) / Trả lại / Reset, Hoàn tất ghi theo nhóm (lh_nv, so_id_doi_tuong).
   Phần thuần, không đụng DOM/mạng. Dữ liệu TPAX do extension đọc (lệnh dg_load) ghi ở tpax_catalog k='dg:'+so_hs. */
(function(root,factory){
  const m=factory();
  if(typeof module==='object'&&module.exports)module.exports=m;
  else root.TascoTpaxDg=m;
})(typeof self!=='undefined'?self:this,function(){
  'use strict';
  const COLS=['vt','nc','son'];
  const COL_L={vt:'V.tư',nc:'N.công',son:'Sơn'};
  const QUICK=[5,10,15,20];
  const num=v=>{if(v==null||v==='')return 0;if(typeof v==='number')return Number.isFinite(v)?v:0;const n=Number(String(v).replace(/[^\d.-]/g,''));return Number.isFinite(n)?n:0;};
  /* Ô nhập trên app: tiền viết kiểu vi-VN (1.234.567) -> chỉ lấy chữ số; % có thể dùng dấu phẩy (12,5) */
  const amt=v=>typeof v==='number'?(Number.isFinite(v)?Math.max(0,Math.round(v)):0):Number(String(v??'').replace(/[^\d]/g,''))||0;
  const pctIn=v=>{if(typeof v==='number')return Number.isFinite(v)?v:0;const n=Number(String(v??'').replace(/\s|%/g,'').replace(',','.'));return Number.isFinite(n)?n:0;};
  const clean=v=>String(v??'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  const fold=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const fmt=n=>n==null||!Number.isFinite(n)?'—':Math.round(n).toLocaleString('vi-VN');
  const zero=()=>({vt:0,nc:0,son:0,x:0});
  const sum=v=>v?num(v.vt)+num(v.nc)+num(v.son)+num(v.x):0;
  const keyOf=(hm,lh,sdt)=>String(hm||'')+'|'+String(lh||'')+'|'+String(sdt??'');
  /* % (0..100) hoặc tỷ lệ (0..1) -> tỷ lệ 0..1; giá trị âm / trống = không có */
  const rate=v=>{if(v==null||v==='')return null;const n=num(v);if(n<0)return null;return n>1?n/100:n;};

  /* ---------- đọc dữ liệu TPAX (bản extension ghi) -> các dòng khung ----------
     v = {at, so_hs, so_id, bt, ngay_duyet, nguoi_trinh, ten_nguoi_trinh, hang_muc:[Liet_ke_chi_tiet.data_info.hang_muc],
          bang_gia:{vcx,chi_phi,tong_hop}, tinh_toan:{ls_duyet, ls_duyet_ct, ls_duyet_pt_ad_thue_mien_thuong, ls_duyet_ttoan}, noi_sua:[{hang_muc,lh_nv,so_id_doi_tuong,chinh_hang}]} */
  function toRows(v){
    const hm=Array.isArray(v?.hang_muc)?v.hang_muc:[];
    const ct=Array.isArray(v?.tinh_toan?.ls_duyet_ct)?v.tinh_toan.ls_duyet_ct:[];
    const vcx=v?.bang_gia?.vcx||{};
    const ctBy=new Map();ct.forEach(c=>{const k=keyOf(c.hang_muc,c.lh_nv,c.so_id_doi_tuong);if(!ctBy.has(k))ctBy.set(k,[]);ctBy.get(k).push(c);});
    const ns=new Map();(Array.isArray(v?.noi_sua)?v.noi_sua:[]).forEach(x=>{const k=keyOf(x.hang_muc,x.lh_nv,x.so_id_doi_tuong);ns.set(k,(ns.get(k)||[]).concat([x]));});
    const seen=new Map();
    const rows=hm.slice().sort((a,b)=>num(a.stt)-num(b.stt)).map((h,i)=>{
      const k=keyOf(h.hang_muc,h.lh_nv,h.so_id_doi_tuong),n=seen.get(k)||0;seen.set(k,n+1);
      const c=(ctBy.get(k)||[])[n]||{};
      const p={vt:num(h.tien_vtu_dx),nc:num(h.tien_nhan_cong_dx),son:num(h.tien_khac_dx),x:0};
      const a={vt:num(h.tien_vtu_duyet),nc:num(h.tien_nhan_cong_duyet),son:num(h.tien_khac_duyet),x:0};
      const q={...zero(),x:num(h.tien_gd)};
      /* tỷ lệ giảm giá: riêng của dòng thắng tỷ lệ chung của bảng tính */
      const dk={},tl={vt:c.tl_giam_gia_vtu,nc:c.tl_giam_gia_nhan_cong,son:c.tl_giam_gia_khac},gen={vt:vcx.pt_giam_gia_vtu,nc:vcx.pt_giam_gia_nhan_cong,son:vcx.pt_giam_gia_khac};
      COLS.forEach(col=>{dk[col]=rate(tl[col])??rate(gen[col])??0;});
      const d0=num(h.tien_giam_gia);
      const kh=rate(c.pt_khau_hao)??rate(vcx.pt_khau_hao)??0;
      const nsl=ns.get(k)||[];const noi=nsl.length===1&&(nsl[0].chinh_hang==='C'||nsl[0].chinh_hang==='K')?nsl[0].chinh_hang:'';
      return {id:k+'#'+n,key:k,n,stt:num(h.stt)||i+1,hm:String(h.hang_muc||''),lh_nv:String(h.lh_nv||''),sdt:String(h.so_id_doi_tuong??''),
        name:clean(h.ten_hang_muc||h.ten),sub:clean(h.muc_do_ten),pa:h.thay_the_sc==='T'?'T':h.thay_the_sc==='S'?'S':'',pa0:h.thay_the_sc==='T'?'T':h.thay_the_sc==='S'?'S':'',
        p,a,q,sourceA:{...a},d:d0,d0,dk,dk0:{...dk},dkOff:false,kh,kh0:kh,khEdit:false,noiSua:noi,
        bt:c.bt??'',bt_bao_gia:c.bt_bao_gia??'',ok:false,returned:false,returnNote:'',paEdit:false};
    });
    /* giảm giá TPAX đang lưu khác số tính theo tỷ lệ (làm tròn, giảm gõ tay trên TPAX): giữ đúng số TPAX bằng tỷ lệ đều */
    rows.forEach(l=>{const s=sum(l.a);if(l.d0&&s&&Math.abs(discount(l)-l.d0)>1){l.dkOff=true;l.dr=Math.min(s,l.d0)/s;}l.dkOff0=l.dkOff;l.dr0=l.dr||0;l.dBase=discount(l);});
    return rows;
  }
  function caseOf(v){
    const t=v?.tinh_toan||{},mt=Array.isArray(t.ls_duyet_pt_ad_thue_mien_thuong)?t.ls_duyet_pt_ad_thue_mien_thuong:[];
    const tt=(Array.isArray(t.ls_duyet_ttoan)&&t.ls_duyet_ttoan[0])||{};
    const vcx=v?.bang_gia?.vcx||{};
    return {so_hs:clean(v?.so_hs),so_id:String(v?.so_id??''),bt:String(v?.bt??''),at:v?.at||'',
      approved:!!(t.ls_duyet&&t.ls_duyet.ngay_duyet),ngay_duyet:clean(t.ls_duyet?.ngay_duyet),nsd_duyet:clean(t.ls_duyet?.nsd_duyet_ten||t.ls_duyet?.nsd_duyet),
      nguoi_trinh:clean(v?.ten_nguoi_trinh),nguoi_trinh_mail:clean(v?.nguoi_trinh),
      vu:mt.map(x=>({lh_nv:String(x.lh_nv||''),sdt:String(x.so_id_doi_tuong??''),so_vu:num(x.so_vu)||1,tien_mien_thuong:num(x.tien_mien_thuong)})),
      ttoan:{tong_tien_duyet:num(tt.tong_tien_duyet),tong_tien_giam_gia:num(tt.tong_tien_giam_gia),tong_tien_bt:num(tt.tong_tien_bt)},
      khTotal:num(vcx.tien_khau_hao)};
  }

  /* ---------- công thức (duyet-gia.js:105-170, totals 1264) ---------- */
  const colCut=(l,col)=>Math.round(num(l.a[col])*(l.dk?.[col]||0));
  /* Giảm giá dòng = min(tổng duyệt dòng, tổng giảm ba cột); khi gõ tay (dkOff) dùng số d */
  function discount(l){if(l.dkOff)return Math.min(sum(l.a),Math.max(0,Math.round(sum(l.a)*(l.dr||0))));return Math.min(sum(l.a),COLS.reduce((s,c)=>s+colCut(l,c),0));}
  /* Khấu hao dòng = round(max(0, a.vt − giảm giá V.tư) × kh), chỉ Thay thế. Khi giảm giá gõ tay thì không trừ giảm giá V.tư (ước tính, như extension) */
  function khAmt(l){if(l.pa!=='T'||l.returned)return 0;const vt=num(l.a.vt)-(l.dkOff?0:colCut(l,'vt'));return Math.round(Math.max(0,vt)*(l.kh||0));}
  /* Còn lại dòng = max(0, tổng duyệt − giảm giá) — KHÔNG trừ khấu hao */
  const remain=l=>Math.max(0,sum(l.a)-discount(l));
  /* Tỷ lệ % gửi TPAX: 1 chữ số thập phân */
  const tlOf=r=>Math.round((r||0)*1000)/10;
  function refresh(l){l.d=discount(l);return l;}
  /* Giới hạn: tổng duyệt dòng không vượt tổng đề xuất; phần vượt cắt ở cột đang gõ trước */
  function clampLine(l,typed){
    const max=sum(l.p);let over=sum(l.a)-max;if(over<=0)return 0;
    const order=[typed].concat(COLS.filter(c=>c!==typed),['x']).filter(Boolean);
    let cut=0;for(const c of order){if(over<=0)break;const take=Math.min(num(l.a[c]),over);l.a[c]=num(l.a[c])-take;over-=take;cut+=take;}
    refresh(l);return cut;
  }
  function setAmount(l,col,v){l.a[col]=amt(v);const cut=clampLine(l,col);refresh(l);return cut;}
  /* Giảm % cho một cột (bỏ chế độ gõ tay) */
  function setColRate(l,col,pct){l.dk={...l.dk,[col]:Math.max(0,Math.min(100,pctIn(pct)))/100};l.dkOff=false;refresh(l);}
  /* Nút 5/10/15/20%: áp cho cả ba cột; bấm lại đúng mức đang áp thì bỏ (về tỷ lệ gốc) */
  function quick(l,pct){
    const r=pct/100,on=!l.dkOff&&COLS.every(c=>Math.abs((l.dk[c]||0)-r)<1e-9);
    l.dk=on?{...l.dk0}:{vt:r,nc:r,son:r};l.dkOff=false;refresh(l);return !on;
  }
  const quickOn=l=>{if(l.dkOff)return 0;const r=l.dk.vt;return COLS.every(c=>Math.abs((l.dk[c]||0)-r)<1e-9)&&QUICK.includes(Math.round(r*100))&&Math.abs(r*100-Math.round(r*100))<1e-9?Math.round(r*100):0;};
  /* Giảm giá gõ tay = tỷ lệ đều d / tổng duyệt, áp cả ba cột */
  function setDiscount(l,v){const s=sum(l.a);const d=Math.min(s,amt(v));l.dkOff=true;l.dr=s?d/s:0;l.d=d;return d;}
  function setKh(l,pct){if(l.pa!=='T')return false;l.kh=Math.max(0,Math.min(100,pctIn(pct)))/100;l.khEdit=true;return true;}
  function togglePa(l){l.pa=l.pa==='T'?'S':'T';l.paEdit=l.pa!==l.pa0;return l.pa;}
  function resetLine(l){l.a={...l.p};l.dk={...l.dk0};l.dkOff=!!l.dkOff0;l.dr=l.dr0||0;l.kh=l.kh0;l.khEdit=false;l.pa=l.pa0;l.paEdit=false;l.ok=false;l.returned=false;l.returnNote='';refresh(l);return l;}
  /* Tỷ lệ giảm giá đang áp từng cột (dkOff -> tỷ lệ đều) */
  const rates=l=>{if(!l.dkOff)return {...l.dk};const r=l.dr||0;return {vt:r,nc:r,son:r};};
  function changed(l){
    if(l.returned)return true;
    const s=l.sourceA||zero();
    return COLS.some(c=>num(l.a[c])!==num(s[c]))||l.pa!==l.pa0||Math.abs(discount(l)-num(l.dBase??l.d0))>1||(l.khEdit&&Math.abs((l.kh||0)-(l.kh0||0))>1e-9);
  }
  function totals(lines){
    const t={dx:0,duyet:0,giam:0,kh:0,by:{vt:0,nc:0,son:0},n:0,ok:0,ret:0,changed:0,q:0};
    (lines||[]).forEach(l=>{
      t.n++;t.dx+=sum(l.p);t.q+=sum(l.q);
      if(l.ok)t.ok++;if(changed(l))t.changed++;
      if(l.returned){t.ret++;return;}
      t.duyet+=sum(l.a);t.giam+=discount(l);t.kh+=khAmt(l);COLS.forEach(c=>{t.by[c]+=num(l.a[c]);});
    });
    t.sau=t.duyet-t.giam;t.chenh=t.duyet-t.dx;t.chenhPct=t.dx?Math.round(t.chenh*1000/t.dx)/10:0;
    return t;
  }
  /* ---------- kiểm tra trước khi duyệt dòng (methodWarning, askNoCut, review-insights) ---------- */
  function methodWarning(l){
    if(l.pa==='T'&&!num(l.a.vt)&&(num(l.a.nc)||num(l.a.son)))return 'Thay thế nhưng không có tiền vật tư, chỉ có công/sơn.';
    if(l.pa==='S'&&num(l.a.vt))return 'Sửa chữa nhưng vẫn có tiền vật tư.';
    return '';
  }
  const noCut=l=>sum(l.a)>=sum(l.p)&&discount(l)<=0;
  function insights(lines){
    const out=new Map(),add=(l,t)=>{out.set(l.id,(out.get(l.id)||[]).concat([t]));};
    const byName=new Map();(lines||[]).forEach(l=>{const k=fold(l.name);byName.set(k,(byName.get(k)||[]).concat([l]));});
    byName.forEach(ls=>{if(ls.length>1){ls.forEach(l=>add(l,'Trùng tên với hạng mục khác'));if(ls.some(x=>x.pa==='T')&&ls.some(x=>x.pa==='S'))ls.forEach(l=>add(l,'Vừa thay vừa sửa'));}});
    (lines||[]).forEach(l=>{if(sum(l.a)>sum(l.p))add(l,'Vượt đề xuất');if(!l.returned&&sum(l.p)>0&&sum(l.a)===0)add(l,'Tiền duyệt bằng 0');const w=methodWarning(l);if(w)add(l,w);});
    return out;
  }
  /* ---------- Hoàn tất: dữ liệu cho previewDuyet / saveDuyet của extension ----------
     Chỉ các dòng đã duyệt và không trả lại. Extension tự kèm các dòng khác cùng nhóm (lh_nv, so_id_doi_tuong) với giá trị TPAX đang lưu. */
  function savePlan(lines,vuEdit){
    const L=(lines||[]).filter(l=>l.ok&&!l.returned&&changed(l)).map(l=>{
      const r=rates(l),o={hm:l.hm,lh_nv:l.lh_nv,so_id_doi_tuong:l.sdt,name:l.name,pa:l.pa||'S',a:{vt:num(l.a.vt),nc:num(l.a.nc),son:num(l.a.son)},d:discount(l)};
      const rateChanged=(l.dkOff!==!!l.dkOff0)||(l.dkOff&&Math.abs((l.dr||0)-(l.dr0||0))>1e-9)||(!l.dkOff&&COLS.some(c=>Math.abs((l.dk[c]||0)-(l.dk0[c]||0))>1e-9));
      if(rateChanged)o.tl={vt:tlOf(r.vt),nc:tlOf(r.nc),son:tlOf(r.son)};
      if(l.khEdit&&l.pa==='T')o.kh=tlOf(l.kh);
      return o;
    });
    const out={lines:L};
    const vu=(vuEdit||[]).filter(v=>v&&num(v.so_vu)>=1);if(vu.length)out.soVu=vu.map(v=>({lh_nv:v.lh_nv,so_id_doi_tuong:v.sdt,so_vu:Math.min(99,Math.round(num(v.so_vu)))}));
    return out;
  }
  /* Bảng cũ / mới trước khi ghi */
  function diffRows(lines){
    return (lines||[]).filter(l=>l.ok&&!l.returned&&changed(l)).map(l=>({name:l.name,pa0:l.pa0,pa:l.pa,old:sum(l.sourceA),now:sum(l.a),d0:num(l.d0),d:discount(l),kh:l.pa==='T'?tlOf(l.kh):0}));
  }
  /* ---------- đối chiếu bản làm dở với dữ liệu TPAX mới (diffLines / conflictDialog) ----------
     work: {key#n: {a, dk, dkOff, d, kh, khEdit, pa, ok, returned, returnNote, base:{a,pa,d0}}}. */
  function applyWork(rows,work){
    const conflicts=[];
    rows.forEach(l=>{
      const w=work&&work[l.id];if(!w)return;
      const baseSame=w.base&&COLS.every(c=>num(w.base.a?.[c])===num(l.sourceA[c]))&&w.base.pa===l.pa0&&Math.abs(num(w.base.d0)-num(l.d0))<=1;
      if(!baseSame)conflicts.push({id:l.id,name:l.name});
      l._work=w;
    });
    return conflicts;
  }
  function useWork(l){
    const w=l._work;if(!w)return l;
    if(w.a)l.a={...l.a,...w.a};if(w.dk)l.dk={...l.dk,...w.dk};l.dkOff=!!w.dkOff;if(w.dkOff)l.dr=num(w.dr);
    if(w.kh!=null)l.kh=w.kh;l.khEdit=!!w.khEdit;if(w.pa)l.pa=w.pa;l.paEdit=l.pa!==l.pa0;l.ok=!!w.ok;l.returned=!!w.returned;l.returnNote=w.returnNote||'';
    refresh(l);delete l._work;return l;
  }
  function workOf(lines){
    const o={};(lines||[]).forEach(l=>{if(!changed(l)&&!l.ok)return;o[l.id]={a:{...l.a},dk:{...l.dk},dkOff:!!l.dkOff,dr:l.dr||0,d:discount(l),kh:l.kh,khEdit:!!l.khEdit,pa:l.pa,ok:!!l.ok,returned:!!l.returned,returnNote:l.returnNote||'',base:{a:{...l.sourceA},pa:l.pa0,d0:l.d0}};});
    return o;
  }
  /* ---------- kho giá (kho-gia-cloud.js:69-93, warehouseStats) ---------- */
  function warehouseStats(rows,now){
    const t0=now?new Date(now).getTime():Date.now();
    const list=(rows||[]).map(r=>({p:num(r.gia_duyet),t:r.ngay_bao_gia?new Date(r.ngay_bao_gia).getTime():NaN})).filter(x=>x.p>0);
    if(!list.length)return null;
    const med=a=>{const s=a.slice().sort((x,y)=>x-y),m=s.length>>1;return s.length%2?s[m]:Math.round((s[m-1]+s[m])/2);};
    let use=list;
    if(list.length>=3){const m=med(list.map(x=>x.p));const f=list.filter(x=>Math.abs(x.p-m)<=m*0.5);if(f.length)use=f;}
    const latest=list.filter(x=>Number.isFinite(x.t)).sort((a,b)=>b.t-a.t)[0]||list[0];
    return {median:med(use.map(x=>x.p)),latest:latest.p,latestAt:Number.isFinite(latest.t)?new Date(latest.t).toISOString():'',old:Number.isFinite(latest.t)&&t0-latest.t>183*864e5,n:list.length};
  }
  /* Áp giá kho: chỉ đổi cột V.tư, không làm tổng dòng vượt đề xuất */
  function applyWarehouse(l,price){const room=sum(l.p)-(num(l.a.nc)+num(l.a.son)+num(l.a.x));const v=Math.max(0,Math.min(Math.round(num(price)),room));l.a.vt=v;refresh(l);return v;}
  const khFilter=v=>v==='C'?'Chính hãng':v==='K'?'Không chính hãng':'';
  /* ---------- Zalo / tóm tắt ---------- */
  function summaryText(rec,c,lines,docs){
    const t=totals(lines),L=[];
    L.push('Hồ sơ '+clean(rec?.bien_xe)+' ('+(c?.so_hs||rec?.so_hs||'')+')'+(rec?.gara?' - '+clean(rec.gara):''));
    L.push('Đề xuất '+fmt(t.dx)+' đ, duyệt '+fmt(t.duyet)+' đ'+(t.giam?', giảm giá '+fmt(t.giam)+' đ, còn '+fmt(t.sau)+' đ':'')+'.');
    const ch=(lines||[]).filter(l=>!l.returned&&changed(l));
    if(ch.length){L.push('Điều chỉnh:');ch.forEach(l=>L.push('- '+l.name+': '+fmt(sum(l.p))+' -> '+fmt(sum(l.a))+(l.pa!==l.pa0?' ('+(l.pa==='T'?'thay thế':'sửa chữa')+')':'')+(discount(l)?', giảm '+fmt(discount(l)):'')+(l.pa==='T'&&l.khEdit&&l.kh?', khấu hao '+tlOf(l.kh)+'%':'')));}
    const rt=(lines||[]).filter(l=>l.returned);
    if(rt.length){L.push('Trả lại:');rt.forEach(l=>L.push('- '+l.name+(l.returnNote?': '+l.returnNote:'')));}
    if(docs&&(docs.miss.length||docs.bad.length)){if(docs.miss.length){L.push('Giấy tờ còn thiếu:');docs.miss.forEach(x=>L.push('- '+x));}if(docs.bad.length){L.push('Giấy tờ chưa hợp lệ:');docs.bad.forEach(x=>L.push('- '+x));}}
    return L.join('\n');
  }
  const APPROVE_TEXT='Đồng ý phê duyệt';
  const KINDS=['dg_load','dg_save','dg_approve','dg_return'];
  return {COLS,COL_L,QUICK,KINDS,APPROVE_TEXT,num,amt,pctIn,fmt,fold,sum,keyOf,toRows,caseOf,discount,khAmt,remain,tlOf,refresh,clampLine,setAmount,setColRate,quick,quickOn,setDiscount,setKh,togglePa,resetLine,rates,changed,totals,methodWarning,noCut,insights,savePlan,diffRows,applyWork,useWork,workOf,warehouseStats,applyWarehouse,khFilter,summaryText};
});
