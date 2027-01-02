/* b478: Chi phí giám định (phiếu CPGD của TPAX) trong app, chỉ admin.
   Theo dõi: máy trung gian đọc TPAX -> bảng tpax_cpgd (lệnh cp_load). Tạo / sửa nháp: cp_save. Trình duyệt: cp_submit.
   KHÔNG có duyệt, đề nghị thanh toán, chuyển thanh toán, gửi TASCO: các bước tiền thật nằm ở người có quyền trên TPAX.
   Mỗi lần ghi lên TPAX đều hiện lại số tiền và người thụ hưởng để xác nhận; số đã xác nhận được gửi kèm (expect) để máy trung gian đối chiếu. */
(function(root){'use strict';
  let getClient=null,ov=null,rows=[],cfg=null,busy=false,err='',note='',q='',flt='all',loaded=false;
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const vnd=n=>Math.round(Number(n)||0).toLocaleString('vi-VN');
  const CODE_RE=/^TPAX\/[A-Z0-9-]+\/\d{4}\/\d+$/;
  const KHUNG={TRONG_GIO:'Trong giờ',NGOAI_GIO:'Ngoài giờ',CN_LE:'Chủ nhật / lễ'};
  const PT={CA_NHAN:'Xe cá nhân',TAXI:'Taxi',TAU_XE_KHACH:'Tàu, xe khách',KHAC:'Khác'};
  const DIA={THONG_THUONG:'Đường thông thường',CAO_TOC:'Cao tốc, cấm xe máy',DAC_THU:'Đặc thù, hiểm trở'};
  const LOAI=['THU_LAO','DI_LAI','CONG_TAC','LUU_TRU','KHAC'];
  const TEN={THU_LAO:'Thù lao giám định',DI_LAI:'Chi phí đi lại',CONG_TAC:'Công tác phí',LUU_TRU:'Lưu trú',KHAC:'Chi phí khác'};
  /* Bảng giá mặc định (TPAX ngày 02/01/2027). Khi máy trung gian đã đọc được đơn giá thật thì dùng đơn giá thật. */
  const DON_GIA=[
    ...[['TRONG_GIO',[100000,200000,400000]],['NGOAI_GIO',[200000,400000,500000]],['CN_LE',[300000,600000,1000000]]].flatMap(([k,v])=>[{loai:'THU_LAO',khung_gio:k,km_tu:0,km_den:30,so_tien:v[0]},{loai:'THU_LAO',khung_gio:k,km_tu:30,km_den:100,so_tien:v[1]},{loai:'THU_LAO',khung_gio:k,km_tu:100,km_den:null,so_tien:v[2]}]),
    {loai:'DI_LAI',khung_gio:null,km_tu:0,km_den:100,so_tien:4000},{loai:'DI_LAI',khung_gio:null,km_tu:100,km_den:null,so_tien:3000}];
  const inR=(n,lo,hi,hiInc)=>n.km_den==null||n.km_den===''?true:(hiInc?hi<=Number(n.km_den):hi<Number(n.km_den));
  /* Đúng công thức của TPAX: thù lao khớp km > km_tu và km <= km_den; đi lại km >= km_tu và km < km_den.
     Xe cá nhân: km x 2 x đơn giá; đi <= 30 km đường thông thường thì không tính. Các phương tiện khác nhập tay. */
  function calc(o,dg){
    const T=Array.isArray(dg)&&dg.length?dg:DON_GIA,km=Number(o.km);
    const out={ok:false,rows:{},total:0,err:''};
    if(!(km>0&&km<=2000)){out.err='Nhập khoảng cách 1 chiều từ 0,1 đến 2.000 km.';return out;}
    const tl=T.find(n=>n.loai==='THU_LAO'&&n.khung_gio===o.khung&&km>Number(n.km_tu)&&inR(n,0,km,true));
    if(!tl){out.err='Chưa có đơn giá thù lao cho khoảng cách này.';return out;}
    const man=k=>Math.max(0,Math.round(Number(o.tay?.[k])||0));
    const free=km<=30&&o.dia==='THONG_THUONG';
    const g=T.find(n=>n.loai==='DI_LAI'&&km>=Number(n.km_tu)&&inR(n,0,km,false));
    const dl=free?0:o.pt==='CA_NHAN'?Math.round(km*2*(g?Number(g.so_tien):0)):man('DI_LAI');
    out.rows={THU_LAO:Number(tl.so_tien),DI_LAI:dl,CONG_TAC:man('CONG_TAC'),LUU_TRU:man('LUU_TRU'),KHAC:man('KHAC')};
    out.tuDong={DI_LAI:free||o.pt==='CA_NHAN'};out.total=LOAI.reduce((s,k)=>s+out.rows[k],0);out.ok=true;return out;
  }
  function label(r){
    const d=(r.dntt||[]).find(Boolean);
    if(r.ma_trang_thai==='DA_HUY')return {t:'Đã hủy',c:'bad'};
    if(d&&/COMPLETED/.test(d.trang_thai||''))return {t:'Hoàn thành',c:'ok'};
    if(d&&/SENT|PAID/.test(d.tt_tasco||''))return {t:'Đã gửi TASCO',c:'ok'};
    if(r.ma_trang_thai==='DA_CHUYEN_TT'||d)return {t:'Chờ thanh toán',c:'wait'};
    if(r.ma_trang_thai==='DA_DUYET')return {t:'Đã duyệt',c:'ok'};
    if(r.ma_trang_thai==='DANG_TRINH')return {t:'Đang trình',c:'wait'};
    return {t:'Nháp',c:'draft'};
  }
  const dmy=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'—';};
  const ago=t=>{if(!t)return 'chưa có';const s=Math.max(0,(Date.now()-new Date(t))/1000);return s<90?'vừa xong':s<3600?Math.round(s/60)+' phút trước':s<86400?Math.round(s/3600)+' giờ trước':Math.round(s/86400)+' ngày trước';};
  const I={back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',arr:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
    search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    reload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
    plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    file:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>',
    hs:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
    money:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/></svg>',
    ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.7 2.7L16 10"/></svg>',
    user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.6"/><path d="M5 20a7 7 0 0 1 14 0"/></svg>',
    chev:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>'};
  const cl=()=>{const c=getClient&&getClient();if(!c)throw Error('Chưa kết nối được máy chủ.');return c;};

  /* ---- lệnh qua máy trung gian ---- */
  async function wait(id,tries){
    for(let i=0;i<tries;i++){
      await new Promise(r=>setTimeout(r,1000));
      const r=await cl().from('tpax_jobs').select('status,result').eq('id',id).maybeSingle(),j=r.data;if(!j)continue;
      if(j.status==='done')return {ok:true,msg:j.result||''};
      if(['error','conflict'].includes(j.status)){const m=j.result||'Lỗi';return {ok:false,conflict:j.status==='conflict',msg:/Loại yêu cầu chưa được hỗ trợ|kind_check/.test(m)?'Extension trên máy trung gian chưa có lệnh này (cần bản 1.35.220). Hãy chờ extension tự nạp rồi thử lại.':m};}
    }
    return {ok:false,unknown:true,msg:'Chờ quá lâu, chưa rõ kết quả. Hãy bấm "Đọc lại từ TPAX" để kiểm tra trước khi thử lại, và kiểm tra tab claim.tpax.vn trên máy trung gian.'};
  }
  async function job(kind,so,changes,tries){
    const q=await cl().from('tpax_jobs').insert({kind,so_hs:so,changes,before:{}}).select('id').single();
    if(q.error)throw Error(/row-level|42501|policy/i.test(q.error.message||'')?'Chỉ tài khoản quản trị mới được thao tác lên TPAX.':(q.error.message||'Không gửi được lệnh.'));
    return wait(q.data.id,tries||90);
  }
  const ymd=d=>d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0');
  async function readCfg(){const r=await cl().from('tpax_catalog').select('v').eq('k','cpgd_cfg').maybeSingle();cfg=r.data?.v||null;}
  async function loadRows(){
    const r=await cl().from('tpax_cpgd').select('*').order('ngay_ht',{ascending:false,nullsFirst:false}).order('synced_at',{ascending:false}).limit(150);
    if(r.error)throw r.error;rows=r.data||[];
  }
  async function refresh(fromTpax){
    if(busy)return;busy=true;err='';note='';paint();
    try{
      if(fromTpax){
        const y=new Date().getFullYear(),w=await job('cp_load','CPGD',{mode:'list',from:(y-1)+'0101',to:'20991231'},150);
        if(!w.ok)throw Error(w.msg);note=w.msg;
      }
      await Promise.all([loadRows(),readCfg()]);loaded=true;
    }catch(e){err=e.message||'Lỗi không rõ';}
    busy=false;paint();
  }

  /* ---- màn danh sách (b482: cùng kiểu Hồ sơ TPAX / Hoàn ứng) ---- */
  const HUE={draft:[212,'18%','22%'],wait:[38],ok:[150],bad:[2]};
  /* nhóm chip lọc: Đã duyệt gồm cả các bước sau duyệt (chờ thanh toán, đã gửi TASCO, hoàn thành) */
  const grp=r=>{const l=label(r);return l.c==='bad'?'huy':l.t==='Nháp'?'nhap':l.t==='Đang trình'?'trinh':'duyet';};
  const FLT=[['all','Tất cả'],['nhap','Nháp'],['trinh','Đang trình'],['duyet','Đã duyệt']];
  const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
  const hit=r=>!q||norm([r.so_hs||'nhap chua co so',r.so_hs_bt,r.nsd].join(' ')).includes(norm(q));
  const stHtml=l=>{const h=HUE[l.c]||HUE.draft;return '<i class="cp-st" style="--h:'+h[0]+(h[1]?';--s:'+h[1]+';--s2:'+h[2]:'')+'">'+esc(l.t)+'</i>';};
  function rowHtml(r,i){
    const l=label(r),ok=r.tien_duyet>0&&l.t!=='Nháp'&&l.t!=='Đang trình'&&l.c!=='bad';
    return '<div class="cp-dc"><button type="button" class="cp-main" data-cp-open="'+i+'" aria-haspopup="dialog">'
      +'<span class="cp-ln cp-top">'+stHtml(l)+'<span class="cp-amt" title="Đề xuất">'+I.money+vnd(r.tien_dx)+' đ</span></span>'
      +'<span class="cp-ln"><span class="cp-l">'+I.file+'<b class="cp-no'+(r.so_hs?'':' is-draft')+'">'+esc(r.so_hs||'Nháp chưa có số')+'</b></span></span>'
      +'<span class="cp-ln"><span class="cp-l">'+I.hs+'<small>'+esc(r.so_hs_bt||'Chưa gắn hồ sơ')+'</small></span></span>'
      +(ok?'<span class="cp-ln"><span class="cp-l">'+I.ok+'<small>Được duyệt</small></span><span class="cp-amt is-ok">'+vnd(r.tien_duyet)+' đ</span></span>':'')
      +'<span class="cp-foot"><small>'+I.user+esc((r.nsd||'—').split('@')[0])+'</small><small>'+esc(dmy(r.ngay_ht))+I.chev+'</small></span></button></div>';
  }
  function paintList(){
    if(!ov)return;const L=ov.querySelector('[data-cp-list]'),F=ov.querySelector('[data-cp-f]');
    const n={all:rows.length,nhap:0,trinh:0,duyet:0};rows.forEach(r=>{const g=grp(r);if(g in n)n[g]++;});
    F.innerHTML=FLT.map(([k,t])=>'<button type="button" class="cp-pick'+(k==='trinh'&&n.trinh?' is-wait':'')+'" data-cp-flt="'+k+'" aria-pressed="'+(flt===k)+'"><span>'+t+'</span><strong>'+n[k]+'</strong></button>').join('');
    const list=rows.map((r,i)=>[r,i]).filter(([r])=>(flt==='all'||grp(r)===flt)&&hit(r));
    L.innerHTML=list.length?list.map(([r,i])=>rowHtml(r,i)).join('')
      :!loaded&&busy?'<div class="cp-sk"></div><div class="cp-sk"></div><div class="cp-sk"></div>'
      :'<div class="cp-empty"><b>'+(rows.length?'Không có phiếu khớp':'Chưa có phiếu nào')+'</b><small>'+(rows.length?'Thử bỏ bộ lọc hoặc đổi từ khóa tìm.':'Bấm "Đọc lại" để lấy phiếu mới nhất từ TPAX.')+'</small></div>';
  }
  function paint(){
    if(!ov)return;
    const last=rows.reduce((m,r)=>r.synced_at>m?r.synced_at:m,''),tr=rows.filter(r=>grp(r)==='trinh').length;
    ov.querySelector('[data-cp-lead]').textContent=rows.length?rows.length+' phiếu'+(tr?' · '+tr+' đang trình.':'.'):'Theo dõi phiếu, tính thù lao và trình duyệt từ app.';
    ov.querySelector('[data-cp-bar]').innerHTML=busy
      ?'<span class="cp-live is-busy"><i></i><b>Đang đọc phiếu từ TPAX…</b></span><button type="button" class="cp-reload is-spin" disabled>'+I.reload+'Đọc lại</button>'
      :'<span class="cp-live'+(err?' is-err':'')+'"><i></i><b>'+(err?'Chưa đọc được':'Cập nhật '+esc(ago(last)))+'</b></span><span class="cp-count">'+rows.length+' phiếu</span><button type="button" class="cp-reload" data-cp-refresh aria-label="Đọc lại từ TPAX">'+I.reload+'Đọc lại</button>';
    const m=ov.querySelector('[data-cp-msg]');m.hidden=!(err||note);m.className='cp-msg'+(err?' is-bad':'');m.textContent=err||note||'';
    ov.querySelector('[data-cp-new]').disabled=busy;
    paintList();
  }

  /* ---- hộp thoại dùng chung (cùng kiểu Đổi mật khẩu) ---- */
  function dialog(title,sub,bodyHtml,actions){
    const bg=document.createElement('div');bg.id='cpDialog';bg.setAttribute('role','dialog');bg.setAttribute('aria-modal','true');
    bg.innerHTML='<div class="password-dialog"><div class="password-header"><div class="password-heading"><h3>'+esc(title)+'</h3>'+(sub?'<p>'+esc(sub)+'</p>':'')+'</div><button type="button" class="password-close" data-x aria-label="Đóng"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="cp-dbody">'+bodyHtml+'</div><div class="password-actions">'+actions+'</div></div>';
    document.body.appendChild(bg);bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))bg.remove();});return bg;
  }
  const kv=(k,v)=>'<div class="cp-kv"><span>'+esc(k)+'</span><b>'+esc(v)+'</b></div>';
  const thHtml=t=>t?kv('Người thụ hưởng',t.ten)+kv('Tài khoản',t.tk)+kv('Ngân hàng',t.ten_ngan_hang||t.ma_ngan_hang||'—'):kv('Người thụ hưởng','Giữ nguyên như trên TPAX');
  /* Hộp xác nhận: luôn hiện lại số tiền và người thụ hưởng trước khi gửi */
  function confirmBox({title,sub,lines,ok,danger,run}){
    const bg=dialog(title,sub,'<div class="cp-conf">'+lines+'</div><p class="cp-err" data-err hidden></p>','<button type="button" class="password-cancel" data-x>Hủy</button><button type="button" class="password-save'+(danger?' is-danger':'')+'" data-ok>'+esc(ok)+'</button>');
    const btn=bg.querySelector('[data-ok]'),eb=bg.querySelector('[data-err]');
    btn.addEventListener('click',async()=>{btn.disabled=true;btn.textContent='Đang gửi…';eb.hidden=true;
      try{const w=await run();if(w.ok){bg.remove();if(w.msg)root.toast&&root.toast(w.msg);await refresh(false);return;}eb.textContent=w.msg;eb.hidden=false;btn.textContent='Đóng';btn.disabled=false;btn.onclick=()=>{bg.remove();refresh(false);};}
      catch(x){eb.textContent=x.message||'Không gửi được.';eb.hidden=false;btn.textContent=ok;btn.disabled=false;}});
  }

  /* ---- chi tiết phiếu ---- */
  function detail(i){
    const r=rows[i];if(!r)return;const l=label(r),ld=r.luong_duyet||{};
    const cp=(r.chi_phi||[]).map((x,k)=>kv(TEN[LOAI[k]]||x.ten||'Dòng '+(k+1),vnd(x.tien_dx)+' đ')).join('');
    const th=(r.thu_huong||[]).map(t=>kv(t.ten||'—',(t.ngan_hang||'')+' · '+(t.tk||'')+' · '+vnd(t.tien)+' đ')).join('')||'<p class="cp-mute">Chưa có người thụ hưởng.</p>';
    const qt=(r.qua_trinh||[]).map(x=>'<li><b>'+esc(x.nd)+'</b><small>'+esc(x.ngay)+(x.ten?' · '+esc(x.ten):'')+'</small></li>').join('')||'<li><small>Chưa có.</small></li>';
    const dn=(r.dntt||[]).map(d=>kv('Đề nghị thanh toán',(d.so_dntt||d.so_id||'—')+' · '+vnd(d.tien)+' đ · '+(d.trang_thai||'—')+(d.tt_tasco?' · TASCO '+d.tt_tasco:''))).join('');
    const flow=ld.lan_trinh?kv('Luồng duyệt','Lần trình '+ld.lan_trinh+' · '+(ld.so_nguoi_duyet||0)+' người có quyền duyệt'+(ld.da_duyet?.length?' · đã duyệt: '+ld.da_duyet.join(', '):'')):'';
    const can=r.ma_trang_thai==='NHAP';
    const bg=dialog(r.so_hs||'Nháp chưa có số',(r.so_hs_bt||'')+' · '+l.t,
      '<div class="cp-sec">'+kv('Khoảng cách',(r.khoang_cach??'—')+' km · '+(KHUNG[r.khung_gio]||'—'))+kv('Phương tiện',(PT[r.phuong_tien]||'—')+' · '+(DIA[r.dia_hinh]||'—'))+cp+kv('Tổng đề xuất',vnd(r.tien_dx)+' đ')+(r.tien_duyet>0&&!can&&r.ma_trang_thai!=='DANG_TRINH'?kv('Tiền được duyệt',vnd(r.tien_duyet)+' đ'):'')+'</div>'
      +'<h4 class="cp-h">Người thụ hưởng</h4><div class="cp-sec">'+th+'</div>'+(dn||flow?'<div class="cp-sec">'+flow+dn+'</div>':'')
      +'<h4 class="cp-h">Quá trình xử lý</h4><ol class="cp-log">'+qt+'</ol><p class="cp-mute">Duyệt, đề nghị thanh toán và chuyển thanh toán làm trên TPAX bởi người có quyền.</p>',
      (can?'<button type="button" class="password-cancel" data-edit>Sửa</button><button type="button" class="password-save" data-submit>Trình duyệt</button>':'<button type="button" class="password-save" data-x>Đóng</button>'));
    bg.querySelector('[data-edit]')?.addEventListener('click',()=>{bg.remove();form(r);});
    bg.querySelector('[data-submit]')?.addEventListener('click',()=>{bg.remove();submit(r);});
  }
  function submit(r){
    const t=(r.thu_huong||[])[0],tot=(r.thu_huong||[]).reduce((s,x)=>s+(Number(x.tien)||0),0);
    if(!r.so_hs_bt||!(r.tien_dx>0)||!t||tot!==Number(r.tien_dx)){root.toast&&root.toast('Phiếu chưa đủ số tiền hoặc người thụ hưởng. Bấm Sửa để bổ sung trước khi trình.');return;}
    confirmBox({title:'Trình duyệt phiếu',sub:'Sau khi trình, phiếu bị khóa, không sửa được nữa.',ok:'Trình '+vnd(r.tien_dx)+' đ',danger:true,
      lines:kv('Hồ sơ',r.so_hs_bt)+kv('Phiếu',r.so_hs||'Chưa có số, TPAX sẽ cấp khi trình')+kv('Số tiền',vnd(r.tien_dx)+' đ')+thHtml({ten:t.ten,tk:t.tk,ten_ngan_hang:t.ngan_hang,ma_ngan_hang:t.ma_ngan_hang}),
      run:()=>job('cp_submit',r.so_hs_bt,{so_id:String(r.so_id),expect:Math.round(r.tien_dx),nd:'Trình duyệt chi phí giám định'},160)});
  }

  /* ---- tạo / sửa phiếu ---- */
  async function lookup(code){
    const t0=Date.now(),w=await job('cp_load',code,{mode:'claim'},60);if(!w.ok)throw Error(w.msg);
    const r=await cl().from('tpax_catalog').select('v').eq('k','cpgd_claim:'+code).maybeSingle();
    if(!r.data?.v||Date.parse(r.data.v.at)<t0-5000)throw Error('Máy trung gian chưa trả dữ liệu hồ sơ. Thử lại.');return r.data.v;
  }
  function form(edit){
    const bg=dialog(edit?'Sửa phiếu nháp':'Tạo phiếu chi phí giám định','Nhập số hồ sơ bồi thường để máy trung gian tìm trên TPAX',
      '<div class="password-fields"><div class="password-field"><label for="cpCode">Số hồ sơ bồi thường</label><input id="cpCode" value="'+esc(edit?.so_hs_bt||'')+'" placeholder="TPAX/XCG-01/2027/0000179" autocapitalize="characters" spellcheck="false" '+(edit?'readonly':'')+'></div><button type="button" class="cp-new" data-find>Tìm hồ sơ trên TPAX</button><p class="cp-err" data-err hidden></p></div><div data-step2></div>','<button type="button" class="password-cancel" data-x>Hủy</button>');
    const eb=bg.querySelector('[data-err]'),find=bg.querySelector('[data-find]'),s2=bg.querySelector('[data-step2]'),inp=bg.querySelector('#cpCode');
    const go=async()=>{
      const code=inp.value.trim().toUpperCase();eb.hidden=true;
      if(!CODE_RE.test(code)){eb.textContent='Số hồ sơ chưa đúng dạng TPAX/XCG-01/2027/0000179.';eb.hidden=false;return;}
      find.disabled=true;find.textContent='Đang tìm…';
      try{const c=await lookup(code);find.textContent='Tìm lại';find.disabled=false;step2(bg,s2,c,code,edit);}
      catch(x){eb.textContent=x.message;eb.hidden=false;find.disabled=false;find.textContent='Tìm hồ sơ trên TPAX';}
    };
    find.addEventListener('click',go);if(edit)go();
  }
  function step2(bg,host,c,code,edit){
    const live=(c.existing||[]).filter(x=>!/hủy/i.test(x.trang_thai||'')),mine=edit?null:live[0];
    if(mine){host.innerHTML='<div class="password-fields"><p class="cp-err">Hồ sơ này đã có phiếu '+esc(mine.so_hs||'(nháp)')+' ('+esc(mine.trang_thai)+'), '+vnd(mine.tien_dx)+' đ. Mở phiếu đó để sửa, không tạo thêm.</p></div>';return;}
    const me=String(c.me||'').toLowerCase();
    if(edit&&edit.nsd&&me&&String(edit.nsd).toLowerCase()!==me){host.innerHTML='<div class="password-fields"><p class="cp-err">Phiếu này của '+esc(edit.nsd)+', máy trung gian đang đăng nhập '+esc(me)+' nên không sửa được từ app.</p></div>';return;}
    const T=cfg?.don_gia?.length?cfg.don_gia:null,ed=edit||{},cpv=Object.fromEntries((ed.chi_phi||[]).map((x,k)=>[LOAI[k],x.tien_dx]));
    const th0=(ed.thu_huong||[])[0]||{},banks=cfg?.banks||[];
    const opt=(o,v)=>Object.entries(o).map(([k,t])=>'<option value="'+k+'"'+(k===v?' selected':'')+'>'+esc(t)+'</option>').join('');
    const num=(k,lb,v)=>'<div class="password-field"><label for="cp_'+k+'">'+lb+'</label><input id="cp_'+k+'" inputmode="numeric" data-tay="'+k+'" value="'+(v?String(Math.round(v)):'')+'" placeholder="0"></div>';
    host.innerHTML='<div class="password-fields"><div class="cp-kv"><span>Khách hàng</span><b>'+esc(c.claim.ten_kh||'—')+'</b></div>'
      +'<div class="password-field"><label for="cp_km">Khoảng cách 1 chiều (km)</label><input id="cp_km" inputmode="decimal" value="'+esc(ed.khoang_cach??'')+'" placeholder="Ví dụ 25,5"></div>'
      +'<div class="password-field"><label for="cp_kg">Khung thời gian</label><select id="cp_kg">'+opt(KHUNG,ed.khung_gio||'TRONG_GIO')+'</select></div>'
      +'<div class="password-field"><label for="cp_pt">Phương tiện</label><select id="cp_pt">'+opt(PT,ed.phuong_tien||'CA_NHAN')+'</select></div>'
      +'<div class="password-field"><label for="cp_dia">Đường đi</label><select id="cp_dia">'+opt(DIA,ed.dia_hinh||'THONG_THUONG')+'</select></div>'
      +'<div data-tay-di>'+num('DI_LAI','Chi phí đi lại (nhập tay)',cpv.DI_LAI)+'</div>'+num('CONG_TAC','Công tác phí',cpv.CONG_TAC)+num('LUU_TRU','Lưu trú',cpv.LUU_TRU)+num('KHAC','Chi phí khác',cpv.KHAC)
      +'<div class="cp-sum" data-sum></div>'
      +'<h4 class="cp-h">Người thụ hưởng</h4><div class="password-field"><label for="cp_ten">Họ tên</label><input id="cp_ten" value="'+esc(th0.ten||'')+'"></div><div class="password-field"><label for="cp_tk">Số tài khoản</label><input id="cp_tk" inputmode="numeric" value="'+esc(th0.tk||'')+'"></div>'
      +'<div class="password-field"><label for="cp_nh">Ngân hàng</label>'+(banks.length?'<select id="cp_nh"><option value="">Chọn ngân hàng</option>'+banks.map(b=>'<option value="'+esc(b.ma)+'"'+(b.ma===th0.ma_ngan_hang?' selected':'')+'>'+esc(b.ten)+'</option>').join('')+'</select>':'<input id="cp_nh" value="'+esc(th0.ma_ngan_hang||'')+'" placeholder="Mã ngân hàng trên TPAX"><small class="cp-mute">Chưa tải được danh mục ngân hàng, bấm Đọc lại từ TPAX ở màn chính rồi mở lại.</small>')+'</div>'
      +'<p class="cp-err" data-err2 hidden></p><button type="button" class="password-save cp-wide" data-save>Xem lại và lưu nháp</button></div>';
    const q=s=>host.querySelector(s);
    const cur=()=>{const tay={};host.querySelectorAll('[data-tay]').forEach(e=>{tay[e.dataset.tay]=Number(String(e.value).replace(/\D/g,''))||0;});
      return {km:Number(String(q('#cp_km').value).replace(',','.')),khung:q('#cp_kg').value,pt:q('#cp_pt').value,dia:q('#cp_dia').value,tay};};
    const upd=()=>{const o=cur(),k=calc(o,T);q('[data-tay-di]').hidden=!!(k.tuDong&&k.tuDong.DI_LAI);
      q('[data-sum]').innerHTML=k.ok?LOAI.map(x=>kv(TEN[x],vnd(k.rows[x])+' đ')).join('')+'<div class="cp-kv is-total"><span>Tổng đề xuất</span><b>'+vnd(k.total)+' đ</b></div>':'<span class="cp-mute">'+esc(k.err)+'</span>';return k;};
    host.addEventListener('input',upd);host.addEventListener('change',upd);upd();
    q('[data-save]').addEventListener('click',()=>{
      const o=cur(),k=upd(),eb=q('[data-err2]');eb.hidden=true;const bad=m=>{eb.textContent=m;eb.hidden=false;};
      if(!k.ok)return bad(k.err);
      const ten=q('#cp_ten').value.trim(),tk=q('#cp_tk').value.replace(/\s/g,''),nh=q('#cp_nh').value.trim();
      if(!ten||!/^[0-9A-Za-z.\-]{4,30}$/.test(tk)||!nh)return bad('Điền đủ họ tên, số tài khoản và ngân hàng của người thụ hưởng.');
      const bank=banks.find(b=>b.ma===nh),th={ten,tk,ma_ngan_hang:nh,dien_giai:'Thanh toán chi phí giám định'};
      confirmBox({title:'Lưu nháp lên TPAX',sub:'Chưa trình duyệt. Anh kiểm tra kỹ số tiền và người thụ hưởng.',ok:'Lưu '+vnd(k.total)+' đ',
        lines:kv('Hồ sơ',code)+kv('Khoảng cách',o.km+' km · '+KHUNG[o.khung]+' · '+PT[o.pt])+LOAI.map(x=>kv(TEN[x],vnd(k.rows[x])+' đ')).join('')+'<div class="cp-kv is-total"><span>Tổng</span><b>'+vnd(k.total)+' đ</b></div>'+thHtml({...th,ten_ngan_hang:bank?.ten}),
        run:()=>job('cp_save',code,{so_id_bt:String(c.claim.so_id),so_id:edit?String(edit.so_id):'',km:o.km,khung_gio:o.khung,phuong_tien:o.pt,dia_hinh:o.dia,cp:LOAI.map(x=>({loai_chi_phi:x,so_tien:k.rows[x],ghi_chu:''})),expect:k.total,th},160)});
      bg.remove();
    });
  }

  /* ---- khung trang ---- */
  function build(){
    ov=document.createElement('div');ov.className='tp-ov cp-ov';ov.setAttribute('role','region');ov.setAttribute('aria-labelledby','cpTitle');
    ov.innerHTML='<section id="cpPage" class="ws-journey rc dr-page"><header class="ws-journey-hero"><div class="ws-journey-top"><button type="button" data-cp-x aria-label="Quay lại">'+I.back+'</button><span>TASCO DLK · CHI PHÍ GĐ</span><button type="button" data-cp-x aria-label="Về trang chủ">'+I.home+'</button></div>'
      +'<div class="ws-journey-heading"><span class="ws-journey-eyebrow">THANH TOÁN CHI PHÍ GIÁM ĐỊNH</span><h2 id="cpTitle" tabindex="-1">Chi phí GĐ.</h2><p data-cp-lead></p></div>'
      +'<svg class="ws-journey-art" viewBox="0 0 180 140" fill="none" aria-hidden="true"><path d="M48 14h84a8 8 0 0 1 8 8v104l-14-9-14 9-14-9-14 9-14-9-14 9-14-9V22a8 8 0 0 1 8-8z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M62 46h56M62 64h56M62 82h34" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg></header>'
      +'<div class="ws-search-panel ws-search-panel--premium rc-panel cp-panel">'
      +'<div class="cp-sbar" role="search">'+I.search+'<input type="search" data-cp-q aria-label="Tìm phiếu chi phí giám định" placeholder="Tìm số hồ sơ, số phiếu, cán bộ…" autocomplete="off" enterkeyhint="search"><button type="button" data-cp-q-clear aria-label="Xóa nội dung tìm kiếm" hidden>'+I.x+'</button></div>'
      +'<div class="cp-filters" role="group" aria-label="Lọc theo trạng thái" data-cp-f></div>'
      +'<button type="button" class="cp-entry" data-cp-new>'+I.plus+'<span>Tạo phiếu chi phí giám định<small>Tìm hồ sơ TPAX, tự tính thù lao</small></span><i aria-hidden="true">›</i></button>'
      +'<div class="cp-bar2" data-cp-bar></div><p class="cp-msg" data-cp-msg hidden></p><div class="cp-list" data-cp-list></div></div></section>';
    document.body.appendChild(ov);
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-cp-x]'))return close();
      if(e.target.closest('[data-cp-refresh]'))return void refresh(true);
      if(e.target.closest('[data-cp-new]'))return form(null);
      const f=e.target.closest('[data-cp-flt]');if(f){flt=f.dataset.cpFlt;return paintList();}
      if(e.target.closest('[data-cp-q-clear]')){const i=ov.querySelector('[data-cp-q]');i.value='';q='';e.target.closest('[data-cp-q-clear]').hidden=true;paintList();return i.focus();}
      const o=e.target.closest('[data-cp-open]');if(o)detail(Number(o.dataset.cpOpen));
    });
    ov.addEventListener('input',e=>{if(!e.target.matches('[data-cp-q]'))return;q=e.target.value.trim();ov.querySelector('[data-cp-q-clear]').hidden=!e.target.value;paintList();});
  }
  function open(){const F=root.TascoFeatures;if(F&&F.known&&F.known()&&!F.isAdmin()){root.toast&&root.toast('Chỉ dành cho quản trị viên.');return;}if(!ov)build();ov.hidden=false;document.documentElement.classList.add('tp-lock');ov.scrollTop=0;paint();refresh(false);}
  function close(){if(ov)ov.hidden=true;document.documentElement.classList.remove('tp-lock');}
  root.TascoCpgd={configure(o){if(typeof o?.client==='function')getClient=o.client;},open,close,calc,label,DON_GIA,_render:paint};
})(typeof window!=='undefined'?window:globalThis);
