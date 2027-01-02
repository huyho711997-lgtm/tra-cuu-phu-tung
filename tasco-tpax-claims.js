/* Hồ sơ TPAX: danh sách hồ sơ do extension đồng bộ lên Supabase (tpax_claims) + tài liệu đính kèm lưu trên Drive (tpax_claim_files). */
(function(root){
  'use strict';
  let getClient=null,client=null,ov=null,rows=[],status=null,loading=false,err='',q='',gdv='',sts=new Set()/* trạng thái đang lọc: rỗng = mọi trạng thái, nhiều = hợp các trạng thái */,chan=null,timer=0,openSo='',shown=60,gdvInit=false,pendingOnly=false;const DEFAULT_GDV='huy.hq';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plain=t=>String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  const clean=v=>String(v??'').replace(/<[^>]*>/g,'').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();
  const money=n=>n==null||n===''?'—':Number(n).toLocaleString('vi-VN')+' đ';
  const dmy=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');return m?m[3]+'/'+m[2]+'/'+m[1]:'—';};
  /* b308: hiện và lọc theo họ tên GĐV; lọc vẫn khớp theo tài khoản (r.gdv) nên hai người trùng tên "Huy" không lẫn */
  const gdvNames=new Map(),gname=e=>gdvNames.get(String(e||''))||String(e||'').split('@')[0]||'—';
  /* mỗi tài khoản lấy họ tên xuất hiện nhiều nhất (vài hồ sơ chuyển người có thể ghi tên khác) */
  function gdvLearn(list){
    const n={};for(const r of list){const e=r.gdv,t=String(r.ten_gdv||'').trim();if(e&&t){n[e]=n[e]||{};n[e][t]=(n[e][t]||0)+1;}}
    gdvNames.clear();for(const e in n)gdvNames.set(e,Object.keys(n[e]).sort((a,b)=>n[e][b]-n[e][a])[0]);
  }
  const hue=t=>{let h=0;for(const ch of String(t||''))h=(h*31+ch.charCodeAt(0))%360;return h;};
  const ago=iso=>{if(!iso)return 'chưa có';const m=Math.round((Date.now()-new Date(iso))/60000);return m<1?'vừa xong':m<60?m+' phút trước':m<1440?Math.floor(m/60)+' giờ trước':new Date(iso).toLocaleString('vi-VN');};
  const svg=p=>'<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const I={hist:svg('<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.3"/><path d="M3.5 3.8v4.5H8"/><path d="M12 7.5V12l3 2"/>'),chat:svg('<path d="M5 4.5h14a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2h-7l-4.8 3.7V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M8 9.3h8M8 12.7h5"/>'),addph:svg('<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6H8l1.2-2h5.6L16 6h1.5A2.5 2.5 0 0 1 20 8.5v3"/><path d="M4 8.5v8A2.5 2.5 0 0 0 6.5 19H12"/><circle cx="12" cy="12.2" r="3"/><path d="M18.5 15v6M15.5 18h6"/>'),imgs:svg('<rect x="3" y="5" width="14" height="14" rx="3"/><path d="M7 3h11a3 3 0 0 1 3 3v11"/><circle cx="8" cy="10" r="1.4"/><path d="m17 15-3.5-3.5L6 19"/>'),up:svg('<path d="M12 16V4m0 0L8 8m4-4 4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>'),gear:svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),back:svg('<path d="M19 12H5m6-6-6 6 6 6"/>'),home:svg('<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z"/>'),search:svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),chev:svg('<path d="m9 6 6 6-6 6"/>'),down:svg('<path d="m6 9 6 6 6-6"/>'),x:svg('<path d="m6 6 12 12M18 6 6 18"/>'),plus:svg('<path d="M12 5v14M5 12h14"/>'),check:svg('<path d="m5 12 5 5 9-10"/>'),edit:svg('<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),lock:svg('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><path d="M12 15v2"/>'),reo:svg('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>'),layers:svg('<path d="M3 7.5 12 3l9 4.5-9 4.5z"/><path d="m3 12 9 4.5 9-4.5M3 16.5 12 21l9-4.5"/>')};
  const CATS=[['ho_so','Giấy tờ','GPLX, đăng kiểm, CCCD, giấy tờ…'],['ton_that','Ảnh tổn thất','Ảnh xe, hiện trường, báo giá…']];
  const TPST={pending:['Chờ đưa vào TPAX',44],done:['Đã vào TPAX',145],error:['Lỗi đưa vào TPAX',10]};
  const size=n=>n>=1048576?(n/1048576).toFixed(1)+' MB':Math.max(1,Math.round(n/1024))+' KB';
  const blobs=new Map();
  const clearBlobs=()=>{blobs.forEach(u=>URL.revokeObjectURL(u));blobs.clear();thumbs.forEach(u=>URL.revokeObjectURL(u));thumbs.clear();};
  /* b236: ảnh trên Drive. thumbs = ảnh thu nhỏ TH_PX px (vài chục KB) cho mọi ô nhỏ; blobs = ảnh gốc, chỉ giữ BLOB_MAX ảnh gần nhất.
     Trước đây ô nhỏ dùng luôn ảnh gốc: hồ sơ 160 ảnh (212 MB) làm iPhone hết bộ nhớ và đóng app. */
  const thumbs=new Map(),thumbWait=new Map(),thumbQ=[],TH_PX=360,TH_PAR=6,TH_MAX=800,BLOB_MAX=4;let thumbRun=0,thumbBig=Promise.resolve();
  async function thumbMake(fid){
    try{return await root.TascoDrive.thumb(fid,TH_PX);}
    catch(e){
      if(!/^(NO_THUMB|INVALID_INPUT|GOOGLE_)/.test(e?.code||''))throw e;
      /* Drive chưa có ảnh nhỏ (ảnh vừa tải lên): tự thu nhỏ, lần lượt từng ảnh vì mỗi ảnh gốc giải nén rất nặng */
      const job=thumbBig.then(async()=>{
        const b=await root.TascoDrive.download(fid),bm=await createImageBitmap(b,{imageOrientation:'from-image'}).catch(()=>createImageBitmap(b));
        const k=Math.min(1,TH_PX/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));
        c.getContext('2d').drawImage(bm,0,0,c.width,c.height);bm.close?.();
        const out=await new Promise(r=>c.toBlob(r,'image/jpeg',.8));c.width=c.height=0;if(!out)throw Error('Không thu nhỏ được ảnh.');return out;
      });
      thumbBig=job.catch(()=>{});return job;
    }
  }
  function thumbUrl(fid){
    if(thumbs.has(fid))return Promise.resolve(thumbs.get(fid));
    if(thumbWait.has(fid))return thumbWait.get(fid);
    const p=new Promise((ok,no)=>{thumbQ.push([fid,ok,no]);});thumbWait.set(fid,p);p.catch(()=>{}).finally(()=>thumbWait.delete(fid));
    queueMicrotask(thumbPump);return p;
  }
  /* Ô vừa cuộn tới được làm trước (lấy từ cuối hàng) */
  function thumbPump(){
    while(thumbRun<TH_PAR&&thumbQ.length){
      const [fid,ok,no]=thumbQ.pop();thumbRun++;
      thumbMake(fid).then(b=>{const u=URL.createObjectURL(b);thumbs.set(fid,u);if(thumbs.size>TH_MAX){const k=thumbs.keys().next().value;URL.revokeObjectURL(thumbs.get(k));thumbs.delete(k);}ok(u);}).catch(no).finally(()=>{thumbRun--;thumbPump();});
    }
  }
  async function blobUrl(fid){
    if(blobs.has(fid))return blobs.get(fid);
    const b=await root.TascoDrive.download(fid);const u=URL.createObjectURL(b);blobs.set(fid,u);if(blobs.size>BLOB_MAX){const k=blobs.keys().next().value;URL.revokeObjectURL(blobs.get(k));blobs.delete(k);}return u;
  }

  /* ---------- dữ liệu ---------- */
  let loadWait=null,modelSeeded=false,lastAt='',fullAt=0;const FULL_MS=30*60000;
  /* b421: ghi mô hình đọc giấy tờ đang chọn để extension trên máy trung gian soát hồ sơ chờ LV2 bằng cùng mô hình.
     Chọn mô hình thì ghi đè; lúc mở danh sách chỉ ghi khi chưa có bản nào (máy khác không tự đè lựa chọn). */
  async function publishDocModel(chosen){
    if(!client||!root.TascoAsk?.docJobSpec)return;
    try{
      if(!chosen){const cur=await client.from('tpax_catalog').select('k').eq('k','ai:doc-model').maybeSingle();if(cur.error||cur.data)return;}
      const s=await root.TascoAsk.docJobSpec();if(!s?.model)return;
      await client.from('tpax_catalog').upsert({k:'ai:doc-model',v:{provider:s.provider,model:s.model},updated_at:new Date().toISOString()},{onConflict:'k'});
    }catch(_){/* chưa đăng nhập AI nghiệp vụ hoặc không phải quản trị: extension giữ cài đặt riêng */}
  }
  root.addEventListener?.('tasco:doc-model',()=>publishDocModel(true));
  async function load(quiet,fresh=false){
    if(!client)return false;
    if(loading){if(!fresh)return false;await loadWait;return load(quiet,true);}
    loading=true;let finish;loadWait=new Promise(r=>{finish=r;});err='';if(!quiet&&!rows.length)paint();
    try{
      /* b473: lần đầu tải đủ danh sách, các lần sau chỉ tải dòng đổi từ lần trước (updated_at) rồi gộp vào; 30 phút tải đủ lại một lần cho chắc.
         Cột ten_gdv/hang_xe/hieu_xe đã tách sẵn trong bảng nên không phải đọc cột detail nặng nữa. */
      const COLS='so_hs,bien_xe,ten_kh,gara,gdv,trang_thai,pt_hoan_thanh,ngay_mo,ngay_tai_nan,so_tien,du_phong,lh_nv,so_hd,gcn,don_vi_xu_ly,duyet,in_zone,updated_at';
      const inc=!!(rows.length&&lastAt&&Date.now()-fullAt<FULL_MS);
      const since=inc?new Date(new Date(lastAt).getTime()-60000).toISOString():'';   /* lùi 60 giây để không sót dòng ghi sát lúc tải */
      const got=[];
      for(let s=0;;s+=1000){
        const page=extra=>{let qy=client.from('tpax_claims').select(COLS+extra);qy=inc?qy.gt('updated_at',since):qy.eq('in_zone',true);return qy.order(inc?'updated_at':'ngay_mo',{ascending:inc}).order('so_hs',{ascending:inc}).range(s,s+999);};
        let r=await page(',ten_gdv,hang:hang_xe,hieu:hieu_xe');
        if(r.error)r=await page(',ten_gdv:detail->ho_so->>ten_gdv,hang:detail->ho_so->>hang_xe_ten,hieu:detail->ho_so->>hieu_xe_ten');   /* chưa có cột tách sẵn thì đọc từ detail như trước */
        if(r.error)r=await page('');   /* không lấy được họ tên GĐV thì vẫn tải danh sách, hiện tên đăng nhập */
        if(r.error)throw r.error;got.push(...(r.data||[]));if((r.data||[]).length<1000)break;
      }
      got.forEach(r=>{r.trang_thai=clean(r.trang_thai);});
      let all=got;
      if(inc){const m=new Map(rows.map(r=>[r.so_hs,r]));for(const r of got){if(r.in_zone===false)m.delete(r.so_hs);else m.set(r.so_hs,r);}all=[...m.values()];}
      else fullAt=Date.now();
      all.sort((x,y)=>x.ngay_mo===y.ngay_mo?(x.so_hs<y.so_hs?1:x.so_hs>y.so_hs?-1:0):(String(x.ngay_mo)<String(y.ngay_mo)?1:-1));
      lastAt=got.reduce((m,r)=>r.updated_at&&r.updated_at>m?r.updated_at:m,inc?lastAt:'');
      if(typeof gdvLearn==='function')gdvLearn(all);
      all.forEach(r=>{const lv=capDuyet(r);r._s=plain([r.so_hs,r.bien_xe,r.ten_kh,r.gara,r.gdv,typeof gname==='function'&&r.gdv?gname(r.gdv):'',r.trang_thai,lv?'chờ lv'+lv.cho:'',carName(r),loaiHs(r)].join(' '));});   /* tên GĐV có thể đổi khi gộp dòng mới nên tính lại chuỗi tìm kiếm */
      rows=all;
      const s=await client.from('tpax_sync_status').select('*').eq('key','claims').maybeSingle();
      status=s.data||null;
      if(!modelSeeded){modelSeeded=true;publishDocModel(false);}
    }catch(e){err=/permission|policy|42501|JWT/i.test(e?.message||'')?'Bạn chưa được cấp quyền xem mục này.':(e?.message||'Không tải được hồ sơ.');}
    loading=false;finish();loadWait=null;paint();return !err;
  }
  function subscribe(){
    if(chan||!client?.channel)return;
    const kick=()=>{clearTimeout(timer);timer=setTimeout(()=>load(true),1500);};
    chan=client.channel('tpax-claims-live').on('postgres_changes',{event:'*',schema:'public',table:'tpax_claims'},kick).on('postgres_changes',{event:'*',schema:'public',table:'tpax_sync_status'},kick).subscribe();
  }
  const unsubscribe=()=>{clearTimeout(timer);if(chan){try{client.removeChannel(chan);}catch(_){}chan=null;}};

  /* ---------- hiển thị ---------- */
  const $=s=>ov.querySelector(s);
  /* Lọc nhóm trạng thái chờ duyệt theo tên TPAX, kể cả trạng thái mới đồng bộ. */
  const isWaitingApproval=v=>{
    const name=plain(clean(v)).replace(/\s+/g,' ').trim();
    // DNTT chỉ lọc thủ công; không tính vào nút chờ duyệt nhanh.
    return !/\bdntt\b/.test(name)&&/^(?:dang )?cho(?! trinh\b)(?: [a-z0-9]+){0,3} duyet(?:\b|$)/.test(name);
  };
  const pendingStatuses=()=>new Set(rows.map(r=>r.trang_thai).filter(isWaitingApproval));
  const waitingAll=()=>pendingOnly&&!gdv&&!q.trim();
  function filtered(){const k=plain(q).trim();return rows.filter(r=>(!gdv||r.gdv===gdv)&&(pendingOnly?isWaitingApproval(r.trang_thai):!sts.size||sts.has(r.trang_thai))&&(!k||r._s.includes(k)));}
  function clearSearch(){
    const input=$('[data-tp-q]');if(input){input.value='';input.focus({preventScroll:true});}
    q='';shown=60;paint();
  }
  function quickWaiting(){
    if(waitingAll()){pendingOnly=false;sts.clear();}
    else{pendingOnly=true;sts.clear();gdv='';q='';gdvInit=true;const input=$('[data-tp-q]');if(input)input.value='';}
    shown=60;paint();
  }
  /* b235: cấp duyệt của hồ sơ đang chờ (tpax_claims.duyet, máy trung gian đọc từ luồng duyệt TPAX). Chỉ tin khi hồ sơ còn chờ duyệt */
  const capDuyet=r=>r&&isWaitingApproval(r.trang_thai)&&Array.isArray(r.duyet?.cap)&&r.duyet.cho?r.duyet:null;
  function capHtml(r){
    const d=capDuyet(r);if(!d)return '';
    const say=d.cap.map(x=>'LV'+x.c+(x.ok?' đã duyệt':x.c===d.cho?' đang chờ duyệt':' chưa tới lượt')).join(', ');
    return '<span class="dr-lv" role="img" aria-label="'+esc('Cấp duyệt: '+say)+'">'+d.cap.map(x=>'<em class="'+(x.ok?'is-ok':x.c===d.cho?'is-cur':'')+'">'+(x.ok?I.check:'')+(x.c===d.cho?'Chờ ':'')+'LV'+esc(x.c)+'</em>').join('<i></i>')+'</span>';
  }
  /* b338: hãng + hiệu xe lấy từ hồ sơ TPAX; bỏ giá trị "Chưa có" và không lặp tên hãng */
  function carName(r){
    const ok=v=>{const t=String(v??'').trim();return /^(ch[ưu]a c[óo]|chua_co)$/i.test(t)?'':t;};
    const hang=ok(r.hang),hieu=ok(r.hieu);
    return hieu&&hang&&hieu.toUpperCase().startsWith(hang.toUpperCase())?hieu:(hang+' '+hieu).trim();
  }
  /* b339: loại hồ sơ (VCX / TNDS · Tài sản / TNDS · Người) hiện ở chân thẻ, cạnh tên GĐV */
  function loaiHs(r){
    const v=String(r.lh_nv||'').trim().toUpperCase();
    if(v.startsWith('VCX'))return 'VCX';
    if(!v.startsWith('TNDS'))return '';
    return /_TS$/.test(v)?'TNDS · Tài sản':/_N$/.test(v)?'TNDS · Người':'TNDS';
  }
  /* b363: số dự phòng trên thẻ, cùng dòng tên xe. du_phong do máy trung gian đọc từ "Ước theo điểm"; chưa đọc thì tạm lấy ước tổn thất */
  function dpCard(r){
    const n=Number(r.du_phong??r.so_tien);if(!(n>0))return '';
    const v=n.toLocaleString('vi-VN')+'đ';
    return '<b class="dr-dp" title="Số tiền dự phòng" aria-label="Dự phòng '+v+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zm0 0 11-3v3M16 13h.01"/></svg>'+v+'</b>';
  }
  /* b364: icon đầu 4 dòng của thẻ (biển số, xe, khách hàng, gara). Icon xe lấy từ bộ Lucide (giấy phép ISC) */
  const CARD_IC={
    bien:'<path d="M5 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2zM7 12h3M13 12h4"/>',
    xe:'<path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2M9 17h6"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    kh:'<path d="M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zM5 20c.7-3.6 3.5-5.5 7-5.5s6.3 1.9 7 5.5"/>',
    gara:'<path d="M3 20V9.5L12 4l9 5.5V20M7 20v-7h10v7M7 16.5h10"/>'
  };
  const cardLine=(k,html)=>'<span class="dr-l dr-l-'+k+'"><svg class="dr-ic" viewBox="0 0 24 24" aria-hidden="true">'+CARD_IC[k]+'</svg>'+html+'</span>';
  /* b407: tên xe, chủ xe, gara trên thẻ hiện chữ thường viết hoa chữ cái đầu. Chỉ đổi khi TPAX trả về toàn chữ in hoa
     (chuỗi đã có chữ thường như "THACO Trường Linh" giữ nguyên); giữ in hoa từ viết tắt (TNHH, BMW, CR-V, CX5...). */
  const CASE_KEEP=new Set(['THACO','BYD','JAC','SYM','UAZ','GAZ','HTX','TP','MT','AT','CVT','EV','HEV','PHEV','SUV','MPV']),
    CASE_MAP={VINFAST:'VinFast',MERCEDES:'Mercedes',LYNK:'Lynk',BAIC:'BAIC'},
    VOWEL=/[AĂÂEÊIOÔƠUƯYÁÀẢÃẠẮẰẲẴẶẤẦẨẪẬÉÈẺẼẸẾỀỂỄỆÍÌỈĨỊÓÒỎÕỌỐỒỔỖỘỚỜỞỠỢÚÙỦŨỤỨỪỬỮỰÝỲỶỸỴ]/;
  function cardCase(v){
    const t=String(v??'').trim();
    if(!t||t!==t.toLocaleUpperCase('vi')||t===t.toLocaleLowerCase('vi'))return t;
    const word=w=>{
      if(!w||/\d/.test(w)||CASE_KEEP.has(w)||!VOWEL.test(w))return w;
      if(CASE_MAP[w])return CASE_MAP[w];
      const l=w.toLocaleLowerCase('vi');return l.charAt(0).toLocaleUpperCase('vi')+l.slice(1);
    };
    return t.replace(/[^\s\-–—/().,&+]+(?:-[^\s\-–—/().,&+]+)*/g,tok=>{
      const parts=tok.split('-');
      return parts.length>1&&parts.every(x=>x.length<=2)?tok:parts.map(word).join('-');
    }).replace(/(Công|Ô) T([yô])(?=[\s,.)]|$)/g,'$1 t$2');
  }
  /* b457: thẻ đếm ngày ở chân thẻ, cạnh ngày mở. Đếm theo ngày lịch từ ngày mở hồ sơ tới hôm nay (giờ máy);
     hồ sơ đã xong/đã hủy không đếm. Mức màu: dưới 7 ngày xám, 7–14 vàng, 15–29 cam, từ 30 ngày đỏ. */
  function ageDays(s,now){
    const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s||'');if(!m)return null;
    const t=now&&typeof now.getFullYear==='function'?now:new Date(),n=Math.round((Date.UTC(t.getFullYear(),t.getMonth(),t.getDate())-Date.UTC(+m[1],m[2]-1,+m[3]))/864e5);
    return n<0?0:n;
  }
  const AGE_DONE=/hoàn thành|đã bồi thường|đã thanh toán|hủy|huỷ|đóng hồ sơ|từ chối/i;
  function ageHtml(r,now){
    const t=String(r.trang_thai||'').trim();if(AGE_DONE.test(t)&&!/^chờ/i.test(t)&&!isWaitingApproval(t))return '';
    const n=ageDays(r.ngay_mo,now);if(n==null)return '';
    const lv=n>=30?4:n>=15?3:n>=7?2:1,txt=n?n+' ngày':'Hôm nay',say=n?'Mở được '+n+' ngày':'Mở hôm nay';
    return '<small class="dr-age is-l'+lv+'" title="'+say+'" aria-label="'+say+'"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M10 2.5h4"/></svg>'+txt+'</small>';
  }
  /* b458: ngày trình của tờ trình đang chờ duyệt (duyet.trinh = ngay_trinh TPAX "dd/mm/yyyy HH:MM"), hiện ở hàng cấp duyệt
     kèm số ngày đã chờ. Mức màu số ngày: 0–1 ngày thường, 2–3 ngày vàng, từ 4 ngày đỏ. */
  function trinhHtml(d,now){
    const m=/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}:\d{2}))?/.exec(String(d?.trinh||'').trim());if(!m)return '';
    const t=now&&typeof now.getFullYear==='function'?now:new Date(),n=ageDays(m[3]+'-'+m[2]+'-'+m[1],t),gio=m[4]||'';
    const day=m[1]+'/'+m[2]+(+m[3]===t.getFullYear()?'':'/'+m[3].slice(2)),lv=n>=4?3:n>=2?2:1;
    const say='Trình lúc '+m[1]+'/'+m[2]+'/'+m[3]+(gio?' '+gio:'')+(d.nguoi?' · '+d.nguoi:'')+(n?' · đã chờ '+n+' ngày':'');
    return '<small class="dr-trinh is-w'+lv+'" title="'+esc(say)+'" aria-label="'+esc(say)+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 20 4l-4.5 16-3.5-6.5L4 12.5zM12 13.5 20 4"/></svg>'
      +'Trình '+(n||!gio?day:gio)+'<b>'+(n?n+' ngày':'Hôm nay')+'</b></small>';
  }
  /* b337: thẻ trắng tối giản; màu trạng thái chỉ ở chấm và chữ */
  function card(r){
    const h=hue(r.trang_thai),d=capDuyet(r);
    return '<div class="dr-card"><button type="button" class="dr-main" data-detail="'+esc(r.so_hs)+'" aria-haspopup="dialog"><div class="dr-who">'
      +'<span class="dr-head">'+cardLine('bien','<b class="dr-plate">'+esc(r.bien_xe||'—')+'</b>')+'<i class="dr-st" style="--h:'+h+'">'+esc(r.trang_thai||'—')+'</i></span>'
      +(carName(r)||dpCard(r)?'<span class="dr-xerow">'+(carName(r)?cardLine('xe','<small class="dr-xe">'+esc(cardCase(carName(r)))+'</small>'):'')+dpCard(r)+'</span>':'')
      +cardLine('kh','<small class="dr-kh">'+esc(cardCase(r.ten_kh)||'—')+'</small>')+cardLine('gara','<small class="dr-gara">'+esc(cardCase(r.gara)||'Chưa chọn gara')+'</small>')
      +(d?'<span class="dr-lvrow">'+capHtml(r)+'<small aria-hidden="true">Chờ duyệt LV'+esc(d.cho)+'</small>'+trinhHtml(d)+'</span>':'')
      +'<span class="dr-foot"><small>'+esc(gname(r.gdv))+'</small>'+(loaiHs(r)?'<small class="dr-loai'+(loaiHs(r)==='VCX'?'':' is-tnds')+'">'+loaiHs(r)+'</small>':'')+ageHtml(r)+'<small>'+dmy(r.ngay_mo)+I.chev.replace('class="ws-icon"','class="ws-icon dr-chev"')+'</small></span></div></button></div>';
  }
  function infoHtml(r){
    const row=(l,v)=>'<div><dt>'+l+'</dt><dd>'+esc(v||'—')+'</dd></div>';
    return '<section class="rb-sec rm-dv-sec"><h4><span>Thông tin hồ sơ</span><button type="button" class="rm-dv-more" data-copy="'+esc(r.so_hs)+'">Sao chép số hồ sơ</button></h4><dl class="rm-dv-info">'+row('Số hồ sơ',r.so_hs)+row('Khách hàng',r.ten_kh)+row('Biển số xe',r.bien_xe)+row('Gara',r.gara)+row('Giám định viên',r.gdv)+row('Ngày mở',dmy(r.ngay_mo))+row('Ngày tai nạn',dmy(r.ngay_tai_nan))+row('Ước tổn thất',money(r.so_tien))+'</dl></section><section class="rb-sec rm-dv-sec"><h4><span>Hợp đồng bảo hiểm</span></h4><dl class="rm-dv-info">'+row('Loại hình',r.lh_nv)+row('Số hợp đồng',r.so_hd)+row('Số GCN',r.gcn)+row('Đơn vị xử lý',r.don_vi_xu_ly)+'</dl></section>';
  }
  function paint(){
    if(!ov)return;
    const clear=$('[data-tp-q-clear]');if(clear)clear.hidden=!q;
    const stale=status?.last_ok_at&&Date.now()-new Date(status.last_ok_at)>30*60000;
    const live=$('[data-tp-live]');
    live.className='dr-live'+(status&&!status.last_error&&!stale?' is-on':'');
    live.querySelector('b').textContent=!status?'Chưa có dữ liệu đồng bộ':status.last_error?'Lỗi đồng bộ · '+ago(status.last_ok_at):stale?'Máy đồng bộ có thể đang tắt':'Cập nhật '+ago(status.last_ok_at);
    live.classList.toggle('is-err',Boolean(status?.last_error||stale));
    $('[data-tp-lead]').textContent=status?(status.total??rows.length)+' hồ sơ của Zone.':'Danh sách hồ sơ giám định.';
    const body=$('[data-tp-body]'),quick=$('[data-tp-waiting]');
    if(quick){const n=rows.filter(r=>isWaitingApproval(r.trang_thai)).length;quick.setAttribute('aria-pressed',String(waitingAll()));quick.setAttribute('aria-label','Hồ sơ chờ duyệt, toàn bộ giám định viên (trừ DNTT, '+n+' hồ sơ)');quick.querySelector('[data-tp-wait-count]').textContent=n;}
    if(loading&&!rows.length){body.innerHTML='<div class="dr-skel"><i></i><i></i><i></i></div>';return;}
    if(err){body.innerHTML='<div class="dr-empty"><b>Chưa xem được</b>'+esc(err)+'</div>';return;}
    /* Bộ lọc mặc định: GĐV huy.hq (chỉ gán một lần khi mở, sau đó theo lựa chọn của bạn) */
    if(!gdvInit&&rows.length){gdvInit=true;const m=rows.find(r=>String(r.gdv||'').split('@')[0]===DEFAULT_GDV);if(m)gdv=m.gdv;}
    const gs=[...new Set(rows.map(r=>r.gdv).filter(Boolean))];
    const gdvLabel=gdv?gname(gdv):'Tất cả GĐV',stLabel=pendingOnly?'Chờ duyệt':!sts.size?'Trạng thái':sts.size===1?[...sts][0]:sts.size+' trạng thái';
    $('[data-pick=gdv] span').textContent=gdvLabel;$('[data-pick=gdv]').classList.toggle('is-on',!!gdv);$('[data-pick=gdv]').setAttribute('aria-label','Giám định viên: '+gdvLabel);$('[data-pick=gdv]').setAttribute('title',gdvLabel);
    $('[data-pick=st] span').textContent=stLabel;$('[data-pick=st]').classList.toggle('is-on',pendingOnly||sts.size>0);$('[data-pick=st]').setAttribute('aria-label','Trạng thái: '+stLabel);$('[data-pick=st]').setAttribute('title',stLabel);
    const list=filtered();
    $('[data-tp-count]').textContent=list.length+' hồ sơ'+(q||gdv||pendingOnly||sts.size?' phù hợp':'');
    body.innerHTML=list.length?'<div class="dr-list">'+list.slice(0,shown).map(card).join('')+'</div>'+(list.length>shown?'<button type="button" class="dt-btn dr-more-btn" data-more>Xem thêm '+Math.min(60,list.length-shown)+' hồ sơ</button>':''):'<div class="dr-empty"><b>Không có hồ sơ phù hợp</b>Thử đổi từ khóa hoặc bộ lọc.</div>';
    if(openSo&&dEl())paintFiles(openSo);
    if(typeof tpRefreshControls==='function')tpRefreshControls();
  }
  /* ---------- trường chi tiết lấy từ TPAX ---------- */
  const LBL={ten_nsd:'Cán bộ xử lý',nsd:'Tài khoản xử lý',dthoai_nsd:'SĐT cán bộ xử lý',doi_tuong_hthi:'Đối tượng (biển số)',doi_tuong:'Đối tượng (biển số)',nguon:'Nguồn tiếp nhận',ngay_xr:'Ngày xảy ra',ngay_ht:'Ngày tạo hồ sơ',ten_gara:'Gara',ten_zone:'Khu vực',ten_chi_nhanh:'Chi nhánh bảo hiểm',ten_chi_nhanh_xly:'Đơn vị xử lý',ma_nha_dong:'Nhà đồng',ma_trang_thai:'Mã trạng thái',ten_trang_thai_goc:'Trạng thái',gcn:'Số GCN',so_hd:'Số hợp đồng',lh_nv:'Loại hình nghiệp vụ',ten_kh:'Khách hàng',so_tien:'Số tiền',ma_zone:'Mã khu vực',ma_chi_nhanh_ql:'Mã chi nhánh quản lý',dia_diem:'Địa điểm',dia_diem_xr:'Địa điểm xảy ra',nguyen_nhan:'Nguyên nhân',nguoi_lien_he:'Người liên hệ',dthoai_lh:'SĐT liên hệ',dthoai:'Điện thoại',ten_lai_xe:'Lái xe',gplx:'Số GPLX',so_khung:'Số khung',so_may:'Số máy',hieu_xe:'Hiệu xe',loai_xe:'Loại xe'};
  const SKIP=new Set(['so_hs','nguon_tb','pt_hoan_thanh','sott','ngay_ht1','pt_hoan_thanh_goc','ten_trang_thai_goc','trang_thai','so_id','so_id_dt','so_id_hd','ma_doi_tac','ma_doi_tac_ql','ma_chi_nhanh']);
  const pretty=k=>LBL[k]||(k.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase()));
  const fv=(k,v)=>{
    if(v==null||v==='')return '';
    if(typeof v==='object')return '';
    let t=String(v).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
    if(/^\d{8}$/.test(t)&&/^ngay/.test(k))t=t.slice(6)+'/'+t.slice(4,6)+'/'+t.slice(0,4);
    else if(/^\d{4}-\d{2}-\d{2}T/.test(t))t=new Date(t).toLocaleString('vi-VN');
    if(typeof v==='number'&&/tien|phi|gia/.test(k))t=Number(v).toLocaleString('vi-VN')+' đ';
    return t;
  };
  function extraHtml(rec){
    const f={...(rec?.data||{}),...((rec?.detail||{}).ho_so||{})};
    const known=[],rest=[];
    Object.keys(f).sort().forEach(k=>{
      if(SKIP.has(k))return;const v=fv(k,f[k]);if(!v)return;
      (LBL[k]?known:rest).push([k,v]);
    });
    const row=([k,v])=>'<div><dt>'+esc(pretty(k))+'</dt><dd>'+esc(v)+'</dd></div>';
    const other=Object.keys(rec?.detail||{}).filter(k=>k!=='ho_so'&&rec.detail[k]!=null&&(!Array.isArray(rec.detail[k])||rec.detail[k].length));
    let h='';
    if(known.length)h+='<section class="rb-sec rm-dv-sec"><h4><span>Thông tin từ TPAX</span></h4><dl class="rm-dv-info">'+known.map(row).join('')+'</dl></section>';
    if(rest.length)h+='<section class="rb-sec rm-dv-sec"><details class="tp-more"><summary>Tất cả trường khác ('+rest.length+')</summary><dl class="rm-dv-info">'+rest.map(row).join('')+'</dl></details></section>';
    if(!rec?.detail)h+='<p class="tp-hint">Chi tiết đầy đủ sẽ có sau khi extension đồng bộ xong (vài phút).</p>';
    return h;
  }
  /* ---------- tab Tai nạn: các trường của màn "Thông tin tai nạn" trên TPAX ---------- */
  const TN=[
    ['Vụ tai nạn',[
      ['Giờ xảy ra',['gio_xr','gio_xay_ra','gio_tn'],/^gio/,'time'],
      ['Ngày xảy ra',['ngay_xr','ngay_xay_ra','ngay_tn'],/^ngay_(xr|xay|tn)/,'date'],
      ['Địa điểm xảy ra',['dia_diem','dia_diem_xr','dia_diem_xay_ra'],/^dia_diem/],
      ['Tỉnh/thành',['ten_tinh','tinh_thanh','ten_tinh_thanh','tinh','ten_tinh_tp'],/tinh/],
      ['Phường/xã',['ten_phuong','ten_xa','phuong_xa','ten_phuong_xa','phuong','xa'],/phuong|^xa|_xa$/],
      ['Nhóm nguyên nhân',['ten_nhom_nguyen_nhan','nhom_nguyen_nhan'],/nhom_nguyen_nhan/],
      ['Nhóm sự kiện bảo hiểm',['ten_nhom_su_kien','nhom_su_kien','ten_su_kien','su_kien_bh','nhom_sk'],/su_kien|nhom_sk/],
      ['Nguyên nhân',['nguyen_nhan'],/^nguyen_nhan$/],
      ['Hậu quả',['hau_qua'],/hau_qua/]]],
    ['Lái xe',[
      ['Lái xe khai báo',['ten_lxe_goc','lxe_kb','ten_lxe_kb','lai_xe_kb','nguoi_khai_bao','lai_xe_khai_bao','ten_nguoi_kb'],/(lxe|lai_xe).*kb|khai_bao/],
      ['Tên lái xe',['ten_lxe','ten_lai_xe'],/^ten_(lxe|lai_xe)$/],
      ['Điện thoại',['dthoai_lxe','dien_thoai_lxe','dthoai_lai_xe','sdt_lxe','dthoai'],/(dthoai|dien_thoai|sdt).*(lxe|lai)|(lxe|lai).*(dthoai|dien_thoai|sdt)/],
      ['Email',['email_lxe','email_lai_xe','email'],/email/]]],
    ['Giấy phép lái xe',[
      ['Số GPLX',['gplx_so','so_gplx'],/gplx_so|so_gplx/],
      ['Hạng GPLX',['gplx_hang','hang_gplx'],/gplx_hang|hang_gplx/],
      ['Ngày cấp GPLX',['gplx_hieu_luc','gplx_ngay_cap','ngay_cap_gplx','gplx_cap'],/gplx.*(cap|hieu_luc)|(cap|hieu_luc).*gplx/,'date'],
      ['Ngày hết hạn GPLX',['gplx_het_han','ngay_het_han_gplx','gplx_den'],/gplx.*(het|den)|(het|den).*gplx/,'date']]],
    ['Đăng kiểm',[
      ['Số đăng kiểm',['dangkiem_so','so_dang_kiem','dang_kiem_so','dkiem_so','so_dkiem','sdk'],/(dang_kiem|dkiem).*so|so.*(dang_kiem|dkiem)/],
      ['Đăng kiểm từ ngày',['dangkiem_hieu_luc','dang_kiem_tu','dkiem_tu','dang_kiem_tu_ngay','dkiem_tu_ngay','ngay_dkiem_tu'],/(dang_kiem|dkiem).*(tu|hieu_luc)/,'date'],
      ['Đến ngày',['dangkiem_het_han','dang_kiem_den','dkiem_den','dang_kiem_den_ngay','dkiem_den_ngay','ngay_dkiem_den','dang_kiem_het_han'],/(dang_kiem|dkiem).*(den|het)/,'date']]]
  ];
  const tnVal=(v,kind)=>{
    if(v==null||v==='')return '';
    let t=String(v).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();if(!t)return '';
    if(/^\d{8}$/.test(t))return t.slice(6)+'/'+t.slice(4,6)+'/'+t.slice(0,4);
    if(/^\d{4}-\d{2}-\d{2}/.test(t)){const m=/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(t);return m?(m[3]+'/'+m[2]+'/'+m[1]+(kind==='date'||!m[4]?'':' '+m[4])):t;}
    if(kind==='date'){const m=/^(\d{1,2}\/\d{1,2}\/\d{4})/.exec(t);return m?m[1]:t;}
    return t;
  };
  /* b245: khối "Hiện trường" trong Thông tin tai nạn. ho_so.hien_truong của TPAX: D = có hiện trường, K = không có.
     Ảnh lấy từ nhóm "Ảnh hiện trường" (GTTL/51); biên bản, sơ đồ hiện trường là giấy tờ nên vẫn ở tab Giấy tờ. */
  const isHtPh=x=>!!x&&x.loai!=='TT'&&(x.ma_file==='TPAX/GTTL/51'||(x.loai==='TC'&&/\bhien truong\b/.test(nrm(x.nhom_anh||x.ten_file))));
  function htHtml(rec){
    const h=rec?.detail?.ho_so||{},v=String(h.hien_truong||'').trim().toUpperCase(),st=v==='D'?['ok','Có hiện trường']:v==='K'?['no','Không có hiện trường']:['no','Chưa rõ'];
    const mine=ph.so===openSo,a=mine?ph.list.filter(isHtPh):[],xe=clean(h.hien_truong_hthi);
    const body=a.length?'<div class="tp-ht-g" data-ph-bts="'+esc(a.map(x=>x.bt).join(','))+'">'+a.map((x,i)=>phBtn(x,i,'s')).join('')+'</div>'
      :mine&&ph.busy&&!ph.list.length?'<div class="tp-ht-g">'+skStrip()+'</div>'
      :v==='K'?'':'<p class="tp-ht-n">'+(!mine||!ph.list.length?'Chưa tải ảnh từ TPAX.':'TPAX chưa có ảnh hiện trường.')+'</p>';
    return '<section class="rb-sec rm-dv-sec tp-ht" data-tp-ht data-ht="'+esc(v)+'"><h4><span>Hiện trường'+(a.length?' <b class="tp-ht-c">'+a.length+' ảnh</b>':'')+'</span><em class="rb-chip is-'+st[0]+'">'+st[1]+'</em></h4>'+(xe?'<dl class="rm-dv-info"><div><dt>Tình trạng xe</dt><dd>'+esc(xe)+'</dd></div></dl>':'')+body+'</section>';
  }
  /* Chỉ thay khối này khi ảnh đổi: form đang sửa ở các khối khác và vị trí vuốt ảnh được giữ nguyên */
  function htPaint(){
    const old=dEl()?.querySelector('[data-tp-ht]');if(!old||!lastRec)return;
    const html=htHtml(lastRec),sig=html.replace(/ is-(new|up)\b/g,'');if(old._sig===sig)return;
    const x=old.querySelector('.tp-ht-g')?.scrollLeft||0,t=document.createElement('template');t.innerHTML=html;
    const el=t.content.firstElementChild;el._sig=sig;old.replaceWith(el);if(x)el.querySelector('.tp-ht-g').scrollLeft=x;
  }
  function taiNanHtml(rec){
    const d=rec?.detail;
    if(!d)return '<div class="dr-empty"><b>Chưa có dữ liệu vụ tai nạn</b>Extension sẽ cập nhật sau vài phút (cần bản 1.35.59 trở lên).</div>';
    const vu=(Array.isArray(d.ds_vu_tt)&&d.ds_vu_tt[0])||{},h=d.ho_so||{},list=rec.data||{};
    const srcs=[vu,h,list],used=new Set();
    const get=(keys,rx,kind)=>{
      for(const s of srcs)for(const k of keys)if(s[k]!=null&&s[k]!==''&&typeof s[k]!=='object'){used.add(k);return tnVal(s[k],kind);}
      if(rx)for(const s of srcs)for(const k of Object.keys(s)){if(rx.test(k)&&s[k]!=null&&s[k]!==''&&typeof s[k]!=='object'){used.add(k);return tnVal(s[k],kind);}}
      return '';
    };
    const row=(l,v)=>'<div><dt>'+l+'</dt><dd>'+(v?esc(v):'<span class="tp-na">—</span>')+'</dd></div>';
    /* Ngày xảy ra có kèm giờ ("15/12/2026 09:40") thì tách giờ ra. */
    const rawNgay=String(vu.ngay_xr||h.ngay_xr||'');const timeFromNgay=(/(\d{1,2}:\d{2})/.exec(rawNgay)||[])[1]||'';
    /* TPAX không trả riêng tỉnh/phường: tách từ chuỗi "giờ ngày - địa điểm, phường, tỉnh" của vụ. */
    const dt=/(\d{1,2}:\d{2})\s+(\d{1,2}\/\d{1,2}\/\d{4})/.exec(rawNgay);
    const place={dd:'',tinh:'',phuong:''};
    {const seg=String(vu.ten||'').split(' - ').slice(1).join(' - ').split(',').map(s=>s.trim()).filter(Boolean);
     if(seg.length>=3&&/^(tỉnh|thành phố|tp\.?)\s/i.test(seg[seg.length-1])){place.tinh=seg[seg.length-1];place.phuong=seg[seg.length-2];place.dd=seg.slice(0,-2).join(', ');}}
    /* Mỗi khối có nút "Sửa" riêng (như Giám định từ xa): bấm thì khối đó thành form, cuối khối có Hủy / Lưu. */
    const fieldHtml=(l,v)=>{
      const e=EDIT[l],t=e[1],big=l==='Địa điểm xảy ra'||l==='Nguyên nhân'||l==='Hậu quả';
      const val=t==='date'?String(v||'').replace(/^(\d{2})\/(\d{2})\/(\d{4})$/,'$3-$2-$1'):(v||'');
      const at=' class="tp-in" autocomplete="off" enterkeyhint="next"';
      const pk=(t==='date'&&window.TascoPickDate)||(t==='time'&&window.TascoPickTime);
      /* b218: ô gõ chữ/số một dòng có nút × xoá nhanh (ẩn khi ô trống nhờ placeholder=" " + :placeholder-shown) */
      const clr=t==='text'||t==='tel'||t==='email';
      const inp='<input'+at+' type="'+({date:'date',time:'time',tel:'tel',email:'email'}[t]||'text')+'" value="'+esc(val)+'"'+(t==='text'?' maxlength="300"':'')+(t==='tel'?' inputmode="tel"':'')+(e[0]==='gplx_so'?' inputmode="numeric" pattern="[0-9]*"':'')+(clr?' placeholder=" "':'')+'>';
      const ico=t==='time'?'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>':'<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>';
      const ctl=t==='gplx'?'<button type="button" class="tp-in tp-pk" data-tp-pk="gplx" data-label="'+esc(l)+'" data-val="'+esc(v||'')+'" aria-haspopup="dialog"><span>'+(v?esc(gplxText(v)):'Chọn hạng GPLX')+'</span>'+I.chev+'</button>'
        :pk?'<button type="button" class="tp-in tp-pk" data-tp-pk="'+t+'" data-label="'+esc(l)+'" data-val="'+esc(v||'')+'"><span>'+(v?esc(v):(t==='time'?'Chọn giờ':'Chọn ngày'))+'</span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+ico+'</svg></button>'
        :big?'<textarea'+at+' rows="2" maxlength="300">'+esc(val)+'</textarea>'
        :clr?'<div class="tp-clr">'+inp+'<button type="button" class="tp-clr-x" data-tp-clr tabindex="-1" aria-label="Xóa '+esc(l)+'">'+I.x+'</button></div>'
        :inp;
      return '<label class="rm-oc-i'+(t==='date'||t==='time'?'':' tp-wide')+'" data-fk="'+e[0]+'" data-ft="'+t+'" data-req="'+(e[2]?1:0)+'" data-orig="'+esc(v||'')+'"><span>'+l+(e[2]?' *':'')+'</span>'+ctl+'</label>';
    };
    const anMiss=[],anAll=[],anReq=[],tv={};
    let html=TN.map(([title,fields],si)=>{
      const items=fields.map(([l,keys,rx,kind])=>{
        let v=get(keys,rx,kind);
        if(l==='Giờ xảy ra')v=dt?dt[1]:(v||timeFromNgay);
        else if(l==='Ngày xảy ra'&&dt)v=dt[2];
        else if(l==='Địa điểm xảy ra'&&place.dd)v=place.dd;
        else if(l==='Tỉnh/thành'&&!v)v=place.tinh;
        else if(l==='Phường/xã'&&!v)v=place.phuong;
        else if(l==='Nhóm nguyên nhân'&&v)v=v.replace(/^[^-]*\/[^-]*\s-\s/,'');
        {const e=EDIT[l],ov=edOver[openSo];if(e&&ov&&ov[e[0]]!==undefined)v=ov[e[0]];}
        if((title==='Giấy phép lái xe'||title==='Đăng kiểm')&&EDIT[l]){anAll.push({k:EDIT[l][0],l,v,g:title});if(!v)anMiss.push(EDIT[l][0]);}
        else if(EDIT[l]&&EDIT[l][2])anReq.push({k:EDIT[l][0],l,v});
        tv[l]=v;return [l,v];
      });
      const ed=items.filter(([l])=>EDIT[l]&&!(l==='Địa điểm xảy ra'&&!place.dd));
      if(edSec===si&&ed.length)return '<section class="rb-sec rm-dv-sec is-edit" data-ed-sec="'+si+'"><h4><span>'+title+'</span>'+ocrBtn(title)+'</h4><div class="rm-oc-f tp-g2">'+ed.map(([l,v])=>fieldHtml(l,v)).join('')+'</div>'+(edState.so===openSo&&edState.txt?'<p class="tp-ed-msg is-'+esc(edState.k)+'" data-ed-msg role="status" aria-live="polite">'+esc(edState.txt)+'</p>':'<p class="tp-ed-msg" data-ed-msg role="status" aria-live="polite" hidden></p>')+'<p class="tp-hint">Lưu xong, extension tự cập nhật lên TPAX (không hỏi lại). Cần mở tab claim.tpax.vn trên máy có extension.</p><div class="rm-oc-a"><button type="button" class="dt-btn" data-ed-cancel>Hủy</button><button type="button" class="dt-btn rb-editb" data-ed-save>Lưu &amp; đẩy lên TPAX</button></div></section>';
      const btn=ed.length&&edSec<0?'<button type="button" class="rm-dv-more tp-e" data-ed-start="'+si+'">Sửa</button>':'';
      return '<section class="rb-sec rm-dv-sec"><h4><span>'+title+'</span>'+(btn&&ocrBtn(title)?'<span class="tp-e-acts">'+ocrBtn(title)+btn+'</span>':btn)+'</h4><dl class="rm-dv-info">'+items.map(([l,v])=>row(l,v)).join('')+'</dl></section>';
    });
    html.splice(1,0,htHtml(rec));html=html.join('');
    const rest=Object.keys(vu).filter(k=>!used.has(k)&&vu[k]!=null&&vu[k]!==''&&typeof vu[k]!=='object').map(k=>[k,tnVal(vu[k])]).filter(x=>x[1]);
    tnVals[openSo]=tv;an.miss=anMiss;an.all=anAll;an.req=anReq;an.ready=true;setTimeout(bsPaint,0);anBgResume(openSo);if(!an.models&&anMiss.length&&window.TascoAsk?.docModels){an.models={entries:[],selected:'',loading:1};setTimeout(anModels,0);}
    return edBar()+backBar(rec)+html;
  }
  /* b147: tab "Hợp đồng" - khối "Đối tượng bảo hiểm" của claim.tpax.vn (biển xe, số khung/máy, GCN, hiệu lực, STBH...). */
  const HD=[
    ['Đối tượng bảo hiểm',[
      ['Biển xe',['bien_xe','bien_so','doi_tuong_hthi','doi_tuong'],/^(bien_xe|bien_so)$/],
      ['Chủ xe',['chu_xe','ten_chu_xe','ten_kh','ten_khach_hang'],/chu_xe|ten_kh/],
      ['Số khung',['so_khung','khung'],/(^|_)khung/],
      ['Số máy',['so_may','may'],/(^|_)may$|so_may/],
      ['Hãng xe',['hang_xe_ten','ten_hang_xe','hang_xe'],/hang_xe/],
      ['Hiệu xe',['hieu_xe_ten','ten_hieu_xe','hieu_xe'],/hieu_xe/],
      ['Giá trị xe',['gia_tri_xe','gia_tri','gtri_xe','gia_xe'],/gia_tri|gtri/,'money'],
      ['Số tiền bảo hiểm',['so_tien_bh','stbh','so_tien_bao_hiem','tien_bh'],/stbh|so_tien_b/,'money'],
      /* TPAX: khau_tru chỉ là cờ C/K (có/không khấu trừ); số tiền thật là mien_thuong_hs / mien_thuong. */
      ['Mức khấu trừ',['mien_thuong_hs','muc_khau_tru','mien_thuong','tien_khau_tru'],/^(muc_khau_tru|mien_thuong)/,'money']]],
    ['Hợp đồng bảo hiểm',[
      ['Số GCN',['gcn','so_gcn'],/^(gcn|so_gcn)$/],
      ['Số hợp đồng',['so_hd','so_hop_dong'],/^(so_hd|so_hop_dong)$/],
      ['Loại hình',['lh_nv','ma_nv_ct'],/^lh_nv$/],
      ['Hiệu lực bảo hiểm',['hieu_luc','hieu_luc_bh','hl_bh','thoi_han_bh'],/^(hieu_luc|hl_bh|thoi_han_bh)/],
      ['Hiệu lực hợp đồng',['hieu_luc_hd','hl_hd','thoi_han_hd'],/hieu_luc_hd|hl_hd|thoi_han_hd/],
      ['Thanh toán phí',['thanh_toan_phi','tt_phi','tinh_trang_tt_phi','trang_thai_phi','ttp'],/thanh_toan_phi|tt_phi|trang_thai_phi/],
      ['Đơn vị xử lý',['don_vi_xu_ly','ten_chi_nhanh_xly'],/^(don_vi_xu_ly|ten_chi_nhanh_xly)$/]]]
  ];
  function hopDongHtml(rec,r){
    r=r||{};const d=rec?.detail||{},h=d.ho_so||{},vu=(Array.isArray(d.ds_vu_tt)&&d.ds_vu_tt[0])||{},list=rec?.data||{};
    const srcs=[h,vu,list,r],used=new Set();
    const fmt=(v,kind)=>{if(kind==='money'&&v!==''&&!isNaN(Number(v)))return Number(v).toLocaleString('vi-VN')+' đ';return tnVal(v,kind);};
    const get=(keys,rx,kind)=>{
      for(const s of srcs)for(const k of keys)if(s[k]!=null&&s[k]!==''&&typeof s[k]!=='object'){used.add(k);const t=fmt(s[k],kind);if(t)return t;}
      if(rx)for(const s of srcs)for(const k of Object.keys(s))if(rx.test(k)&&s[k]!=null&&s[k]!==''&&typeof s[k]!=='object'&&!/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(s[k]))){used.add(k);const t=fmt(s[k],kind);if(t)return t;}
      return '';
    };
    const row=(l,v)=>'<div><dt>'+l+'</dt><dd>'+(v?esc(v):'<span class="tp-na">—</span>')+'</dd></div>';
    const html=HD.map(([title,fields])=>'<section class="rb-sec rm-dv-sec"><h4><span>'+title+'</span>'+(title==='Hợp đồng bảo hiểm'?'<button type="button" class="tp-gcn-btn" data-gcn-pdf>'+TI.hop_dong+'<span>Xem GCN PDF</span></button>':'')+'</h4><dl class="rm-dv-info">'+fields.map(([l,keys,rx,kind])=>row(l,get(keys,rx,kind))).join('')+'</dl></section>').join('');
    const note=rec?.detail?'':'<p class="tp-hint">Chi tiết hợp đồng đầy đủ sẽ có sau khi extension đồng bộ xong (vài phút).</p>';
    return html+note;
  }
  // PDF gốc hệ thống: không lấy ảnh chụp thay PDF, mỗi loại có yêu cầu riêng.
  let gcnCache=null,gcnSheetClose=null,gcnAuth=null,gcnOwner='';const pdfVerified=new Map(),gcnPreloads=new Set();
  /* b220: GCN lấy từ hợp đồng. Số GCN / số hợp đồng có trong dữ liệu đồng bộ (tpax_claims, detail.ho_so); PDF gốc lấy bằng cùng lệnh
     contract_pdf (documentType gcn) của nút "Xem GCN PDF". gcnPull: trạng thái tự lấy theo hồ sơ {state:'busy'|'error',msg}. */
  const gcnPull=new Map();
  function contractGcn(so){
    const r=(typeof rows!=='undefined'&&Array.isArray(rows)?rows.find(x=>x.so_hs===so):null)||{},h=(typeof recBySo!=='undefined'?recBySo[so]?.detail?.ho_so:null)||{};
    const ok=v=>{const t=String(v??'').replace(/\s+/g,' ').trim();return t&&!/^(null|undefined|-|0)$/i.test(t)?t:'';};
    return {gcn:ok(h.gcn)||ok(h.so_gcn)||ok(r.gcn),hd:ok(h.so_hd)||ok(r.so_hd)};
  }
  /* b225: lưu PDF GCN theo hợp đồng vào mục "Giấy chứng nhận bảo hiểm" (TPAX/GTTL/06) của hồ sơ trên TPAX. Máy trung gian tự lấy PDF và
     tải lên (doc_upload, src contract_gcn), mục đã có PDF thì không lưu trùng. gcnFile: trạng thái theo hồ sơ {state:'busy'|'done'|'error',msg} */
  const gcnFile=new Map(),GCN_MA='TPAX/GTTL/06';
  /* TPAX ghi "Đã bổ sung" (D) cho mục này: đã có ảnh hoặc PDF trong mục */
  const gcnFiled=so=>gcnFile.get(so)?.state==='done'||(Array.isArray(recBySo[so]?.detail?.ho_so_giay_to)?recBySo[so].detail.ho_so_giay_to:[]).some(x=>x&&x.ma_hs===GCN_MA&&x.trang_thai==='D'&&x.trang_thai_xoa!=='C');
  async function gcnSave(){
    const so=openSo;if(!so||gcnFile.get(so)?.state==='busy')return;
    const set=v=>{gcnFile.set(so,v);if(openSo===so)ckPaint();};
    set({state:'busy',msg:''});
    try{
      const obs=ttObjects(recBySo[so]||lastRec),o=new Set(obs.map(x=>x.dt)).size>1?obs.find(x=>x.lh.startsWith('VCX')):null;
      const r=await client.from('tpax_jobs').insert({kind:'doc_upload',so_hs:so,changes:{k:'gcn',ma:GCN_MA,label:'Giấy chứng nhận bảo hiểm',src:'contract_gcn',...(o?{so_id_doi_tuong:o.dt}:{})}}).select('id').single();
      if(r.error)throw Error(/row-level|42501|policy/i.test(r.error.message||'')?'Chỉ tài khoản quản trị mới được lưu lên TPAX.':(r.error.message||'Không gửi được yêu cầu.'));
      const w=await phWait(r.data.id,160,1500);
      if(!w.ok)throw Error(/Không có ảnh hợp lệ để tải lên/.test(w.msg)?'Extension trên máy trung gian là bản cũ, cần bản 1.35.123. Chưa lưu gì.':w.msg);
      set({state:'done',msg:w.msg});tpToast(w.msg||'Đã lưu giấy chứng nhận lên TPAX.');
      if(openSo===so)loadExtra(so,true,true);
    }catch(e){set({state:'error',msg:String(e?.message||e)});}
  }
  async function gcnSession(so,active){
    const G=root.TascoTpaxGcn,F=root.TascoForms;
    if(!G||!active())return '';
    const ses=(await client.auth.getSession()).data?.session;
    if(!active())return '';
    const owner=ses?.user?.id||'';
    if(!owner){gcnCache?.clear();return '';}
    gcnCache=gcnCache||G.sessionCache();gcnOwner=owner;
    if(!gcnAuth)gcnAuth=client.auth.onAuthStateChange((event,session)=>{
      if(event==='SIGNED_OUT'||session?.user?.id!==gcnOwner){gcnCache?.clear();pdfPg.clear();gcnPreloads.clear();gcnSheetClose?.();F?.closeViewer?.();}
    }).data?.subscription;
    gcnCache.select(owner,so);return owner;
  }
  // Prepare only already-supplied, PDF-only candidates in the selected dossier.
  // A fresh photo list is required for early loading; never read PDFs of other claims.
  async function gcnPrefetch(so){
    const G=root.TascoTpaxGcn,rec=recBySo[so],el=dEl();
    const active=()=>!!el&&dEl()===el&&openSo===so&&!document.hidden;
    if(!G||!active()||!rec||ph.so!==so||!Array.isArray(ph.pdfAbsent))return;
    const reviewing=dvTab==='ho_so'||(dvTab==='duyet'&&dgGet(so).view==='giay');
    if(!reviewing&&(!ph.listAt||Date.now()-ph.listAt>AN_DOC_AGE))return;
    // b220: GCN không nằm trong hồ sơ giấy tờ mà theo hợp đồng: tự lấy khi đang xem giấy tờ, hồ sơ có số GCN/hợp đồng và chưa có ảnh GCN.
    const hasContract=()=>{const c=contractGcn(so);return !!(c.gcn||c.hd);};
    for(const k of PDF_K){const old=pdfVerified.get(so+'|'+k);if(old&&Date.now()-old.at>=20*60000){pdfVerified.delete(so+'|'+k);gcnPreloads.delete(k);}}
    /* b424: thêm Báo giá: mục TPAX/GTTL/19 đã bổ sung (D) mà không có ảnh báo giá thì tệp trong mục là PDF, lấy sẵn để hiện ô PDF như TB/BB */
    const types=PDF_K.filter(k=>(k==='gcn'?reviewing&&hasContract():k==='bg'?docFiled(so,k):G.supplemented(rec,k))&&(!['gcn','bg'].includes(k)||ph.pdfAbsent.includes(k))&&!gcnPreloads.has(k)&&!(k==='gcn'&&sysPdfStatus(so,'gcn').n));if(!types.length)return;
    for(const k of types)gcnPreloads.add(k);
    if(types.includes('gcn')){gcnPull.set(so,{state:'busy'});ckPaint();}
    const pullEnd=v=>{if(!types.includes('gcn'))return;if(v)gcnPull.set(so,v);else gcnPull.delete(so);if(openSo===so)ckPaint();};
    try{
      const owner=await gcnSession(so,active);if(!owner){for(const k of types)if(dEl()===el)gcnPreloads.delete(k);pullEnd(null);return;}
      root.TascoForms?.preparePrivatePdf?.();
      for(const k of types){
        gcnCache.load(client,owner,so,k).then(r=>{
          if(k==='gcn'&&!r.docs?.length){if(r.closed)gcnPreloads.delete('gcn');pullEnd(r.closed?null:{state:'error',msg:r.message||'TPAX chưa có PDF giấy chứng nhận của hợp đồng này.'});return;}
          if(k==='gcn'){pdfVerified.set(so+'|gcn',{n:r.docs.length,at:Date.now()});pullEnd(null);return;} // cùng hồ sơ, đã xác thực: giữ cả khi vừa đóng
          if(dEl()!==el||openSo!==so||!r.docs?.length){if(!r.docs?.length)gcnPreloads.delete(k);return;}
          pdfVerified.set(so+'|'+k,{n:r.docs.length,at:Date.now()});ckPaint();
        }).catch(e=>{if(k!=='gcn')gcnPreloads.delete(k);else{pullEnd({state:'error',msg:String(e?.message||'Chưa lấy được GCN từ hợp đồng.')});}});
      }
    }catch(e){if(types.includes('gcn')){pullEnd({state:'error',msg:String(e?.message||'Chưa lấy được GCN từ hợp đồng.')});}}
  }
  /* b296: PDF hệ thống (TB tai nạn, BB giám định, GCN hợp đồng) xem trong trình xem ảnh: mỗi trang là một "ảnh" */
  const PDF_K=['tb','bb','gcn','bg'],pdfPg=new Map();   // b424: thêm bg (PDF báo giá trong mục Báo giá trên TPAX)
  const pdfLabel=k=>REQ.find(q=>q.k===k)?.l||'Tài liệu PDF';
  const pdfItems=(so,k)=>{const x=pdfPg.get(so+'|'+k);return x&&Date.now()-x.at<20*60000?x.items:[];};
  const pdfHas=(so,k)=>PDF_K.includes(k)&&(pdfItems(so,k).length>0||sysPdfStatus(so,k).n>0);
  async function pdfRender(so,k,docs){
    const F=root.TascoForms,items=[];let cut=0;
    for(const [d,doc] of docs.entries()){
      const r=await F.pdfImages(doc.buffer);cut+=r.total-r.pages.length;
      r.pages.forEach((u,p)=>{const bt='pdf-'+k+'-'+d+'-'+p;items.push({id:'tpax-'+bt,bt,docK:k,pdf:1,full:1,url:u,preview:u,title:pdfLabel(k)+' · trang '+(p+1)+'/'+r.total,category:'PDF từ TPAX',note:'PDF từ TPAX',file_name:'tasco_tpax_'+k+'_'+(d+1)+'_'+(p+1)+'.jpg'});});
    }
    if(openSo!==so)return [];
    pdfPg.set(so+'|'+k,{at:Date.now(),items});
    if(cut>0)tpToast('PDF dài, chỉ hiện 12 trang đầu mỗi tệp.');
    return items;
  }
  /* Trang đã dựng thì dùng lại; chưa có thì lấy PDF (cùng kênh mã hóa với nút Xem) rồi dựng */
  async function pdfLoad(so,k){
    const have=pdfItems(so,k);if(have.length)return have;
    const G=root.TascoTpaxGcn,F=root.TascoForms;if(!G||!F?.pdfImages)return [];
    gcnCache=gcnCache||G.sessionCache();
    const active=()=>openSo===so,owner=await gcnSession(so,active);if(!owner||!active())return [];
    const r=await gcnCache.load(client,owner,so,k);
    if(r.closed||!active())return [];
    if(!r.docs?.length)throw Error(r.message||'Chưa lấy được PDF.');
    return pdfRender(so,k,r.docs);
  }
  const docRows=(so,k)=>ph.list.filter(x=>isDocPh(x)&&reqOf(x)?.k===k);
  /* b430: số ảnh giấy tờ app đang thấy theo nhóm mà bản soát LV2 dùng (lop = thông số lốp, số máy, ảnh tổng thể). Chưa tải ảnh thì null. */
  const soatDocs=so=>{if(ph.so!==so||!ph.list.length)return null;const d={gplx:0,dk:0,dkx:0,gcn:0,lop:0};
    for(const x of ph.list){if(!isDocPh(x))continue;const q=docOf(x),k=q&&(q.k==='tc'?'lop':q.k);if(k&&k in d)d[k]++;}return d;};
  function gcnOpen(type='gcn'){
    const so=openSo,G=root.TascoTpaxGcn,F=root.TascoForms;if(!so||document.querySelector('.tp-gcn-bg'))return;
    if(!G||!F?.openPrivatePdf)return tpToast('Hãy cập nhật app để xem PDF hệ thống.');
    if(!Object.prototype.hasOwnProperty.call(G.TYPES,type))return;const label=G.TYPES[type],key=so+'|'+type;
    gcnCache=gcnCache||G.sessionCache();
    F.preparePrivatePdf?.(); // Load the static viewer library while TPAX retrieves the requested file.
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-gcn-bg';
    const plate=rows.find(r=>r.so_hs===so)?.bien_xe||'';
    bg.innerHTML='<div class="dr-sheet tp-docup" role="dialog" aria-modal="true" aria-label="'+esc(label)+'"><div class="dr-sheet-h"><div class="tp-docup-heading"><span class="tp-docup-brand">'+TI.hop_dong+'</span><div><h4>'+esc(label)+'</h4><small>PDF gốc từ TPAX</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-docup-body"><div class="tp-docup-target"><div><small>Hồ sơ</small><b>'+esc(plate||so)+'</b></div><span>PDF</span><p>'+esc(so)+'</p></div><div data-gcn-content></div></div></div>';
    document.body.appendChild(bg);const stop=rpPickerViewport(bg),box=bg.querySelector('[data-gcn-content]');let busy=false,closed=false,docs=[];
    const close=()=>{if(closed)return;closed=true;docs=[];bg.remove();stop();if(gcnSheetClose===close)gcnSheetClose=null;};
    gcnSheetClose=close;
    const active=()=>!closed&&openSo===so;
    const status=(title,sub,retry=false)=>{if(!active())return;box.innerHTML='<div class="tp-docup-status" data-state="'+(retry?'error':'busy')+'" role="status"><span class="tp-docup-state-icon">'+(retry?DGI.warn:'<i class="tp-docup-spin"></i>')+'</span><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div></div>'+(retry?'<button type="button" class="tp-gcn-retry" data-gcn-retry>Kiểm tra lại</button>':'');};
    const run=async(refresh=false)=>{
      if(busy||!active())return;busy=true;docs=[];
      const started=Date.now();let phase='pending',ticker=0;
      const progress=()=>status(phase==='done'?'Đang mở PDF gốc':phase==='running'?'Đang đọc PDF từ TPAX':'Đang chờ máy trung gian','Đang lấy bản gốc · '+Math.floor((Date.now()-started)/1000)+' giây');
      try{
        status('Đang kiểm tra tài liệu','Chuẩn bị mở PDF gốc…');
        const owner=await gcnSession(so,active);
        if(!active())return;
        if(!owner)return status('Phiên đăng nhập đã hết','Hãy đăng nhập lại để xem PDF.',true);
        if(refresh||!gcnCache.get(type)){progress();ticker=setInterval(progress,1000);}
        const r=await gcnCache.load(client,owner,so,type,{refresh,onStatus:s=>{phase=s;progress();}});
        clearInterval(ticker);
        if(!active()||r.closed)return;
        if(r.failed||r.waiting){if(type==='gcn'){gcnPull.set(so,{state:'error',msg:r.message});ckPaint();}status(r.failed?'Chưa lấy được PDF':'Chưa nhận được PDF',r.message,true);return;}
        docs=r.docs||[];
        if(PDF_K.includes(type)&&!r.cached){pdfVerified.set(key,{n:docs.length,at:Date.now()});if(type==='gcn')gcnPull.delete(so);ckPaint();}
        const list=()=>{box.innerHTML='<div class="tp-gcn-list"><small>'+docs.length+' tài liệu PDF từ hệ thống'+(r.cached?' · Đã tải':'')+'</small>'+docs.map((d,i)=>'<button type="button" data-gcn-file="'+i+'"><i>'+TI.hop_dong+'</i><span><b>'+esc(d.name)+'</b><small>PDF gốc · '+Math.ceil(d.buffer.byteLength/1024)+' KB</small></span>'+I.chev+'</button>').join('')+'<button type="button" data-gcn-refresh><span><b>Tải bản mới từ TPAX</b><small>Dùng khi tài liệu vừa được cập nhật</small></span>'+I.chev+'</button></div>';};
        if(PDF_K.includes(type)&&F.pdfImages&&root.TascoPhotoViewer&&docs.length){
          /* dựng lỗi thì vẫn còn danh sách PDF ở trên để mở bằng trình xem PDF */
          status('Đang dựng trang PDF','Mở ngay trong trình xem ảnh…');
          try{const pages=await pdfRender(so,type,docs);if(!active())return;if(pages.length){close();return phOpen(pages[0].bt,docRows(so,type).map(x=>String(x.bt)));}}catch(_){if(!active())return;}
        }
        list();
        if(docs.length===1)F.openPrivatePdf(docs[0].name,docs[0].buffer,key+'-0');
      }catch(e){status('Chưa mở được PDF',e.message||'Không lấy được tài liệu.',true);}
      finally{clearInterval(ticker);busy=false;}
    };
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))return close();if(e.target.closest('[data-gcn-retry]'))return run();if(e.target.closest('[data-gcn-refresh]'))return run(true);const b=e.target.closest('[data-gcn-file]');if(b&&active()){const i=Number(b.dataset.gcnFile),d=docs[i];if(d)F.openPrivatePdf(d.name,d.buffer,key+'-'+i);}});
    run(/^pasc/.test(type)); // tờ trình đổi theo phương án: luôn lấy bản mới
  }
  /* ---------- b279: Tài liệu bồi thường (PDF TPAX sinh ra sau khi duyệt) ----------
     Chỉ đọc. Một lệnh contract_pdf loại btdocs (cùng kênh mã hóa của Xem GCN PDF) trả tối đa 6 PDF: GCN, 01.07, 01.08, 01.13, 01.14, 01.10.
     Extension chưa có loại btdocs thì lấy tạm hai loại đã có (GCN và Tờ trình bồi thường), các mẫu khác ghi rõ cần cập nhật extension.
     b289: mở được ở MỌI trạng thái. Tự lấy sẵn (nền) chỉ khi hồ sơ đã duyệt hoặc ngay sau khi duyệt trên app; hồ sơ khác chỉ lấy khi bấm mở bảng,
     để máy trung gian không phải đọc tài liệu cho mọi hồ sơ lướt qua. PDF chỉ giữ trong bộ nhớ phiên này. */
  const btdS=new Map(),btdAuto=new Set();
  const BTD_OLD=/Loại PDF không hợp lệ|chưa hỗ trợ đúng loại|không đúng loại tài liệu/i;
  const BTD_NONE=/chưa có tài liệu bồi thường/i,BTD_EARLY_TTL=5*60000;
  function btdDone(so){
    const t=clean(rows.find(x=>x.so_hs===so)?.trang_thai||recBySo[so]?.data?.trang_thai||'');
    return !!t&&!isWaitingApproval(t)&&/đã duyệt|đã bồi thường|đã thanh toán|hoàn thành|chờ thanh toán/i.test(t);
  }
  let btdUi=null;
  function btdRepaint(so){if(btdUi?.so===so)btdUi.paint();}
  /* b281: nút trên đầu hồ sơ (cạnh Lịch sử); b289: hiện ở mọi trạng thái; bấm mở bảng tài liệu */
  function btdHead(so){const b=openSo===so&&dEl()?.querySelector('[data-btd-head]');if(b)b.hidden=!root.TascoTpaxGcn?.btSlots;}
  /* người dùng mở bảng: chưa lấy, lần trước lỗi, hoặc bản lấy lúc chưa duyệt đã cũ / hồ sơ vừa được duyệt thì lấy lại */
  function btdOpened(so){
    const st=btdS.get(so);
    if(!st||st.state==='error'||(st.early&&(btdDone(so)||Date.now()-st.at>BTD_EARLY_TTL)))return btdLoad(so,!!st);
  }
  /* b352: soạn thư theo mẫu (tasco-tpax-mail.js); mục chỉ hiện với tài khoản chủ hộp thư */
  async function mailHead(so){const M=root.TascoTpaxMail;if(!M||!client||!(await M.isOwner(client))||openSo!==so)return;const b=dEl()?.querySelector('[data-mail-new]');if(b)b.hidden=false;}
  function mailSheet(){
    const so=openSo,M=root.TascoTpaxMail;if(!so||!M||!client)return;
    M.open({client,so,row:rows.find(x=>x.so_hs===so)||{so_hs:so},checkRelay:tpRefreshRelay,swipe:swipeClose,toast:tpToast});
  }
  /* b353: trang Hộp thư và mục mở ở trang chủ */
  function openMail(){client=getClient?getClient():null;if(client)root.TascoTpaxMail?.openPage({client,checkRelay:tpRefreshRelay,toast:tpToast,prefill:remotePrefill});}
  function mailAccess(){void root.TascoTpaxMail?.paintEntry(getClient?getClient():null);}
  function btdSheet(){
    const so=openSo;if(!so||btdUi||!root.TascoTpaxGcn?.btSlots)return;
    const r=rows.find(x=>x.so_hs===so)||{},bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-btd-sheet';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Tài liệu bồi thường"><div class="dr-sheet-h"><h4>'+esc(r.bien_xe||so)+'</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-btd-body"><div data-btd-body></div><div data-gs-box></div></div></div>';
    const paint=()=>{bg.querySelector('[data-btd-body]').innerHTML=btdHtml(so);};
    let gsOff=null;
    const shut=()=>{gsOff?.();btdUi=null;bg.remove();};
    btdUi={so,paint,shut};
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return shut();
      if(e.target.closest('[data-btd-refresh]')){btdAuto.add(so);return void btdLoad(so,true);}
      const o=e.target.closest('[data-btd-open]');if(o)return btdOpen(o.dataset.btdOpen);
      const h=e.target.closest('[data-btd-share]');if(h)return void btdShare(h.dataset.btdShare);
    });
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();shut();}});
    document.body.appendChild(bg);swipeClose(bg,shut);paint();btdOpened(so);
    /* b442: gửi 2 tệp cho gara ngay trong hồ sơ */
    if(client)gsOff=root.TascoTpaxGaraSend?.mount(bg.querySelector('[data-gs-box]'),{client,so,checkRelay:tpRefreshRelay});
  }
  /* b400: gửi nhanh ảnh / PDF hồ sơ qua Zalo (tasco-tpax-zshare.js) */
  let zqUi=null;
  function zqSheet(){
    const so=openSo,Z=root.TascoTpaxZshare;if(!so||!client||zqUi||btdUi)return;
    if(!Z)return tpToast('Hãy tải lại app để dùng Gửi Zalo.');
    const plate=clean(rows.find(x=>x.so_hs===so)?.bien_xe||recBySo[so]?.bien_xe||'');
    const blobOf=async url=>{const r=await fetch(url);if(!r.ok)throw Error('Máy chủ trả lỗi '+r.status);return r.blob();};
    const src=()=>{
      const list=ph.so===so?ph.list.filter(x=>!x.up&&!x.pdfUp):[],st=btdS.get(so);
      const photos=list.map(x=>{const co=cloudOf(x);return {id:'p'+x.bt,group:x.loai==='TT'?'Ảnh tổn thất':(PHL[x.loai]||'Ảnh khác'),
        label:String(x.nhom_anh||x.ten_file||'Ảnh').replace(/\s+/g,' ').trim(),thumb:co?co.grid:'data:image/jpeg;base64,'+x.thumb,
        get:async()=>{if(co){try{return await blobOf(co.view);}catch(_){}}return blobOf(await phFullFor(so,x));}};});
      const docs=btdSlots(st).filter(x=>x.doc).map(x=>({id:'d'+x.k,label:x.label,size:Math.max(1,Math.ceil(x.doc.buffer.byteLength/1024)),
        get:async()=>new Blob([x.doc.buffer],{type:'application/pdf'})}));
      return {photos,docs,busy:st?.state==='busy'?'Đang lấy PDF từ TPAX…':st?.state==='error'?'Chưa lấy được PDF: '+(st.msg||'lỗi máy trung gian'):''};
    };
    const dg=dgGet(so),D=DG(),done=btdDone(so)||dg.after==='approved';
    /* chỉ ghi số tiền khi chính phiên này vừa duyệt trên app; hồ sơ khác để người gửi tự ghi, không đoán */
    let amount=0;if(dg.after==='approved'&&dg.lines?.length){try{amount=D.totals(dg.lines).sau;}catch(_){}}
    const shut=()=>{zqUi=null;if(btdUi?.zq)btdUi=null;};
    const ui=Z.open({plate,so,src,text:Z.message({plate,so,approved:done,amount}),swipe:swipeClose,toast:tpToast,onClose:shut});
    zqUi={so,paint:ui.paint,close:ui.close};
    if(root.TascoTpaxGcn?.btSlots){btdUi={so,paint:ui.paint,shut:ui.close,zq:true};btdOpened(so);}
  }
  /* b282: thêm Thông báo tai nạn và Biên bản giám định, lấy bằng lệnh tb/bb sẵn có (extension hiện tại chạy được) */
  const BTD_EXTRA=[['tb','Thông báo tai nạn'],['bb','Biên bản giám định']];
  async function btdMain(owner,so,refresh){
    const G=root.TascoTpaxGcn,r=await gcnCache.load(client,owner,so,'btdocs',{refresh});
    if(r.closed)return null;
    if(r.docs)return {state:'done',docs:r.docs,partial:false,msg:''};
    /* hồ sơ chưa tới bước duyệt: TPAX chưa lưu mẫu nào (không phải lỗi). Máy trung gian dừng trước bước kèm GCN nên lấy riêng theo hợp đồng. */
    if(BTD_NONE.test(r.message||'')){
      const g=await gcnCache.load(client,owner,so,'gcn',{refresh});if(g.closed)return null;
      return {state:'done',docs:g.docs?.length?[{...g.docs[0],name:G.TYPES.gcn}]:[],partial:false,msg:g.docs?'':G.TYPES.gcn+': '+(g.message||'chưa lấy được')};
    }
    if(!BTD_OLD.test(r.message||''))return {state:'error',docs:[],partial:false,msg:r.message||'Máy trung gian chưa lấy được tài liệu.'};
    /* extension chưa có btdocs: lấy lần lượt hai loại đang có */
    const docs=[],errs=[];
    for(const t of ['gcn','pascbt']){
      const x=await gcnCache.load(client,owner,so,t,{refresh});if(x.closed)return null;
      if(x.docs)docs.push(...x.docs.map(d=>t==='pascbt'&&!/01\.10/.test(d.name)?{...d,name:'BM.TPAX.XCG.01.10 '+d.name}:d));else errs.push(G.TYPES[t]+': '+(x.message||'chưa lấy được'));
    }
    return {state:docs.length?'done':'error',docs,partial:true,msg:errs.join(' · ')};
  }
  async function btdLoad(so,refresh=false){
    const G=root.TascoTpaxGcn;if(!G?.btSlots||!so)return;
    const cur=btdS.get(so);if(cur?.state==='busy')return;
    const set=v=>{btdS.set(so,v);btdRepaint(so);},extra={...cur?.extra};
    set({state:'busy',docs:cur?.docs||[],partial:!!cur?.partial,msg:'',extra});
    try{
      const owner=await gcnSession(so,()=>openSo===so);
      if(!owner)return set({state:'error',docs:[],msg:'Phiên đăng nhập đã hết, hãy đăng nhập lại để lấy tài liệu.',extra:{}});
      root.TascoForms?.preparePrivatePdf?.();
      /* b392: gửi cả 3 lệnh (btdocs, tb, bb) cùng lúc thay vì đợi xong lệnh này mới tạo lệnh kia: máy trung gian xử lý nối tiếp
         không nghỉ, app không mất khoảng hỏi + tạo lệnh giữa các mẫu (đo 28/12: 15,1 giây -> ~8-9 giây). Tệp nào về trước hiện trước. */
      let main=null,closed=false;
      const mainP=btdMain(owner,so,refresh);   // tạo lệnh btdocs trước để máy trung gian làm mẫu chính trước
      const show=()=>{if(!closed)set({...(main||{docs:cur?.docs||[],partial:!!cur?.partial,msg:''}),state:'busy',extra:{...extra}});};
      const ex=BTD_EXTRA.map(([t])=>gcnCache.load(client,owner,so,t,{refresh}).then(x=>{
        if(x.closed){closed=true;return;}
        extra[t]=x.docs?{docs:x.docs}:{docs:[],msg:x.message||'Chưa lấy được'};show();
      },e=>{extra[t]={docs:[],msg:String(e?.message||'Chưa lấy được')};show();}));
      const res=await mainP;if(!res||closed)return btdS.delete(so);
      main=res;show();await Promise.all(ex);if(closed)return btdS.delete(so);
      set({...res,extra,at:Date.now(),early:!btdDone(so)});
    }catch(e){set({state:'error',docs:[],partial:false,msg:String(e?.message||e||'Chưa lấy được tài liệu.'),extra});}
  }
  function btdSlots(st){
    const [gcn,...rest]=root.TascoTpaxGcn.btSlots(st?.docs);
    return [gcn,...BTD_EXTRA.flatMap(([k,label])=>{const d=st?.extra?.[k]?.docs||[];return d.length>1?d.map((doc,i)=>({k:k+i,label:label+' ('+(i+1)+')',doc,extra:k})):[{k,label,doc:d[0]||null,extra:k}];}),...rest];
  }
  /* gọi khi trạng thái vừa đổi (sau khi duyệt) hoặc khi vẽ tab: chỉ lấy khi hồ sơ đã duyệt, mỗi hồ sơ một lần mỗi phiên */
  function btdKick(so,force=false){
    if(!so||!btdDone(so)||!root.TascoTpaxGcn?.btSlots)return;
    if(force)btdAuto.delete(so);if(btdAuto.has(so))return;
    btdAuto.add(so);setTimeout(()=>{if(openSo===so)btdLoad(so,force);},0);
  }
  function btdHtml(so){
    const G=root.TascoTpaxGcn;if(!G?.btSlots||!so)return '';
    const st=btdS.get(so);if(!st)btdKick(so);
    const busy=st?.state==='busy',slots=btdSlots(st),n=slots.filter(x=>x.doc).length;
    const hm=st?.at?new Date(st.at).toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}):'';
    const sub=busy?(n?'Đã về '+n+' tài liệu, đang lấy tiếp…':'Đang lấy PDF gốc từ TPAX…'):st?.state==='done'?n+'/'+slots.length+' tài liệu'+(hm?' · lấy lúc '+hm:''):st?.state==='error'?'Chưa lấy được':'PDF gốc từ TPAX';
    /* b391: mẫu "Chưa có trên TPAX" không bày thành dòng mờ, chỉ đếm gọn ở ghi chú cuối. Dòng lỗi lấy (có lý do) vẫn hiện để biết mà Lấy lại. */
    const gone=x=>!x.doc&&!busy&&st?.state==='done'&&!(x.extra&&st.extra?.[x.extra]?.msg)&&!(st.partial&&!x.extra&&x.k!=='gcn');
    const miss=slots.filter(gone).length,bmMiss=slots.some(x=>gone(x)&&!x.extra&&x.k!=='gcn');
    const note=miss?'<p class="tp-btd-note">'+(!btdDone(so)&&bmMiss?'Hồ sơ chưa duyệt xong: '+miss+' mẫu chưa có trên TPAX, sẽ có khi TPAX sinh ra ở bước duyệt tương ứng.':miss+' mẫu chưa có trên TPAX.')+'</p>':'';
    const share=svg('<path d="M12 16V3m0 0L8 7m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>');
    const why=x=>busy?'Đang lấy…':x.extra&&st?.extra?.[x.extra]?.msg?st.extra[x.extra].msg:st?.state==='done'?'Chưa có trên TPAX':st?.state==='error'?'Chưa lấy được':'Chưa lấy';
    return '<section class="tp-btd'+(busy?' is-busy':'')+'" aria-label="Tài liệu bồi thường"><div class="tp-btd-h"><span class="tp-btd-ic" aria-hidden="true">'+TI.hop_dong+'</span><div><b>Tài liệu bồi thường</b><small>'+esc(sub)+'</small></div>'+
      '<button type="button" class="tp-btd-re" data-btd-refresh'+(busy?' disabled':'')+'>'+DGI.sync+'<span>'+(st?'Lấy lại':'Lấy')+'</span></button></div><ul>'+
      /* extension chưa có lệnh đủ: không bày dòng mờ, chỉ ghi gọn mẫu còn thiếu */
      slots.filter(x=>(x.doc||!st?.partial||x.extra)&&!gone(x)).map(x=>'<li class="'+(x.doc?'is-has':busy?'is-wait':'is-none')+'"><button type="button" class="tp-btd-row" data-btd-open="'+x.k+'"'+(x.doc?'':' disabled')+'><i class="tp-btd-pdf" aria-hidden="true">PDF</i><span><b>'+esc(x.label)+'</b><small>'+esc(x.doc?'PDF gốc · '+Math.max(1,Math.ceil(x.doc.buffer.byteLength/1024))+' KB':why(x))+'</small></span>'+(x.doc?I.chev:'')+'</button>'+
        (x.doc?'<button type="button" class="tp-btd-share" data-btd-share="'+x.k+'" aria-label="Chia sẻ hoặc tải '+esc(x.label)+'">'+share+'</button>':'')+'</li>').join('')+'</ul>'+
      note+(st?.partial?'<p class="tp-btd-msg">'+DGI.warn+'<span>App chưa lấy được các mẫu '+slots.filter(x=>!x.doc&&x.k!=='gcn'&&!x.extra).map(x=>x.k.slice(0,2)+'.'+x.k.slice(2)).join(', ')+'. Cần xem thì mở tab Tài liệu bồi thường trên TPAX.'+(st.msg?' '+esc(st.msg):'')+'</span></p>':st?.msg?'<p class="tp-btd-msg">'+DGI.warn+'<span>'+esc(st.msg)+'</span></p>':'')+'</section>';
  }
  function btdDoc(so,k){const G=root.TascoTpaxGcn;return G?.btSlots?btdSlots(btdS.get(so)).find(x=>x.k===k)?.doc||null:null;}
  function btdOpen(k){
    const so=openSo,d=btdDoc(so,k),F=root.TascoForms;if(!d)return;
    if(!F?.openPrivatePdf)return tpToast('Hãy cập nhật app để xem PDF hệ thống.');
    try{F.openPrivatePdf(d.name,d.buffer,so+'|btd-'+k);}catch(e){tpToast(String(e?.message||'Chưa mở được PDF.'));}
  }
  async function btdShare(k){
    const so=openSo,d=btdDoc(so,k);if(!d)return;
    const plate=clean(rows.find(x=>x.so_hs===so)?.bien_xe||'');
    const name=(plate?plate+' - ':'')+String(d.name||'Tài liệu').replace(/[\\/:*?"<>|]+/g,' ').replace(/\.pdf$/i,'').trim()+'.pdf';
    const f=new File([d.buffer],name,{type:'application/pdf'});
    try{
      const nat=!!root.Capacitor?.isNativePlatform?.();let r=nat&&root.TascoNativeShare?await root.TascoNativeShare(f,{title:d.name}):false;
      if(!r&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f],title:d.name});r=true;}
      if(!r){const url=URL.createObjectURL(f),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);tpToast('Đã tải '+name+' về máy.');}
    }catch(e){if(e?.name!=='AbortError')tpToast('Chưa chia sẻ được tài liệu.');}
  }
  /* ---------- Sửa thông tin tai nạn từ app -> hàng đợi tpax_jobs -> extension tự lưu lên TPAX ---------- */
  const EDIT={'Giờ xảy ra':['gio_xr','time',1],'Ngày xảy ra':['ngay_xr','date',1],'Địa điểm xảy ra':['dia_diem','text',1],'Nguyên nhân':['nguyen_nhan','text',1],'Hậu quả':['hau_qua','text',1],'Tên lái xe':['ten_lxe','text',0],'Điện thoại':['dthoai_lxe','tel',0],'Email':['email_lxe','email',0],'Số GPLX':['gplx_so','text',0],'Hạng GPLX':['gplx_hang','gplx',0],'Ngày cấp GPLX':['gplx_hieu_luc','date',0],'Ngày hết hạn GPLX':['gplx_het_han','date',0],'Số đăng kiểm':['dangkiem_so','text',0],'Đăng kiểm từ ngày':['dangkiem_hieu_luc','date',0],'Đến ngày':['dangkiem_het_han','date',0]};
  let tnVals={},recBySo={},edState={so:'',txt:'',k:''},lastRec=null,edBusy=false,edSec=-1;const edOver={},edDone={};const edWatching=new Set();
  /* b216: đọc GPLX / đăng kiểm bằng AI cho đúng khối đang xem. Nguồn: ảnh đã có trong hồ sơ (TPAX, Drive), thư viện ảnh hoặc chụp mới.
     Kết quả chỉ điền vào form để người dùng soát, không tự lưu. Dùng đúng mô hình đọc giấy tờ người dùng đã chọn (TascoAsk.readDocument). */
  const OCR={
    gplx:{sec:'Giấy phép lái xe',t:'Đọc giấy phép lái xe',docs:['gplx'],map:{gplxSo:'gplx_so',gplxHang:'gplx_hang',gplxTu:'gplx_hieu_luc',gplxDen:'gplx_het_han'},none:'AI không thấy giấy phép lái xe trong ảnh đã chọn.'},
    dk:{sec:'Đăng kiểm',t:'Đọc giấy đăng kiểm',docs:['dk','tem'],map:{dkSo:'dangkiem_so',dkTu:'dangkiem_hieu_luc',dkDen:'dangkiem_het_han'},none:'AI không thấy giấy hoặc tem đăng kiểm trong ảnh đã chọn.'}
  };
  const OCR_MAX=4,OCR_I=svg('<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M8 9h8M8 12.5h8M8 16h5"/>'),OCR_LIB=svg('<rect x="3.5" y="4.5" width="17" height="15" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 17 4.6-4 3 2.6 3.2-3.4 4.7 4.6"/>');
  function ocrBtn(title){
    const k=Object.keys(OCR).find(x=>OCR[x].sec===title);if(!k||!root.tascoAiAllowed?.()||!root.TascoAsk?.readDocument)return '';
    return '<button type="button" class="rm-dv-more tp-e tp-ocr-b" data-ocr="'+k+'" aria-haspopup="dialog">'+OCR_I+'Đọc giấy tờ</button>';
  }
  const ocrNorm=(key,v)=>key==='gplx_hang'?(x=>GPLX.filter(g=>x.includes(g)).join(','))(gplxList(String(v||'').replace(/h[ạa]ng/ig,' '))):anNorm(key,v);
  /* Gộp kết quả nhiều ảnh (mặt trước/sau). Ảnh khác biển số thì bỏ; hai ảnh đọc khác nhau thì giữ ảnh đầu và báo. */
  function ocrMerge(kind,reads,{plate='',driver=''}={}){
    const o=OCR[kind],out={},warn=[],fold=t=>nrm(t).replace(/[^a-z]/g,'');
    for(const r of reads){
      const x=r?.fields||{};if(!Object.keys(o.map).some(k=>x[k]))continue;
      if(kind==='dk'){const p=anPlate(x.bienSo);if(p&&plate&&p!==plate){warn.push('Bỏ một ảnh vì biển số '+x.bienSo+' khác xe của hồ sơ.');continue;}}
      if(kind==='gplx'&&x.laiXe&&driver&&fold(x.laiXe)!==fold(driver))warn.push('Tên trên GPLX là "'+x.laiXe+'", khác lái xe của hồ sơ.');
      for(const [a,key] of Object.entries(o.map)){const v=ocrNorm(key,x[a]);if(!v)continue;if(out[key]&&!anSame(key,out[key],v)){warn.push(AN_LBL[key]+': hai ảnh đọc khác nhau ('+out[key]+' và '+v+').');continue;}out[key]=out[key]||v;}
    }
    const f=kind==='gplx'?['gplx_hieu_luc','gplx_het_han']:['dangkiem_hieu_luc','dangkiem_het_han'];
    if(out[f[0]]&&out[f[1]]&&anKey(out[f[1]])<=anKey(out[f[0]])){warn.push('Ngày hết hạn AI đọc ('+out[f[1]]+') trước ngày cấp nên không điền.');delete out[f[1]];}
    return {fields:out,warn:[...new Set(warn)]};
  }
  /* b387: ô còn trống trên form mà AI không đọc ra (vd. Số đăng kiểm trên giấy mẫu mới): ghi chú ngay ô đó và không báo "khớp, không có gì cần sửa" */
  function ocrMissing(kind,m,box){
    const out=[];
    for(const key of Object.values(OCR[kind].map)){
      if(m.fields[key])continue;const w=box.querySelector('[data-fk="'+key+'"]'),c=w?.querySelector('[data-tp-pk],input,textarea');if(!c)continue;
      if(String(c.dataset.tpPk?c.dataset.val:c.value||'').trim())continue;
      w.querySelector('.tp-ocr-n')?.remove();const s=document.createElement('small');s.className='tp-ocr-n';s.textContent='AI chưa đọc được';w.appendChild(s);out.push(key);
    }
    return out;
  }
  function ocrSummary(ch,n,miss,warn){
    const ml=miss.map(k=>AN_LBL[k]+(k==='dangkiem_so'?' (số seri tem KĐ)':''));
    const head=ch?'AI điền '+ch+' mục từ '+n+' ảnh.'+(ml.length?' Chưa đọc được '+ml.join(', ')+', hãy nhập tay hoặc chọn ảnh rõ hơn.':'')+' Soát lại rồi bấm Lưu.'
      :ml.length?'AI chưa đọc được '+ml.join(', ')+' trên ảnh, hãy nhập tay hoặc chọn ảnh rõ hơn. Các mục còn lại khớp với hồ sơ.'
      :'Thông tin trên ảnh khớp với hồ sơ, không có gì cần sửa.';
    return head+(warn.length?' Lưu ý: '+warn.join(' '):'');
  }
  /* Điền vào form của khối (mở form nếu chưa mở), đánh dấu ô AI vừa đổi kèm giá trị cũ */
  function ocrFill(kind,m,n){
    const si=TN.findIndex(x=>x[0]===OCR[kind].sec);if(edSec!==si){edSec=si;edPaint();}
    const box=dEl()?.querySelector('[data-ed-sec="'+si+'"]');if(!box)return;let ch=0;
    for(const [key,v] of Object.entries(m.fields)){
      const w=box.querySelector('[data-fk="'+key+'"]'),c=w?.querySelector('[data-tp-pk],input,textarea');if(!c)continue;
      const pk=c.dataset.tpPk,old=String(pk?c.dataset.val:c.value||'').trim(),same=anSame(key,old,v);w.querySelector('.tp-ocr-n')?.remove();
      if(!same){ch++;if(pk){c.dataset.val=v;c.querySelector('span').textContent=pk==='gplx'?gplxText(v):v;}else c.value=v;}
      w.classList.toggle('is-ai',!same);
      const s=document.createElement('small');s.className='tp-ocr-n';s.textContent=same?'Khớp với ảnh':old?'AI đọc · cũ: '+(pk==='gplx'?gplxText(old):old):'AI đọc';w.appendChild(s);
    }
    edMsg(ocrSummary(ch,n,ocrMissing(kind,m,box),m.warn),'notice');
    box.scrollIntoView({block:'start',behavior:'smooth'});
  }
  async function ocrOpen(kind){
    const o=OCR[kind],so=openSo;if(!o||!so||edBusy||document.querySelector('.tp-ocr'))return;
    document.activeElement?.blur?.();
    const list=[],sel=new Set(),ctl=new AbortController();let busy=false,note='',mk='';
    const hit=x=>o.docs.includes(reqOf(x)?.k);
    if(ph.so===so)ph.list.filter(x=>x.loai==='TL'||x.loai==='CPL').sort((a,b)=>hit(b)-hit(a)).slice(0,24).forEach(x=>{const co=cloudOf(x);list.push({id:'t'+x.bt,hit:hit(x),name:String(x.nhom_anh||x.ten_file||'Tài liệu').trim(),src:co?co.grid:'data:image/jpeg;base64,'+x.thumb,get:async()=>{const c=cloudOf(x),u=c?.view||await phFullFor(so,x),r=await fetch(u);if(!r.ok)throw Error('Không tải được ảnh ('+r.status+').');return r.blob();}});});
    list.filter(x=>x.hit).slice(0,OCR_MAX).forEach(x=>sel.add(x.id));
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-pick tp-ocr';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="'+o.t+'"><div class="dr-sheet-h"><h4>'+o.t+'<small>Chọn tối đa '+OCR_MAX+' ảnh, AI đọc rồi điền sẵn để bạn soát</small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-ocr-src"><label class="dt-btn">'+OCR_LIB+'<span>Thư viện ảnh</span><input type="file" accept="image/*" multiple data-ocr-lib="1"></label><label class="dt-btn">'+(RVI.cam||'')+'<span>Chụp ảnh</span><input type="file" accept="image/*" capture="environment" data-ocr-cam></label></div>'+
      '<div class="tp-ocr-b2" data-ob></div><p class="tp-ocr-m" data-om role="status" aria-live="polite" hidden></p><div class="tp-gplx-f"><button type="button" class="dt-btn" data-x2>Hủy</button><button type="button" class="dt-btn is-main" data-ogo></button></div></div>';
    const q=s=>bg.querySelector(s),alive=()=>bg.isConnected&&openSo===so;
    const tile=x=>'<button type="button" class="tp-ocr-t" data-ot="'+esc(x.id)+'" aria-pressed="'+sel.has(x.id)+'"'+(busy?' disabled':'')+'><span class="tp-ocr-i">'+(x.src?'<img alt="" decoding="async" src="'+esc(x.src)+'">':'<i class="tp-sk"></i>')+'<em class="tp-ocr-k">'+I.check+'</em></span><small>'+esc(x.name)+'</small></button>';
    const paint=()=>{
      const y=q('[data-ob]').scrollTop,nu=list.filter(x=>x.nu),old=list.filter(x=>!x.nu);
      q('[data-ob]').innerHTML=(nu.length?'<h5>Ảnh vừa thêm</h5><div class="tp-ocr-g">'+nu.map(tile).join('')+'</div>':'')+'<h5>Giấy tờ có trong hồ sơ</h5>'+(old.length?'<div class="tp-ocr-g">'+old.map(tile).join('')+'</div>':'<p class="tp-ocr-e">'+(ph.busy?'Đang tải ảnh từ TPAX, hãy mở lại sau ít giây.':'Chưa có ảnh giấy tờ trên app. Chọn từ thư viện hoặc chụp mới.')+'</p>');
      q('[data-ob]').scrollTop=y;const n=sel.size,g=q('[data-ogo]');g.disabled=!n||busy;g.textContent=busy?'AI đang đọc…':n?'Đọc '+n+' ảnh':'Chọn ảnh';
      bg.querySelectorAll('.tp-ocr-src input').forEach(i=>{i.disabled=busy;});bg.querySelectorAll('.tp-ocr-src label').forEach(l=>l.classList.toggle('is-off',busy));
      const m=q('[data-om]');m.hidden=!note;m.textContent=note;m.className='tp-ocr-m'+(mk?' is-'+mk:'');
    };
    const say=(t,k='')=>{note=t;mk=k;paint();};
    const close=()=>{ctl.abort();bg.remove();list.forEach(x=>{if(x.nu)URL.revokeObjectURL(x.src);});};
    const add=files=>{const fs=files.filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||''));if(!fs.length)return say('Chỉ đọc được ảnh.','err');
      /* Người dùng tự đưa ảnh vào thì bỏ các ảnh app chọn sẵn */
      if(!list.some(x=>x.nu))sel.clear();
      fs.slice(0,OCR_MAX).forEach((f,i)=>{const id='n'+Date.now()+i;list.push({id,nu:1,name:'Ảnh mới',src:URL.createObjectURL(f),get:async()=>f});if(sel.size<OCR_MAX)sel.add(id);});say('');};
    bg.querySelectorAll('.tp-ocr-src input').forEach(i=>i.addEventListener('change',e=>{e.stopPropagation();const fs=[...i.files];try{i.value='';}catch(_){}if(fs.length&&!busy)add(fs);}));
    const run=async()=>{
      const pick=list.filter(x=>sel.has(x.id));if(!pick.length||busy)return;busy=true;let done=0,err='';say('AI đang đọc '+pick.length+' ảnh…','wait');
      const one=async x=>{
        try{
          const sm=await anShrink(await anLimit(()=>x.get(),AN_T.dl,'Tải ảnh')),file=new File([sm],'giay-to.jpg',{type:sm.type||'image/jpeg'});if(!alive())return null;
          const ask=opt=>anLimit(sg=>{const c=new AbortController(),ab=()=>c.abort();[sg,ctl.signal].forEach(s=>s?.addEventListener('abort',ab,{once:true}));if(ctl.signal.aborted)ab();return root.TascoAsk.readDocument(file,{...opt,signal:c.signal});},AN_T.read,'AI đọc ảnh',' (máy trung gian AI đang bận)');
          const r=await ask({});
          if(kind==='dk'&&r?.type==='inspection'&&(!r.fields?.dkTu||!r.fields?.dkDen)&&alive()){try{const d=await ask({focus:'dkDates'});for(const k of ['dkTu','dkDen'])if(!r.fields[k]&&d?.fields?.[k])r.fields[k]=d.fields[k];}catch(e){if(AN_FATAL.test(anMsg(e)))throw e;}}
          /* b387: không ra số seri tem (hoặc AI lấy nhầm số chứng nhận / số phiếu) thì hỏi riêng số seri một lần */
          if(kind==='dk'&&r?.type==='inspection'&&!anSeri(r.fields?.dkSo)&&alive()){try{const d=await ask({focus:'dkSerial'}),v=anSeri(d?.fields?.dkSo);if(v)r.fields={...r.fields,dkSo:v};}catch(e){if(AN_FATAL.test(anMsg(e)))throw e;}}
          return r;
        }catch(e){err=err||anMsg(e);return null;}
        finally{done++;if(alive())say('AI đang đọc, xong '+done+'/'+pick.length+' ảnh…','wait');}
      };
      const reads=[];for(let i=0;i<pick.length;i+=2){reads.push(...await Promise.all(pick.slice(i,i+2).map(one)));if(!alive())return;if(AN_FATAL.test(err))break;}
      busy=false;const cur=tnCur(recBySo[so]||lastRec,so)||{},m=ocrMerge(kind,reads.filter(Boolean),{plate:anPlate(rows.find(r=>r.so_hs===so)?.bien_xe),driver:cur.ten_lxe||''});
      if(!Object.keys(m.fields).length)return say([m.warn[0]||(reads.some(Boolean)?o.none:''),err].filter(Boolean).join(' ')||o.none,'err');
      const bad=reads.filter(r=>!r).length;if(bad)m.warn.push(bad+' ảnh chưa đọc được.');
      close();ocrFill(kind,m,pick.length-bad);
    };
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x],[data-x2]'))return close();
      const t=e.target.closest('[data-ot]');if(t&&!busy){const id=t.dataset.ot;if(sel.has(id))sel.delete(id);else if(sel.size>=OCR_MAX)return say('Mỗi lần đọc tối đa '+OCR_MAX+' ảnh.','err');else sel.add(id);return say('');}
      if(e.target.closest('[data-ogo]'))return run();
    });
    document.body.appendChild(bg);paint();swipeClose(bg,()=>{close();return false;});
    /* Ảnh giấy tờ GĐV gửi lên Drive của hồ sơ (chưa chắc đã có trên TPAX) */
    try{
      const r=await client.from('tpax_claim_files').select('drive_file_id,name,size').eq('so_hs',so).eq('category','ho_so').like('mime','image/%').order('created_at',{ascending:false}).limit(12);
      const fs=(r.data||[]).filter(f=>Number(f.size)<=15*1024*1024);if(!fs.length||!alive())return;
      const its=fs.map(f=>({id:'d'+f.drive_file_id,name:f.name||'Ảnh trên Drive',src:'',get:()=>root.TascoDrive.download(f.drive_file_id)}));list.push(...its);if(!busy)paint();
      for(const [i,x] of its.entries()){if(!alive())return;try{x.src=await thumbUrl(fs[i].drive_file_id);}catch(_){continue;}const im=bg.querySelector('[data-ot="'+CSS.escape(x.id)+'"] .tp-sk');if(im){const n=document.createElement('img');n.alt='';n.src=x.src;im.replaceWith(n);}}
    }catch(_){}
  }
  /* b212: lùi trạng thái hồ sơ. TPAX khóa thông tin tai nạn khi giám định đã kết thúc; đang trình PASC thì phải hủy trình trước.
     Mỗi lần bấm lùi đúng một bước, có hỏi lại. Máy trung gian đọc TPAX kiểm tra trước và sau khi đổi. */
  const ST_IC={undo:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/>',ok:'<path d="m5 12 5 5L20 7"/>'};
  const BACK={
    /* b223: tiến một bước, đúng nút "Kết thúc HSGĐ" của TPAX (cần extension 1.35.121) */
    'TPAX/TTHS/04':{step:'ket_thuc',to:'TPAX/TTHS/05',toTen:'Đã giám định chi tiết',b:'Kết thúc giám định',ic:'ok',go:1,
      q:'Kết thúc giám định?',d:'Hồ sơ sang "Đã giám định chi tiết" trên TPAX, các lần giám định đang mở cũng kết thúc. TPAX khóa sửa thông tin tai nạn, lái xe, GPLX và đăng kiểm.'},
    'TPAX/TTHS/06':{step:'trinh',to:'TPAX/TTHS/05',toTen:'Đã giám định chi tiết',b:'Hủy trình',ic:'undo',
      q:'Hủy trình PASC?',d:'Tờ trình đang chờ duyệt sẽ được thu hồi trên TPAX, hồ sơ về "Đã giám định chi tiết". Sửa xong phải trình lại.'},
    'TPAX/TTHS/05':{step:'gd',to:'TPAX/TTHS/04',toTen:'Chờ giám định chi tiết',b:'Mở lại giám định',ic:'undo',go:1,
      q:'Mở lại giám định?',d:'TPAX sẽ hủy kết thúc giám định của hồ sơ này, báo giá gara đã kết thúc (nếu có) cũng được mở lại. Sửa xong thì bấm lại nhãn trạng thái để kết thúc giám định rồi mới trình được.'}
  };
  let backBusy='';
  let backMsg='';
  const stSyncing=new Set();
  /* b222: trạng thái hồ sơ hiện tại. data (danh sách zone) được đồng bộ thường xuyên hơn detail nên ưu tiên data */
  const stCode=rec=>String(rec?.data?.ma_trang_thai||rec?.detail?.ho_so?.ma_trang_thai||'');
  const stBack=so=>{const rec=recBySo[so]||(openSo===so?lastRec:null);return BACK[stCode(rec)]||null;};
  /* Nhãn trạng thái trên thẻ đầu, cùng kiểu Giám định từ xa: bước giám định/trình thì bấm được để chuyển trạng thái */
  /* b357: số tiền dự phòng ở thẻ đầu hồ sơ. du_phong = "Ước theo điểm" đọc từ TPAX; chưa đọc lần nào thì tạm lấy ước tổn thất của danh sách */
  /* b379: màn Rà soát dự phòng (tasco-tpax-reserve.js) */
  async function rsPhotos(so){
    const r=await client.from('tpax_photos').select('thumb').eq('so_hs',so).eq('loai','TT').order('pos').limit(8);
    return (r.data||[]).map(x=>String(x.thumb||'')).filter(Boolean).map(t=>t.startsWith('data:image')?t:'data:image/jpeg;base64,'+t);
  }
  function rsOpen(){
    root.TascoTpaxReserve?.open({client,carName:c=>carName(rows.find(x=>x.so_hs===c.so_hs)||c)||'',gname,toast:tpToast,photos:rsPhotos,
      fix:(so,suggest,done)=>dpSheet(so,suggest,done),openClaim:so=>openDetail(so)});
  }
  function dpHtml(r){
    const n=Number(r?.du_phong??r?.so_tien),v=n>0?n.toLocaleString('vi-VN')+'đ':'—';
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zm0 0 11-3v3M16 13h.01"/></svg><em>Số tiền dự phòng</em><b>'+v+'</b>';
  }
  /* b358: bấm số dự phòng để chỉnh. Lệnh dp_load đọc "Ước theo điểm" theo từng loại hình, dp_save lưu rồi đọc lại đối chiếu (du-phong-jobs.js, extension 1.35.153) */
  const dpBusy=new Set();
  const dpVnd=n=>Number(n||0).toLocaleString('vi-VN');
  const dpNum=v=>Number(String(v??'').replace(/\D/g,'').slice(0,11));
  async function dpJob(kind,so,changes){
    const q=await client.from('tpax_jobs').insert({kind,so_hs:so,changes,before:{}}).select('id').single();
    if(q.error)throw Error(/row-level|42501|policy/i.test(q.error.message||'')?'Chỉ tài khoản quản trị mới được thao tác lên TPAX.':(q.error.message||'Không gửi được lệnh.'));
    return phWait(q.data.id,90,1000);
  }
  /* b379: suggest = số gợi ý từ màn rà soát (điền sẵn khi hồ sơ chỉ có một loại hình); done = báo lại sau khi lưu */
  function dpSheet(so,suggest,done){
    const r=rows.find(x=>x.so_hs===so);if(!so||!r)return;
    if(dpBusy.has(so))return tpToast('Đang lưu dự phòng hồ sơ này, chờ một chút.');
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-pick tp-dps';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Điều chỉnh dự phòng"><div class="dr-sheet-h"><h4>Điều chỉnh dự phòng<small>'+esc([r.bien_xe,String(so).replace(/^TPAX\//,'')].filter(Boolean).join(' · '))+'</small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-dps-b" data-b></div><p class="tp-dps-m" data-m role="status" aria-live="polite" hidden></p><button type="button" class="tp-dps-go" data-go disabled>Lưu lên TPAX</button></div>';
    const q=s=>bg.querySelector(s);let lines=[],reading=false,release=()=>{};
    const close=()=>{release();release=()=>{};bg.remove();};
    const say=(t,k='')=>{const m=q('[data-m]');m.hidden=!t;m.textContent=t||'';m.className='tp-dps-m'+(k?' is-'+k:'');};
    const total=()=>lines.reduce((a,x)=>a+x.to,0);
    const state=()=>{const go=q('[data-go]');go.textContent='Lưu lên TPAX';go.dataset.go='save';go.disabled=!lines.length||lines.some(x=>!(x.to>0))||lines.every(x=>x.to===x.from);const t=q('[data-total]');if(t)t.textContent=dpVnd(total())+'đ';};
    const paint=()=>{
      q('[data-b]').innerHTML='<div class="tp-dps-now"><span>Đang trên TPAX · ước theo điểm</span><b>'+dpVnd(lines.reduce((a,x)=>a+x.from,0))+'đ</b></div>'+lines.map((x,i)=>'<label class="tp-dps-l"><span><em>'+esc(x.ten||x.lh_nv)+(x.thue?' · thuế '+x.thue+'%':'')+'</em>'+(lines.length>1?'<small>đang '+dpVnd(x.from)+'</small>':'')+'</span><span><input type="text" inputmode="numeric" autocomplete="off" data-i="'+i+'" value="'+dpVnd(x.to)+'" aria-label="Số dự phòng mới, '+esc(x.ten||x.lh_nv)+'"><i>đ</i></span></label>').join('')+
        (lines.length>1?'<div class="tp-dps-now"><span>Tổng dự phòng mới</span><b data-total></b></div>':'<div class="tp-dps-chips"><button type="button" data-add="1000000">+1 triệu</button><button type="button" data-add="5000000">+5 triệu</button><button type="button" data-add="10000000">+10 triệu</button></div>');
      state();
    };
    const fail=t=>{say(t,'err');bg.querySelectorAll('input,[data-add]').forEach(i=>{i.disabled=true;});const go=q('[data-go]');go.textContent='Đọc lại số trên TPAX';go.dataset.go='load';go.disabled=false;};
    const load=async(keep)=>{
      if(reading)return;reading=true;lines=[];q('[data-b]').innerHTML='<div class="tp-dps-sk"></div>';q('[data-go]').disabled=true;if(!keep)say('Đang đọc dự phòng trên TPAX…','wait');
      try{
        await tpRefreshRelay(153);
        const w=await dpJob('dp_load',so,{});if(!w.ok)throw Error(w.msg);
        const d=JSON.parse(w.msg);if(d.v!==2)throw Error('Máy trung gian chưa nạp bản mới, hãy thử lại sau ít phút.');
        lines=(d.r||[]).map(([lh_nv,tien,thue,ten])=>({lh_nv,from:Number(tien),to:Number(tien),thue:Number(thue),ten}));
        if(!lines.length)throw Error('Hồ sơ chưa có loại hình để lập dự phòng, hãy kiểm tra trên TPAX.');
        const row=rows.find(x=>x.so_hs===so);if(row&&Number.isFinite(d.t)){row.du_phong=d.t;tpRefreshHero(so);}
        if(suggest>0&&lines.length===1)lines[0].to=Math.round(suggest);
        paint();if(!keep)say(suggest>0&&lines.length>1?'Gợi ý tổng từ rà soát: '+dpVnd(suggest)+'đ. Hãy chia cho từng loại hình.':'');
      }catch(e){q('[data-b]').innerHTML='';fail(e.message||String(e));}
      finally{reading=false;}
    };
    const save=async()=>{
      if(dpBusy.has(so))return;const sent=lines.map(x=>({lh_nv:x.lh_nv,from:x.from,to:x.to}));dpBusy.add(so);
      const go=q('[data-go]');go.disabled=true;go.textContent='Đang lưu lên TPAX…';bg.querySelectorAll('input,[data-add]').forEach(i=>{i.disabled=true;});say('');
      try{
        const w=await dpJob('dp_save',so,{rows:sent});if(!w.ok)throw Error(w.msg);
        let t=null;try{t=JSON.parse(w.msg).total;}catch(_){}
        const row=rows.find(x=>x.so_hs===so);if(row&&t!=null){row.du_phong=t;tpRefreshHero(so);}
        if(t!=null)done?.(t);
        close();tpToast(t!=null?'Đã lưu dự phòng '+dpVnd(t)+'đ lên TPAX.':'Đã lưu dự phòng lên TPAX.');
      }catch(e){const m=e.message||String(e);if(bg.isConnected){lines=[];fail(m);}else tpToast('Dự phòng: '+m);}
      finally{dpBusy.delete(so);}
    };
    bg.addEventListener('click',e=>{
      e.stopPropagation();
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const a=e.target.closest('[data-add]');if(a){const x=lines[0];if(x){x.to=Math.min(99999999999,x.to+Number(a.dataset.add));q('[data-i="0"]').value=dpVnd(x.to);state();}return;}
      const go=e.target.closest('[data-go]');if(go&&!go.disabled)return void(go.dataset.go==='load'?load():save());
    });
    bg.addEventListener('input',e=>{const f=e.target.closest('[data-i]');if(!f)return;const x=lines[Number(f.dataset.i)];if(!x)return;x.to=dpNum(f.value);f.value=x.to?dpVnd(x.to):'';state();});
    bg.addEventListener('focusin',e=>{const f=e.target.closest('[data-i]');if(f)setTimeout(()=>{try{f.select();const box=q('.dr-sheet'),l=f.closest('.tp-dps-l'),a=l.getBoundingClientRect(),b=box.getBoundingClientRect();if(a.top<b.top)box.scrollTop-=b.top-a.top+8;else if(a.bottom>b.bottom)box.scrollTop+=a.bottom-b.bottom+8;}catch(_){}},260);});
    document.body.appendChild(bg);release=rpPickerViewport(bg);load();
  }
  function stChipHtml(r){
    const pend=hyPend(r?.so_hs);   // b456: đã trình hủy, chờ lãnh đạo duyệt (TPAX vẫn giữ trạng thái cũ)
    const t=pend?'Chờ duyệt hủy':r?.trang_thai||'—',k=pend||/hủy/i.test(t)?'bad':/hoàn thành|đã duyệt|đã bồi thường|đã thanh toán/i.test(t)?'ok':'wait',on=backBusy===r?.so_hs||hyBusy===r?.so_hs,can=!!stBack(r?.so_hs)||hyCan(r?.so_hs);
    const up=!on&&stSyncing.has(r?.so_hs);   // b275: vừa duyệt / trả hồ sơ, đang đọc lại trạng thái thật từ TPAX
    const body='<i aria-hidden="true"></i><span>'+esc(on?(hyBusy===r?.so_hs?'Đang trình hủy…':'Đang chuyển…'):up?'Đang cập nhật trạng thái…':t)+'</span>';
    if(up)return '<em class="rb-chip rm-st-chip is-'+k+' is-sync" role="status">'+body+'</em>';
    return can?'<button type="button" class="rb-chip rm-st-chip is-'+k+'" data-st-open'+(on?' disabled':'')+' aria-haspopup="dialog" aria-label="Trạng thái: '+esc(t)+'. Bấm để chuyển trạng thái">'+body+I.chev+'</button>':'<em class="rb-chip rm-st-chip is-'+k+'">'+body+'</em>';
  }
  function stPaint(so){
    if(openSo!==so)return;const c=dEl()?.querySelector('.rm-dv-ht>.rb-chip'),r=rows.find(x=>x.so_hs===so);
    if(c&&r){const h=stChipHtml(r);if(c.outerHTML!==h)c.outerHTML=h;}
    hyPaint(so);
  }
  /* TPAX khóa sửa thông tin tai nạn khi giám định đã kết thúc: chỉ một dòng nhắc, thao tác nằm ở nhãn trạng thái */
  function backBar(rec){
    if(!['TPAX/TTHS/05','TPAX/TTHS/06'].includes(stCode(rec)))return '';
    return '<p class="tp-hint tp-st-hint">TPAX đang khóa sửa phần này. Muốn sửa thì bấm nhãn trạng thái ở thẻ trên để mở lại giám định.</p>';
  }
  function stSheet(){
    const so=openSo,rec=recBySo[so]||lastRec,cur=stCode(rec),hy=hyCan(so);if(!so||backBusy||(!stBack(so)&&!hy)||document.querySelector('.rm-st-sheet'))return;
    const p='TPAX/TTHS/',at=['04','05','06'].indexOf(cur.slice(-2)),r=rows.find(x=>x.so_hs===so);
    const STEP=[
      {t:'Chờ giám định chi tiết',ic:ST_IC.undo,on:'Đang sửa được thông tin, tổn thất và giấy tờ.',d:at===1?'Mở lại giám định để sửa thông tin. Sửa xong phải kết thúc giám định lại.':'Hủy trình trước, sau đó mới mở lại được giám định.'},
      {t:'Đã giám định chi tiết',ic:ST_IC.ok,on:'Giám định đã kết thúc, TPAX khóa sửa thông tin tai nạn, lái xe, GPLX và đăng kiểm.',d:at===2?'Hủy trình PASC, thu hồi tờ trình đang chờ duyệt.':'Kết thúc giám định, như nút Kết thúc HSGĐ trên TPAX.'},
      {t:'Chờ duyệt PASC',ic:'<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>',on:'Tờ trình đang chờ duyệt, duyệt ở tab Duyệt giá.',d:at===1?'Lập và trình phương án ở tab Làm PASC.':'Có thể trình sau khi kết thúc giám định.'}];
    /* b464: bảng chuyển trạng thái dạng lộ trình: bước đã qua (tích xanh), bước hiện tại (nổi bật), bước bấm được (nút hành động bên phải), bước chưa tới (nét đứt).
       Giữ nguyên data-st-back / data-st-pasc / disabled để caseBack, setTab và trình hủy chạy như cũ. */
    const GO={back:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 4v4.5H8"/>',fwd:'<path d="M5 12h14M13 6l6 6-6 6"/>'};
    const row=(x,i)=>{const on=i===at,back=i===at-1||(at===0&&i===1),go=at===1&&i===2,done=i<at,fwd=i>at&&(back||go);
      const k=on?'on':done?'done':back||go?'next':'todo',lb=back||go?(at===0?'Kết thúc GĐ':go?'Làm PASC':at===1?'Mở lại':'Hủy trình'):'';
      const node=on?svg(x.ic):done?svg(ST_IC.ok):String(i+1);
      const act=lb?'<em class="tp-st-go'+(fwd?' is-fwd':'')+'" aria-hidden="true">'+(fwd?'':svg(GO.back))+lb+(fwd?svg(GO.fwd):'')+'</em>':'';
      return '<button type="button" class="rm-st-o tp-st-s is-'+k+(lb?' is-act':'')+'" style="--d:'+i+'"'+(on?' aria-current="step"':back?' data-st-back':go?' data-st-pasc':' disabled')+'><i class="tp-st-node" aria-hidden="true">'+node+'</i><span><b>'+x.t+(on?' <em>Hiện tại</em>':'')+'</b><small>'+(on?x.on:x.d)+'</small></span>'+act+'</button>';};
    const bg=document.createElement('div');bg.className='dr-sheet-bg rm-st-sheet tp-st-sheet';
    /* b456: ở bước không có lùi/tiến (02, 03, 07) chỉ hiện trạng thái hiện tại; "Trình hủy hồ sơ" luôn ở cuối, tách riêng như góc dưới cột trái TPAX */
    const now='<div class="rm-st-o tp-st-s is-on is-solo" aria-current="step"><i class="tp-st-node" aria-hidden="true">'+svg(HY_IC.clock)+'</i><span><b>'+esc(r?.trang_thai||rec?.detail?.ho_so?.trang_thai||'—')+' <em>Hiện tại</em></b><small>Trạng thái đang ghi trên TPAX.</small></span></div>';
    const hyRow=hy?'<div class="tp-hy-sep">Thao tác khác</div><button type="button" class="rm-st-o tp-hy-o" data-st-hy><i class="rm-st-i is-bad" aria-hidden="true">'+svg(HY_IC.ban)+'</i><span><b>Trình hủy hồ sơ</b><small>Gửi lý do lên lãnh đạo duyệt. Hồ sơ chỉ hủy khi được phê duyệt.</small></span><i class="tp-hy-chev" aria-hidden="true">'+svg(HY_IC.chev)+'</i></button>':'';
    const ey=BACK[cur]?'Bước '+(at+1)+'/3 trên TPAX':'Trạng thái trên TPAX',fl=BACK[cur]?STEP.map(row).join(''):now;
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Chuyển trạng thái hồ sơ"><div class="dr-sheet-h tp-st-h"><h4><small>'+ey+'</small>Trạng thái hồ sơ <span>'+esc(r?.bien_xe||'')+'</span></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="rm-st-b"><div class="tp-st-flow'+(BACK[cur]?'':' is-solo')+'">'+fl+'</div>'+hyRow+'<p class="rm-st-n tp-st-note"><i aria-hidden="true">'+svg(HY_IC.info)+'</i>'+(BACK[cur]?'Mỗi lần chuyển một bước. ':'')+'Máy trung gian thực hiện trên TPAX.</p></div></div>';
    const close=()=>bg.remove();
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      if(e.target.closest('[data-st-back]')){close();return caseBack();}
      if(e.target.closest('[data-st-pasc]')){close();return setTab('pasc');}
      if(e.target.closest('[data-st-hy]')){close();return hySheet(so);}
    });
    document.body.appendChild(bg);swipeClose(bg,close);
  }
  /* o: {q, d} thay câu hỏi khi gọi từ chỗ khác. Trả true khi TPAX đã đổi trạng thái. */
  async function caseBack(o){
    const so=openSo,rec=lastRec,h=rec?.detail?.ho_so||{},from=stCode(rec),b=BACK[from];if(!so||!b||backBusy)return;
    let text=o?.d||b.d;
    let note='';
    if(b.step==='ket_thuc'){const n=(Array.isArray(rec?.ton_that)?rec.ton_that:[]).filter(x=>!x.muc_do_ten).length;if(n){note='Còn '+n+' hạng mục chưa đánh giá mức độ.';text=note+' '+text;}}
    /* b423: TPAX không cho kết thúc khi còn lần giám định chưa có người tham gia (BEN_TG_GD): chọn ngay trên app, bảng này thay cho hộp hỏi lại */
    const BT=typeof window!=='undefined'?window.TascoTpaxBenTg:null;let benTg=null;
    if(b.step==='ket_thuc'&&!o?.sure&&BT?.missing(rec.detail).length){benTg=await BT.open(rec.detail,{note});if(!benTg||openSo!==so||backBusy)return;}
    else if(!o?.sure&&!await askDel({title:o?.q||b.q,text,ok:b.b,icon:ST_IC[b.ic],go:b.go})||openSo!==so||backBusy)return;
    backBusy=so;edMsg('','');stPaint(so);let w;
    try{w=await dgJob('case_back',{step:b.step,from,...(benTg?{ben_tg:benTg}:{})},120);if(benTg&&!w.ok&&/BEN_TG/.test(w.msg)&&!/Đã lưu bên tham gia/.test(w.msg))w.msg='Chưa lưu được người tham gia: extension trên máy trung gian cần bản 1.35.183. Chưa đổi gì.';if(!w.ok&&/chưa có lệnh Duyệt giá này|Bước lùi trạng thái không hợp lệ/.test(w.msg))w.msg='Extension trên máy trung gian là bản cũ. Cần bản '+(b.step==='ket_thuc'?'1.35.121':'1.35.120')+'. Chưa đổi gì.';}
    catch(e){w={ok:false,msg:String(e?.message||e)};}
    backBusy='';backMsg=w.msg||'';
    if(w.ok){h.ma_trang_thai=b.to;if(rec.data)rec.data.ma_trang_thai=b.to;h.trang_thai=/về "([^"]+)"/.exec(w.msg)?.[1]||b.toTen;const r=rows.find(x=>x.so_hs===so);if(r){r.ma_trang_thai=b.to;r.trang_thai=h.trang_thai;}}
    if(openSo!==so)return tpToast(w.msg);
    stPaint(so);tpToast(w.msg);
    if(w.ok){dgGet(so).loaded=false;dgPaint();if(typeof rvPaint==='function')rvPaint();setTimeout(()=>{if(openSo===so)loadExtra(so,true,true);},9000);}
    else{edMsg(w.msg,'err');if(benTg&&typeof loadExtra==='function')loadExtra(so,true,true);}
    if(edSec<0)edPaint();
    if(typeof ttNewBtnPaint==='function')ttNewBtnPaint();
    return !!w.ok;
  }
  /* b456: Trình hủy hồ sơ, giống nút "Trình hủy hồ sơ" (#btnHuyHoSo) ở góc dưới cột trái màn hồ sơ TPAX. TPAX không hủy ngay:
     lý do (ô nd, bắt buộc, tối đa 200 ký tự) được gửi lãnh đạo duyệt cấp 5; trong lúc chờ trạng thái giữ nguyên và ho_so.nd_huy có lý do,
     duyệt xong mới sang TTHS/17 "HSBT hủy". Lệnh case_cancel do máy trung gian chạy (docs/tpax-trinh-huy.md). Chỉ cho các bước đã thấy
     trình hủy trên TPAX (02 tới 07); extension vẫn kiểm tra nút có hiện trên TPAX trước khi gửi. */
  const HY_OK=new Set(['02','03','04','05','06','07'].map(x=>'TPAX/TTHS/'+x)),HY_MIN=5,HY_MAX=200;
  const HY_IC={ban:'<circle cx="12" cy="12" r="9"/><path d="m5.7 5.7 12.6 12.6"/>',send:'<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5h.01"/>',chev:'<path d="m9 6 6 6-6 6"/>'};
  const HY_LY_DO=['Khách không yêu cầu bồi thường','Đã được bên thứ 3 bồi thường','Tổn thất nhẹ, khách tự khắc phục','Xe cùng chủ sở hữu va chạm','Tổn thất trước khi tham gia bảo hiểm'];
  let hyBusy='';
  const hyLocal=new Map();   // vừa trình từ app, chờ lần đồng bộ sau có nd_huy
  const hyRec=so=>recBySo[so]||(openSo===so?lastRec:null);
  /* Đang chờ duyệt hủy: TPAX có nd_huy mà chưa sang 17, và dòng nhật ký hủy mới nhất là lần trình (không phải xóa phê duyệt / trả lại) */
  function hyPend(so){
    if(!so)return null;const rec=hyRec(so),code=stCode(rec);if(code==='TPAX/TTHS/17')return null;
    const h=rec?.detail?.ho_so||{},nd=String(h.nd_huy||'').trim(),log=Array.isArray(rec?.detail?.qua_trinh_xu_ly)?rec.detail.qua_trinh_xu_ly:[];
    const last=log.find(x=>/h[uủ][yỷ] hồ sơ/i.test(String(x?.nd||''))),open=last&&/^Trình phê duyệt h[uủ][yỷ] hồ sơ|Nhận soát xét.*h[uủ][yỷ] hồ sơ/i.test(String(last.nd));
    if(nd&&(!last||open)){const q=log.find(x=>/^Trình phê duyệt h[uủ][yỷ] hồ sơ/i.test(String(x?.nd||'')));return {nd,ten:q?.ten||'',ngay:q?.ngay||''};}
    const l=hyLocal.get(so);return l&&!(last&&!open&&nd)?l:null;
  }
  const hyCan=so=>!!so&&HY_OK.has(stCode(hyRec(so)))&&!hyPend(so)&&hyBusy!==so&&!backBusy;
  function hyPaint(so){
    const box=openSo===so&&dEl()?.querySelector('[data-hy-pend]');if(!box)return;const p=hyPend(so),r=rows.find(x=>x.so_hs===so);
    if(!p){box.hidden=true;box.innerHTML='';return;}
    const h='<div class="tp-hy-pend" role="status"><i aria-hidden="true">'+svg(HY_IC.clock)+'</i><span><b>Đang chờ lãnh đạo duyệt hủy</b><p>Lý do: '+esc(p.nd)+'</p><small>'+esc([p.ten&&p.ngay?p.ten+' trình lúc '+p.ngay:'',r?.trang_thai?'TPAX vẫn ghi “'+r.trang_thai+'”':''].filter(Boolean).join(' · '))+'</small></span></div>';
    if(box.innerHTML!==h)box.innerHTML=h;box.hidden=false;
  }
  const hyErr=m=>/Máy chủ chưa nhận loại lệnh|tpax_jobs_kind_check|violates check/i.test(m)?'Máy chủ chưa nhận lệnh trình hủy. Cần chạy migration b456 (tpax_jobs_kind_case_cancel). Chưa gửi gì lên TPAX.':
    /chưa có lệnh Duyệt giá này|bản cũ, chưa hỗ trợ|chưa hỗ trợ/.test(m)?'Extension trên máy trung gian chưa có lệnh trình hủy. Cần cập nhật theo lời giao b456 (docs/tpax-trinh-huy.md), tải lại extension rồi F5 tab TPAX. Chưa gửi gì lên TPAX.':m||'Chưa trình hủy được.';
  function hySheet(so){
    const rec=hyRec(so),r=rows.find(x=>x.so_hs===so);if(!so||!r||openSo!==so||!hyCan(so)||document.querySelector('.tp-hy'))return;
    const from=stCode(rec),ten=r.trang_thai||rec?.detail?.ho_so?.trang_thai||'',soNgan=String(so).replace(/^TPAX\//,'');
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-dps tp-hy';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Trình hủy hồ sơ"><div class="dr-sheet-h"><h4>Trình hủy hồ sơ<small>'+esc([r.bien_xe,soNgan,ten].filter(Boolean).join(' · '))+'</small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-hy-b"><div class="tp-hy-note"><i aria-hidden="true">'+svg(HY_IC.info)+'</i><p><b>Hồ sơ chưa hủy ngay.</b> Lý do được gửi lãnh đạo duyệt, trong lúc chờ hồ sơ vẫn giữ trạng thái hiện tại. Được duyệt thì TPAX chuyển sang “HSBT hủy”.</p></div>'+
      '<label class="tp-hy-l"><span><em>Lý do trình hủy</em><small data-hy-n>0/'+HY_MAX+'</small></span><textarea data-hy-nd maxlength="'+HY_MAX+'" rows="3" enterkeyhint="done" placeholder="Nhập lý do đề nghị hủy hồ sơ" aria-label="Lý do trình hủy hồ sơ" aria-required="true"></textarea></label>'+
      '<div class="tp-hy-chips"><span>Lý do hay dùng</span>'+HY_LY_DO.map(x=>'<button type="button" data-hy-r="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>'+
      '<p class="tp-dps-m" data-m role="status" aria-live="polite" hidden></p></div>'+
      '<button type="button" class="tp-hy-go" data-hy-go disabled>'+svg(HY_IC.send)+'<span>Trình hủy hồ sơ</span></button><p class="tp-hy-ft">Máy trung gian gửi lên TPAX bằng tài khoản đăng nhập ở đó.</p></div>';
    const q=s=>bg.querySelector(s),ta=q('[data-hy-nd]');let release=()=>{},sending=false;
    const close=()=>{if(sending)return;release();release=()=>{};bg.remove();};
    const say=(t,k='')=>{const m=q('[data-m]');m.hidden=!t;m.textContent=t||'';m.className='tp-dps-m'+(k?' is-'+k:'');};
    const nd=()=>ta.value.replace(/\s+/g,' ').trim();
    const sync=()=>{const v=nd();q('[data-hy-n]').textContent=ta.value.length+'/'+HY_MAX;q('[data-hy-go]').disabled=sending||v.length<HY_MIN;
      bg.querySelectorAll('[data-hy-r]').forEach(b=>b.classList.toggle('is-on',b.dataset.hyR===v));};
    const send=async()=>{
      const v=nd();if(v.length<HY_MIN||sending||!hyCan(so)||openSo!==so)return;
      if(!await askDel({title:'Trình hủy hồ sơ '+(r.bien_xe||soNgan)+'?',text:'Số hồ sơ '+soNgan+' sẽ được gửi lãnh đạo duyệt hủy. Đã gửi thì không rút lại từ app được.',quote:v,ok:'Trình hủy',no:'Quay lại',icon:HY_IC.ban,cls:'is-hy'}))return;
      if(openSo!==so||!hyCan(so))return say('Hồ sơ đã đổi, chưa gửi gì.','err');
      sending=true;hyBusy=so;sync();ta.disabled=true;q('[data-hy-go] span').textContent='Đang gửi lên TPAX…';say('');stPaint(so);
      let w;
      try{w=await dgJob('case_cancel',{nd:v,from,so_id:rec?.detail?.ho_so?.so_id||r.so_id||null},120);}
      catch(e){w={ok:false,msg:String(e?.message||e)};}
      sending=false;hyBusy='';
      if(w.ok){
        const h=rec?.detail?.ho_so;if(h)h.nd_huy=v;hyLocal.set(so,{nd:v,ten:'',ngay:''});
        close();tpToast(w.msg||'Đã trình hủy hồ sơ, chờ lãnh đạo duyệt.');stPaint(so);
        setTimeout(()=>{if(openSo===so&&typeof loadExtra==='function')loadExtra(so,true,true);},9000);
      }else{
        const m=hyErr(w.msg||'');if(!bg.isConnected){tpToast('Trình hủy: '+m);stPaint(so);return;}
        ta.disabled=false;q('[data-hy-go] span').textContent='Trình hủy hồ sơ';sync();say(m,'err');stPaint(so);
      }
    };
    bg.addEventListener('click',e=>{
      e.stopPropagation();
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const c=e.target.closest('[data-hy-r]');if(c&&!sending){ta.value=c.dataset.hyR;sync();say('');try{ta.focus({preventScroll:true});ta.setSelectionRange(ta.value.length,ta.value.length);}catch(_){}return;}
      if(e.target.closest('[data-hy-go]'))return void send();
    });
    ta.addEventListener('input',()=>{sync();say('');});
    document.body.appendChild(bg);release=rpPickerViewport(bg);sync();
  }
  /* b331: một nút "Cập nhật giá mới lên TPAX" (màn Phương án & trình duyệt). Chạy: kiểm tra trước (chỉ đọc) → mở lại giám định
     rồi kết thúc lại (TPAX tự mở báo giá gara) → lưu giá mới → kết thúc báo giá để TPAX tạo phương án. KHÔNG trình duyệt.
     Vướng gì biết trước được thì dừng ngay ở bước kiểm tra, chưa đổi gì. on(n): bước đang chạy. Lỗi trả {ok:false,step,msg}. */
  async function updatePrice(so,on){
    let step=1,wrote=false;
    const fail=msg=>({ok:false,step,msg:msg+(wrote?'':' Chưa ghi gì lên TPAX.')});
    const code=()=>stCode(recBySo[so]);
    /* Lịch tải lại sau 9 giây của caseBack có thể mang trạng thái chưa đồng bộ về: giữ trạng thái máy trung gian vừa xác nhận.
       Máy trung gian vẫn đọc trực tiếp TPAX và chỉ ghi khi hồ sơ đúng "Đã giám định chi tiết". */
    const pin=()=>{const rec=recBySo[so],h=rec?.detail?.ho_so||{},r=rows.find(x=>x.so_hs===so);for(const o of [h,rec?.data,r])if(o){o.ma_trang_thai='TPAX/TTHS/05';o.trang_thai='Đã giám định chi tiết';}};
    let reopened=false;
    try{
      if(openSo!==so)return fail('Đã chuyển sang hồ sơ khác.');
      if(!['TPAX/TTHS/04','TPAX/TTHS/05'].includes(code()))return fail('Hồ sơ không ở bước làm phương án.');
      on(1);
      const st=rvGet(so);await rvLoad(so);
      if(st.loadError||!st.s)return fail('Chưa tải được bản nháp Làm PASC.');
      const v=pvGet(so),R=RV();if(v.busy||st.busy)return fail('Đang có lệnh khác chạy cho hồ sơ này, chờ xong rồi bấm lại.');
      const read=async()=>{await pvLoad(so);if(!v.snap)throw Error(v.msg||'Chưa đọc được báo giá trên TPAX.');return R.pascPush(R.pascPlan(st.s,recBySo[so]),v.snap,v.gara);};
      let p=await read();
      /* Giả định báo giá đã mở: nếu vẫn còn điểm chặn thì không mở lại gì cả */
      const sim={...v.snap,ma_trang_thai:'TPAX/TTHS/05',garas:(v.snap.garas||[]).map(g=>({...g,closed:false}))};
      const pre=R.pascPush(R.pascPlan(st.s,recBySo[so]),sim,v.gara);
      if(!pre.ok)return fail(pre.issues.join(' ')||'Bản nháp chưa đủ để đẩy.');
      if(!p.gara||p.gara.closed||code()!=='TPAX/TTHS/05'){
        if(code()==='TPAX/TTHS/05'){if(!await caseBack({sure:true}))return fail(backMsg||'Chưa mở lại được giám định.');wrote=true;}
        if(openSo!==so)return fail('Đã chuyển sang hồ sơ khác.');
        if(!await caseBack({sure:true}))return fail((backMsg||'Chưa kết thúc lại được giám định.')+' Hồ sơ đang "Chờ giám định chi tiết", bấm Chạy tiếp để kết thúc giám định.');
        wrote=true;reopened=true;pin();p=await read();
      }
      if(!p.ok)return fail(p.issues.join(' ')||'Báo giá trên TPAX chưa mở lại.');
      for(const finish of [false,true]){
        step=finish?3:2;on(step);v.msg='';v.mk='';if(reopened)pin();
        await pvSave(so,finish);
        if(v.mk!=='ok')return {ok:false,step,msg:v.msg||'Chưa ghi được lên TPAX. Hãy vào Xem trước TPAX đọc lại.'};
        wrote=true;
      }
      return {ok:true,step:3,msg:v.msg};
    }catch(e){return fail(String(e?.message||e));}
  }
  /* Số liệu cho bảng xác nhận */
  function updateInfo(so){const s=rvGet(so).s,rec=recBySo[so];if(!s||!rec)return null;const p=RV().pascPlan(s,rec);return {lines:(s.lines||[]).length,proposal:p.total.proposal,bien:rec.bien_xe||rows.find(r=>r.so_hs===so)?.bien_xe||so};}
  function edBar(){
    const m=edState.so===openSo&&edState.txt?'<p class="tp-ed-msg is-'+esc(edState.k)+'" data-ed-msg role="status" aria-live="polite">'+esc(edState.txt)+'</p>':'<p class="tp-ed-msg" data-ed-msg role="status" aria-live="polite" hidden></p>';
    return '<div class="tp-ed" data-ed>'+m+'</div>';
  }
  function edMsg(txt,k){if(k==='ok'){tpToast('Đã lưu lên TPAX.');txt='';k='';}edState={so:openSo,txt,k:k||''};dEl()?.querySelectorAll('[data-ed-msg]').forEach(el=>{if(el.textContent!==txt)el.textContent=txt;el.hidden=!txt;el.className='tp-ed-msg'+(k?' is-'+k:'');});}
  function edPaint(){const tn=dEl()?.querySelector('[data-tn]');if(tn&&lastRec)tn.innerHTML=taiNanHtml(lastRec);}
  function edUnlock(){const b=dEl()?.querySelector('[data-ed-sec]');if(!b)return;b.querySelectorAll('input,textarea,button').forEach(i=>{i.disabled=false;});const sv=b.querySelector('[data-ed-save]');if(sv)sv.textContent='Lưu & đẩy lên TPAX';}
  function edStart(i){
    if(edBusy||edSec>=0)return;edSec=+i;edMsg('','');edPaint();
    dEl()?.querySelector('[data-ed-sec] .tp-in')?.focus({preventScroll:true});
  }
  /* Chọn ngày / giờ bằng bộ chọn có sẵn của app (lịch và bánh xe giờ:phút), không dùng form hệ thống */
  /* b213: hạng GPLX chỉ chọn trong danh mục HANG_GPLX của TPAX (đọc ngày 24/12/2026), không gõ tay. Chọn được nhiều hạng,
     lưu dạng "B2,C" theo đúng thứ tự danh mục như cửa sổ "Chọn hạng giấy phép lái xe" của TPAX. */
  const GPLX=['A','A4','A1','A3','A2','B','B1','BE','B11','B12','B2','C','C1','C1E','CE','D','D1','D1E','D2','D2E','DE','E','F','FB2','FC','FD','FE','HOC_VIEN'];
  /* Thứ tự hiển thị: 5 cột x 6 hàng, "Học viên" chiếm 3 ô cuối nên lưới luôn kín */
  const GPLX_VIEW=['A','A1','A2','A3','A4','B','B1','B2','B11','B12','BE','C','C1','CE','C1E','D','D1','D2','DE','D1E','D2E','E','F','FB2','FC','FD','FE','HOC_VIEN'];
  const gplxList=v=>String(v||'').toUpperCase().split(/[,;\s]+/).filter(Boolean);
  const gplxText=v=>gplxList(v).map(x=>x==='HOC_VIEN'?'Học viên':x).join(', ');
  function gplxPick(title,cur,set){
    if(document.querySelector('.tp-gplx'))return;document.activeElement?.blur?.();
    const old=gplxList(cur),on=new Set(old.filter(x=>GPLX.includes(x))),bad=old.filter(x=>!GPLX.includes(x)),bg=document.createElement('div');bg.className='dr-sheet-bg tp-pick tp-gplx';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><div class="dr-sheet-h"><h4>'+esc(title)+'<small data-gsum aria-live="polite"></small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      (bad.length?'<p class="tp-gplx-w">"'+esc(bad.join(', '))+'" không có trong danh mục TPAX, sẽ bị bỏ khi bạn bấm Xong.</p>':'')+
      '<div class="tp-gplx-g" role="group" aria-label="Danh mục hạng GPLX trên TPAX">'+GPLX_VIEW.map(x=>'<button type="button" data-g="'+x+'" aria-pressed="'+on.has(x)+'"><span>'+esc(gplxText(x))+'</span></button>').join('')+'</div>'+
      '<div class="tp-gplx-f"><button type="button" class="dt-btn" data-gclear>Bỏ chọn</button><button type="button" class="dt-btn is-main" data-gok>Xong</button></div></div>';
    const val=()=>GPLX.filter(x=>on.has(x)).join(','),sync=()=>{bg.querySelector('[data-gsum]').textContent=on.size?'Đã chọn: '+gplxText(val()):'Chọn một hoặc nhiều hạng';bg.querySelector('[data-gclear]').disabled=!on.size;};
    const close=()=>bg.remove();
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const g=e.target.closest('[data-g]');if(g){const k=g.dataset.g;on.has(k)?on.delete(k):on.add(k);g.setAttribute('aria-pressed',String(on.has(k)));return sync();}
      if(e.target.closest('[data-gclear]')){on.clear();bg.querySelectorAll('[data-g]').forEach(x=>x.setAttribute('aria-pressed','false'));return sync();}
      if(e.target.closest('[data-gok]')){set(val());close();}
    });
    document.body.appendChild(bg);sync();swipeClose(bg,()=>{close();return false;});
  }
  function edPick(b){
    if(b.disabled)return;const t=b.dataset.tpPk,cur=b.dataset.val||'';
    if(t==='gplx')return gplxPick(b.dataset.label,cur,v=>{b.dataset.val=v;b.querySelector('span').textContent=gplxText(v)||'Chọn hạng GPLX';});
    const set=v=>{b.dataset.val=v;b.querySelector('span').textContent=v;};
    if(t==='time')return window.TascoPickTime(b.dataset.label,/^\d{2}:\d{2}$/.test(cur)?cur:'',set);
    const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(cur);
    window.TascoPickDate({title:b.dataset.label,value:m?m[3]+'-'+m[2]+'-'+m[1]:'',onPick:y=>{const x=/^(\d{4})-(\d{2})-(\d{2})$/.exec(y);if(x)set(x[3]+'/'+x[2]+'/'+x[1]);}});
  }
  function edCancel(){if(edBusy)return;edSec=-1;edPaint();}
  async function edSave(){
    if(edBusy)return;const so=openSo,box=dEl()?.querySelector('[data-ed-sec]');if(!box||!client)return;
    const changes={},before={},miss=[];
    box.querySelectorAll('[data-fk]').forEach(r=>{
      const k=r.dataset.fk,t=r.dataset.ft,inp=r.querySelector('input,textarea,[data-tp-pk]');if(!inp)return;
      let v=String(inp.dataset.tpPk?inp.dataset.val:inp.value||'').replace(/\s+/g,' ').trim();
      if(t==='date')v=v.replace(/^(\d{4})-(\d{2})-(\d{2})$/,'$3/$2/$1');
      const o=String(r.dataset.orig||'').trim();
      if(r.dataset.req==='1'&&!v)miss.push(r.querySelector('span').textContent.replace(' *',''));
      if(v!==o){changes[k]=v;before[k]=o;}
    });
    if(miss.length)return edMsg('Chưa nhập: '+miss.join(', ')+'.','err');
    if(!Object.keys(changes).length){edSec=-1;edPaint();return edMsg('Không có thay đổi nào.','');}
    const orig=k=>box.querySelector('[data-fk='+k+']')?.dataset.orig;
    const g=changes.gio_xr??orig('gio_xr'),n=changes.ngay_xr??orig('ngay_xr');
    const dm=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(n||''),tm=/^(\d{2}):(\d{2})$/.exec(g||'');
    if(dm&&tm&&new Date(+dm[3],+dm[2]-1,+dm[1],+tm[1],+tm[2]).getTime()>Date.now())return edMsg('Giờ xảy ra không được lớn hơn giờ hiện tại.','err');
    edBusy=true;box.querySelectorAll('input,textarea,button').forEach(i=>{i.disabled=true;});box.querySelector('[data-ed-save]').textContent='Đang gửi…';
    try{
      const r=await client.from('tpax_jobs').insert({kind:'accident_edit',so_hs:so,changes,before}).select('id').single();
      if(r.error){const m=/row-level security|permission denied|42501/i.test(r.error.message||'')?'Chỉ tài khoản admin của app mới được sửa và đẩy lên TPAX.':(r.error.message||'Không gửi được yêu cầu.');edBusy=false;edUnlock();edMsg(m,'err');return;}
      edOver[so]={...(edOver[so]||{}),...changes};delete edDone[so];edSec=-1;edBusy=false;edMsg('Chờ đẩy dữ liệu lên TPAX…','wait');edPaint();edWatch(r.data.id,so);
    }catch(e){edBusy=false;edUnlock();edMsg(String(e?.message||e),'err');}
  }
  async function edWatch(id,so){
    if(edWatching.has(id))return;edWatching.add(id);edBusy=true;
    try{
      for(let i=0;i<180;i++){
        if(i)await new Promise(r=>setTimeout(r,2000));
        if(openSo!==so||!dEl())return;
        const r=await client.from('tpax_jobs').select('status,result').eq('id',id).maybeSingle();const j=r.data;if(!j)continue;
        if(j.status==='pending'){edMsg('Chờ đẩy dữ liệu lên TPAX (cần mở tab claim.tpax.vn trên máy có extension)…','wait');continue;}
        if(j.status==='running'){edMsg('Đang đẩy dữ liệu lên TPAX…','wait');continue;}
        edMsg((j.status==='done'?'✓ ':'')+(j.result||(j.status==='done'?'Đã lưu lên TPAX.':'Có lỗi.')),j.status==='done'?'ok':'err');
        edBusy=false;
        if(j.status==='done')edDone[so]=new Date();else{delete edOver[so];}
        edPaint();
        setTimeout(()=>{if(openSo===so)loadExtra(so);},j.status==='done'?5000:300);
        if(j.status==='done')setTimeout(()=>{if(openSo===so)loadExtra(so);},20000);
        return;
      }
      edMsg('Chưa thấy kết quả. Lệnh vẫn nằm trong hàng đợi, mở lại hồ sơ sau để xem.','notice');
    }finally{edWatching.delete(id);edBusy=false;}
  }

  /* ---------- Tự bổ sung thông tin tai nạn từ ảnh giấy tờ trên Drive (AI đọc ảnh, chỉ ĐỀ XUẤT, người dùng duyệt mới đẩy TPAX) ---------- */
  const an={so:'',miss:[],st:'idle',res:null,msg:'',pick:{},busy:false,want:[],items:[],models:null,mOpen:false,all:[],req:[],ready:false,dpick:{},push:{},note:'',wantDocs:[]};let anSeq=0,anTick=0;const anCache=new Map();
  const AN_LBL={gplx_so:'Số GPLX',gplx_hang:'Hạng GPLX',gplx_hieu_luc:'Ngày cấp GPLX',gplx_het_han:'Ngày hết hạn GPLX',dangkiem_so:'Số đăng kiểm',dangkiem_hieu_luc:'Đăng kiểm từ ngày',dangkiem_het_han:'Đăng kiểm đến ngày'};
  const anPaint0=()=>{const b=dEl()?.querySelector('[data-an]');if(b)b.outerHTML=anBar();else bsPaint();anThumbs();},anPaint=anPaint0;
  /* ---------- Tab "Bổ sung": hồ sơ còn thiếu gì + nút đọc ảnh trên Drive ---------- */
  const BS_ICON={ok:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',spark:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.2 5.9 5.9 2.2-5.9 2.2L12 18.7l-2.2-5.9-5.9-2.2 5.9-2.2z"/><path d="M19 15l.9 2.1 2.1.9-2.1.9L19 21l-.9-2.1-2.1-.9 2.1-.9z" opacity=".7"/></svg>'};
  function bsData(){
    /* b99: danh sách ảnh TPAX quá cũ (đã hết hạn một phần) thì chưa kết luận thiếu giấy tờ, chờ app lấy lại */
    const docsReady=ph.so===openSo&&ph.list.length>0&&!!ph.listAt&&Date.now()-ph.listAt<=AN_DOC_AGE;
    const by=docsReady?docKeysOf(ph.list,openSo):new Set();
    const docMiss=docsReady?REQ.filter(q=>!by.has(q.k)):[];
    const ai=an.all.filter(x=>!x.v),req=an.req.filter(x=>!x.v);
    const total=an.all.length+an.req.length+(docsReady?REQ.length:0);
    const have=an.all.filter(x=>x.v).length+an.req.filter(x=>x.v).length+(docsReady?REQ.length-docMiss.length:0);
    return {ai,req,docMiss,docsReady,total,have,miss:ai.length+req.length+docMiss.length};
  }
  function bsHero(el){
    const slot=el.querySelector('[data-bs-hero]');if(!slot)return;
    slot.hidden=false;
    if(!an.ready){slot.innerHTML='<div class="tp-hq is-sk" aria-hidden="true"><i class="tp-hq-r tp-sk"></i><div><u class="tp-sk"></u><u class="tp-sk"></u></div></div>';return;}
    const d=bsData();
    if(!d.miss){slot.hidden=true;slot.innerHTML='';return;}
    const pct=d.total?Math.round(d.have*100/d.total):0,C=2*Math.PI*22,off=(C*(1-pct/100)).toFixed(1);
    const ring='<span class="tp-hq-r" aria-hidden="true"><svg viewBox="0 0 52 52"><circle cx="26" cy="26" r="22"/><circle class="v" cx="26" cy="26" r="22" stroke-dasharray="'+C.toFixed(1)+'" stroke-dashoffset="'+off+'"/></svg><b>'+pct+'<small>%</small></b></span>';
    const txt='<span class="tp-hq-t"><strong>Còn thiếu '+d.miss+' thông tin</strong><em>'+d.have+'/'+d.total+' mục đã có'+(d.ai.length?' · AI điền được '+d.ai.length:'')+'</em></span>';
    slot.innerHTML='<button type="button" class="tp-hq" data-go-tab="bo_sung" aria-label="Mức độ đầy đủ hồ sơ '+pct+'%. Xem thông tin còn thiếu">'+ring+txt+'<i class="tp-hq-go" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></i></button>';
  }
  function bsPaint(){
    const el=dEl();if(!el)return;
    bsHero(el);
    const box=el.querySelector('[data-bs]');if(!box)return;
    const cnt=el.querySelector('[data-cnt="bo_sung"]');
    if(!an.ready){box.innerHTML='<div class="dr-skel"><i></i></div>';return;}
    const d=bsData();
    if(cnt){cnt.textContent=d.miss;cnt.hidden=!d.miss;}
    const badge=el.querySelector('[data-head-count]'),toggle=el.querySelector('[data-head-toggle]');if(badge){badge.textContent=d.miss;badge.hidden=!d.miss;}if(toggle)toggle.setAttribute('aria-label','Công cụ hồ sơ'+(d.miss?' · '+d.miss+' mục còn thiếu':''));
    const head=el.querySelector('[data-bs-head]');if(head){const text='Bổ sung thông tin hồ sơ'+(d.miss?' · '+d.miss+' mục còn thiếu':'');head.setAttribute('aria-label',text);head.setAttribute('title',text);}
    const row=(l,tag,ai)=>'<li><i class="tp-bs-dot"></i><span>'+esc(l)+'</span>'+(ai?'<small class="tp-bs-ai">'+BS_ICON.spark+'AI đọc được</small>':'')+'<em>'+tag+'</em></li>';
    const grp=(t,arr,ai,tag)=>arr.length?'<div class="tp-bs-g"><h5>'+t+'</h5><ul>'+arr.map(x=>row(x.l,tag,ai)).join('')+'</ul></div>':'';
    const aiG=['Giấy phép lái xe','Đăng kiểm'].map(g=>grp(g,d.ai.filter(x=>x.g===g),true,'Thiếu')).join('');
    const body=d.miss?aiG+grp('Thông tin bắt buộc của vụ tai nạn',d.req,false,'Cần nhập')+grp('Giấy tờ bắt buộc trên TPAX',d.docMiss.map(q=>({l:q.l})),false,'Chưa có ảnh')
      :'<div class="tp-bs-done"><span>'+BS_ICON.ok+'</span><b>Hồ sơ đã đủ thông tin</b><small>Không còn mục nào cần bổ sung.</small></div>';
    const note=!d.docsReady?'<p class="tp-bs-n">Giấy tờ trên TPAX chưa tải xong nên chưa kiểm tra được danh sách giấy tờ bắt buộc.</p>':'';
    box.innerHTML='<div class="tp-bs">'
      +anBar()+'<section class="rb-sec rm-dv-sec tp-bs-sec"><h4><span>Thông tin còn thiếu</span>'+(d.miss?'<em class="tp-bs-c">'+d.miss+'</em>':'')+'</h4>'+body+note+'</section></div>';
    anThumbs();
  }
  function anBar(){
    return anBar0();
  }
  async function anModels(){
    try{an.models=await window.TascoAsk.docModels();}catch(e){an.models={err:String(e?.message||'Chưa tải được danh sách mô hình.'),entries:[],selected:''};}
    anPaint();
  }
  /* b368: lấy lại danh sách mô hình (nạp lại cấu hình AI đã lưu + hỏi lại CLIProxyAPI trên máy trung gian danh sách mô hình Antigravity).
     Giữ danh sách cũ nếu lấy lại lỗi, chỉ báo lý do. */
  async function anModelsRefresh(){
    const fn=window.TascoAsk?.refreshDocModels;
    if(!fn){await anModels();return {warn:''};}
    try{const r=await fn();an.models={entries:r.entries||[],selected:r.selected||'',at:r.refreshed||Date.now(),agy:r.agy};anPaint();return {warn:r.warn||'',agy:r.agy};}
    catch(e){return {warn:String(e?.message||'Chưa lấy lại được danh sách mô hình.'),fail:true};}
  }
  /* b368: khung "Cài đặt AI & máy trung gian" làm lại cùng nhịp các khung gần đây: thẻ mô hình gọn (bấm để mở danh sách, có nút Lấy lại),
     máy trung gian là thẻ xanh đậm, các máy khác thu gọn trong một dòng; đổi tên máy ngay tại chỗ, không dùng hộp thoại của trình duyệt. */
  const AI_IC={chip:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9.5 2.5v3M14.5 2.5v3M9.5 18.5v3M14.5 18.5v3M2.5 9.5h3M2.5 14.5h3M18.5 9.5h3M18.5 14.5h3"/><path d="M10 10h4v4h-4z"/></svg>',
    pc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="12" rx="2.5"/><path d="M8.5 20h7M12 16.5V20"/></svg>'};
  const aiAgo=t=>{const m=Math.max(0,Math.round((Date.now()-new Date(t))/60000));return m<1?'vừa xong':m<60?m+' phút trước':m<1440?Math.round(m/60)+' giờ trước':Math.round(m/1440)+' ngày trước';};
  const aiProv=e=>String(e.provider||'Khác').replace(/\s*\(Tailscale\)/i,'');
  /* b371: mức AI còn lại. Số liệu do máy trung gian lấy bằng lệnh agy /usage (server/case-web-push/windows/ai-usage.cjs) */
  const AI_Q_ERR={NOAGY:'Máy trung gian chưa có lệnh agy.',OLD:'agy trên máy trung gian đã cũ, cần bản 1.1.11 trở lên.',LOGIN:'agy trên máy trung gian chưa đăng nhập.',FAIL:'Máy trung gian chưa lấy được hạn mức.',
    OFF:'Máy trung gian đang tắt nên chưa lấy được số mới.',OLDSENDER:'Bộ gửi trên máy trung gian chưa nhận yêu cầu (chưa cài phần hạn mức).',AUTH:'Chưa đăng nhập AI nghiệp vụ.'};
  const AI_Q_X={NOCODEX:'Máy trung gian chưa có Codex.',LOGIN:'Codex trên máy trung gian chưa đăng nhập.',FAIL:'Chưa lấy được hạn mức Codex.'};
  function aiReset(sec,now=Date.now()){
    if(!sec)return '';
    const d=new Date(sec*1000),hm=String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
    return d.toDateString()===new Date(now).toDateString()?'lúc '+hm:['Chủ nhật','thứ Hai','thứ Ba','thứ Tư','thứ Năm','thứ Sáu','thứ Bảy'][d.getDay()]+', '+hm;
  }
  function aiQuotaHtml(q){
    if(!q)return '';
    const row=(label,x)=>{
      if(!Array.isArray(x))return '';
      const p=Math.max(0,Math.min(100,Number(x[0])||0)),k=p<=10?' is-low':p<=30?' is-mid':'',when=aiReset(x[1]);
      return '<div class="tp-q-row'+k+'"><span>'+label+'</span><i><u style="width:'+p+'%"></u></i><em>'+p+'%</em>'+(when?'<small>'+(p<=10?'Sắp hết · làm mới ':'Làm mới ')+esc(when)+'</small>':'')+'</div>';
    };
    const grp=(name,list)=>Array.isArray(list)?'<div class="tp-q-grp"><strong>'+name+'</strong>'+row('5 giờ',list[0])+row('Tuần',list[1])+'</div>':'';
    const d=q.data,sk=q.busy?'<div class="tp-q-sk"></div><div class="tp-q-sk"></div>':'';
    const msg=t=>t?'<p class="tp-q-msg">'+esc(t)+'</p>':'';
    const card=(ic,name,sub,body)=>'<div class="tp-ai-card tp-q-card"><div class="tp-q-hd"><span class="tp-ai-ic">'+ic+'</span><span><b>'+name+'</b><small>'+esc(sub)+'</small></span></div>'+body+'</div>';
    const when=q.busy?'Đang hỏi máy trung gian…':d?'Máy trung gian · '+aiAgo(q.at):'Máy trung gian';
    const agy=d?grp('Gemini',d.g)+grp('Claude &amp; GPT-OSS',d.c):'';
    const agyCard=card(AI_IC.chip,'Antigravity',when,(agy||(d?.ae?'':sk))+msg(q.err?AI_Q_ERR[q.err]||AI_Q_ERR.FAIL:d?.ae?AI_Q_ERR[d.ae]||AI_Q_ERR.FAIL:''));
    const span=m=>m&&m<=360?'5 giờ':m>20000?'Tháng':'Tuần';
    const cx=Array.isArray(d?.x)?'<div class="tp-q-grp">'+d.x.map(w=>row(span(w[2]),w)).join('')+'</div>':'';
    const cxCard=cx||d?.xe?card(AI_IC.chip,'Codex · GPT','Tài khoản ChatGPT, dùng cho OCR trên extension',cx+msg(d?.xe?AI_Q_X[d.xe]||AI_Q_X.FAIL:'')):'';
    return '<section class="tp-ai-sec"><header class="tp-ai-sh"><span><b>Mức còn lại</b><small>Hạn mức của từng AI đang dùng</small></span>'
      +'<button type="button" class="tp-ai-rf'+(q.busy?' is-busy':'')+'" data-q-rf'+(q.busy?' disabled':'')+' aria-label="Lấy lại hạn mức AI">'+I.reo+'<span>'+(q.busy?'Đang lấy…':'Lấy lại')+'</span></button></header>'
      +agyCard+cxCard+'</section>';
  }
  const Q_KEY='tasco.ai.usage';
  /* Giao một lượt "tasco-usage" rồi chờ máy trung gian ghi kết quả; xong thì xoá lượt */
  async function aiQuotaFetch(alive){
    let ctx;try{ctx=await fbCtx();}catch(_){throw 'AUTH';}
    const cfg=await fbReq(ctx,'/config').catch(()=>null),hb=Number(cfg?.heartbeat)||0;
    if(!hb||Math.abs(Date.now()-hb)>5*60000)throw 'OFF';
    const id=String(Date.now()).padStart(13,'0')+'_'+hex(8);
    await fbReq(ctx,'/tpaxAi/'+id,{method:'PUT',body:JSON.stringify({so:'usage',at:{'.sv':'timestamp'},model:'tasco-usage',files:{0:{id:'usage00000',name:'usage'}},prompts:{dk:'usage'}})});
    try{
      const t0=Date.now();let seen=false;
      while(alive()&&Date.now()-t0<(seen?70000:20000)){
        await new Promise(r=>setTimeout(r,1500));
        const s=await fbReq(ctx,'/tpaxAi/'+id+'/state').catch(()=>null);if(!s)continue;
        seen=true;
        if(s.st==='error')throw String(s.msg||'FAIL');
        if(s.st==='done'){const data=JSON.parse(s.msg);if(data?.v!==1)throw 'FAIL';return data;}
      }
      throw seen?'FAIL':'OLDSENDER';
    }finally{fbReq(ctx,'/tpaxAi/'+id,{method:'DELETE'}).catch(()=>{});}
  }
  function anSettingsHtml(st){
    const m=an.models,rl=st.rl;
    /* --- mô hình --- */
    let cur='<b class="tp-ai-sk"></b>',list='',foot='';
    if(m&&!m.loading&&!m.err){
      const sel=m.selected||'',pick=m.entries.find(e=>e.id===sel);
      cur=sel&&pick?'<b>'+esc(pick.model)+'</b><small>'+esc(pick.provider||'')+'</small>':sel?'<b>Mô hình đã chọn không còn</b><small>Đang dùng Tự động</small>':'<b>Tự động</b><small>Theo mô hình đang chọn trong AI nghiệp vụ</small>';
      const row=(id,t,sub)=>{const on=id===sel;return '<button type="button" class="tp-ai-mi" data-mp="'+esc(id)+'" aria-pressed="'+on+'"><span><b>'+esc(t)+'</b>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</span><i aria-hidden="true">'+I.check+'</i></button>';};
      const groups=new Map();m.entries.forEach(e=>{const k=aiProv(e);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e);});
      list='<div class="tp-ai-ml"'+(st.mdOpen?'':' hidden')+'>'+row('','Tự động','Theo mô hình đang chọn trong AI nghiệp vụ')
        +[...groups].map(([g,arr])=>'<h6>'+esc(g)+'<em>'+arr.length+'</em></h6>'+arr.map(e=>row(e.id,e.model,'')).join('')).join('')+'</div>';
      foot=m.entries.length+' mô hình đọc được ảnh'+(m.at?' · lấy lại '+aiAgo(m.at):'');
    }else if(m&&m.err){cur='<b>Chưa tải được</b><small>'+esc(m.err)+'</small>';}
    const rf=st.rf.busy;
    const msg=st.rf.msg?'<p class="tp-ai-msg'+(st.rf.bad?' is-bad':'')+'">'+esc(st.rf.msg)+'</p>':'';
    const mdSec='<section class="tp-ai-sec"><header class="tp-ai-sh"><span><b>Mô hình đọc ảnh</b><small>Dùng chung với OCR ở Thông báo tai nạn</small></span>'
      +'<button type="button" class="tp-ai-rf'+(rf?' is-busy':'')+'" data-md-rf'+(rf?' disabled':'')+' aria-label="Lấy lại danh sách mô hình AI">'+I.reo+'<span>'+(rf?'Đang lấy…':'Lấy lại')+'</span></button></header>'
      +'<div class="tp-ai-card"><button type="button" class="tp-ai-cur" data-md-tg aria-expanded="'+!!st.mdOpen+'"'+(m&&!m.loading&&!m.err?'':' disabled')+'><span class="tp-ai-ic">'+AI_IC.chip+'</span><span class="tp-ai-ct">'+cur+'</span><em>'+(st.mdOpen?'Thu gọn':'Đổi')+'</em><i class="tp-ai-cv" aria-hidden="true">'+I.down+'</i></button>'
      +list+(foot?'<p class="tp-ai-ft">'+esc(foot)+'</p>':'')+'</div>'+msg+(st.err?'<p class="tp-ai-msg is-bad">'+esc(st.err)+'</p>':'')+'</section>';
    /* --- máy trung gian --- */
    const fresh=x=>Date.now()-new Date(x.last_seen)<10*60000;
    const nameEd=x=>'<form class="tp-rl-ed" data-rl-form="'+esc(x.id)+'"><input type="text" maxlength="60" enterkeyhint="done" value="'+esc(x.name||'')+'" placeholder="Ví dụ: Máy bàn văn phòng" aria-label="Tên máy"><button type="submit" aria-label="Lưu tên">'+I.check+'</button><button type="button" data-rl-cancel aria-label="Huỷ">'+I.x+'</button></form>';
    let rlBody='';
    if(rl.loading)rlBody='<div class="tp-rl-hero is-sk"><i></i><i></i></div>';
    else if(rl.err)rlBody='<p class="tp-ai-msg is-bad">'+esc(rl.err)+'</p>';
    else if(!rl.devs.length)rlBody='<div class="tp-rl-hero is-none"><small>Máy trung gian</small><b>Chưa máy nào báo lên</b><p>Cập nhật extension bản 1.35.81 trở lên, mở tab claim.tpax.vn rồi quay lại đây.</p></div>';
    else{
      const rel=rl.devs.find(x=>x.id===rl.relay),others=rl.devs.filter(x=>x!==rel);
      if(rel){const on=fresh(rel);
        rlBody='<div class="tp-rl-hero"><div class="tp-rl-top"><small>Đang nhận lệnh</small><span class="tp-rl-st'+(on?' is-on':'')+'"><i></i>'+(on?'Hoạt động':'Không hoạt động · '+esc(aiAgo(rel.last_seen)))+'</span></div>'
          +(st.ed===rel.id?nameEd(rel):'<div class="tp-rl-nm"><span class="tp-rl-pc">'+AI_IC.pc+'</span><b>'+esc(rel.name||rel.id)+'</b><button type="button" class="tp-rl-pen" data-rl-name="'+esc(rel.id)+'" aria-label="Đổi tên máy">'+I.edit+'</button></div>')
          +'<div class="tp-rl-chips">'+[rel.info,rel.version?'Extension '+rel.version:'',rel.tpax_open?'TPAX đang mở':'Chưa mở TPAX'].filter(Boolean).map((c,i,a)=>'<span'+(i===a.length-1&&!rel.tpax_open?' class="is-warn"':'')+'>'+esc(c)+'</span>').join('')+'</div>'
          +(!on?'<p class="tp-rl-w">Lệnh ghi lên TPAX sẽ chờ đến khi máy này mở lại.</p>':'')+(st.sp&&root.TascoTpaxSpeed?root.TascoTpaxSpeed.view(st.sp):'')+'</div>';
      }else rlBody='<div class="tp-rl-hero is-none"><small>Máy trung gian</small><b>'+(rl.relay?'Máy đã chọn chưa báo lên':'Chưa chỉ định')+'</b><p>'+(rl.relay?'Máy đã chọn chưa báo lên lần nào. Chọn lại một máy bên dưới.':'Máy nào mở TPAX cũng nhận lệnh. Chọn một máy bên dưới để chỉ máy đó nhận.')+'</p></div>';
      if(others.length){
        const open=st.rlOpen||!rel;
        rlBody+='<div class="tp-ai-card tp-rl-card">'+(rel?'<button type="button" class="tp-rl-more" data-rl-tg aria-expanded="'+open+'"><span>Máy khác</span><em>'+others.length+'</em><i class="tp-ai-cv" aria-hidden="true">'+I.down+'</i></button>':'')
          +'<div class="tp-rl-ls"'+(open?'':' hidden')+'>'+others.map(x=>{const on=fresh(x);
            return '<div class="tp-rl-d">'+(st.ed===x.id?nameEd(x):'<i class="tp-rl-dot'+(on?' is-on':'')+'" aria-hidden="true"></i><div class="tp-rl-m"><b>'+esc(x.name||x.id)+'</b><small>'+esc([on?'Đang hoạt động':aiAgo(x.last_seen),x.version?'ext '+x.version:'',x.tpax_open?'TPAX mở':''].filter(Boolean).join(' · '))+'</small></div>'
              +'<button type="button" class="tp-rl-pen" data-rl-name="'+esc(x.id)+'" aria-label="Đổi tên '+esc(x.name||x.id)+'">'+I.edit+'</button><button type="button" class="tp-rl-pick" data-rl-set="'+esc(x.id)+'">Chọn</button>')+'</div>';}).join('')
          +(rl.relay?'<button type="button" class="tp-rl-clear" data-rl-set="">Bỏ chỉ định · máy nào mở TPAX cũng nhận lệnh</button>':'')+'</div></div>';
      }
    }
    const rlSec='<section class="tp-ai-sec"><header class="tp-ai-sh"><span><b>Máy trung gian</b><small>Chỉ máy này nhận lệnh ghi lên TPAX (sửa tai nạn, đẩy giấy tờ, sửa hạng mục)</small></span></header>'+rlBody+'</section>';
    return '<div class="dr-sheet"><div class="dr-sheet-h"><h4>Cài đặt AI &amp; máy trung gian<small>Áp dụng trên thiết bị này</small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb tp-ai-sb">'+mdSec+aiQuotaHtml(st.q)+rlSec+'</div></div>';
  }
  async function anSettings(){
    if(document.querySelector('.tp-an-sheet'))return;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-an-sheet tp-ai-sheet';document.body.appendChild(bg);
    const st={err:'',mdOpen:false,rlOpen:false,ed:'',rf:{busy:false,msg:'',bad:false},rl:{loading:true,devs:[],relay:'',err:''},q:{busy:false,data:null,at:0,err:''},sp:root.TascoTpaxSpeed?.fresh()};
    try{const c=JSON.parse(localStorage.getItem(Q_KEY));if(c?.data?.v===1){st.q.data=c.data;st.q.at=c.at;}}catch(_){}
    const rlLoad=async()=>{
      try{
        const [d,r]=await Promise.all([client.from('tpax_devices').select('id,name,info,version,tpax_open,last_seen').order('last_seen',{ascending:false}).limit(20),client.from('tpax_relay').select('device_id').eq('k','relay').maybeSingle()]);
        if(d.error)throw d.error;st.rl={loading:false,devs:d.data||[],relay:r.data?.device_id||'',err:''};
      }catch(e){st.rl={loading:false,devs:[],relay:'',err:String(e?.message||e)};}
    };
    const paint=()=>{
      const sb=bg.querySelector('.tp-ai-sb'),y=sb?sb.scrollTop:0;
      bg.innerHTML=anSettingsHtml(st);
      const nb=bg.querySelector('.tp-ai-sb');if(nb)nb.scrollTop=y;
      const inp=bg.querySelector('.tp-rl-ed input');if(inp&&document.activeElement!==inp){inp.focus();inp.select();}
    };
    const saveName=async(id,raw)=>{
      const nm=String(raw||'').trim().slice(0,60),d=st.rl.devs.find(x=>x.id===id);
      st.ed='';if(!nm||nm===(d?.name||'')){paint();return;}
      try{const r=await client.from('tpax_devices').update({name:nm}).eq('id',id);if(r.error)throw r.error;if(d)d.name=nm;st.err='';}catch(x){st.err=String(x?.message||x);}
      paint();
    };
    bg.addEventListener('submit',e=>{const f=e.target.closest('[data-rl-form]');if(!f)return;e.preventDefault();saveName(f.dataset.rlForm,f.querySelector('input')?.value);});
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'&&st.ed){e.preventDefault();st.ed='';paint();}});
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return bg.remove();
      if(e.target.closest('[data-rl-cancel]')){st.ed='';return paint();}
      if(e.target.closest('[data-md-tg]')){st.mdOpen=!st.mdOpen;return paint();}
      if(e.target.closest('[data-rl-tg]')){st.rlOpen=!st.rlOpen;return paint();}
      if(e.target.closest('[data-sp-run]'))return void root.TascoTpaxSpeed.run(client,st.sp,()=>{if(bg.isConnected)root.TascoTpaxSpeed.patch(bg.querySelector('[data-sp]'),st.sp);});
      if(e.target.closest('[data-q-rf]'))return qLoad();
      if(e.target.closest('[data-md-rf]')){
        if(st.rf.busy)return;st.rf={busy:true,msg:'',bad:false};paint();
        const r=await anModelsRefresh();if(!bg.isConnected)return;
        st.rf={busy:false,bad:!!(r.warn),msg:r.fail?r.warn:r.warn?'Đã nạp lại danh sách, riêng Antigravity chưa lấy được: '+r.warn:(r.agy?'Đã lấy lại '+r.agy+' mô hình Antigravity từ máy trung gian.':'Đã nạp lại danh sách mô hình.')};
        st.mdOpen=true;return paint();
      }
      const rs=e.target.closest('[data-rl-set]');
      if(rs){const id=rs.dataset.rlSet;rs.disabled=true;
        try{const r=await client.from('tpax_relay').upsert({k:'relay',device_id:id||null,updated_at:new Date().toISOString()},{onConflict:'k'});if(r.error)throw r.error;st.rl.relay=id;st.err='';st.rlOpen=false;}
        catch(x){st.err=/row-level|42501|permission/i.test(x?.message||'')?'Chỉ tài khoản quản trị mới được chọn máy trung gian.':String(x?.message||x);}
        return paint();}
      const rn=e.target.closest('[data-rl-name]');
      if(rn){st.ed=rn.dataset.rlName;return paint();}
      const b=e.target.closest('[data-mp]');if(!b)return;
      try{st.err='';await window.TascoAsk.setDocModel(b.dataset.mp);if(an.models)an.models.selected=b.dataset.mp;st.mdOpen=false;}catch(x){st.err=String(x?.message||x);}
      paint();
    });
    const qLoad=async()=>{
      if(st.q.busy)return;st.q.busy=true;st.q.err='';paint();
      try{
        const data=await aiQuotaFetch(()=>bg.isConnected);
        st.q.data=data;st.q.at=Date.now();
        try{localStorage.setItem(Q_KEY,JSON.stringify({data,at:st.q.at}));}catch(_){}
      }catch(e){st.q.err=typeof e==='string'?e:'FAIL';}
      st.q.busy=false;if(bg.isConnected&&!st.ed)paint();
    };
    swipeClose(bg,()=>{bg.remove();});
    qLoad();
    paint();rlLoad().then(()=>{if(bg.isConnected)paint();});if(st.sp)root.TascoTpaxSpeed.last(client,st.sp).then(()=>{if(bg.isConnected&&!st.ed)root.TascoTpaxSpeed.patch(bg.querySelector('[data-sp]'),st.sp);});if(!an.models){await anModels();if(bg.isConnected)paint();}
  }
  /* Thông tin AI đọc được mà TPAX đã có: không có ô chọn, chỉ báo khớp hay khác TPAX */
  function anKnownHtml(keys){
    const kw=an.res?.known||{};if(!keys.length)return '';
    return '<ul class="tp-an-fs tp-an-kn">'+keys.map(k=>{const x=kw[k];return '<li class="'+(x.same?'is-same':'is-diff')+'"><div class="tp-an-kr"><span class="tp-an-k">'+esc(AN_LBL[k]||k)+'</span><b class="tp-an-v">'+esc(x.value)+'</b></div><em>'+(x.same?'Đã có trên TPAX, khớp ảnh':'TPAX đang ghi '+esc(x.tpax||'—')+', khác ảnh. Nếu ảnh đúng thì sửa ở tab Tai nạn')+'</em></li>';}).join('')+'</ul>';
  }
  function anCards(){
    const res=an.res||{},f=res.fields||{},docs=res.docs||{},kw=res.known||{},gk=k=>/^gplx_/.test(k)?'gplx':'dk';
    const keys=new Set([...Object.keys(docs),...Object.keys(f).map(gk),...Object.keys(kw).map(gk)]),out=[];
    for(const q of REQ){
      if(!keys.has(q.k))continue;
      const fields=Object.keys(f).filter(k=>gk(k)===q.k),known=Object.keys(kw).filter(k=>gk(k)===q.k).sort((a,b)=>Object.keys(AN_LBL).indexOf(a)-Object.keys(AN_LBL).indexOf(b));
      let files=docs[q.k]||[];
      if(!files.length)files=[...new Map([...fields.map(k=>f[k]),...known.map(k=>kw[k])].map(x=>[x.file_id,{f:{drive_file_id:x.file_id},name:x.name||'ảnh giấy tờ'}])).values()].filter(x=>x.f.drive_file_id);
      if(!files.length)continue;
      out.push({k:q.k,files,fields,known,push:!!docs[q.k]});
    }
    return out;
  }
  function anThumbs(){
    dEl()?.querySelectorAll('img[data-an-img]:not([src])').forEach(im=>{thumbUrl(im.dataset.anImg).then(u=>{im.src=u;}).catch(()=>{im.closest('.tp-an-im')?.classList.add('is-err');});});
  }
  /* Nút đọc lại: ảnh đã đọc được lấy lại từ bộ nhớ đệm ngay, nên chỉ những ảnh lỗi thật sự gọi AI lại */
  const anRunBtn=()=>an.failN?'<button type="button" class="dt-btn" data-an-run'+(an.busy?' disabled':'')+'>Đọc lại '+an.failN+' ảnh lỗi</button>'
    :'<button type="button" class="dt-btn" data-an-run="fresh"'+(an.busy?' disabled':'')+'>Đọc lại</button>';
  /* b385: tên tệp ảnh Drive có khi rất dài và không có khoảng trắng (dãy số nối bằng dấu _). Cắt ở giữa: phần đầu co lại có dấu …,
     12 ký tự cuối (gồm đuôi tệp) luôn hiện, nên dài đến đâu vẫn nằm gọn một dòng mà vẫn nhận ra tệp. Tên đủ nằm trong title. */
  function anMidName(name){
    const s=String(name||''),cut=s.length>18?s.length-12:0;
    return '<span class="n" title="'+esc(s)+'"><span class="n-a">'+esc(cut?s.slice(0,cut):s)+'</span>'+(cut?'<span class="n-b">'+esc(s.slice(cut))+'</span>':'')+'</span>';
  }
  function anBar0(){
    const miss=an.miss.filter(k=>AN_LBL[k]);
    const st=an.so===openSo?an.st:'idle';
    const dMiss=bsData().docMiss.length,note=an.so===openSo&&an.note?'<p class="tp-an-ok">'+esc(an.note)+'</p>':'';
    if(an.seenFor!==openSo&&!an.seenLoading&&openSo){an.seenLoading=true;const so0=openSo;anSeenLoad(so0).finally(()=>{an.seenLoading=false;if(openSo===so0)anPaint();});}
    const seenN=anSeenN(),seenH=seenN?'<p class="tp-an-seen">Đã xử lý '+seenN+' ảnh trước đó, lần quét sau sẽ bỏ qua. <button type="button" data-an-reset>Quét lại toàn bộ</button></p>':'';
    if(!miss.length&&!dMiss&&st!=='done'&&!note)return '<div data-an hidden></div>';
    const head='<div class="tp-an" data-an><div class="tp-an-h"><span class="tp-an-ic" aria-hidden="true">'+BS_ICON.spark+'</span><div><b>Bổ sung từ ảnh trên Drive</b>';
    if(st==='running'){
      const IC={wait:'○',load:'⇣',read:'◔',ok:'✓',skip:'–',err:'✕'},now=Date.now();
      const rowsH=an.items.map(it=>'<li class="is-'+it.st+'"><b aria-hidden="true">'+IC[it.st]+'</b>'+anMidName(it.name)+'<em>'+esc(it.txt)+((it.st==='read'||it.st==='load')&&it.t0?' · '+Math.round((now-it.t0)/1000)+'s':'')+'</em></li>').join('');
      return head+'<p>'+esc(an.msg||'AI đang đọc ảnh giấy tờ…')+'</p></div></div>'+(!an.bg&&bgOff?'<p class="tp-an-w">⚠ '+esc(bgOff)+'</p>':'')+(rowsH?'<ul class="tp-an-p">'+rowsH+'</ul>':'')+'<div class="tp-an-bar"><i></i></div></div>';
    }
    if(st==='done'&&an.res){
      const f=an.res.fields||{},ks=Object.keys(f),dk=an.res.docs||{},dks=Object.keys(dk),kn=Object.keys(an.res.known||{});
      const warn=(an.res.warnings||[]).map(w=>'<p class="tp-an-w">⚠ '+esc(w)+'</p>').join('');
      if(!ks.length&&!dks.length&&!kn.length)return head+'<p>'+esc(an.msg||'Không đọc rõ được thông tin cần bổ sung.')+'</p></div></div>'+warn+(anSeenN()?'<p class="tp-an-seen">Đã xử lý '+anSeenN()+' ảnh trước đó. <button type="button" data-an-reset>Quét lại toàn bộ</button></p>':'')+'<div class="tp-an-x">'+anRunBtn()+'</div></div>';
      const cs=anCards(),totalSel=ks.length+dks.length,nowSel=ks.filter(k=>an.pick[k]).length+dks.filter(k=>an.dpick[k]).length;
      const cards=cs.map(c=>{
        const q=REQ.find(x=>x.k===c.k),pu=an.push[c.k],okc=c.fields.filter(k=>an.pick[k]).length;
        const tiles=c.files.slice(0,4).map((x,i)=>'<div class="tp-an-im'+(i?' is-s':'')+'"><button type="button" data-an-open="'+esc(x.f.drive_file_id)+'" aria-label="Xem ảnh '+esc(x.name)+'"><img alt="" data-an-img="'+esc(x.f.drive_file_id)+'"'+(thumbs.has(x.f.drive_file_id)?' src="'+thumbs.get(x.f.drive_file_id)+'"':'')+'></button>'
          +(x.side==='back'?'<span class="tp-an-sd'+(x.guess?' is-g':'')+'">'+(x.guess?'Mặt sau?':'Mặt sau')+'</span>':'')
          +(c.push&&!an.busy&&!pu&&c.files.length>0?'<button type="button" class="tp-an-x1" data-an-drop="'+c.k+'|'+esc(x.f.drive_file_id)+'" aria-label="Bỏ ảnh này">×</button>':'')+'</div>');
        const imgs=tiles[0]+(tiles.length>1?'<div class="tp-an-sub">'+tiles.slice(1).join('')+(c.files.length>4?'<span class="tp-an-more">+'+(c.files.length-4)+'</span>':'')+'</div>':'');
        const IC={wait:'Chờ đến lượt',run:'Đang tải lên TPAX…',ok:'Đã tải lên TPAX',err:'Lỗi',have:'Đã có trên TPAX, bỏ qua'};
        const act=c.push?(pu?'<span class="tp-an-st is-'+pu.st+'">'+esc(pu.st==='err'?pu.txt:IC[pu.st])+'</span>':'<label class="tp-an-sw"><input type="checkbox" data-an-dpick="'+c.k+'"'+(an.dpick[c.k]?' checked':'')+(an.busy?' disabled':'')+'><i></i><span>Đẩy ảnh lên TPAX</span></label>'):'<span class="tp-an-st is-have">Ảnh đã có trên TPAX</span>';
        const gs=c.files.filter(x=>x.guess).length,gn=gs?'<p class="tp-an-g">'+gs+' ảnh được ghép theo thứ tự ảnh (AI không nhận dạng được). Bấm × để bỏ ảnh không đúng.</p>':'';
        const fl=c.fields.length?'<ul class="tp-an-fs">'+c.fields.map(k=>{const x=f[k],lo=!!x.lo;
          return '<li class="'+(lo?'is-lo':'')+'"><label><input type="checkbox" class="tp-ck" data-an-pick="'+k+'"'+(an.pick[k]?' checked':'')+(an.busy?' disabled':'')+'><span class="tp-an-k">'+esc(AN_LBL[k]||k)+'</span><b class="tp-an-v">'+esc(x.value)+'</b></label>'+(lo?'<em>Không thấy biển số để đối chiếu, hãy xem lại ảnh</em>':'')+'</li>';}).join('')+'</ul>':'';
        return '<article class="tp-an-c"><header><div class="tp-an-ims">'+imgs+'</div><div class="tp-an-ct"><b>'+esc(q?.l||c.k)+'</b><small>'+c.files.length+' ảnh'+(c.fields.length?' · cần điền '+c.fields.length+' thông tin':'')+(c.known.length?' · '+c.known.length+' thông tin đã có trên TPAX':'')+'</small>'+act+'</div></header>'+gn+fl+anKnownHtml(c.known)+'</article>';}).join('');
      const bar='<div class="tp-an-sel"><span><b>'+nowSel+'</b>/'+totalSel+' mục đã chọn</span><button type="button" data-an-all class="'+(nowSel===totalSel?'is-clear':'is-pick')+'"'+(an.busy?' disabled':'')+'>'+(nowSel===totalSel?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>Bỏ chọn tất cả':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>Chọn tất cả')+'</button></div>';
      const fl='',dl=bar+'<div class="tp-an-cs">'+cards+'</div>';
      const n=ks.filter(k=>an.pick[k]).length+dks.filter(k=>an.dpick[k]).length;
      return head+'<p>'+esc(an.msg||'')+' Hãy đối chiếu rồi bấm duyệt.</p></div></div>'+warn+fl+dl
        +'<div class="tp-an-x">'+anRunBtn()+'<button type="button" class="dt-btn is-main" data-an-apply'+(an.busy||!n?' disabled':'')+'>'+(an.busy?'Đang đẩy lên TPAX…':'Duyệt &amp; đẩy lên TPAX ('+n+')')+'</button></div></div>';
    }
    if(st==='error')return head+'<p class="tp-an-w">⚠ '+esc(an.msg||'Chưa đọc được ảnh.')+'</p></div></div><div class="tp-an-x"><button type="button" class="dt-btn" data-an-run>Thử lại</button></div></div>';
    const what=[miss.length?'điền '+miss.length+' thông tin còn thiếu':'',dMiss?'phân loại ảnh để đưa vào '+dMiss+' mục giấy tờ còn thiếu':''].filter(Boolean).join(' và ');
    const other=an.st==='running'&&an.so&&an.so!==openSo;
    if(other)return head+'<p>AI đang đọc hồ sơ '+esc(anPlateOf(an.so))+'. Khi xong app sẽ báo, rồi bạn đọc tiếp hồ sơ này.</p></div></div>'+note+seenH+'<button type="button" class="tp-an-cta" disabled><span>'+BS_ICON.spark+'</span>Đang đọc hồ sơ khác…</button></div>';
    return head+'<p>AI mở các ảnh GĐV đã đẩy lên Drive, '+what+' rồi đề xuất để bạn duyệt. Chưa có gì được ghi lên TPAX khi bạn chưa duyệt.'+(bgOff?'':' Máy trung gian sẵn sàng thì bạn có thể thoát app, đọc xong sẽ có thông báo.')+'</p></div></div>'+note+seenH+(bgOff?'<p class="tp-an-w">⚠ '+esc(bgOff)+'</p>':'')+'<button type="button" class="tp-an-cta" data-an-run><span>'+BS_ICON.spark+'</span>Đọc &amp; phân loại ảnh trên Drive</button></div>';
  }
  /* AI đọc ảnh chạy NGAY TRONG APP bằng bộ đọc giấy tờ sẵn có (TascoAsk.readDocument -> Antigravity/Gemini theo cài đặt AI của bạn). */
  const AN_MAP={gplxSo:'gplx_so',gplxHang:'gplx_hang',gplxTu:'gplx_hieu_luc',gplxDen:'gplx_het_han',dkSo:'dangkiem_so',dkTu:'dangkiem_hieu_luc',dkDen:'dangkiem_het_han'};
  const anHang=/^(A1|A2|A3|A4|A|B1|B2|B|C1|C|D1|D2|D|E|F|BE|C1E|CE|D1E|D2E|DE|FB2|FC|FD|FE)$/;
  const anPlate=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const anDate=v=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(String(v||'').trim());if(!m)return '';const d=new Date(+m[3],+m[2]-1,+m[1]);return d.getFullYear()===+m[3]&&d.getMonth()===+m[2]-1&&d.getDate()===+m[1]?m[0]:'';};
  const anKey=d=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d||'');return m?+(m[3]+m[2]+m[1]):0;};
  /* b387: "Số đăng kiểm" trên TPAX = số seri tem kiểm định (XB-0034815, VB-2646014, VA 4076673), không phải số chứng nhận
     (26KĐG/006549/4702D), số phiếu (08516/26) hay số quản lý (4702D - 16016). Giấy mẫu mới (cả xe điện) in đủ các số này nên AI hay lấy nhầm.
     Có số seri trong chuỗi (kể cả kèm nhãn "Số seri tem KĐ:") thì lấy đúng số đó, giữ dấu gạch như trên giấy; chuỗi có "/" hay chữ Đ là số khác thì bỏ. */
  function anSeri(raw){
    const v=String(raw||'').replace(/\s+/g,'').toUpperCase();if(!v)return '';
    const m=/(?<![\p{L}\p{N}])([A-Z]{2})(-?)(\d{6,8})(?!\d)/u.exec(v);if(m)return m[1]+m[2]+m[3];
    return /^[A-Z]{1,3}-?[A-Z0-9]{3,12}$/.test(v)?v:'';   // số seri kiểu khác vẫn bắt đầu bằng chữ; số quản lý 4702D-16016 bắt đầu bằng số thì bỏ
  }
  /* Chuẩn hoá một giá trị AI đọc được theo ô TPAX; không hợp lệ thì trả rỗng */
  function anNorm(key,raw){
    let v=String(raw||'').trim();if(!v)return '';
    if(key==='gplx_so'){v=v.toUpperCase().replace(/[^A-Z0-9]/g,'');return /^[A-Z0-9]{6,15}$/.test(v)?v:'';}
    if(key==='gplx_hang'){v=v.toUpperCase().replace(/\s+/g,'');return anHang.test(v)?v:'';}
    if(/gplx_(hieu_luc|het_han)|dangkiem_(hieu_luc|het_han)/.test(key))return anDate(v);
    if(key==='dangkiem_so')return anSeri(v);
    return v;
  }
  const anSame=(key,a,b)=>{const n=x=>/hieu_luc|het_han/.test(key)?anKey(anDate(String(x||'').trim().slice(0,10))):String(x||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return !!n(b)&&n(a)===n(b);};
  function anMerge(reads,plate){
    const fields={},warnings=[],known={};
    for(const {r,f} of reads){
      const x=r.fields||{},isDk=!!(x.dkSo||x.dkTu||x.dkDen),p=anPlate(x.bienSo);
      let verified=true;
      if(isDk){
        if(p&&plate&&p!==plate){warnings.push('Biển số trên giấy đăng kiểm ('+x.bienSo+') không khớp biển số hồ sơ, đã bỏ qua ảnh "'+f.name+'".');continue;}
        if(!p){verified=false;}
      }
      for(const [src,key] of Object.entries(AN_MAP)){
        const v=anNorm(key,x[src]);if(!v)continue;
        /* b102: thông tin TPAX đã có thì không đề xuất điền, nhưng vẫn giữ lại để hiện cho người dùng thấy AI đã đọc và đối chiếu với TPAX */
        if(!an.want.includes(key)){if(!known[key]){const cur=String((an.all||[]).find(a=>a.k===key)?.v||'');known[key]={value:v,tpax:cur,same:anSame(key,v,cur),name:f.name,file_id:f.drive_file_id};}continue;}
        if(fields[key])continue;
        fields[key]={value:v,name:f.name,file_id:f.drive_file_id,lo:key.startsWith('dangkiem')&&!verified};
      }
    }
    if(Object.values(fields).some(x=>x.lo))warnings.push('Có giấy đăng kiểm không thấy biển số để đối chiếu, hãy xem lại ảnh trước khi duyệt.');
    const f=fields,today=+(new Date().toISOString().slice(0,10).replace(/-/g,''));
    if(f.gplx_hieu_luc&&anKey(f.gplx_hieu_luc.value)>today)delete f.gplx_hieu_luc;
    if(f.gplx_het_han&&f.gplx_hieu_luc&&anKey(f.gplx_het_han.value)<=anKey(f.gplx_hieu_luc.value))delete f.gplx_het_han;
    if(f.dangkiem_het_han&&f.dangkiem_hieu_luc&&anKey(f.dangkiem_het_han.value)<=anKey(f.dangkiem_hieu_luc.value))delete f.dangkiem_het_han;
    return {fields:f,warnings,known};
  }
  const AN_TYPE={license:'GPLX',inspection:'Đăng kiểm',registration:'Đăng ký xe',insurance:'GCN bảo hiểm',other:'Ảnh khác'};
  const anHave=(reads,want)=>{const m=anMerge(reads,'');return want.every(k=>m.fields[k]);};
  /* Ảnh đã xử lý lưu trên Supabase (tpax_ai_seen): lần quét sau bỏ qua ảnh đã duyệt, dùng lại kết quả đã đọc cho ảnh chưa duyệt */
  async function anSeenLoad(so){
    try{const r=await client.from('tpax_ai_seen').select('drive_file_id,result,processed').eq('so_hs',so).limit(300);if(r.error)throw r.error;an.seen=new Map((r.data||[]).map(x=>[x.drive_file_id,x]));}
    catch(_){if(an.seenFor!==so)an.seen=new Map();}
    an.seenFor=so;
  }
  const anSeenN=()=>an.seenFor===openSo&&an.seen?[...an.seen.values()].filter(x=>x.processed).length:0;
  function anSeenSave(so,f,r){
    const row={so_hs:so,drive_file_id:f.drive_file_id,name:f.name||'',model:an.models?.selected||'',result:r,processed:false,updated_at:new Date().toISOString()};
    if(an.seenFor===so&&an.seen){const o=an.seen.get(f.drive_file_id);if(o)o.result=r;else an.seen.set(f.drive_file_id,{drive_file_id:f.drive_file_id,result:r,processed:false});}
    client.from('tpax_ai_seen').upsert(row,{onConflict:'so_hs,drive_file_id'}).then(()=>{},()=>{});
  }
  async function anSeenMark(so,ids){
    ids=[...new Set(ids.filter(Boolean))];if(!ids.length)return;
    if(an.seenFor===so&&an.seen)ids.forEach(id=>{const x=an.seen.get(id);if(x)x.processed=true;else an.seen.set(id,{drive_file_id:id,result:null,processed:true});});
    try{
      const rows=ids.map(id=>({so_hs:so,drive_file_id:id,processed:true,updated_at:new Date().toISOString()}));
      await client.from('tpax_ai_seen').upsert(rows,{onConflict:'so_hs,drive_file_id'});
    }catch(_){}
  }
  async function anSeenReset(so){
    if(!so)return;if(an.st==='running'||an.busy){tpToast('AI đang đọc hoặc đang đẩy hồ sơ, chờ xong rồi bấm lại.');return;}
    try{await client.from('tpax_ai_seen').delete().eq('so_hs',so);}catch(_){}
    an.seen=new Map();an.seenFor=so;anCache.clear();an.note='Đã xóa danh sách ảnh đã xử lý, lần quét tới sẽ đọc lại tất cả ảnh.';anPaint();
  }
  /* b101: opt.fresh = người dùng bấm "Đọc lại": AI đọc lại thật từng ảnh, không dùng kết quả cũ đã lưu.
     Không có fresh (nút đọc lần đầu, "Đọc lại N ảnh lỗi"): ảnh đã đọc được dùng lại kết quả cũ, chỉ ảnh chưa đọc/lỗi gọi AI. */
  async function anRun(opt={}){
    const so=opt.so||openSo,fresh=!!opt.fresh;if(!so)return;
    /* b98: một lượt đọc chạy nền cho tới khi xong, kể cả khi bạn rời hồ sơ; hồ sơ khác phải chờ lượt đang chạy xong */
    if(an.st==='running'){tpToast(an.so!==so?'AI đang đọc hồ sơ '+anPlateOf(an.so)+'. Khi xong app sẽ báo, rồi bạn đọc hồ sơ này.':'AI đang đọc hồ sơ này, chờ lượt hiện tại xong rồi bấm lại.');return;}
    const want=an.miss.filter(k=>AN_LBL[k]);let wantDocs=[],docErr='';
    an.so=so;an.st='running';an.bg='';an.res=null;an.sum=null;an.note='';an.msg=opt.job?'Đang xem kết quả máy trung gian…':'Đang lấy danh sách ảnh giấy tờ…';an.want=want;an.wantDocs=[];an.items=[];const my=++anSeq;anPaint0();
    /* b98: không còn phụ thuộc hồ sơ đang mở (trước đây đóng hồ sơ là lượt đọc dừng giữa chừng, không báo gì) */
    const alive=()=>an.so===so&&anSeq===my;
    const anPaint=()=>{if(openSo===so)anPaint0();};an.lastFiles=[];
    const fin=sum=>{anLocalSet(so,false);an.sum=Object.assign({so,plate:anPlateOf(so),total:0,read:0,fail:0,skip:0,fields:0,docs:0,err:''},sum);anFin(my);};
    anWake(true);
    clearInterval(anTick);anTick=setInterval(()=>{if(!alive()||an.st!=='running'){clearInterval(anTick);return;}anPaint();},1000);
    try{
      if(!window.TascoAsk?.readDocument||!window.TascoDrive)throw Error('Chưa dùng được AI đọc ảnh. Hãy tải lại trang.');
      const fr=await client.from('tpax_claim_files').select('drive_file_id,name,mime,size').eq('so_hs',so).eq('category','ho_so').like('mime','image/%').order('created_at',{ascending:true}).limit(24);
      if(fr.error)throw fr.error;
      await anSeenLoad(so);
      let seen=an.seen||new Map();
      const allF=(fr.data||[]).filter(f=>Number(f.size)<=15*1024*1024);
      const files=allF.filter(f=>!seen.get(f.drive_file_id)?.processed).slice(-12);an.lastFiles=files;const skipN=allF.length-allF.filter(f=>!seen.get(f.drive_file_id)?.processed).length;
      if(!alive())return;
      /* b103: giao ngay cho MÁY TRUNG GIAN những ảnh chưa có kết quả (thoát app vẫn đọc, xong có thông báo đẩy),
         rồi mới kiểm tra giấy tờ trên TPAX song song. Máy trung gian không sẵn sàng thì app tự đọc như trước. */
      const need=files.filter(f=>fresh||!seen.get(f.drive_file_id)?.result);
      let bgJob=opt.job||'',cacheOnly=false,bgSt=null;
      if(!bgJob&&need.length&&!opt.local){
        an.msg='Đang giao ảnh cho máy trung gian đọc…';anPaint();
        try{bgJob=await anBgStart(so,need,want)||'';}catch(e){if(AN_FATAL.test(anMsg(e)))throw e;bgJob='';}
        if(!alive())return;
      }
      if(bgJob){an.bg=bgJob;anWake(false);an.items=need.map(f=>({name:f.name||'ảnh giấy tờ',st:'wait',txt:'Chờ máy trung gian',t0:0}));an.msg='Đang chờ máy trung gian nhận lượt đọc '+need.length+' ảnh…';anPaint();}
      else an.msg='Đang kiểm tra giấy tờ đã có trên TPAX…';anPaint();
      /* b107: chờ máy trung gian NHẬN lượt song song với bước kiểm tra TPAX (bước này có khi tới vài phút),
         để máy trung gian không nhận thì ~20 giây sau app đã biết và tự đọc, không đứng mãi ở "Chờ máy trung gian" */
      let bgStop=false;const bgP=bgJob?anBgWait(so,bgJob,need,()=>alive()&&!bgStop,anPaint):null;
      /* b99: mục giấy tờ nào đã có trên TPAX phải lấy từ danh sách MỚI của TPAX. Ảnh TPAX trong app chỉ lưu tạm,
         hết hạn thì danh sách cũ chỉ còn vài ảnh (ảnh đã làm nét) nên trước đây app tưởng thiếu giấy tờ và đề xuất đẩy lại. */
      try{const have=await anTpaxHave(so,AN_DOC_AGE,t=>{if(alive()&&!an.bg){an.msg=t;anPaint();}});wantDocs=REQ.filter(q=>!have.has(q.k)).map(q=>q.k);}
      catch(e){docErr='Chưa kiểm tra được giấy tờ đã có trên TPAX ('+anMsg(e).slice(0,100)+'), nên lần này chưa đề xuất đẩy giấy tờ.';}
      if(!alive())return;
      an.wantDocs=wantDocs;if(openSo===so)phLoad(so);
      if(!want.length&&!wantDocs.length){bgStop=true;if(bgJob)anBgCancel(so,bgJob);an.st='done';an.bg='';an.res={fields:{},warnings:docErr?[docErr]:[]};an.msg=docErr?'Không có thông tin nào cần điền.':'Giấy tờ bắt buộc đã có đủ trên TPAX, thông tin Tai nạn cũng không thiếu, nên không cần đọc ảnh.';anPaint();return fin({});}
      if(allF.length&&!files.length){an.st='done';an.res={fields:{},warnings:[]};an.msg='Cả '+skipN+' ảnh giấy tờ trên Drive đều đã được xử lý trước đó nên bỏ qua. Nếu GĐV vừa đẩy thêm ảnh mới thì sẽ hiện ở lần quét sau; muốn đọc lại thì bấm "Quét lại toàn bộ".';anPaint();return fin({skip:skipN});}
      if(!files.length){an.st='done';an.res={fields:{},warnings:[]};an.msg='Hồ sơ chưa có ảnh giấy tờ nào trên Drive. GĐV cần đẩy ảnh vào mục Giấy tờ của hồ sơ trước.';anPaint();return fin({});}
      /* b103: chờ máy trung gian đọc xong (app ở nền thì vòng chờ tạm dừng, mở lại app là chạy tiếp), rồi dùng kết quả đã lưu, không gọi AI lần nữa */
      if(bgJob){
        bgSt=await bgP;
        if(!alive())return;
        if(bgSt){cacheOnly=true;await anSeenLoad(so);seen=an.seen||new Map();}
        an.bg='';
      }
      const bgErr=new Map(Object.entries(bgSt?.byId||{}));
      const rec=rows.find(x=>x.so_hs===so),plate=anPlate(rec?.bien_xe),reads=[],named=[],failed=[],retry=[],got=new Map();let fail=0,lastErr='',stop=false,again=false;
      an.items=files.map(f=>({name:f.name||'ảnh giấy tờ',st:'wait',txt:'Chờ đến lượt',t0:0}));an.failN=0;
      const done=()=>an.items.filter(x=>x.st==='ok'||x.st==='skip'||x.st==='err').length;
      an.limNote='';
      const upd=()=>{an.msg=(an.limNote?an.limNote+' ':'')+(again?'Đang thử lại '+an.items.filter(x=>x.st==='wait'||x.st==='load'||x.st==='read').length+' ảnh lỗi, ':'AI đang đọc ảnh giấy tờ: ')+'xong '+done()+'/'+files.length+'.';anPaint();};
      upd();
      /* b97: mỗi ảnh xử lý trong một hàm riêng, mỗi bước có hạn chót cứng (anLimit) nên không ảnh nào treo được cả lượt.
         last=false: lượt đầu, lỗi thì xếp ảnh vào cuối để thử lại 1 lần; last=true: lượt thử lại, lỗi thì báo đỏ. */
      const one=async(i,last)=>{
        const it=an.items[i],f=files[i],pre=last?'Thử lại · ':'',h0=anHid;
        try{
          const ckey=f.drive_file_id+'|'+(an.models?.selected||''),ck=anCache.get(ckey);
          let r=cacheOnly?(seen.get(f.drive_file_id)?.result||null):fresh?null:(ck||(seen.get(f.drive_file_id)?.result)||null);const cached=!!r&&!cacheOnly;
          if(!r&&cacheOnly)throw Error(bgErr.get(f.drive_file_id)&&!/^(Chờ|Đang đọc)/.test(bgErr.get(f.drive_file_id))?bgErr.get(f.drive_file_id):'Máy trung gian chưa đọc được ảnh này');
          if(!r){
            let file=got.get(i);
            if(!file){
              it.st='load';it.txt=pre+'Đang tải ảnh từ Drive';it.t0=Date.now();anPaint();
              const blob=await anLimit(()=>root.TascoDrive.download(f.drive_file_id),AN_T.dl,'Tải ảnh từ Drive');
              /* thu nhỏ 1 lần ở đây: ảnh gửi AI nhẹ hơn, lần đọc + nhận dạng + thử lại không phải giải mã ảnh gốc 12MP nhiều lần */
              const sm=await anShrink(blob);
              file=new File([sm],(f.name||('giay-to-'+i)).replace(/\.\w+$/,'')+'.jpg',{type:sm.type||f.mime||'image/jpeg'});got.set(i,file);
            }
            if(!alive())return;
            it.st='read';it.txt=pre+'AI đang đọc';it.t0=Date.now();anPaint();
            const ask=(o,ms,what)=>anLimit(sg=>window.TascoAsk.readDocument(file,{parallel:true,signal:sg,...o}),ms,what,' (máy trung gian AI đang bận)');
            let rerr=null;
            try{r=await ask({},AN_T.read,'AI đọc ảnh');}catch(e){rerr=e;if(AN_FATAL.test(anMsg(e)))throw e;}
            /* Quá giờ = máy trung gian đang bận: không gọi thêm lệnh nhận dạng (chỉ làm hàng chờ dài thêm), để lượt thử lại xử lý */
            if(rerr?.late)throw rerr;
            /* Ảnh không có thông tin để đọc (mặt sau GPLX/đăng ký, tem, báo giá…): chỉ cần AI nhận dạng đó là loại giấy tờ nào */
            if(!r||r.type==='other'||!Object.keys(r.fields||{}).some(k=>AN_MAP[k]||k==='bienSo')){
              it.txt=pre+'AI đang nhận dạng loại giấy tờ';it.t0=Date.now();anPaint();
              try{const c=await ask({classify:true},AN_T.cls,'AI nhận dạng ảnh');if(c&&(!r||r.type==='other'))r=c;}
              catch(e){if(AN_FATAL.test(anMsg(e))||!r)throw e;}
            }
            if(!r)throw rerr||Error('Chưa đọc được ảnh này');
          }
          /* b100: giấy kiểm định đọc được mà thiếu ngày cấp / ngày hết hạn (ảnh xoay ngang, chữ nhỏ) thì hỏi riêng 2 ngày một lần */
          if(!cacheOnly&&r.type==='inspection'&&!r.dkTried&&['dkTu','dkDen'].some(k=>!r.fields?.[k]&&want.includes(AN_MAP[k]))){
            r={...r,fields:{...(r.fields||{})},dkTried:true};
            try{
              let file=got.get(i);
              if(!file){const blob=await anLimit(()=>root.TascoDrive.download(f.drive_file_id),AN_T.dl,'Tải ảnh từ Drive');const sm=await anShrink(blob);file=new File([sm],(f.name||('giay-to-'+i)).replace(/\.\w+$/,'')+'.jpg',{type:sm.type||'image/jpeg'});}
              if(!alive())return;
              it.st='read';it.txt=pre+'AI đọc lại ngày đăng kiểm';it.t0=Date.now();anPaint();
              const d=await anLimit(sg=>window.TascoAsk.readDocument(file,{parallel:true,signal:sg,focus:'dkDates'}),AN_T.cls,'AI đọc ngày đăng kiểm',' (máy trung gian AI đang bận)');
              ['dkTu','dkDen'].forEach(k=>{if(!r.fields[k]&&d?.fields?.[k])r.fields[k]=d.fields[k];});
            }catch(e){if(AN_FATAL.test(anMsg(e)))throw e;}
            anCache.set(ckey,r);anSeenSave(so,f,r);
          }else if(cacheOnly)anCache.set(ckey,r);
          else if(!cached){anCache.set(ckey,r);anSeenSave(so,f,r);}
          got.delete(i);
          if(!alive())return;
          reads.push({r,f});
          const n=Object.keys(r.fields||{}).filter(k=>AN_MAP[k]).length;
          it.st='ok';it.t0=0;const kk=anDocKey(r,f),ql=REQ.find(q=>q.k===kk);it.txt=(r.type==='cls'?(ql?ql.l+(r.side==='back'?' (mặt sau)':''):'Không phải giấy tờ cần tìm'):(AN_TYPE[r.type]||'Giấy tờ'))+(n?' · đọc được '+n+' mục':'')+(cached?' (đã đọc trước đó)':cacheOnly&&need.includes(f)?' (máy trung gian)':'')
          if(r.type==='inspection'){const ms=[['dkSo','số seri tem'],['dkTu','ngày cấp'],['dkDen','ngày hết hạn']].filter(([k])=>!(k==='dkSo'?anSeri(r.fields?.dkSo):r.fields?.[k])&&want.includes(AN_MAP[k])).map(x=>x[1]);if(ms.length)it.txt+=' · chưa thấy '+ms.join(', ');}
          if(!wantDocs.length&&anHave(reads,want)){stop=true;an.items.forEach(x=>{if(x.st==='wait'){x.st='skip';x.txt='Bỏ qua vì đã đủ thông tin';}});}
        }catch(e){
          const m=anMsg(e);it.t0=0;
          if(AN_FATAL.test(m)){stop=true;throw e;}
          /* b104: app bị đưa xuống nền (thoát app, khoá máy) giữa lúc đọc: iPhone tạm dừng app nên lệnh hỏng vì quá giờ/ngắt mạng.
             Không phải lỗi của ảnh: giữ ảnh ở hàng chờ, mở lại app là đọc tiếp, không tính vào lượt thử lại, không báo đỏ. */
          if(!cacheOnly&&(anHid!==h0||document.hidden)){it.st='wait';it.txt='Tạm dừng khi app ở nền, mở lại app sẽ đọc tiếp';paused.push([i,last]);return;}
          lastErr=m;
          /* b105: lỗi do quá tải/mạng (quá giờ, mất kết nối, máy trung gian trả 429/5xx) thì giảm số ảnh chạy cùng lúc cho phần còn lại */
          if(AN_BUSY.test(m)||e?.late){const nl=Math.max(1,Math.floor(lim/2));if(nl<lim){lim=nl;an.limNote='Máy trung gian hoặc mạng đang chậm, app giảm còn '+lim+' ảnh mỗi lượt.';}}
          if(!last){it.st='wait';it.txt='Sẽ thử lại cuối lượt · '+anWhy(m);retry.push(i);return;}
          fail++;got.delete(i);it.st='err';it.txt=cacheOnly?m.slice(0,110):anWhy(m);
          if(anNameKey(f)){named.push(f);it.st='ok';it.txt='Phân loại theo tên tệp: '+REQ.find(q=>q.k===anNameKey(f)).l;}else failed.push(f);
        }
      };
      /* Chạy tối đa AN_PAR ảnh cùng lúc; ảnh xong thì ảnh kế tiếp vào thay */
      /* b105: số ảnh chạy cùng lúc tự giảm (lim) khi gặp quá tải: luồng có số thứ tự >= lim thì dừng nhận ảnh mới */
      let lim=AN_PAR;
      const pool=async(idx,last)=>{let k=0;await Promise.all(Array.from({length:Math.min(AN_PAR,idx.length)},async(_,w)=>{
        for(;;){if(!alive()||stop||w>=lim)return;const j=k++;if(j>=idx.length)return;await one(idx[j],last);upd();}}));};   /* luồng 0 luôn chạy tiếp nên không bỏ sót ảnh */
      if(cacheOnly)an.items=files.map(f=>({name:f.name||'ảnh giấy tờ',st:'wait',txt:'Chờ đến lượt',t0:0}));
      /* b104: ảnh bị tạm dừng khi app ở nền: chờ app mở lại rồi đọc tiếp (giữ nguyên lượt đầu / lượt thử lại của từng ảnh) */
      const paused=[];
      const drain=async()=>{
        for(let round=0;round<30&&paused.length&&alive()&&!stop;round++){
          await anVisible();if(!alive()||stop)return;
          await new Promise(r=>setTimeout(r,800));if(document.hidden)continue;
          const p=paused.splice(0);p.forEach(([i])=>{const it=an.items[i];if(it){it.st='wait';it.txt='Đọc tiếp sau khi mở lại app';}});upd();
          await pool(p.filter(x=>!x[1]).map(x=>x[0]),false);await pool(p.filter(x=>x[1]).map(x=>x[0]),true);
        }
      };
      if(!cacheOnly)anLocalSet(so,true);
      await pool(files.map((_,i)=>i),cacheOnly);   /* kết quả máy trung gian: ảnh nào nó chưa đọc được thì báo lỗi ngay, không thử lại trong app */
      await drain();
      if(alive()&&!stop&&retry.length){again=true;lim=Math.min(lim,2);upd();await new Promise(r=>setTimeout(r,3000));await pool(retry.splice(0),true);await drain();}
      else retry.splice(0).forEach(i=>{const it=an.items[i];if(it.st==='wait'){it.st='skip';it.txt='Bỏ qua vì đã đủ thông tin';}});
      an.failN=failed.length;
      if(!alive())return;
      reads.sort((x,y)=>files.indexOf(x.f)-files.indexOf(y.f));
      const m=anMerge(reads,plate),n=Object.keys(m.fields).length,nk=Object.keys(m.known||{}).length,nkd=Object.values(m.known||{}).filter(x=>!x.same).length;
      if(docErr)m.warnings.unshift(docErr);
      m.docs=anDocs(reads,named,wantDocs,plate,files,m.warnings,failed);const nd=Object.values(m.docs).reduce((a,x)=>a+x.length,0);
      an.skipN=skipN;an.st='done';an.res=m;an.pick={};Object.entries(m.fields).forEach(([k,x])=>{an.pick[k]=!x.lo;});an.dpick={};an.push={};Object.keys(m.docs).forEach(k=>{an.dpick[k]=true;});
      const un=wantDocs.filter(k=>!m.docs[k]).length;
      an.msg=(skipN?'Bỏ qua '+skipN+' ảnh đã xử lý trước đó. ':'')+(n?'Đọc được '+n+' thông tin. ':'')+(nd?'Phân loại được '+nd+' ảnh vào '+Object.keys(m.docs).length+' mục giấy tờ'+(un?' ('+un+' mục vẫn chưa có ảnh phù hợp)':'')+'. ':'')+(nk?nk+' thông tin AI đọc được đã có sẵn trên TPAX'+(nkd?' ('+nkd+' khác ảnh, xem bên dưới)':'')+'. ':'')+(failed.length?failed.length+' ảnh chưa đọc được, bấm "Đọc lại '+failed.length+' ảnh lỗi". ':'')+((n||nd||nk)?'':(reads.length?'AI đã đọc '+reads.length+' ảnh nhưng không thấy mục nào khớp phần còn thiếu.':'AI chưa đọc được ảnh nào'+(lastErr?' ('+lastErr.slice(0,120)+')':'')+'.'));
      clearInterval(anTick);anPaint();
      if(bgSt)bgSet(so,null);
      fin({total:files.length,read:reads.length,fail:fail,skip:skipN,fields:n,docs:nd,bg:!!bgSt,files});
    }catch(e){clearInterval(anTick);if(an.so!==so||anSeq!==my)return;an.st='error';an.bg='';an.msg=String(e?.message||e);anPaint();fin({err:an.msg,total:an.items.length,read:an.items.filter(x=>x.st==='ok').length,files:an.lastFiles||[]});}
    finally{if(anSeq===my&&an.st!=='running')anWake(false);}
  }
  /* ---------- b103: AI đọc nền trên MÁY TRUNG GIAN ----------
   * App giao lượt vào Firebase caseWebPushWindows/<uid>/tpaxAi/<mã lượt> (ảnh cần đọc, mô hình đã chọn, câu lệnh, phiên Supabase ~1 giờ
   * để máy trung gian tải ảnh Drive và lưu kết quả vào tpax_ai_seen). Bộ gửi TASCO Web Push đọc xong thì gửi thông báo đẩy.
   * Mở lại hồ sơ: app thấy lượt đang chờ (localStorage) thì tự xem kết quả, không gọi AI lần nữa. */
  const BG_KEY='tasco_tpax_ai_bg',BG_JOB=/^[0-9]{13}_[a-f0-9]{16}$/;
  let bgOff='';const bgResumed=new Set();
  const KEEP=' App đang tự đọc trên điện thoại: giữ app mở cho tới khi đọc xong (lỡ thoát app thì mở lại sẽ đọc tiếp).';
  const bgLoad=()=>{try{const v=JSON.parse(localStorage.getItem(BG_KEY)||'{}');return v&&typeof v==='object'?v:{};}catch(_){return {};}};
  const bgGet=so=>{const e=bgLoad()[so];return e&&BG_JOB.test(e.job||'')&&Date.now()-e.at<12*3600000?e:null;};
  const bgSet=(so,job)=>{try{const v=bgLoad();if(job)v[so]={job,at:Date.now()};else delete v[so];localStorage.setItem(BG_KEY,JSON.stringify(v));}catch(_){}};
  async function fbCtx(){
    const api=await window.TascoWeekly?.askBridge?.(),uid=api?.me?.()?.uid;
    if(!api||!/^[A-Za-z0-9_-]{1,128}$/.test(uid||''))throw Error('Chưa đăng nhập AI nghiệp vụ.');
    return {api,uid};
  }
  async function fbReq(ctx,path,init={}){
    const url=await ctx.api.url('/caseWebPushWindows/'+encodeURIComponent(ctx.uid)+path);
    const r=await fetch(url,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000),...init,...(init.body?{headers:{'Content-Type':'application/json'}}:{})});
    if(!r.ok){await r.body?.cancel?.().catch(()=>{});throw Object.assign(Error('HTTP '+r.status),{status:r.status});}
    return r.json();
  }
  const hex=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
  /* Giao lượt đọc. Trả mã lượt, hoặc '' (kèm lý do ở bgOff) để app tự đọc như trước. */
  async function anBgStart(so,need,want){
    if(!window.TascoAsk?.docJobSpec)return '';
    const spec=await window.TascoAsk.docJobSpec();   // lỗi mô hình/đăng nhập AI: báo như khi app tự đọc
    if(spec.provider!=='antigravity'||!spec.model){bgOff='Máy trung gian chưa sẵn sàng: mô hình đang chọn không phải Antigravity.'+KEEP;return '';}
    let ctx;try{ctx=await fbCtx();}catch(_){bgOff='Máy trung gian chưa sẵn sàng: chưa đăng nhập AI nghiệp vụ.'+KEEP;return '';}
    let cfg=null;try{cfg=await fbReq(ctx,'/config');}catch(_){}
    const hb=Number(cfg?.heartbeat)||0;
    if(!hb||Math.abs(Date.now()-hb)>5*60000){bgOff='Máy trung gian chưa sẵn sàng: bộ gửi thông báo trên máy trung gian đang tắt.'+KEEP;return '';}
    if(bgDeadGet()){bgOff=BG_NOACK+KEEP;return '';}   /* b107: lượt trước không ai nhận: khỏi chờ lại, app tự đọc luôn */
    let ses=(await client.auth.getSession()).data?.session;
    if(!ses||ses.expires_at*1000-Date.now()<20*60000){try{ses=(await client.auth.refreshSession()).data?.session||ses;}catch(_){}}
    if(!ses?.access_token||ses.expires_at*1000-Date.now()<10*60000){bgOff='Máy trung gian chưa sẵn sàng: phiên đăng nhập app sắp hết hạn.'+KEEP;return '';}
    const id=String(Date.now()).padStart(13,'0')+'_'+hex(8);
    const body={so,plate:String(rows.find(x=>x.so_hs===so)?.bien_xe||'').slice(0,20),at:{'.sv':'timestamp'},model:spec.model,token:ses.access_token,
      dk:want.includes('dangkiem_hieu_luc')||want.includes('dangkiem_het_han'),
      files:Object.fromEntries(need.slice(0,12).map((f,i)=>[String(i),{id:f.drive_file_id,name:String(f.name||'ảnh giấy tờ').slice(0,200)}])),prompts:spec.prompts};
    try{await fbReq(ctx,'/tpaxAi/'+id,{method:'PUT',body:JSON.stringify(body)});}
    catch(e){bgOff='Máy trung gian chưa sẵn sàng: '+(e.status===401||e.status===403||e.status===400?'Firebase chưa có luật cho lượt đọc nền (tpaxAi).':'chưa giao được lượt đọc.')+KEEP;return '';}
    bgOff='';bgSet(so,id);
    anBgClean(ctx);   /* dọn lượt cũ hơn 1 ngày */
    return id;
  }
  /* b106: báo xong cho lượt app TỰ ĐỌC: giao cho máy trung gian một "lượt báo" (mô hình tasco-notice, không đọc ảnh nào,
     không gửi phiên đăng nhập). Máy trung gian chỉ gửi thông báo đẩy + ghi dòng trong chuông rồi đánh dấu xong. Dùng đúng luật tpaxAi đã có.
     Số ảnh đọc được/lỗi nằm trong prompts.cls dạng read=..;total=..;fail=..;err=.. */
  const NOTICE_MODEL='tasco-notice';
  async function anNotice(sum){
    const fl=(sum.files||[]).filter(f=>/^[A-Za-z0-9_-]{10,200}$/.test(f?.drive_file_id||'')).slice(0,12);
    if(!fl.length||(!sum.total&&!sum.err))return false;
    const ctx=await fbCtx();
    const cfg=await fbReq(ctx,'/config').catch(()=>null),hb=Number(cfg?.heartbeat)||0;
    if(!hb||Math.abs(Date.now()-hb)>5*60000)return false;   // bộ gửi đang tắt: không ai gửi thông báo
    const c=v=>Math.max(0,Math.min(99,Number(v)||0));
    const id=String(Date.now()).padStart(13,'0')+'_'+hex(8);
    const body={so:sum.so,plate:String(rows.find(x=>x.so_hs===sum.so)?.bien_xe||'').slice(0,20),at:{'.sv':'timestamp'},model:NOTICE_MODEL,
      files:Object.fromEntries(fl.map((f,i)=>[String(i),{id:f.drive_file_id,name:String(f.name||'ảnh giấy tờ').slice(0,200)}])),
      prompts:{ocr:'notice',cls:'read='+c(sum.read)+';total='+c(sum.total)+';fail='+c(sum.fail)+';err='+(sum.err?1:0)}};
    await fbReq(ctx,'/tpaxAi/'+id,{method:'PUT',body:JSON.stringify(body)});
    return true;
  }
  /* b128: nhờ bộ gửi thông báo trên máy trung gian báo khi đẩy hồ sơ từ xa lên TPAX xong (lượt "tasco-push", dùng đúng luật tpaxAi).
     files = mã các lệnh tpax_jobs (uuid) + tên mục; kèm phiên đăng nhập app (~1 giờ) để máy đó đọc trạng thái lệnh.
     prompts.cls để trống: bộ gửi bản cũ (chưa biết lượt này) bỏ qua, không đọc nhầm thành lượt AI. Bộ gửi tắt thì thôi, không báo. */
  const PUSH_MODEL='tasco-push';
  async function rpNotice(m,jobs){
    if(!jobs.size)return false;
    const ctx=await fbCtx();
    const cfg=await fbReq(ctx,'/config').catch(()=>null),hb=Number(cfg?.heartbeat)||0;
    if(!hb||Math.abs(Date.now()-hb)>5*60000)return false;
    let ses=(await client.auth.getSession()).data?.session;
    if(!ses||ses.expires_at*1000-Date.now()<45*60000){try{ses=(await client.auth.refreshSession()).data?.session||ses;}catch(_){}}
    if(!ses?.access_token)return false;
    const id=String(Date.now()).padStart(13,'0')+'_'+hex(8);
    const body={so:m.so,plate:String(m.src?.kase?.bienSo||'').slice(0,20),at:{'.sv':'timestamp'},model:PUSH_MODEL,token:ses.access_token,
      files:Object.fromEntries([...jobs].slice(0,60).map(([jid,it],i)=>[String(i),{id:jid,name:String(it.label||'Mục').slice(0,200)}])),
      prompts:{ocr:'push',cls:''}};
    await fbReq(ctx,'/tpaxAi/'+id,{method:'PUT',body:JSON.stringify(body)});
    m.noticeJob=id;return true;
  }
  async function anBgClean(ctx){
    try{
      const url=await ctx.api.url('/caseWebPushWindows/'+encodeURIComponent(ctx.uid)+'/tpaxAi');
      const r=await fetch(url+(url.includes('?')?'&':'?')+'shallow=true',{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(12000)});
      if(!r.ok)return;const keys=Object.keys((await r.json())||{});
      for(const k of keys)if(BG_JOB.test(k)&&Date.now()-Number(k.slice(0,13))>864e5)await fbReq(ctx,'/tpaxAi/'+k,{method:'DELETE'}).catch(()=>{});
    }catch(_){}
  }
  async function anBgCancel(so,job){
    bgSet(so,null);
    try{const ctx=await fbCtx();await fbReq(ctx,'/tpaxAi/'+job+'/ctl',{method:'PUT',body:JSON.stringify({cancel:true})});}catch(_){}
  }
  /* Chờ máy trung gian. Trả trạng thái cuối (done/error/cancel), hoặc null để app tự đọc (máy trung gian không nhận lượt / lỗi ngay từ đầu). */
  async function anBgWait(so,job,need,alive,paint){
    let ctx;try{ctx=await fbCtx();}catch(_){return null;}
    /* b107: tính hạn nhận lượt từ lúc giao (mã lượt mang giờ giao), nên mở lại app sau khi thoát thì biết ngay máy trung gian có nhận hay không */
    const t0=Math.min(Date.now(),Number(job.slice(0,13))||Date.now());let got=false,ids=null;
    /* thứ tự ảnh trong lượt của máy trung gian (mở lại app thì danh sách ảnh cần đọc trong app có thể ngắn hơn) */
    try{const fl=await fbReq(ctx,'/tpaxAi/'+job+'/files');ids=Object.entries(fl&&typeof fl==='object'?fl:{}).map(([i,x])=>[i,String(x?.id||'')]);}catch(_){}
    const pos=new Map(need.map((f,i)=>[f.drive_file_id,i]));
    for(;;){
      if(!alive())return null;
      let st=null;try{st=await fbReq(ctx,'/tpaxAi/'+job+'/state');}catch(_){}
      if(st&&typeof st==='object'){
        if(!got)bgDeadSet(false);
        got=true;st.byId={};
        (ids||need.map((f,i)=>[String(i),f.drive_file_id])).forEach(([wi,id])=>{
          const x=st.items?.[wi];if(!x)return;st.byId[id]=String(x.txt||'').slice(0,160);
          const it=an.items[pos.get(id)];if(!it)return;it.st=x.st==='read'?'read':x.st==='ok'?'ok':x.st==='err'?'err':'wait';it.txt=st.byId[id];it.t0=0;});
        if(st.st==='done'||st.st==='cancel')return st;
        if(st.st==='error'){
          if(!(Number(st.read)>0)){bgSet(so,null);bgOff='Máy trung gian chưa sẵn sàng: '+String(st.msg||'báo lỗi').slice(0,160)+KEEP;an.msg=bgOff;paint();return null;}
          return st;
        }
        an.msg='Máy trung gian đang đọc: xong '+(Number(st.done)||0)+'/'+(Number(st.total)||need.length)+'. Bạn có thể thoát app, đọc xong sẽ có thông báo.';paint();
      }else if(!got&&!document.hidden&&Date.now()-t0>BG_ACK){
        /* b107: máy trung gian không ghi dấu "đã nhận" (bộ gửi bản cũ chưa có bộ đọc nền, hoặc chưa khởi động lại): huỷ lượt, app tự đọc */
        try{await fbReq(ctx,'/tpaxAi/'+job,{method:'DELETE'});}catch(_){}
        bgSet(so,null);bgDeadSet(true);bgOff=BG_NOACK+KEEP;an.msg='Máy trung gian không nhận lượt đọc, app tự đọc ngay trên điện thoại…';paint();return null;
      }else if(!got){an.msg='Đang chờ máy trung gian nhận lượt đọc ('+Math.max(0,Math.ceil((BG_ACK-(Date.now()-t0))/1000))+' giây)…';paint();}
      await new Promise(r=>setTimeout(r,2500));
    }
  }
  /* b107: máy trung gian bản mới ghi dấu "đã nhận" trong vòng ~5 giây. Quá BG_ACK chưa thấy dấu thì coi như không có bộ đọc nền
     và nhớ 10 phút, để các lần bấm sau app tự đọc luôn, không phải chờ lại. */
  const BG_ACK=20000,BG_DEAD='tasco_tpax_ai_bgdead',BG_DEAD_MS=10*60000;
  const BG_NOACK='Máy trung gian không nhận lượt đọc: bộ gửi trên máy trung gian chưa cập nhật bản mới (git pull) hoặc chưa khởi động lại.';
  const bgDeadGet=()=>{try{const t=Number(localStorage.getItem(BG_DEAD))||0;return t&&Date.now()-t<BG_DEAD_MS;}catch(_){return false;}};
  function bgDeadSet(on){try{if(on)localStorage.setItem(BG_DEAD,String(Date.now()));else localStorage.removeItem(BG_DEAD);}catch(_){}}
  /* Mở hồ sơ có lượt máy trung gian đang chờ: tự xem tiến độ / kết quả (không gọi AI lần nữa) */
  function anBgResume(so){
    if(!so||an.st==='running')return;
    const e=bgGet(so);
    if(e){if(bgResumed.has(e.job))return;bgResumed.add(e.job);setTimeout(()=>{if(openSo===so&&an.st!=='running')anRun({so,job:e.job});},0);return;}
    /* b104: lượt app tự đọc bị dừng giữa chừng (iPhone tắt hẳn app khi ở nền): mở lại hồ sơ thì đọc tiếp ảnh chưa xong,
       ảnh đã đọc lấy lại từ kết quả đã lưu (không gọi AI lại). Mỗi lần mở app chỉ tự đọc tiếp một lần cho mỗi hồ sơ. */
    const at=anLocalGet(so),k='local:'+so;
    if(!at||bgResumed.has(k))return;
    bgResumed.add(k);setTimeout(()=>{if(openSo===so&&an.st!=='running'){an.note='';anRun({so});}},0);
  }
  const LOCAL_KEY='tasco_tpax_ai_local';
  const anLocalGet=so=>{try{const v=JSON.parse(localStorage.getItem(LOCAL_KEY)||'{}')||{},t=Number(v[so])||0;return t&&Date.now()-t<6*3600000?t:0;}catch(_){return 0;}};
  function anLocalSet(so,on){try{const v=JSON.parse(localStorage.getItem(LOCAL_KEY)||'{}')||{};if(on)v[so]=Date.now();else delete v[so];localStorage.setItem(LOCAL_KEY,JSON.stringify(v));}catch(_){}}
  /* Bấm thông báo đẩy của máy trung gian: thông báo chỉ mang mã lượt, tra số hồ sơ trong Firebase rồi mở đúng hồ sơ */
  async function anOpenJob(job){
    if(!BG_JOB.test(job||''))return;
    for(let i=0;i<40;i++){
      try{
        const ctx=await fbCtx(),so=await fbReq(ctx,'/tpaxAi/'+job+'/so');
        if(typeof so==='string'&&anSoOk(so)&&await fbReq(ctx,'/tpaxAi/'+job+'/model').catch(()=>'')===NOTICE_MODEL){noticeOpen(so);return;}   // lượt báo: kết quả đã có trong app
        if(typeof so==='string'&&anSoOk(so)){const st=await fbReq(ctx,'/tpaxAi/'+job+'/state').catch(()=>null);if(st)bgSet(so,job);noticeOpen(so);return;}
        noticeOpen();return;
      }catch(_){await new Promise(r=>setTimeout(r,1500));}   // app vừa mở, AI nghiệp vụ chưa đăng nhập xong
    }
  }
  /* ---------- b98: báo khi AI đọc xong hồ sơ TPAX ----------
   * Lượt đọc chạy trong app, có khi vài phút. Khi xong (hoặc lỗi):
   *  - đang xem đúng hồ sơ ở tab Bổ sung: không báo gì (kết quả đã hiện ngay đó);
   *  - đang ở màn khác trong app: thẻ báo nổi "Mở hồ sơ";
   *  - app đang ở nền: thông báo hệ thống qua service worker (nếu đã cho phép thông báo), bấm vào mở đúng hồ sơ;
   *    quay lại app mà chưa bấm thông báo thì hiện thẻ báo nổi.
   * Không gọi thêm lệnh AI nào, chỉ dùng kết quả của chính lượt đọc. */
  let anPend=null,anBannerT=0,anLock=null;
  const anPlateOf=so=>{const r=rows.find(x=>x.so_hs===so);return String(r?.bien_xe||'').trim()||so;};
  const anSoOk=so=>/^[A-Za-z0-9][A-Za-z0-9\/_.-]{2,59}$/.test(so);
  const anCut=(t,n)=>{t=String(t||'').replace(/\s+/g,' ').trim();return t.length>n?t.slice(0,n-1).trimEnd()+'…':t;};
  function anSummary(x){
    const who=x.plate&&x.plate!==x.so?x.plate:'Hồ sơ '+x.so;
    if(x.err)return {title:'AI chưa đọc xong hồ sơ TPAX',body:who+' · '+anCut(x.err,110)+(x.read?' Đã đọc được '+x.read+' ảnh.':''),tone:'err'};
    if(!x.total)return {title:'AI đã kiểm tra hồ sơ TPAX',body:who+' · '+(x.skip?'Không có ảnh mới, '+x.skip+' ảnh đã xử lý trước đó.':'Chưa có ảnh giấy tờ nào trên Drive.'),tone:'ok'};
    const got=[x.fields?x.fields+' thông tin':'',x.docs?x.docs+' ảnh giấy tờ':''].filter(Boolean).join(' và ');
    const body=who+' · Đọc được '+x.read+'/'+x.total+' ảnh'+(x.fail?', '+x.fail+' ảnh lỗi':'')+'. '+(got?got[0].toUpperCase()+got.slice(1)+' chờ bạn duyệt.':'Chưa thấy mục nào khớp phần còn thiếu.');
    return {title:x.fail?'AI đọc xong, còn '+x.fail+' ảnh lỗi':'AI đã đọc xong hồ sơ TPAX',body,tone:x.fail?'warn':'ok'};
  }
  const anLooking=so=>!document.hidden&&openSo===so&&dvTab==='bo_sung'&&!!dEl()&&!!ov&&!ov.hidden;
  function anFin(my){
    if(anSeq!==my||!an.sum)return;
    const sum=an.sum,m=anSummary(sum);
    /* b106: app tự đọc trên điện thoại cũng nhờ máy trung gian gửi thông báo đẩy + dòng trong chuông, giống "Hoàn thành giám định từ xa".
       Máy trung gian tắt thì vẫn báo như cũ (thẻ báo trong app / thông báo do app tạo). */
    const np=sum.bg?Promise.resolve(false):anNotice(sum).catch(()=>false);
    if(anLooking(sum.so)){an.lastNotice={how:'none',m};np.then(ok=>{if(ok)an.lastNotice.how='push';});return;}
    if(document.hidden){anPend={sum,m};const ln=an.lastNotice={how:sum.bg?'push':'system',m};if(!sum.bg)np.then(ok=>{if(ok)ln.how='push';else anSys(m,sum.so);});return;}
    an.lastNotice={how:'banner',m};anBanner(m,sum.so);np.then(ok=>{if(ok)an.lastNotice.pushed=true;});
  }
  /* Quay lại app: giữ màn hình sáng nếu còn đang đọc; lượt đọc xong lúc app ở nền mà chưa bấm thông báo thì hiện thẻ báo */
  function anBack(){
    if(document.hidden)return;
    if(an.st==='running'&&!an.bg)anWake(true);
    const p=anPend;anPend=null;
    if(p&&!anLooking(p.sum.so))anBanner(p.m,p.sum.so);
  }
  async function anSys(m,so){
    try{
      if(!('Notification' in root)||root.Notification.permission!=='granted')return false;
      const reg=await navigator.serviceWorker?.getRegistration?.();if(!reg?.showNotification)return false;
      await reg.showNotification(m.title,{body:m.body,icon:new URL('icons/icon-192.png?v=tasco-notice',location.href).href,tag:'tasco-tpax-ai-'+so,renotify:true,data:{tascoTpaxAi:true,so}});
      return true;
    }catch(_){return false;}
  }
  function anBannerOff(so){
    const b=document.querySelector('.tp-aib:not(.tp-pqb)');if(!b||(so&&b.dataset.so!==so))return;
    clearTimeout(anBannerT);b.classList.remove('is-in');b.classList.add('is-out');setTimeout(()=>b.remove(),280);
  }
  function anBanner(m,so){
    try{
      document.querySelector('.tp-aib:not(.tp-pqb)')?.remove();clearTimeout(anBannerT);
      const b=document.createElement('div');b.className='tp-aib is-'+m.tone;b.dataset.so=so;b.setAttribute('role','status');b.setAttribute('aria-live','polite');
      b.innerHTML='<span class="tp-aib-i" aria-hidden="true">'+(m.tone==='ok'?BS_ICON.ok:BS_ICON.spark)+'</span>'
        +'<button type="button" class="tp-aib-t" data-aib-go><b>'+esc(m.title)+'</b><small>'+esc(m.body)+'</small></button>'
        +'<button type="button" class="tp-aib-go" data-aib-go>Mở</button>'
        +'<button type="button" class="tp-aib-x" data-aib-x aria-label="Đóng thông báo">'+I.x+'</button>';
      b.addEventListener('click',e=>{
        if(e.target.closest('[data-aib-x]'))return anBannerOff();
        if(e.target.closest('[data-aib-go]')){anBannerOff();noticeOpen(so);}
      });
      document.body.appendChild(b);
      requestAnimationFrame(()=>requestAnimationFrame(()=>b.classList.add('is-in')));
      anBannerT=setTimeout(()=>anBannerOff(),15000);
    }catch(_){}
  }
  /* Giữ màn hình sáng khi đang đọc: iPhone tự khoá màn hình thì app bị tạm dừng, lượt đọc đứng lại */
  async function anWake(on){
    try{
      if(!on){const l=anLock;anLock=null;await l?.release?.();return;}
      if((anLock&&!anLock.released)||document.hidden||!navigator.wakeLock?.request)return;
      const l=await navigator.wakeLock.request('screen');
      if(an.st!=='running'||an.bg){await l.release();return;}
      anLock=l;
    }catch(_){anLock=null;}
  }
  /* b99: danh sách ảnh TPAX được coi là đầy đủ khi lần lấy gần nhất (lệnh photos_list) chưa quá 20 phút.
     Sau đó các dòng tạm hết hạn dần và danh sách chỉ còn một phần, không dùng để kết luận "chưa có giấy tờ". */
  const AN_DOC_AGE=20*60000;
  async function tpListAt(so){
    try{const r=await client.from('tpax_jobs').select('created_at').eq('so_hs',so).eq('kind','photos_list').eq('status','done').order('created_at',{ascending:false}).limit(1);
      return r.data?.[0]?Date.parse(r.data[0].created_at)||0:0;}catch(_){return 0;}
  }
  const docKeysOf=(list,so)=>{const have=new Set();(list||[]).filter(x=>x.loai==='TL'||x.loai==='CPL').forEach(x=>{const q=reqOf(x);if(q)have.add(q.k);});if(so)for(const k of ['tb','bb','gcn'])if(sysPdfStatus(so,k).present)have.add(k);return have;};
  /* Trả về các mục giấy tờ ĐÃ có trên TPAX; danh sách cũ quá maxAge thì nhờ máy trung gian lấy lại từ TPAX trước */
  async function anTpaxHave(so,maxAge,say){
    for(let i=0;i<100&&ph.so===so&&ph.busy==='list';i++)await new Promise(r=>setTimeout(r,1500));   // đang có lượt lấy ảnh cho hồ sơ này thì chờ nó
    const at=await tpListAt(so);
    if(!at||Date.now()-at>maxAge){
      say&&say('Đang nhờ máy trung gian kiểm tra giấy tờ đã có trên TPAX…');
      const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:so,changes:{}}).select('id').single();
      if(r.error)throw r.error;
      const w=await phWait(r.data.id,100,1500);if(!w.ok)throw Error(w.msg);
    }
    const m=await client.rpc('tpax_photos_meta',{p_so:so});if(m.error)throw m.error;
    return docKeysOf(Array.isArray(m.data)?m.data:[],so);
  }
  /* Phân loại ảnh Drive -> mục giấy tờ TPAX: theo loại AI đọc được (GPLX/đăng kiểm/đăng ký/GCN BH), còn lại theo tên tệp */
  /* b97: 8 -> 5 ảnh cùng lúc. Cầu nối Antigravity trên máy trung gian chuyển thẳng mọi lệnh sang Antigravity, không xếp hàng;
     gửi 8 ảnh (mỗi ảnh có khi 2 lệnh đọc + nhận dạng) làm các lệnh chờ nhau tới quá giờ. App huỷ thì máy trung gian vẫn chạy tiếp lệnh cũ. */
  const AN_PAR=5;   /* số ảnh AI đọc cùng lúc */
  /* b104: đếm số lần app bị đưa xuống nền; lệnh hỏng trong khoảng đó là do iPhone tạm dừng app, không phải lỗi ảnh */
  let anHid=0;
  try{document.addEventListener('visibilitychange',()=>{if(document.hidden)anHid++;});root.addEventListener('pagehide',()=>{anHid++;});}catch(_){}
  const anVisible=()=>document.hidden?new Promise(r=>{const f=()=>{if(!document.hidden){document.removeEventListener('visibilitychange',f);r();}};document.addEventListener('visibilitychange',f);}):Promise.resolve();
  const AN_T={dl:40000,read:90000,cls:60000};   /* hạn chót từng bước: tải Drive, AI đọc, AI nhận dạng */
  const AN_FATAL=/đăng nhập AI|Chưa có mô hình|cấu hình Antigravity|Chưa dùng được|Mô hình đang chọn|không còn khả dụng|Tài khoản đã thay đổi/;
  const anMsg=e=>String(e?.message||e||'Lỗi không rõ');
  const AN_BUSY=/quá \d+ giây|quá lâu|trả lỗi (408|425|429|5\d\d)|chưa đọc được ảnh|chưa trả lời|Failed to fetch|NetworkError|Load failed|kết nối|network/i;
  /* Lý do ngắn gọn cho dòng trạng thái từng ảnh (b105: trước đây chỉ ghi "Chưa đọc được", người dùng không biết vì sao) */
  const anWhy=m=>{m=String(m||'');
    if(/Tải ảnh từ Drive quá/.test(m))return 'tải ảnh từ Drive quá lâu';
    if(/quá \d+ giây|quá lâu/.test(m))return 'máy trung gian trả lời quá lâu';
    if(/trả lỗi 429/.test(m))return 'máy trung gian đang quá tải (429)';
    const c=/trả lỗi (\d{3})/.exec(m);if(c)return 'máy trung gian báo lỗi '+c[1];
    if(/Failed to fetch|NetworkError|Load failed|kết nối|network|mô hình chưa đọc được ảnh|chưa trả lời/i.test(m))return 'mất kết nối hoặc máy trung gian không trả lời';
    if(/không đọc được mục nào|chưa phân loại được/.test(m))return 'AI không đọc ra thông tin';
    return m.replace(/^Chưa đọc được giấy tờ \(|\)\. Kiểm tra kết nối AI rồi thử lại\.$/g,'').slice(0,70);};
  /* Hạn chót cứng: không phụ thuộc hàm bên trong có tôn trọng AbortSignal hay không (tải Drive không nhận signal) */
  function anLimit(fn,ms,what,hint){
    const ctl=new AbortController();let tm=0;
    const late=new Promise((_,no)=>{tm=setTimeout(()=>{ctl.abort();no(Object.assign(Error(what+' quá '+Math.round(ms/1000)+' giây chưa xong'+(hint||'')),{late:true}));},ms);});
    return Promise.race([Promise.resolve().then(()=>fn(ctl.signal)),late]).finally(()=>clearTimeout(tm));
  }
  /* Thu nhỏ ảnh còn cạnh dài 2200px (bằng mức readDocument dùng) để không mất độ nét khi đọc chữ */
  async function anShrink(b){
    let bm=null;
    try{
      try{bm=await createImageBitmap(b,{imageOrientation:'from-image'});}catch(_){bm=await createImageBitmap(b);}
      const sc=Math.min(1,2200/Math.max(bm.width,bm.height));
      if(sc===1&&b.size<=2.5*1024*1024)return b;
      const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*sc));c.height=Math.max(1,Math.round(bm.height*sc));
      c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
      const out=await new Promise(r=>c.toBlob(r,'image/jpeg',0.88));c.width=c.height=0;
      return out||b;
    }catch(_){return b;}
    finally{try{bm?.close?.();}catch(_){}}
  }
  const AN_DOCK={license:'gplx',inspection:'dk',registration:'dkx',insurance:'gcn'};
  const anNameKey=f=>{const n=plain(f?.name||'');const q=REQ.find(q=>q.re.test(n)&&!(q.not&&q.not.test(n)));return q?q.k:'';};
  const AN_CLS={license:'gplx',inspection:'dk',sticker:'tem',registration:'dkx',insurance:'gcn',vin:'sk',quote:'bg',notice:'tb',minutes:'bb'};
  const anDocKey=(r,f)=>(r?.type==='cls'?AN_CLS[r.kind]:AN_DOCK[r?.type])||anNameKey(f);
  const anDocsDone=(reads,named,want)=>want.every(k=>reads.some(x=>anDocKey(x.r,x.f)===k)||named.some(f=>anNameKey(f)===k));
  function anDocs(reads,named,want,plate,files,warnings,failed){
    const out={};
    const raw=[...reads.map(x=>({k:anDocKey(x.r,x.f),f:x.f,p:anPlate(x.r?.fields?.bienSo),car:x.r?.type!=='license'&&x.r?.type!=='cls',side:x.r?.side||'',skip:x.r?.type==='cls'&&!AN_CLS[x.r.kind]})),
      ...named.map(f=>({k:anNameKey(f),f,p:'',car:false,side:''})),...(failed||[]).map(f=>({k:'',f,p:'',car:false,side:''}))];
    raw.sort((a,b)=>files.indexOf(a.f)-files.indexOf(b.f));
    /* ảnh không nhận dạng được (thường là mặt sau): gắn theo ảnh liền kề đã nhận dạng, đánh dấu "đoán" để người dùng kiểm tra */
    raw.forEach((it,ix)=>{
      if(it.k||it.skip)return;
      const nb=[raw[ix-1],raw[ix+1]].find(x=>x&&x.k&&!x.guess&&want.includes(x.k));
      if(nb){it.k=nb.k;it.guess=true;it.side='back';}
    });
    for(const it of raw){
      if(!it.k||it.skip||!want.includes(it.k))continue;
      if(it.car&&it.p&&plate&&it.p!==plate){warnings.push('Ảnh "'+it.f.name+'" mang biển số khác hồ sơ, không đề xuất đẩy lên TPAX.');continue;}
      const arr=out[it.k]||(out[it.k]=[]);
      if(arr.length>=6||arr.some(x=>x.f===it.f))continue;
      arr.push({f:it.f,name:it.f.name||'ảnh',side:it.side,guess:!!it.guess});
    }
    return out;
  }
  async function anPushDoc(so,k,items){
    const q=REQ.find(x=>x.k===k),ma=DOCMA[k];if(!q||!ma)throw Error('Mục này chưa hỗ trợ đẩy tự động.');
    const dir='up/'+so.replace(/[^A-Za-z0-9_-]/g,'_')+'/',stamp=Date.now(),paths=[];
    for(let i=0;i<items.length;i++){
      const b=await root.TascoDrive.download(items[i].f.drive_file_id),sm=await tpShrink(b);
      const pth=dir+stamp+'_'+k+i+'.jpg',up=await client.storage.from('tpax-cache').upload(pth,sm,{contentType:'image/jpeg',upsert:false});
      if(up.error)throw Error(/row-level|policy|permission|not allowed/i.test(up.error.message||'')?'Chỉ tài khoản quản trị mới được đẩy ảnh lên TPAX.':(up.error.message||'Không gửi được ảnh.'));
      paths.push(pth);
    }
    const j=await client.from('tpax_jobs').insert({kind:'doc_upload',so_hs:so,changes:{k,ma:'TPAX/GTTL/'+ma,label:q.l,paths}}).select('id').single();
    if(j.error)throw Error(/row-level|policy/i.test(j.error.message||'')?'Chỉ tài khoản quản trị mới được đẩy ảnh lên TPAX.':j.error.message);
    const w=await phWait(j.data.id,160,1500);if(!w.ok)throw Error(w.msg);
    return w.msg||'Đã tải lên';
  }
  async function anApply(){
    const so=openSo,res=an.res||{},f=res.fields||{},ks=Object.keys(f).filter(k=>an.pick[k]),docs=res.docs||{},dk=Object.keys(docs).filter(k=>an.dpick[k]);
    if(!so||(!ks.length&&!dk.length)||an.busy)return;
    an.busy=true;an.push={};dk.forEach(k=>{an.push[k]={st:'wait',txt:'Chờ đến lượt'};});anPaint();
    const out=[],bad=[];let okFields=false;
    if(ks.length){
      const changes={},before={};ks.forEach(k=>{changes[k]=f[k].value;before[k]='';});
      try{
        const r=await client.from('tpax_jobs').insert({kind:'accident_edit',so_hs:so,changes,before}).select('id').single();
        if(r.error)throw r.error;
        edOver[so]={...(edOver[so]||{}),...changes};delete edDone[so];
        edMsg('Chờ đẩy dữ liệu lên TPAX…','wait');edPaint();edWatch(r.data.id,so);
        okFields=true;out.push('đã gửi '+ks.length+' thông tin để điền vào Tai nạn');
      }catch(e){bad.push(/row-level|42501/i.test(e.message||'')?'Chỉ tài khoản admin của app mới đẩy được lên TPAX.':String(e.message||e));}
    }
    let okDoc=0,haveNow=null;
    /* b99: kiểm tra lại ngay trước khi đẩy (GĐV có thể vừa tải giấy tờ lên TPAX), mục đã có thì không đẩy trùng */
    if(dk.length){try{haveNow=await anTpaxHave(so,5*60000);}catch(e){bad.push('Chưa kiểm tra lại được giấy tờ trên TPAX: '+anMsg(e).slice(0,100));dk.forEach(k=>{an.push[k]={st:'err',txt:'Chưa đẩy vì chưa kiểm tra được TPAX'};});dk.length=0;}}
    for(const k of dk){
      if(haveNow&&haveNow.has(k)){an.push[k]={st:'have',txt:'Đã có trên TPAX'};anPaint();continue;}
      if(openSo!==so)break;
      an.push[k]={st:'run',txt:'Đang tải lên TPAX…'};anPaint();
      try{await anPushDoc(so,k,docs[k]);an.push[k]={st:'ok',txt:'Đã tải lên'};okDoc++;}
      catch(e){const m=String(e?.message||e);an.push[k]={st:'err',txt:m.slice(0,80)};bad.push((REQ.find(x=>x.k===k)?.l||k)+': '+m);}
      anPaint();
    }
    if(okDoc)out.push('đã tải '+okDoc+' mục giấy tờ lên TPAX');
    {const hv=dk.filter(k=>an.push[k]?.st==='have').length;if(hv)out.push(hv+' mục đã có sẵn trên TPAX nên không đẩy lại');}
    {const ids=[];if(okFields)ks.forEach(k=>ids.push(f[k]?.file_id));dk.forEach(k=>{if(an.push[k]?.st==='ok'||an.push[k]?.st==='have')(docs[k]||[]).forEach(x=>ids.push(x.f?.drive_file_id));});anSeenMark(so,ids);}
    an.busy=false;
    if(bad.length){an.st='error';an.msg=bad.join(' · ');}
    else{an.st='idle';an.res=null;an.note='Hoàn tất: '+out.join(', ')+'.';}
    anPaint();
    if(okDoc&&openSo===so){ph.busy=false;phStart();}
  }
  async function edLast(so){
    try{
      const r=await client.from('tpax_jobs').select('id,status,result,created_at').eq('so_hs',so).eq('kind','accident_edit').order('created_at',{ascending:false}).limit(1);
      const j=r.data?.[0];if(!j||openSo!==so)return;
      if(j.status==='pending'||j.status==='running'){edMsg('Có yêu cầu sửa đang chờ extension xử lý…','wait');edWatch(j.id,so);return;}
      if(edState.so===so&&edState.txt)return;
      if(['error','conflict'].includes(j.status)&&Date.now()-new Date(j.created_at)<864e5)edMsg('Lần sửa gần nhất chưa thành công: '+(j.result||j.status),'err');
    }catch(_){}
  }
  /* ---------- tab Tổn thất: bảng "Đánh giá thiệt hại chi tiết" (extension đồng bộ vào cột ton_that) ---------- */
  // Frontend projection is separate from the persisted TPAX mirror. A rename never discards photos.
  const ttRenameTasks=new Map(),ttRenameWatchers=new Set();
  /* b426: lỗi "Trang TPAX chưa nạp chức năng đổi tên" (48A22178, 29/12/2026). Hàm đổi tên của TPAX chỉ có khi tab đang ở màn
     Hồ sơ giám định. Từ extension 1.35.115, lệnh thêm hạng mục (tt_photo) tự mở tab đó rồi tự đóng khi xong, còn lệnh đổi tên
     (tt_edit rename) chỉ tìm trong các tab đang mở, không tự mở, nên báo lỗi trước khi ghi. TPAX chưa nhận gì, tên trả về như cũ.
     Phần tự mở tab cho lệnh đổi tên nằm ở extension (docs/tpax-rename-tu-mo-tab.md); app báo rõ cách xử lý, giữ lâu cho đọc kịp. */
  const TT_RENAME_TAB_ERR=/chưa nạp chức năng đổi tên|không chạy được đổi tên trong tab tpax/i;
  const ttRenameMsg=(m,so)=>{m=String(m||'').trim();
    if(TT_RENAME_TAB_ERR.test(m))return 'Chưa đổi tên, TPAX chưa ghi gì nên tên vẫn như cũ. Máy trung gian đang không mở màn Hồ sơ giám định của hồ sơ '+(so||'này')+'. Mở màn đó trên claim.tpax.vn ở máy trung gian rồi đổi tên lại.';
    return m||'Chưa đồng bộ được tên hạng mục. Hãy kiểm tra lại, không tự lưu lại.';};
  const ttRenameKey=(so,x)=>[so,String(x.bt),String(x.object_id??x.so_id_doi_tuong),String(x.lh_nv)].join('|');
  const ttRenameMatch=(h,x)=>Boolean(x.object_id&&x.lh_nv&&String(h.so_id_doi_tuong)===String(x.object_id)&&String(h.lh_nv)===String(x.lh_nv));
  const ttRenameUnique=(rec,p,code)=>Array.isArray(rec?.ton_that)&&rec.ton_that.filter(h=>ttRenameMatch(h,p)&&String(h.hang_muc)===String(code)).length===1;
  function ttRenameTaskFor(so,h,rec){
    const t=ttRenameTasks.get(ttRenameKey(so,h));
    const good=t=>t&&t.state!=='failed'&&t.so===so&&ttRenameMatch(h,t.payload)&&[t.payload.from,t.payload.to].includes(String(h.hang_muc))&&ttRenameUnique(rec,t.payload,h.hang_muc);
    if(good(t))return t;
    return [...ttRenameTasks.values()].filter(good).sort((a,b)=>(b.at||0)-(a.at||0))[0]||null;
  }
  function ttRenameRows(rec,so=openSo){const list=rec?.ton_that;if(!Array.isArray(list))return list;
    return list.map(h=>{const t=ttRenameTaskFor(so,h,rec);if(!t)return h;const p=t.payload;
      if(!ttRenameMatch(h,p)||![p.from,p.to].includes(String(h.hang_muc)))return h;
      const pending=t.state==='pending',old=String(h.hang_muc)===p.from;
      if(!pending&&!old)return h;
      const v={...h,...p.patch,hang_muc:p.to,ten:p.name,_ttRenamePending:pending?'Đang đồng bộ':'Chờ cập nhật'};
      if(p.patch?.muc_do)v.muc_do_ten=p.patch.muc_do.split(',').map(c=>(TT_MD.find(x=>x[0]===c)||[0,c])[1]).join(', ');
      if(p.patch?.thay_the_sc)v.thay_the_sc_ten=p.patch.thay_the_sc==='T'?'Thay thế':'Sửa chữa';
      if(p.patch?.chinh_hang)v.chinh_hang_ten=p.patch.chinh_hang==='C'?'Chính hãng':'Không chính hãng';
      if(p.patch?.thu_hoi)v.thu_hoi_ten=p.patch.thu_hoi==='C'?'Thu hồi':'Không thu hồi';
      return v;
    });
  };
  function ttRenamePhoto(x,so=ph.so,rec=recBySo[so]){
    if(x.loai!=='TT')return x;
    for(const t of ttRenameTasks.values()){
      const p=t.payload;if(t.so!==so||t.state==='failed'||x.ma_file!==p.from)continue;
      const rows=rec?.ton_that||[],matches=ttRenameUnique(rec,p,p.from)||ttRenameUnique(rec,p,p.to);
      if(!matches)continue;
      const obj=String(x.so_id_dt||x.so_id_doi_tuong||'');
      if(obj&&obj!=='0'&&obj!==String(p.object_id))continue;
      if((!obj||obj==='0')&&rows.some(h=>String(h.hang_muc)===p.from&&!ttRenameMatch(h,p)))continue;
      return {...x,ma_file:p.to,nhom_anh:p.name,ten_file:p.name}; // same bt and bytes
    }
    return x;
  }
  function ttRenamePaint(so){
    if(openSo!==so||!dEl()||!lastRec)return;
    const el=dEl(),body=el.querySelector('.rb-body'),scroll=body?.scrollTop,tt=el.querySelector('[data-tt]');
    if(tt){ttRender(tt,lastRec);phAttach(true);}
    if(body&&scroll!=null)body.scrollTop=scroll;
  }
  async function ttRenameFinish(task,job){
    const {so,payload:p}=task,k=ttRenameKey(so,p);
    if(ttRenameTasks.get(k)!==task)return;
    if(job?.status==='pending'||job?.status==='running'||!job)return; // never resend an uncertain job
    const committed=job.status==='done'||/^TPAX đã đổi tên[;,.]/.test(String(job.result||''));if(committed)task.state='confirmed';
    if(openSo===so){
      await loadExtra(so,true,true,true);
      const source=ttRenameUnique(lastRec,p,p.to);
      if(source)task.state='confirmed';
      else if(!committed)task.state='failed';
      ttRenamePaint(so);
      if(task.state==='confirmed')await phLoad(so,true);
    }else if(!committed)task.state='failed';
    if(job.status!=='done'){const t=ttRenameMsg(job.result,so);tpToast(t,TT_RENAME_TAB_ERR.test(String(job.result||''))?9000:0);}
  }
  async function ttRenameWatch(task){
    const id=task.id;if(!id||ttRenameWatchers.has(id))return;
    ttRenameWatchers.add(id);
    try{
      const w=await phWait(id,160,1500);
      let job;
      if(w.ok)job={status:'done',result:w.msg};
      else{const r=await client.from('tpax_jobs').select('status,result').eq('id',id).maybeSingle();job=r.data;if(!job||['pending','running'].includes(job.status)){tpToast('Tên đang chờ xác nhận TPAX. Không cần lưu lại.');return;}}
      await ttRenameFinish(task,job);
    }catch(_){tpToast('Chưa xác nhận đồng bộ tên. Không cần lưu lại; app sẽ kiểm tra khi mở hồ sơ.');}
    finally{ttRenameWatchers.delete(id);}
  }
  function ttRenameStart(so,payload){
    const k=ttRenameKey(so,payload);if(ttRenameTasks.get(k)?.state==='pending')return;
    const task={so,payload,state:'pending',at:Date.now(),id:null};ttRenameTasks.set(k,task);ttRenamePaint(so);
    // Immediate local name + unchanged photo IDs, one background job. No blocking loader.
    (async()=>{let inserted=false;
      try{await tpRefreshRelay(108);
        const r=await client.from('tpax_jobs').insert({kind:'tt_edit',so_hs:so,changes:{rename:payload},before:{}}).select('id').single();
        if(r.error)throw r.error;
        inserted=true;task.id=r.data.id;await ttRenameWatch(task);
      }catch(e){if(!inserted){task.state='failed';ttRenamePaint(so);tpToast(String(e?.message||e));}}
    })();
  }
  async function ttRenameRecover(so){
    // Query the saved outbox only for this exact dossier; resume checks, never submit again.
    try{
      const r=await client.from('tpax_jobs').select('id,status,changes,created_at,result').eq('so_hs',so).eq('kind','tt_edit').eq('changes->rename->>dry','false').order('created_at',{ascending:false}).limit(30);
      if(r.error||openSo!==so)return;
      const done=new Set();let changed=false;
      for(const job of r.data||[]){const p=job.changes?.rename;if(!p||p.dry!==false||!p.from||!p.to)continue;
        const k=ttRenameKey(so,p);if(done.has(k))continue;done.add(k);
        const prior=ttRenameTasks.get(k);if(prior?.state==='pending'&&(!prior.id||prior.id===job.id)){if(prior.id)ttRenameWatch(prior);continue;}
        if(prior?.at>Date.parse(job.created_at))continue;
        const source=ttRenameUnique(lastRec,p,p.to);
        const committed=job.status==='done'||/^TPAX đã đổi tên[;,.]/.test(String(job.result||''));if(!source&&!committed&&!['pending','running'].includes(job.status))continue;
        const task={so,payload:p,id:job.id,at:Date.parse(job.created_at),state:['pending','running'].includes(job.status)?'pending':'confirmed'};
        ttRenameTasks.set(k,task);changed=true;if(task.state==='pending')ttRenameWatch(task);
      }
      if(changed)ttRenamePaint(so);
    }catch(_){}
  }
  /* b244: thêm hạng mục mới chỉ khi hồ sơ ở 04 "Chờ giám định chi tiết" (mọi lần tạo thành công trên TPAX đều ở bước này).
     05: mở lại giám định rồi thêm. 06: hủy trình trước. 02/03: chưa tới bước giám định chi tiết. Từ 07 trở đi: không hiện nút. */
  function ttNewStage(rec){
    const n=Number((/^TPAX\/TTHS\/(\d+)$/.exec(stCode(rec))||[])[1]||0);
    if(n===4)return {k:'open',sub:''};
    if(n===5)return {k:'reopen',sub:'Cần mở lại giám định'};
    if(n===6)return {k:'trinh',sub:'Chờ duyệt PASC, cần hủy trình trước'};
    if(n===2||n===3)return {k:'wait',sub:'Chờ sang bước giám định chi tiết'};
    return {k:n?'lock':'none',sub:n?'':'Chưa đọc được trạng thái hồ sơ'};
  }
  /* b265: nút kiểu thẻ hành động như các khối khác của tab: ô icon bo tròn, chữ + dòng phụ, mũi tên khi bấm được.
     Khoá (06 chờ duyệt PASC, 02/03, chưa đọc được trạng thái) đổi sang icon khoá màu dịu; 06 vẫn bấm được để mở bảng trạng thái. */
  function ttNewBtn(rec){
    const g=ttNewStage(rec);if(g.k==='lock')return '';
    const off=g.k==='wait'||g.k==='none',locked=off||g.k==='trinh';
    const ic=locked?I.lock:g.k==='reopen'?I.reo:I.plus;
    return '<button type="button" class="tp-tt-new is-'+g.k+(g.sub?' has-sub':'')+'" data-ttnew'+(off?' disabled':'')+'><i class="tp-tt-new-ic" aria-hidden="true">'+(ic||'')+'</i><span>Thêm hạng mục'+(g.sub?'<small>'+esc(g.sub)+'</small>':'')+'</span>'+(off?'':'<i class="tp-tt-new-go" aria-hidden="true">'+(I.chev||'')+'</i>')+'</button>';
  }
  /* Trạng thái đổi khi đang mở tab Tổn thất: chỉ thay nút, giữ nguyên ảnh và vị trí cuộn */
  function ttNewBtnPaint(){
    const host=dEl()?.querySelector('[data-tt]');if(!host||!lastRec||!Array.isArray(lastRec.ton_that))return;
    const old=host.querySelector('[data-ttnew]'),html=ttNewBtn(lastRec);
    if(old){if(!html)old.remove();else if(old.outerHTML!==html)old.outerHTML=html;}
    else if(html){const at=host.querySelector('.tp-tt-sum');if(at)at.insertAdjacentHTML('afterend',html);else host.insertAdjacentHTML('beforeend',html);}
  }
  function tonThatHtml(rec){
    const TT_NEW=ttNewBtn(rec);
    const list=ttRenameRows(rec);
    if(!Array.isArray(list))return '<p class="tp-hint">Bảng đánh giá thiệt hại sẽ có sau khi extension (1.35.60 trở lên) đồng bộ xong, vài phút.</p>';
    if(!list.length)return '<p class="tp-hint">Hồ sơ này chưa có hạng mục đánh giá thiệt hại.</p>'+TT_NEW;
    const clean=v=>String(v==null?'':v).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
    const items=list.map((h,i)=>{
      /* b203: TPAX trả các cột này dưới dạng biểu tượng (không có chữ) thì đọc theo mã */
      const pa=clean(h.thay_the_sc_ten)||{T:'Thay thế',S:'Sửa chữa'}[h.thay_the_sc]||'',thu=clean(h.thu_hoi_ten)||{C:'Thu hồi',K:'Không thu hồi'}[h.thu_hoi]||'';
      return {ix:i,hm:clean(h.hang_muc),i:i+1,dt:clean(h.ten_doi_tuong)||'Đối tượng tổn thất',ten:clean(h.ten)||'—',pending:h._ttRenamePending,md:clean(h.muc_do_ten),pa,nsc:clean(h.chinh_hang_ten)||{C:'Chính hãng',K:'Không chính hãng'}[h.chinh_hang]||'',thu,k:/thay/i.test(pa)?'thay':/sửa|sua/i.test(pa)?'sua':'khac',t:thu&&!/^không/i.test(thu)?1:0};
    });
    const cnt={all:items.length,thay:items.filter(x=>x.k==='thay').length,sua:items.filter(x=>x.k==='sua').length,thu:items.filter(x=>x.t).length};
    const tile=(k,l)=>'<button type="button" class="tp-tt-t is-'+k+(k==='all'?' is-on':'')+'" data-ttf="'+k+'" aria-pressed="'+(k==='all')+'"><b>'+cnt[k]+'</b><span>'+l+'</span></button>';
    const groups=new Map();items.forEach(x=>{(groups.get(x.dt)||groups.set(x.dt,[]).get(x.dt)).push(x);});
    const meta=(l,v)=>v?'<span><i>'+l+'</i>'+esc(v)+'</span>':'';
    return '<div class="tp-tt" data-ttbox><div class="tp-tt-pb" data-ttpb></div><div class="tp-tt-sum">'+tile('all','Hạng mục')+tile('thay','Thay thế')+tile('sua','Sửa chữa')+tile('thu','Thu hồi')+'</div>'+TT_NEW+
      [...groups].map(([dt,rs])=>'<section class="tp-tt-g" data-ttg><h5>'+esc(dt)+'</h5><ol class="tp-tt-ls">'+rs.map(x=>
        '<li class="tp-tt-r" data-k="'+x.k+'" data-thu="'+x.t+'" data-hm="'+esc(x.hm)+'"><span class="tp-tt-i">'+x.i+'</span><div class="tp-tt-m"><b>'+esc(x.ten)+'</b>'+(x.pending?'<span class="tp-tt-sync-tag" role="status"><i></i>'+esc(x.pending)+'</span>':'')+'<div class="tp-tt-meta">'+meta('Mức độ',x.md)+meta('Sửa tại',x.nsc)+'</div></div><div class="tp-tt-s"><div class="tp-tt-acts"><label class="tp-tt-ed tp-tt-add'+(x.pending?' is-off':'')+'" aria-label="Thêm ảnh cho '+esc(x.ten)+'">'+I.addph+'<input type="file" accept="image/*" multiple data-ttadd="'+x.ix+'"'+(x.pending?' disabled':'')+'></label><button type="button" class="tp-tt-ed" data-tted="'+x.ix+'" aria-label="Sửa hạng mục '+esc(x.ten)+'"'+(x.pending?' disabled':'')+'>'+I.edit+'</button></div>'+(x.pa?'<em class="tp-tt-p is-'+x.k+'">'+esc(x.pa)+'</em>':'')+(x.t?'<small class="tp-tt-thu">'+esc(x.thu)+'</small>':'')+'</div><div class="tp-tt-ph" data-hmph="'+esc(x.hm)+'" hidden></div></li>').join('')+'</ol></section>').join('')+
      '</div>';
  }

  // Keep decoded image elements and scroll position while the mirror changes.
  // If the group or row structure changes, fall back to a full render.
  function ttRender(host,rec){
    const tpl=document.createElement('template');tpl.innerHTML=tonThatHtml(rec);
    const next=tpl.content.querySelector('[data-ttbox]'),prev=host.querySelector('[data-ttbox]');
    const oldGroups=prev?[...prev.querySelectorAll('[data-ttg]')]:[],newGroups=next?[...next.querySelectorAll('[data-ttg]')]:[];
    if(!prev||!next||oldGroups.length!==newGroups.length||oldGroups.some((g,i)=>g.querySelector('h5').textContent!==newGroups[i].querySelector('h5').textContent||g.querySelectorAll('.tp-tt-r').length!==newGroups[i].querySelectorAll('.tp-tt-r').length)){
      host.replaceChildren(tpl.content);return;
    }
    const sum=prev.querySelector('.tp-tt-sum'),nextSum=next.querySelector('.tp-tt-sum');
    for(const b of sum.querySelectorAll('[data-ttf]')){
      const n=nextSum.querySelector('[data-ttf="'+b.dataset.ttf+'"] b'),v=b.querySelector('b');if(v.textContent!==n.textContent)v.textContent=n.textContent;
    }
    const rows=[...prev.querySelectorAll('.tp-tt-r')],fresh=[...next.querySelectorAll('.tp-tt-r')];
    for(let i=0;i<rows.length;i++){
      const a=rows[i],b=fresh[i];
      for(const k of ['k','thu','hm'])if(a.dataset[k]!==b.dataset[k])a.dataset[k]=b.dataset[k];
      for(const sel of ['.tp-tt-i','.tp-tt-m','.tp-tt-s']){
        const x=a.querySelector(sel),y=b.querySelector(sel);if(!x.isEqualNode(y))x.replaceWith(y);
      }
      const x=a.querySelector('[data-hmph]'),y=b.querySelector('[data-hmph]');if(x.dataset.hmph!==y.dataset.hmph)x.dataset.hmph=y.dataset.hmph;
    }
    ttNewBtnPaint();
    const active=sum.querySelector('[aria-pressed="true"]');if(active)ttFilter(active);
  }

  /* ---------- Sửa hạng mục tổn thất -> TPAX (job tt_edit, extension gọi đúng hàm lưu của TPAX) ---------- */
  const TT_MD=[['TPAX/MĐTT/04','Xước'],['TPAX/MĐTT/05','Móp'],['TPAX/MĐTT/06','Cong vênh'],['TPAX/MĐTT/07','Rách/thủng'],['TPAX/MĐTT/08','Gãy'],['TPAX/MĐTT/09','Vỡ'],['TPAX/MĐTT/10','Cháy'],['TPAX/MĐTT/11','Bó/kẹt'],['TPAX/MĐTT/15','Hư hỏng khác'],['TPAX/MĐTT/16','Chưa xác định'],['TPAX/MĐTT/19','Vỡ mất do tai nạn'],['TPAX/MĐTT/14','Vật tư dùng 1 lần']];
  const ttCat={list:null,asked:false,at:0};
  async function ttCatLoad(){
    try{
      const r=await client.from('tpax_catalog').select('v,updated_at').eq('k','muc_do_ton_that').maybeSingle();
      const v=r.data&&Array.isArray(r.data.v)?r.data.v:null;
      if(v&&v.length){const xe=v.filter(x=>x&&x.ma&&x.ten&&(x.nhom==='XE'||!x.nhom));if(xe.length){ttCat.list=xe.map(x=>[String(x.ma),String(x.ten)]);ttCat.at=Date.now();return true;}}
    }catch(_){}
    return false;
  }
  async function ttCatAsk(){
    if(ttCat.asked)return;ttCat.asked=true;
    try{const r=await client.from('tpax_jobs').insert({kind:'tt_catalog',so_hs:openSo||'',changes:{},before:{}}).select('id').single();
      if(r.error)return;
      for(let i=0;i<30;i++){await new Promise(x=>setTimeout(x,2000));if(await ttCatLoad())return true;}
    }catch(_){}
  }
  const ttSet=v=>String(v||'').split(',').map(x=>x.trim()).filter(Boolean).sort().join(',');
  // Catalog selection uses TPAX codes, never arbitrary free-text names.
  let ttNameCatalog=null,ttNameAt=0,ttNameRequest=null;
  function ttRenameOptions(items){
    const byCode=new Map(),bad=new Set();
    for(const x of Array.isArray(items)?items:[]){
      if(x?.scope!=='car'||!['CHINH','PHU'].includes(x.loai)||!x.ma||!x.ten)continue;
      const ma=String(x.ma).trim(),ten=String(x.ten).trim();if(!ma||!ten)continue;
      if(byCode.has(ma)&&byCode.get(ma).ten!==ten)bad.add(ma);
      else byCode.set(ma,x.loai==='PHU'?{ma,ten,phu:true}:{ma,ten});
    }
    return [...byCode.values()].filter(x=>!bad.has(x.ma)).sort((a,b)=>a.ten.localeCompare(b.ten,'vi'));
  }
  const ttSearchIndex=new WeakMap();
  function ttRenameSearch(list,q){
    const qn=plain(q).trim(),terms=qn.split(/\s+/).filter(Boolean);if(!terms.length)return list.slice(0,60);
    let idx=ttSearchIndex.get(list);
    if(!idx){idx=list.map(x=>({x,n:plain(x.ten),m:plain(x.ma)}));ttSearchIndex.set(list,idx);}
    const groups=[[],[],[],[]];
    for(const {x,n,m} of idx){if(!terms.every(t=>(n+' '+m).includes(t)))continue;
      const rank=n===qn||m===qn?0:n.startsWith(qn)?1:n.includes(qn)?2:3;
      if(groups[rank].length<60)groups[rank].push(x);
    }
    return groups.flat().slice(0,60);
  }
  function ttRenameEligible(rec,h){
    const hs=rec?.detail?.ho_so||{};
    return Boolean(['TPAX/TTHS/04','TPAX/TTHS/05'].includes(String(hs.ma_trang_thai))&&hs.so_id&&h?.bt!=null&&h?.hang_muc&&h?.so_id_doi_tuong&&['TT','CHINH','PHU'].includes(h.loai)&&String(h.lh_nv||'').startsWith('VCX'));
  }
  async function ttRenameCatalog(){
    if(ttNameCatalog&&Date.now()-ttNameAt<5*60000)return ttNameCatalog;
    if(!ttNameRequest)ttNameRequest=(async()=>{
      const r=await client.from('tpax_catalog').select('v').eq('k','hang_muc_ton_that').maybeSingle();
      if(r.error)throw r.error;
      const list=ttRenameOptions(r.data?.v);if(!list.length)throw Error('Chưa có danh mục TPAX. Hãy đồng bộ hệ thống và thử lại.');
      ttNameCatalog=list;ttNameAt=Date.now();return list;
    })().finally(()=>{ttNameRequest=null;});
    return ttNameRequest;
  }
  function ttNamePicker(parent,h,list,onPick){
    if(document.querySelector('.tp-rename-picker'))return;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rename-picker';
    bg.innerHTML='<div class="dr-sheet tp-rename-sheet" role="dialog" aria-modal="true" aria-label="Chọn tên hạng mục"><div class="dr-sheet-h"><h4>Chọn tên hạng mục</h4><button type="button" data-rn-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-rename-search">'+I.search+'<input type="search" data-rn-q placeholder="Tìm tên hoặc mã hạng mục…" aria-label="Tìm tên hạng mục" autocomplete="off" enterkeyhint="search"><button type="button" data-rn-clear aria-label="Xóa tìm kiếm" hidden>'+I.x+'</button></div><p class="tp-rename-note">Danh mục TPAX · Chọn tên đúng với tổn thất</p><div class="tp-rename-list" data-rn-list role="listbox"><p>Đang tải danh mục…</p></div></div>';
    const was=parent.inert,parentFocus=document.activeElement;parent.inert=true;document.body.appendChild(bg);
    const unlock=rpPickerViewport(bg),box=bg.querySelector('[data-rn-list]'),input=bg.querySelector('[data-rn-q]'),clear=bg.querySelector('[data-rn-clear]');
    let catalog=[],closed=false,results=[],searchTimer=0,renderedQuery=null;
    const blocked=new Set(list.filter(x=>String(x.so_id_doi_tuong)===String(h.so_id_doi_tuong)&&String(x.hang_muc)!==String(h.hang_muc)).map(x=>String(x.hang_muc)));
    const close=()=>{if(closed)return;closed=true;clearTimeout(searchTimer);unlock();bg.remove();parent.inert=was;if(parentFocus?.isConnected)parentFocus.focus({preventScroll:true});};
    const render=()=>{clearTimeout(searchTimer);if(closed)return;renderedQuery=input.value;results=ttRenameSearch(catalog,input.value);clear.hidden=!input.value;box.innerHTML=results.length?results.map((x,i)=>{const same=x.ma===String(h.hang_muc),used=blocked.has(x.ma);return '<button type="button" role="option" aria-selected="'+same+'" data-rn-pick="'+i+'"'+(used?' disabled':'')+'><span><b>'+esc(x.ten)+'</b><small>'+esc(x.ma)+'</small></span>'+(used?'<em>Đã có</em>':same?'<em>Đang dùng</em>':I.chev)+'</button>';}).join(''):'<p>Không tìm thấy hạng mục phù hợp.</p>';box.scrollTop=0;};
    const queueSearch=e=>{clearTimeout(searchTimer);clear.hidden=!input.value;if(e?.isComposing)return;searchTimer=setTimeout(render,80);};
    input.addEventListener('input',queueSearch);input.addEventListener('compositionend',queueSearch);
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-rn-x]'))return close();if(e.target.closest('[data-rn-clear]')){input.value='';render();input.focus();return;}const b=e.target.closest('[data-rn-pick]');if(b&&!b.disabled){if(renderedQuery!==input.value){render();return;}const x=results[Number(b.dataset.rnPick)];if(x){close();onPick(x);}}});
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();close();}});
    swipeClose(bg,()=>{close();return true;});
    ttRenameCatalog().then(v=>{if(!closed){catalog=v;render();}}).catch(e=>{if(!closed)box.innerHTML='<p>'+esc(e?.message||'Chưa tải được danh mục.')+'</p>';});
  }
  let ttDeferredPhoto=false,ttDeferredReview=false,ttFlushFrame=0;
  const ttEditing=()=>Boolean(document.querySelector('.tp-tte-sheet'));
  function ttCloseEdit(bg){
    bg.remove();
    if(ttFlushFrame)return;
    ttFlushFrame=root.requestAnimationFrame(()=>setTimeout(()=>{
      ttFlushFrame=0;if(ttEditing())return;
      const photos=ttDeferredPhoto,review=ttDeferredReview;ttDeferredPhoto=ttDeferredReview=false;
      if(photos)phPaint();else if(review){rvPaint();dgPaint();}
    },0));
  }
  function ttEdit(ix){
    const so=openSo,list=lastRec?.ton_that,h=list&&list[ix];
    if(!so||!h||document.querySelector('.tp-tte-sheet'))return;
    if(ttRenameRows(lastRec,so)?.[ix]?._ttRenamePending)return tpToast('Hạng mục đang đồng bộ; vui lòng chờ.');
    const orig={muc_do:ttSet(h.muc_do),thay_the_sc:h.thay_the_sc||'',chinh_hang:h.chinh_hang||'',thu_hoi:h.thu_hoi||''};
    const cur={...orig,md:new Set(orig.muc_do?orig.muc_do.split(','):[])};
    const opts=()=>{const base=ttCat.list||TT_MD,known=new Set(base.map(x=>x[0]));return base.concat([...cur.md].filter(c=>!known.has(c)).map(c=>[c,c.split('/').pop()]));};
    const nameOf=c=>(opts().find(x=>x[0]===c)||[0,c.split('/').pop()])[1];
    let dd=false,q='';
    const fold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().trim();
    const selName=()=>[...cur.md].map(nameOf).join(', ');
    const matches=()=>{const k=fold(q);return opts().filter(([c,l])=>!k||fold(l).includes(k));};
    const panelHtml=()=>{const m=matches();return m.length?m.map(([c,l])=>'<button type="button" role="option" data-tmd="'+esc(c)+'" aria-selected="'+cur.md.has(c)+'"><span>'+esc(l)+'</span><i>'+(cur.md.has(c)?'<svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-10"/></svg>':'')+'</i></button>').join(''):'<p class="tp-tte-no">Không có mức độ nào khớp “'+esc(q)+'”.</p>';};
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-tte-sheet';
    let busy=false,msg='',mk='',picked=null,nameChecking=false,nameChecked=false;
    const canRename=ttRenameEligible(lastRec,h),sourceId=lastRec?.detail?.ho_so?.so_id;
    const renamePayload=(dry,patch)=>({from:String(h.hang_muc),to:picked.ma,name:picked.ten,object_id:String(h.so_id_doi_tuong),lh_nv:h.lh_nv,bt:String(h.bt),inspection_bt:h.inspection_bt==null?undefined:String(h.inspection_bt),so_id:sourceId,before:orig,patch,dry});
    const resetName=()=>{picked=null;nameChecked=false;nameChecking=false;msg='';paint();};
    const chooseName=x=>{if(x.ma===String(h.hang_muc))return resetName();picked=x;nameChecking=false;nameChecked=true;msg='';paint();};
    const diff=()=>{const d={};const md=[...cur.md].sort().join(',');if(md!==orig.muc_do)d.muc_do=md;['thay_the_sc','chinh_hang','thu_hoi'].forEach(k=>{if(cur[k]!==orig[k])d[k]=cur[k];});return d;};
    const seg=(k,opts)=>'<div class="tp-tte-seg" role="radiogroup">'+opts.map(([v,l])=>'<button type="button" role="radio" aria-checked="'+(cur[k]===v)+'" data-tk="'+k+'" data-tv="'+v+'"'+(busy?' disabled':'')+'>'+l+'</button>').join('')+'</div>';
    const paint=()=>{
      const oldInput=bg.querySelector('[data-tq]'),wasOpen=bg.querySelector('.tp-tte-dd')?.classList.contains('is-open');
      const d=diff(),n=Object.keys(d).length+(picked?1:0),okSave=n>0&&cur.md.size>0&&!busy&&!nameChecking&&(!picked||nameChecked);
      const markup='<div class="dr-sheet"><div class="dr-sheet-h"><h4>Sửa hạng mục</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb tp-tte">'+
        '<div class="tp-tte-f tp-tte-name-field"><label>Tên hạng mục <span class="tp-tte-source-tag">Danh mục TPAX</span></label><div class="tp-tte-name-row"><button type="button" data-tname class="tp-tte-name"'+(!canRename||busy||nameChecking?' disabled':'')+'><span><b>'+esc(picked?.ten||clean(h.ten)||'Hạng mục')+'</b><small>'+esc(picked?'Tên cũ: '+clean(h.ten):h.ten_doi_tuong||'')+'</small></span>'+(canRename?I.edit:'')+'</button>'+(picked?'<button type="button" class="tp-tte-name-reset" data-tname-reset aria-label="Giữ tên cũ"'+(busy||nameChecking?' disabled':'')+'>'+I.x+'</button>':'')+'</div>'+(canRename?(picked?'<small class="tp-tte-src is-ready">Hiện tên mới ngay · đồng bộ ngầm</small>':''):'<small class="tp-tte-src">Chỉ đổi tên ở giai đoạn giám định chi tiết xe VCX.</small>')+'</div>'+
        '<div class="tp-tte-f"><label>Mức độ tổn thất</label><div class="tp-tte-dd'+(dd?' is-open':'')+'"><div class="tp-tte-dt" data-tdd><input type="text" class="tp-tte-in" data-tq autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" role="combobox" aria-expanded="'+dd+'" placeholder="'+(dd&&cur.md.size?esc(selName()):'Chọn hoặc gõ để tìm mức độ')+'" value="'+esc(dd?q:selName())+'"'+(busy?' disabled':'')+'><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></div>'+(dd?'<div class="tp-tte-pn" role="listbox">'+panelHtml()+'</div>':'')+'</div>'+(ttCat.list?'':'<small class="tp-tte-src">Danh mục đang lấy từ TPAX…</small>')+'</div>'+
        '<div class="tp-tte-options"><div class="tp-tte-f"><label>Phương án</label>'+seg('thay_the_sc',[['S','Sửa chữa'],['T','Thay thế']])+'</div>'+
        '<div class="tp-tte-f"><label>Sửa tại</label>'+seg('chinh_hang',[['C','Chính hãng'],['K','Không chính hãng']])+'</div>'+
        '<div class="tp-tte-f"><label>Thu hồi</label>'+seg('thu_hoi',[['K','Không thu hồi'],['C','Thu hồi']])+'</div></div>'+
        (msg?'<p class="tp-tte-m is-'+mk+'">'+esc(msg)+'</p>':'')+
        '<button type="button" class="tp-tte-save" data-tsave'+(okSave?'':' disabled')+'>'+(busy?'Đang lưu…':(n?'Lưu thay đổi':'Chưa có thay đổi'))+'</button>'+
        '<p class="tp-tte-n">Giữ nguyên ảnh, số lượng và đơn giá khi đổi tên. Đồng bộ TPAX qua máy trung gian.</p></div></div>';
      if(!bg.firstElementChild)bg.innerHTML=markup;
      else{
        const tpl=document.createElement('template');tpl.innerHTML=markup;const next=tpl.content;
        const oldName=bg.querySelector('.tp-tte-name-field'),newName=next.querySelector('.tp-tte-name-field');
        if(!oldName.isEqualNode(newName))oldName.replaceWith(newName);
        const oldDd=bg.querySelector('.tp-tte-dd'),newDd=next.querySelector('.tp-tte-dd'),newInput=next.querySelector('[data-tq]');
        oldDd.classList.toggle('is-open',dd);
        if(oldInput.value!==newInput.value)oldInput.value=newInput.value;
        for(const attr of ['placeholder','aria-expanded'])if(oldInput.getAttribute(attr)!==newInput.getAttribute(attr))oldInput.setAttribute(attr,newInput.getAttribute(attr));
        oldInput.disabled=newInput.disabled;
        const op=oldDd.querySelector('.tp-tte-pn'),np=newDd.querySelector('.tp-tte-pn');
        if(op&&np){if(!op.isEqualNode(np)){const at=op.scrollTop;op.replaceChildren(...np.childNodes);op.scrollTop=at;}}
        else if(op)op.remove();else if(np)oldDd.appendChild(np);
        const hint=oldDd.parentElement.querySelector('.tp-tte-src'),nh=newDd.parentElement.querySelector('.tp-tte-src');
        if(hint&&!nh)hint.remove();else if(!hint&&nh)oldDd.parentElement.appendChild(nh);
        const bs=bg.querySelectorAll('[data-tk]'),ns=next.querySelectorAll('[data-tk]');
        bs.forEach((b,i)=>{const a=ns[i].getAttribute('aria-checked');if(b.getAttribute('aria-checked')!==a)b.setAttribute('aria-checked',a);b.disabled=ns[i].disabled;});
        const save=bg.querySelector('[data-tsave]'),newSave=next.querySelector('[data-tsave]'),m=bg.querySelector('.tp-tte-m'),nm=next.querySelector('.tp-tte-m');
        if(m&&nm){if(!m.isEqualNode(nm))m.replaceWith(nm);}else if(m)m.remove();else if(nm)save.before(nm);
        save.disabled=newSave.disabled;if(save.textContent!==newSave.textContent)save.textContent=newSave.textContent;
      }
      if(dd&&!wasOpen){const inp=bg.querySelector('[data-tq]');if(inp&&document.activeElement!==inp){try{inp.focus({preventScroll:true});inp.setSelectionRange(inp.value.length,inp.value.length);}catch(_){}}}
      else if(!dd&&wasOpen&&document.activeElement===oldInput)oldInput.blur();
    };
    const save=async()=>{
      const patch=diff();if((!Object.keys(patch).length&&!picked)||busy||nameChecking||!cur.md.size||(picked&&!nameChecked))return;
      if(picked){const payload=renamePayload(false,patch);ttCloseEdit(bg);ttRenameStart(so,payload);return;}
      busy=true;msg='Chờ máy trung gian lưu lên TPAX…';mk='wait';paint();
      try{
        const row={hang_muc:h.hang_muc,so_id_doi_tuong:String(h.so_id_doi_tuong),lh_nv:h.lh_nv,patch,before:{muc_do:orig.muc_do,thay_the_sc:orig.thay_the_sc,chinh_hang:orig.chinh_hang,thu_hoi:orig.thu_hoi}};
        const r=await client.from('tpax_jobs').insert({kind:'tt_edit',so_hs:so,changes:{rows:[row]},before:{}}).select('id').single();
        if(r.error)throw Error(/row-level|42501/i.test(r.error.message||'')?'Chỉ tài khoản quản trị mới được sửa và đẩy lên TPAX.':r.error.message);
        const w=await phWait(r.data.id,100,1500);
        if(!w.ok)throw Error(w.msg);
        Object.assign(h,patch);
        if(patch.muc_do!==undefined){h.muc_do=patch.muc_do;h.muc_do_ten=patch.muc_do.split(',').map(c=>(TT_MD.find(x=>x[0]===c)||[0,c])[1]).join(', ');}
        if(patch.thay_the_sc)h.thay_the_sc_ten=patch.thay_the_sc==='T'?'Thay thế':'Sửa chữa';
        if(patch.chinh_hang)h.chinh_hang_ten=patch.chinh_hang==='C'?'Chính hãng':'Không chính hãng';
        if(patch.thu_hoi)h.thu_hoi_ten=patch.thu_hoi==='C'?'Thu hồi':'Không thu hồi';
        const tt=dEl()?.querySelector('[data-tt]');if(tt&&openSo===so){ttRender(tt,lastRec);phAttach(true);}rvPaint();dgPaint();
        busy=false;msg='✓ '+(w.msg||'Đã lưu lên TPAX.');mk='ok';ttCloseEdit(bg);
        setTimeout(()=>{if(openSo===so)loadExtra(so);},8000);
      }catch(e){busy=false;msg=String(e?.message||e);mk='err';if(bg.isConnected)paint();}
    };
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return busy?undefined:ttCloseEdit(bg);
      if(busy)return;
      if(e.target.closest('[data-tname-reset]')&&!nameChecking)return resetName();
      if(e.target.closest('[data-tname]')&&canRename&&!nameChecking)return ttNamePicker(bg,h,list,chooseName);
      if(e.target.closest('[data-tdd]')){if(!dd){dd=true;q='';paint();}return;}
      const m=e.target.closest('[data-tmd]');if(m){cur.md=new Set([m.dataset.tmd]);msg='';dd=false;q='';return paint();}
      const sg=e.target.closest('[data-tk]');if(sg){cur[sg.dataset.tk]=sg.dataset.tv;msg='';dd=false;return paint();}
      if(dd&&!e.target.closest('.tp-tte-dd')&&!e.target.closest('[data-tsave]')){dd=false;return paint();}
      if(e.target.closest('[data-tsave]'))return save();
    });
    bg.addEventListener('input',e=>{const t=e.target.closest('[data-tq]');if(!t)return;q=t.value;const pn=bg.querySelector('.tp-tte-pn');if(pn){pn.innerHTML=panelHtml();pn.scrollTop=0;}});
    bg.addEventListener('keydown',e=>{
      if(!e.target.closest||!e.target.closest('[data-tq]'))return;
      if(e.key==='Enter'){e.preventDefault();const m=matches();if(m.length){cur.md=new Set([m[0][0]]);msg='';dd=false;q='';paint();e.target.blur&&0;}}
      else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dd=false;q='';paint();}
    });
    swipeClose(bg,()=>{if(busy)return false;ttCloseEdit(bg);});
    paint();document.body.appendChild(bg);
    if(!ttCat.list||Date.now()-ttCat.at>864e5){ttCatLoad().then(ok=>{if(ok&&bg.isConnected)paint();else if(!ok)ttCatAsk().then(r=>{if(r&&bg.isConnected)paint();});});}
  }
  function ttFilter(btn){
    const box=btn.closest('[data-ttbox]');if(!box)return;const f=btn.dataset.ttf;
    box.querySelectorAll('[data-ttf]').forEach(b=>{const on=b===btn;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on);});
    box.querySelectorAll('.tp-tt-r').forEach(r=>{r.hidden=!(f==='all'||(f==='thu'?r.dataset.thu==='1':r.dataset.k===f));});
    box.querySelectorAll('[data-ttg]').forEach(g=>{g.hidden=!g.querySelector('.tp-tt-r:not([hidden])');});
  }
  /* b355: màn chờ có nút "Ẩn": thu thành viên nhỏ ở dưới, tác vụ vẫn chạy và hồ sơ thao tác được ngay.
     Ẩn được giữ cho tới khi viên báo kết quả tắt, để tác vụ nối tiếp không khóa màn hình lại. */
  const TP_PILL_OK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 12.5l3.2 3.2L17 9"/></svg>',TP_PILL_BAD='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v6M12 16.8h.01"/></svg>';
  function tpPill(el,state,text){
    let p=el.querySelector('[data-tp-pill]');
    if(!state){p?.remove();return;}
    if(!p){p=document.createElement('div');p.className='tp-load-pill';p.dataset.tpPill='';p.setAttribute('role','status');p.innerHTML='<i></i><span></span>';el.appendChild(p);}
    if(p.dataset.state!==state){p.dataset.state=state;p.querySelector('i').innerHTML=state==='ok'?TP_PILL_OK:state==='bad'?TP_PILL_BAD:'';}
    p.querySelector('span').textContent=text;
  }
  function tpLoadHide(el){
    const box=el.querySelector('[data-tp-load]');if(!el._tpLoadTasks?.size||!box||el._tpLoadHidden)return;
    el._tpLoadHidden=true;
    const card=box.querySelector('.tp-load-card'),from=card?.getBoundingClientRect();
    el._tpLoadRender();
    const pill=el.querySelector('[data-tp-pill]');
    if(!pill||!from?.width||!pill.animate||root.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return;
    // Viên nhỏ xuất phát từ đúng vị trí thẻ rồi trượt về chỗ của nó.
    const to=pill.getBoundingClientRect(),dx=from.left+from.width/2-to.left-to.width/2,dy=from.top+from.height/2-to.top-to.height/2;
    pill.animate([{transform:'translate('+dx+'px,'+dy+'px) scale('+from.width/to.width+')',opacity:.2},{transform:'none',opacity:1}],{duration:460,easing:'cubic-bezier(.22,.8,.24,1)'});
  }
  function tpLoadBegin(so,label){
    const el=dEl(),box=el?.querySelector('[data-tp-load]');
    if(!box||openSo!==so)return ()=>{};
    const sheet=el.querySelector('.rb-sheet');
    if(!el._tpLoadTasks){
      el._tpLoadTasks=new Map();
      // Chặn cả wheel/drag trên lớp phủ (kể cả Safari khi có cuộn quán tính).
      for(const type of ['wheel','touchmove'])box.addEventListener(type,e=>e.preventDefault(),{passive:false});
      box.querySelector('[data-tp-load-hide]')?.addEventListener?.('click',()=>tpLoadHide(el));
    }
    const tasks=el._tpLoadTasks,token=Symbol();
    const render=el._tpLoadRender=()=>{
      const busy=tasks.size>0,hidden=Boolean(el._tpLoadHidden);
      box.hidden=!busy||hidden;
      if(sheet)sheet.inert=busy&&!hidden;
      if(!busy)return;
      const now=tasks.values().next().value,t=box.querySelector('[data-tp-load-title]');if(t)t.textContent=now;
      if(hidden)tpPill(el,'run',now.replace(/ (hồ sơ|từ TPAX)$/,''));
    };
    if(!tasks.size)el._tpLoadFail=false;
    clearTimeout(el._tpPillT);if(!el._tpLoadHidden)tpPill(el);
    tasks.set(token,label);render();
    return (failed=false)=>{
      if(!tasks.delete(token))return;
      if(failed)el._tpLoadFail=true;
      render();
      if(tasks.size||!el._tpLoadHidden)return;
      const bad=el._tpLoadFail;
      tpPill(el,bad?'bad':'ok',bad?'Chưa tải được':label.includes('ảnh')?'Ảnh đã sẵn sàng':'Đã tải xong');
      el._tpPillT=setTimeout(()=>{el._tpLoadHidden=false;tpPill(el);},bad?3200:1600);
    };
  }
  async function loadExtra(so,localOnly=false,silent=false,renameOnly=false){
    const el=dEl(),requestId=Symbol();if(!el||openSo!==so)return false;el._tpExtraRequest=requestId;
    const stop=silent?()=>{}:tpLoadBegin(so,'Đang tải hồ sơ');let failed=false;
    try{
      const r=await client.from('tpax_claims').select('data,detail,detail_at,ton_that').eq('so_hs',so).maybeSingle();
      if(dEl()!==el||openSo!==so||el._tpExtraRequest!==requestId)return false;
      if(r.error||!r.data){failed=true;tpToast('Chưa tải được thông tin hồ sơ. Hãy mở lại hồ sơ để thử lại.');return false;}
      lastRec=r.data;recBySo[so]=r.data;stPaint(so);tagsPaint(so);if(typeof btdHead==='function')btdHead(so);if(!silent)ttRenameRecover(so);if(edDone[so]&&r.data.detail_at&&new Date(r.data.detail_at)>edDone[so]){delete edOver[so];delete edDone[so];}
      const tn=dEl()?.querySelector('[data-tn]');if(tn&&!edBusy&&edSec<0)tn.innerHTML=taiNanHtml(r.data);edLast(so);
      {const hd=dEl()?.querySelector('[data-hd]');if(hd)hd.innerHTML=hopDongHtml(r.data,rows.find(x=>x.so_hs===so));}
      rvPaint();dgPaint();if(!localOnly)gcnPrefetch(so);
      const tt=dEl()?.querySelector('[data-tt]');if(tt){ttRender(tt,r.data);phAttach(renameOnly);const c=dEl()?.querySelector('[data-cnt="dg"]');if(c&&Array.isArray(r.data.ton_that)){c.textContent=r.data.ton_that.length;c.hidden=!r.data.ton_that.length;}}
      return true;
    }catch(_){failed=true;if(openSo===so&&dEl())tpToast('Chưa tải được thông tin hồ sơ.');return false;}
    finally{stop(failed);}
  }
  let dvTab='tai_nan',inView='hd';
  const inSeg=()=>[['hd','Hợp đồng',TI.hop_dong],['tn','Thông tin tai nạn',TI.tai_nan]].map(([k,l,i])=>'<button type="button" role="tab" data-in-view="'+k+'" aria-selected="'+(inView===k)+'"><i aria-hidden="true">'+i+'</i><span>'+l+'</span>'+(k==='hd'?'<b class="tp-phi-tag" data-phi-tag hidden></b>':'')+'</button>').join('');
  /* b268: thẻ phí cạnh nút "Hợp đồng"; b272: thẻ nghiệp vụ VCX/TNDS dời từ thanh đầu vào thẻ đầu xanh đậm, ngay sau viên Số HS (.tp-hero-id). Logic đọc dữ liệu ở TascoTpaxHsbt (phiTag dùng chung cách đọc phí với dgAlerts). Không xác định được thì ẩn thẻ. */
  const TAGI={ok:'<path d="m5 12.5 4.2 4.2L19 7"/>',warn:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',bad:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.2M12 16.3h.01"/>',
    vcx:'<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/>',tnds:'<path d="M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3.5 20a5.5 5.5 0 0 1 11 0M16 5.3a3 3 0 0 1 0 5.4M18 14.5a5.5 5.5 0 0 1 2.5 5.5"/>'};
  TAGI.both=TAGI.vcx;TAGI.tnds=TAGI.vcx;   // b272: cả ba dùng icon khiên, phân biệt bằng màu (VCX xanh ngọc, TNDS tím)
  function tagSet(el,t,ic,lbl){
    if(!el)return;if(!t){if(!el.hidden){el.hidden=true;el.innerHTML='';el.className=el.className.replace(/\s?is-\S+/g,'');}return;}
    const html=svg(TAGI[ic]||'')+'<span>'+esc(t.t)+'</span>',cls=el.className.replace(/\s?is-\S+/g,'')+' is-'+t.k;
    if(el.innerHTML!==html)el.innerHTML=html;if(el.className!==cls)el.className=cls;el.hidden=false;el.title=t.s||'';el.setAttribute('aria-label',lbl+': '+t.t+(t.s?'. '+t.s:''));
  }
  function tagsPaint(so){
    const el=dEl(),H=root.TascoTpaxHsbt;if(!el||openSo!==so||!H)return;
    const rec=recBySo[so]||(lastRec&&lastRec.so_hs===so?lastRec:null),r=rows.find(x=>x.so_hs===so);
    let lh=null,phi=null;try{lh=H.lhGroup?.(rec,r)||null;phi=rec&&H.phiTag?H.phiTag(rec,Date.now()-new Date().getTimezoneOffset()*60000):null;}catch(_){}
    tagSet(el.querySelector('[data-lh-tag]'),lh,lh&&lh.k,'Nghiệp vụ');
    tagSet(el.querySelector('[data-phi-tag]'),phi,phi&&phi.k,'Phí bảo hiểm');
  }
  function inApply(){const el=dEl();if(!el)return;el.querySelectorAll('[data-in-view]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.inView===inView)));const hd=el.querySelector('[data-hd]'),tn=el.querySelector('[data-tn]');if(hd)hd.hidden=inView!=='hd';if(tn)tn.hidden=inView!=='tn';}
  /* b135: số hồ sơ TPAX trên thẻ đầu, bấm để sao chép */
  async function soCopy(v){let okc=false;try{await navigator.clipboard.writeText(v);okc=true;}catch(_){try{const t=document.createElement('textarea');t.value=v;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';document.body.appendChild(t);t.select();okc=document.execCommand('copy');t.remove();}catch(_){}}tpToast(okc?'Đã sao chép số hồ sơ '+v:'Không sao chép được, hãy giữ và chọn số hồ sơ để sao chép.');}
  const TI={hop_dong:svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>'),info:svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>'),tai_nan:svg('<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4m0 3h.01"/>'),ho_so:svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),dg:svg('<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/>'),bo_sung:svg('<path d="M12 3l1.9 4.6L18.5 9l-4.6 1.4L12 15l-1.9-4.6L5.5 9l4.6-1.4z"/><path d="M18.5 15.5l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>'),pasc:svg('<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>'),duyet:svg('<path d="M4 7h16M4 12h10M4 17h7"/><path d="m15 17 2 2 4-4"/>')};
  const dEl=()=>document.querySelector('.tp-detail');
  function setTab(k){
    const prev=dvTab;dvTab=k;const el=dEl();if(!el)return;
    el.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===k;b.classList.toggle('is-on',on);b.setAttribute('aria-selected',on);});
    /* b455: viên chỉ báo trượt tới tab đang chọn (tab Bổ sung nằm ở header thì ẩn viên) */
    {const bar=el.querySelector('.rm-dtabs');if(bar&&bar.style){const i=Array.from(bar.querySelectorAll('[data-tab]')).findIndex(b=>b.dataset.tab===k);bar.style.setProperty('--i',String(Math.max(0,i)));bar.classList.toggle('is-noind',i<0);}}
    const bs=el.querySelector('[data-bs-head]');if(bs){const on=k==='bo_sung';bs.classList.toggle('is-on',on);bs.setAttribute('aria-pressed',String(on));}
    el.querySelectorAll('[data-dp]').forEach(p=>{const on=p.dataset.dp===k;p.hidden=!on;if(on&&prev!==k&&p.classList){p.classList.remove('tp-dp-in');void p.offsetWidth;p.classList.add('tp-dp-in');}});
    const dock=el.querySelector('[data-dg-dock]');if(dock)dock.hidden=k!=='duyet'||!dock.firstElementChild;
    const rvd=el.querySelector('[data-rv-dock]');if(rvd)rvd.hidden=k!=='pasc'||!rvd.firstElementChild;
    /* b455: mỗi tab nhớ chỗ đang cuộn; tab mới mở thì giữ khung đầu đã cuộn khuất, không nhảy về đầu */
    {const body=el.querySelector('.rb-body');if(body){const m=body._sc||(body._sc={});if(prev&&prev!==k)m[prev]=body.scrollTop;
      const hero=el.querySelector('.tp-hero'),cap=hero?hero.offsetTop+hero.offsetHeight:0;
      body.scrollTo({top:prev===k?body.scrollTop:m[k]!=null?m[k]:Math.min(body.scrollTop||0,cap)});}}
    if(typeof posSave==='function')posSave();if(k==='ho_so'||k==='duyet')gcnPrefetch(openSo);
    cdShow(el,k);
    const top=el.querySelector('[data-dg-top]');if(top)top.hidden=k!=='duyet'||!top.firstElementChild;
    if(k==='duyet'&&typeof dgPaint==='function')dgPaint();
    if(k==='pasc'&&typeof rvPaint==='function')rvPaint();   // trạng thái có thể vừa đổi: khóa / mở đúng bước
  }
  /* b467: thẻ Video nằm ngay dưới thẻ "Giấy tờ bắt buộc" ở bước Giấy tờ; tab Giấy tờ thì dưới Ảnh cấp đơn.
     Chỉ chuyển chỗ đúng một khung, nên tab vẽ lại không mất trạng thái đang lấy video. */
  function vdPlace(el,k){
    const vd=el._vd||(el._vd=el.querySelector('[data-tp-video]'));if(!vd)return;
    const box=k==='duyet'?el.querySelector('[data-dg]'):null,slot=box?.querySelector('[data-vd-slot]'),home=el.querySelector('[data-tp-cd]');
    if(slot){if(vd.parentNode!==slot.parentNode||slot.nextSibling!==vd)slot.after(vd);}
    else if(home&&home.nextSibling!==vd)home.after?.(vd);
    vd.hidden=!(k==='ho_so'||k==='duyet')||(!slot&&!!box?.querySelector('.tp-dg-steps'));
    if(!vd.hidden&&client)root.TascoTpaxVideo?.mount({host:vd,so:openSo,client,checkRelay:tpRefreshRelay,wait:phWait,plate:el.querySelector('.rb-sh-t h3')?.textContent||''});
  }
  /* b248: ảnh cấp đơn (ERP) hiện ở tab Giấy tờ và Duyệt giá */
  function cdShow(el,k){
    vdPlace(el,k);
    const host=el.querySelector('[data-tp-cd]');if(!host)return;
    host.hidden=!(k==='ho_so'||k==='duyet');
    if(!host.hidden&&client)root.TascoTpaxErp?.mount({host,so:openSo,client,checkRelay:tpRefreshRelay,wait:phWait});
  }
  const REFRESH_ZONE='TPAX/SYNC/ZONE';
  const refreshOps=new Map();
  const refreshIcons={reload:'<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/></svg>',sync:'<svg class="ws-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 7h12l-4-4m4 4-4 4M17 17H5l4 4m-4-4 4-4"/></svg>'};
  function tpRefreshControls(){
    for(const [scope,box] of [['zone',ov],['case',dEl()]]){
      if(!box)continue;
      const key=scope==='zone'?REFRESH_ZONE:openSo,op=refreshOps.get(key);
      if(scope==='zone'){const live=box.querySelector?.('[data-tp-live]'),progress=live?.querySelector('[data-tp-refresh-progress]');if(live&&progress){live.classList.toggle('is-refreshing',Boolean(op));progress.textContent=op==='sync'?'Đang đồng bộ…':op==='reload'?'Đang tải lại…':'';}}
      if(scope==='case'){const trigger=box.querySelector('[data-head-toggle]');if(trigger){trigger.classList.toggle('is-refreshing',Boolean(op));trigger.setAttribute('aria-busy',String(Boolean(op)));trigger.setAttribute('aria-label',op==='sync'?'Công cụ hồ sơ, đang đồng bộ':op==='reload'?'Công cụ hồ sơ, đang tải lại':'Công cụ hồ sơ');}}
      box.querySelectorAll('[data-tp-refresh]').forEach(b=>{
        const mode=b.dataset.tpRefresh,active=op===mode;
        b.disabled=Boolean(op);b.classList.toggle('is-busy',active);b.setAttribute('aria-busy',String(active));
        const verb=mode==='sync'?'Đồng bộ ngay':'Tải lại dữ liệu',busy=mode==='sync'?'Đang đồng bộ…':'Đang tải lại…';
        const t=b.querySelector('[data-tp-refresh-label]');if(t)t.textContent=scope==='zone'?(mode==='sync'?'Đồng bộ':'Tải lại'):(active?busy:verb);
        if(scope==='zone'){b.setAttribute('aria-label',active?busy:verb);b.title=active?busy:verb;}
      });
    }
  }
  /* b275: duyệt xong (hoặc trả hồ sơ) thì đổi trạng thái hồ sơ ngay.
     Không tự đoán trạng thái mới: nhãn hiện "Đang cập nhật trạng thái…" trong lúc máy trung gian đồng bộ đúng hồ sơ này từ TPAX
     (lệnh như nút Đồng bộ ngay, không che màn hình), rồi đọc lại danh sách và chi tiết. Đồng bộ lỗi thì hỏi lại trạng thái hồ sơ 10 giây một lần, tối đa 2 phút. */
  async function dgStatusAfter(so){
    if(!so||stSyncing.has(so)||refreshOps.has(so))return;
    const before=rows.find(x=>x.so_hs===so)?.trang_thai||'';
    stSyncing.add(so);refreshOps.set(so,'sync');stPaint(so);tpRefreshControls();
    let fresh=false;
    try{
      await tpRequestSourceSync('case',so);
      fresh=await load(true,true);
      if(fresh&&openSo===so&&dEl()){tpRefreshHero(so);await loadExtra(so,true,true);}
    }catch(_){}
    if(!fresh){
      for(let i=0;i<12;i++){
        await new Promise(r=>setTimeout(r,10000));
        try{
          const q=await client.from('tpax_claims').select('ma:data->>ma_trang_thai,trang_thai').eq('so_hs',so).maybeSingle();
          const t=clean(q.data?.trang_thai||'');if(q.error||!t||t===before)continue;
          const row=rows.find(x=>x.so_hs===so);if(row)row.trang_thai=t;if(recBySo[so]?.data)recBySo[so].data.ma_trang_thai=q.data.ma;
          fresh=true;break;
        }catch(_){}
      }
      if(fresh)await load(true,true).catch(()=>{});
    }
    stSyncing.delete(so);refreshOps.delete(so);tpRefreshControls();
    if(openSo===so&&dEl()){tpRefreshHero(so);stPaint(so);}
    if(fresh&&openSo===so&&typeof btdKick==='function')btdKick(so,true);   // b279: tài liệu bồi thường sinh ra sau khi duyệt
    if(!fresh&&openSo===so)tpToast('Đã duyệt, nhưng chưa đọc được trạng thái mới từ TPAX. Bấm Đồng bộ ngay để cập nhật.');
  }
  function tpRefreshHero(so){
    const el=dEl(),r=rows.find(x=>x.so_hs===so);if(!el||openSo!==so||!r)return false;
    const pct=Math.max(0,Math.min(100,Number(r.pt_hoan_thanh)||0));
    const set=(sel,v)=>{const a=el.querySelector(sel);if(a)a.textContent=v;};
    set('.rb-sh-t h3',r.bien_xe||r.so_hs);set('.rm-gname',r.gara||r.ten_kh||'—');
    {const dp=el.querySelector('[data-hero-dp]');if(dp)dp.innerHTML=dpHtml(r);}
    stPaint(so);if(typeof btdHead==='function')btdHead(so);if(typeof mailHead==='function')void mailHead(so);
    const bar=el.querySelector('.rm-hbar .rm-bar i');if(bar)bar.style.width=pct+'%';
    set('.rm-dv-hs b','Xử lý '+pct+'%');set('.rm-dv-hs span',gname(r.gdv)+' · '+dmy(r.ngay_mo));
    el.querySelector('.rb-sheet')?.setAttribute('aria-label','Hồ sơ '+(r.bien_xe||r.so_hs));
    return true;
  }
  async function tpRefreshRelay(minPatch=104){
    const [d,r]=await Promise.all([client.from('tpax_devices').select('id,name,version,tpax_open,last_seen').order('last_seen',{ascending:false}).limit(20),client.from('tpax_relay').select('device_id').eq('k','relay').maybeSingle()]);
    if(d.error||r.error)throw Error('Chưa kiểm tra được máy trung gian.');
    const list=d.data||[],id=r.data?.device_id||'',state=RP()?.relayState(list,id);
    if(!state?.ok)throw Error(state?.why||'Máy trung gian chưa sẵn sàng.');
    const dev=id?list.find(x=>x.id===id):list.find(x=>(x.name||x.id)===state.name),v=String(dev?.version||'').split('.').map(Number);
    if(!(v[0]>1||v[0]===1&&(v[1]>35||v[1]===35&&v[2]>=minPatch)))throw Error('Cần extension 1.35.'+minPatch+' trở lên.');
  }
  async function tpRequestSourceSync(scope,so){
    await tpRefreshRelay();
    const key=scope==='zone'?REFRESH_ZONE:so;
    const pending=await client.from('tpax_jobs').select('id').eq('kind','photos_list').eq('so_hs',key).eq('changes->>tpax_sync_now',scope).in('status',['pending','running']).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(pending.error)throw pending.error;
    let id=pending.data?.id;
    if(!id){const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:key,changes:{tpax_sync_now:scope}}).select('id').single();if(r.error)throw r.error;id=r.data.id;}
    const w=await phWait(id,240,2000);if(!w.ok)throw Error(w.msg);
    let out;try{out=JSON.parse(w.msg);}catch(_){throw Error('Máy trung gian chưa xác nhận đã đồng bộ.');}
    if(out.v!==1||out.scope!==scope||(scope==='case'&&out.so!==so))throw Error('Kết quả đồng bộ không khớp phạm vi.');
    return out;
  }
  // Đồng bộ trong một hồ sơ dùng lớp phủ navy như tải ảnh; đồng bộ danh sách chạy tại chỗ, không khóa màn hình.
  function tpRefreshOverlayBegin(scope,so){
    if(scope!=='case')return ()=>{};const stop=tpLoadBegin(so,'Đang đồng bộ hồ sơ');return ok=>stop(ok===false);
  }
  let syncDoneT=0;
  function tpZoneFx(){
    const page=ov?.querySelector?.('#tpaxPage');if(!page)return ()=>{};
    clearTimeout(syncDoneT);page.classList.remove('tp-synced');page.classList.add('tp-syncing');
    const sec=page.querySelector('[data-tp-sec]'),t0=Date.now(),tick=()=>{if(sec)sec.textContent=Math.floor((Date.now()-t0)/1000)+' giây';};
    tick();const timer=setInterval(tick,1000);
    return ok=>{clearInterval(timer);if(sec)sec.textContent='';page.classList.remove('tp-syncing');if(ok){page.classList.add('tp-synced');syncDoneT=setTimeout(()=>page.classList.remove('tp-synced'),2200);}};
  }
  async function tpRefreshAction(mode,scope){
    if(!['reload','sync'].includes(mode)||!['zone','case'].includes(scope))return;
    const so=scope==='case'?openSo:'',key=scope==='zone'?REFRESH_ZONE:so;
    if(!key||refreshOps.has(key))return;
    if(so&&(edBusy||edSec>=0))return tpToast('Lưu hoặc hủy thông tin đang sửa trước khi tải lại.');
    refreshOps.set(key,mode);tpRefreshControls();
    let stop=()=>{},done=false;
    try{
      if(mode==='sync')stop=scope==='zone'?tpZoneFx():tpRefreshOverlayBegin(scope,so);
      const result=mode==='sync'?await tpRequestSourceSync(scope,so):null;
      // Read the mirror after the relay confirms success (never treat queueing as success).
      if(!await load(true,true))throw Error(err||'Chưa đọc được dữ liệu đồng bộ.');
      if(so&&openSo===so&&dEl()){
        if(!tpRefreshHero(so))throw Error('Hồ sơ không còn trong danh sách Zone.');
        const sc=dEl().querySelector('.rb-body')?.scrollTop;
        const detailOK=await loadExtra(so,true);
        if(openSo===so&&dEl()&&!detailOK)throw Error('Chưa tải lại được chi tiết hồ sơ.');
        if(openSo===so&&dEl()&&sc!=null)dEl().querySelector('.rb-body').scrollTop=sc;
      }
      if(ov&&!ov.hidden)tpToast(mode==='reload'?'Đã tải lại dữ liệu đang có trên app.':result?.partial?'Đã đồng bộ thông tin; chưa đọc được bảng tổn thất.':scope==='zone'?'Đã đồng bộ '+result.total+' hồ sơ từ TPAX.':'Đã đồng bộ hồ sơ từ TPAX.');
      done=true;
    }catch(e){if(ov&&!ov.hidden)tpToast(anMsg(e)||'Không thể cập nhật dữ liệu.');}
    finally{stop(done);refreshOps.delete(key);tpRefreshControls();}
  }
  function tpRefreshBtnHtml(mode,l,full,inner){
    return '<button type="button" class="tp-refresh-btn is-'+mode+'" data-tp-refresh="'+mode+'" data-tp-refresh-scope="zone" aria-label="'+full+'" title="'+full+'">'+(inner||refreshIcons[mode])+'<span data-tp-refresh-label>'+l+'</span></button>';
  }
  /* b337: nút đồng bộ nằm trong ô tìm; hai mũi tên trượt ngược chiều khi đang chạy, xong thì vẽ dấu ✓ */
  function tpSyncBtnHtml(){
    const a=(c,d)=>'<svg class="'+c+'" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path '+d+'/></svg>';
    return tpRefreshBtnHtml('sync','Đồng bộ','Đồng bộ ngay',a('tp-a1','d="M4 9h15l-4-4"')+a('tp-a2','d="M20 15H5l4 4"')+a('tp-ck','pathLength="1" d="m5 12.5 4.5 4.5L19 7.5"'))
      +tpRingHtml();
  }
  /* b367: vệt sáng quanh ô tìm. Nhiều lớp nét chồng nhau, chung một đầu, nên đuôi mờ dần đều thay vì hai đoạn cứng.
     animation-delay = (độ dài - 100)% của chu kỳ 2.2s để các lớp trùng đầu */
  function tpRingHtml(){
    const rect=(cls,len)=>'<rect class="'+cls+'" width="100%" height="100%" rx="15" pathLength="100"'+(len?' style="stroke-dasharray:'+len+' '+(100-len)+';animation-delay:'+((len-100)*.022).toFixed(3)+'s"':'')+'/>';
    return '<svg class="tp-ring" aria-hidden="true">'+rect('rt')+Array.from({length:16},(_,i)=>rect('rc',40-2.5*i)).join('')+rect('rh',.6)+rect('rf')+'</svg>';
  }
  function tpRefreshListHtml(){
    return '<div class="tp-refresh-bar"><div class="dr-live" data-tp-live role="status"><i aria-hidden="true"></i><b></b><span data-tp-refresh-progress></span></div><div class="dr-count" data-tp-count></div><em data-tp-sec aria-hidden="true"></em><div class="tp-refresh-actions" role="group" aria-label="Cập nhật dữ liệu hồ sơ">'+tpRefreshBtnHtml('reload','Tải lại','Tải lại dữ liệu')+'</div></div>';
  }
  /* Menu công cụ thu gọn: giữ nguyên các data-action của header, không đổi nghiệp vụ. */
  /* ---------- b227: Lịch sử & chat hồ sơ ----------
     Máy trung gian đọc "Quá trình giải quyết" và "Trao đổi hồ sơ" (lệnh claim_log), lưu tpax_catalog k='ls:'+số hồ sơ. Gửi tin dùng lệnh claim_chat.
     Mở bảng: hiện ngay bản đã đọc lần trước rồi tự đọc bản mới. Đang xem chat thì 45 giây đọc lại một lần. */
  const lgS=new Map(),lgGet=so=>{if(!lgS.has(so))lgS.set(so,{v:null,busy:false,msg:'',pend:[],draft:'',att:[],file:new Map(),pull:false});return lgS.get(so);};
  let lgUi=null,lgId=0;
  const lgSeen=(so,n)=>{try{if(n!=null)localStorage.setItem('tp_lg_seen:'+so,String(n));const x=localStorage.getItem('tp_lg_seen:'+so);return x==null?null:Number(x);}catch(_){return null;}};
  function lgBadge(so){
    const em=openSo===so&&dEl()?.querySelector('[data-lg-cnt]');if(!em)return;
    const n=root.TascoTpaxLog?.unread(lgGet(so).v,lgSeen(so))||0;em.textContent=n>99?'99+':n;em.hidden=!n;em.parentNode?.setAttribute('aria-label','Chat hồ sơ'+(n?' · '+n+' tin mới':''));
  }
  async function lgLoad(so){
    const r=await client.from('tpax_catalog').select('v').eq('k','ls:'+so).maybeSingle();
    if(r.error)return false;const st=lgGet(so);if(r.data?.v)st.v=r.data.v;lgBadge(so);if(lgUi?.so===so)lgUi.paint();return true;
  }
  const lgErr=m=>/Chưa gửi\.$/.test(m)?m:/Extension trên máy trung gian|chưa nhận loại lệnh/.test(m)?'Extension trên máy trung gian là bản cũ, cần bản 1.35.125. Hãy tải lại extension rồi F5 tab TPAX.':m;
  async function lgFetch(so){
    const st=lgGet(so);if(st.busy||openSo!==so)return;
    st.busy=true;st.msg='';lgUi?.head();
    try{const w=await dgJob('claim_log',{},40);if(!w.ok)throw Error(lgErr(w.msg));if(!await lgLoad(so))throw Error('Không tải được dữ liệu vừa đọc.');}
    catch(e){st.msg=lgErr(String(e?.message||e));}
    st.busy=false;if(lgUi?.so===so)lgUi.paint();
  }
  /* Ảnh / tệp trong tin: máy trung gian lấy từ TPAX vào kho riêng tpax-chat, app mở bằng đường dẫn có hạn 1 giờ.
     Tự lấy tối đa 12 tệp mới nhất mỗi lần xem, tệp cũ hơn bấm mới tải. */
  async function lgFiles(so,only){
    const L=root.TascoTpaxLog,st=lgGet(so);if(st.pull||lgUi?.so!==so)return;
    const now=Date.now(),all=L.filesIn(so,st.v),fresh=p=>{const x=st.file.get(p);return x?.url&&now-x.at<50*60000;};
    let need=all.filter(x=>!fresh(x.p)&&(only?x.p===only:!(st.file.get(x.p)?.err||st.file.get(x.p)?.idle)));if(!need.length)return;
    st.pull=true;const draw=()=>{if(lgUi?.so===so)lgUi.paint();};
    const sign=async list=>{
      const r=await client.storage.from('tpax-chat').createSignedUrls(list.map(x=>x.p),3600);if(r.error)return list;
      const u=new Map((r.data||[]).filter(d=>d.signedUrl&&!d.error).map(d=>[d.path,d.signedUrl]));
      list.forEach(x=>{if(u.has(x.p))st.file.set(x.p,{url:u.get(x.p),at:Date.now()});});return list.filter(x=>!u.has(x.p));
    };
    try{
      need=await sign(need);if(!only){need.slice(0,-12).forEach(x=>st.file.set(x.p,{idle:true}));need=need.slice(-12);}
      if(need.length&&openSo===so){
        need.forEach(x=>st.file.set(x.p,{busy:true}));draw();
        let m='';try{const w=await dgJob('claim_file',{want:need.map(x=>[x.m.id,x.f.s,x.f.n])},80);if(!w.ok)m=lgErr(w.msg);}catch(e){m=lgErr(String(e?.message||e));}
        (await sign(need)).forEach(x=>st.file.set(x.p,{err:true}));
        if(m&&only)tpToast(m);else if(/bản cũ/.test(m))st.msg=m;
      }
    }catch(_){need.forEach(x=>{if(!st.file.get(x.p)?.url)st.file.set(x.p,{err:true});});}
    st.pull=false;draw();
  }
  function lgView(so,p){
    const L=root.TascoTpaxLog,st=lgGet(so),url=x=>st.file.get(x.p)?.url;
    const items=L.filesIn(so,st.v).filter(x=>L.isImg(x.f.n)&&url(x)).map(x=>({id:x.p,url:url(x),preview:url(x),title:x.f.n,captured_at:L.when(x.m.t).ts?new Date(L.when(x.m.t).ts-7*36e5).toISOString():undefined,category:'Chat hồ sơ'}));
    if(!items.some(i=>i.id===p))return;
    if(root.TascoPhotoViewer)root.TascoPhotoViewer.open({items,id:p,total:items.length,theme:'mobile',email:'',restoreFocus(){}});else root.open(items.find(i=>i.id===p).url,'_blank');
  }
  /* Giới hạn của TPAX: 5 tệp mỗi tin, 10 MB mỗi tệp, chỉ ảnh / PDF / Word / Excel */
  async function lgAttach(so,files){
    const L=root.TascoTpaxLog,st=lgGet(so);
    for(const f of files){
      if(st.att.length>=5){tpToast('Mỗi tin gửi tối đa 5 tệp.');break;}
      let a={id:++lgId,n:f.name,blob:f,t:upMime(f)};
      try{
        if(/^image\//.test(a.t)){
          if(/^image\/(jpeg|png)$/.test(a.t)){const r=await upPrep(f,true,'ho_so');a={...a,n:r.name,blob:r.blob,t:r.mime};}
          else if(a.t!=='image/gif'){const c=document.createElement('canvas'),b=await createImageBitmap(f),k=Math.min(1,2200/Math.max(b.width,b.height));c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);b.close?.();const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.86));c.width=c.height=0;if(!o)throw 0;a={...a,n:f.name.replace(/\.[^.]*$/,'')+'.jpg',blob:o,t:'image/jpeg'};}
          if(!L.isImg(a.n))a.n+=a.t==='image/png'?'.png':a.t==='image/gif'?'.gif':'.jpg';
          a.url=URL.createObjectURL(a.blob);
        }else{const x=L.extOf(f.name);if(!LG_MIME[x])throw 0;a.t=LG_MIME[x];}
      }catch(_){tpToast('Không gửi được "'+f.name+'". Chỉ nhận ảnh, PDF, Word, Excel.');continue;}
      if(!a.blob.size||a.blob.size>10*1024*1024){if(a.url)URL.revokeObjectURL(a.url);tpToast('"'+f.name+'" vượt quá 10 MB.');continue;}
      st.att.push(a);if(lgUi?.so===so)lgUi.atts();
    }
  }
  const LG_MIME={pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xls:'application/vnd.ms-excel',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
  /* Bản cũ bỏ qua tệp và chỉ gửi phần chữ, nên phải chặn trước khi gửi */
  async function lgOld(){
    const k=await client.from('tpax_relay').select('device_id').limit(1).maybeSingle(),id=k.data?.device_id;if(!id)return false;
    const d=await client.from('tpax_devices').select('version').eq('id',id).maybeSingle(),v=String(d.data?.version||'').split('.').map(Number);
    return v.length===3&&(v[0]-1||v[1]-35||v[2]-125)<0;
  }
  async function lgSend(so,text,att=[]){
    const st=lgGet(so),L=root.TascoTpaxLog,p={id:++lgId,x:text,f:att,st:'send',msg:''};st.pend.push(p);lgUi?.paint(true);const sent=[];
    try{
      if(att.length&&await lgOld())throw Error('Extension trên máy trung gian là bản cũ nên chưa gửi được tệp. Hãy tải lại extension (bản 1.35.125) rồi F5 tab TPAX. Chưa gửi.');
      /* Tệp lên kho tạm trước, máy trung gian lấy gửi vào TPAX rồi tự xóa */
      const tag='up/'+L.slug(so)+'/'+Date.now()+'_'+p.id+'_';
      for(const [i,a] of att.entries()){
        p.msg='Đang tải tệp '+(i+1)+'/'+att.length+'…';if(lgUi?.so===so)lgUi.paint();
        const f=tag+i+'.'+(L.extOf(a.n)||'jpg'),r=await client.storage.from('tpax-chat').upload(f,a.blob,{contentType:a.t,upsert:false});
        if(r.error)throw Error('Chưa tải được "'+a.n+'" lên. Kiểm tra mạng rồi gửi lại.');sent.push({p:f,n:a.n});
      }
      if(openSo!==so)throw Error('Đã rời hồ sơ nên chưa gửi.');
      p.msg='Đang gửi…';if(lgUi?.so===so)lgUi.paint();
      const w=await dgJob('claim_chat',sent.length?{text,files:sent}:{text},sent.length?160:60);sent.queued=true;if(!w.ok)throw Error(lgErr(w.msg));
      if(/tệp lỗi/.test(w.msg||''))tpToast(w.msg);
      await lgLoad(so);st.pend=st.pend.filter(x=>x!==p);att.forEach(a=>a.url&&URL.revokeObjectURL(a.url));
    }catch(e){
      if(sent.length&&!sent.queued)client.storage.from('tpax-chat').remove(sent.map(x=>x.p)).catch(()=>{});
      /* Không chắc tin đã tới TPAX: không mời gửi lại, để người dùng tải lại chat kiểm tra trước */
      const m=String(e?.message||e);p.st=/Chưa rõ|Chờ quá lâu|Không rõ kết quả/.test(m)?'unk':'err';p.msg=p.st==='unk'?'Chưa rõ đã gửi chưa. Bấm tải lại để kiểm tra trước khi gửi lại.':m;
    }
    if(lgUi?.so===so)lgUi.paint(true);
  }
  function lgOpen(tab){
    const so=openSo,L=root.TascoTpaxLog;if(!so||!L||lgUi)return;
    const st=lgGet(so),r=rows.find(x=>x.so_hs===so)||{};let kind='',q='',timer=0,left=20,closed=false;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-lg-sheet';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Lịch sử và chat hồ sơ"><div class="tp-lg-top"><div class="dr-sheet-h"><i class="tp-lg-ic" data-lg-ic aria-hidden="true"></i><h4><span data-lg-title></span><small data-lg-at></small></h4><button type="button" class="tp-lg-re" data-lg-re aria-label="Đọc lại từ TPAX">'+refreshIcons.reload+'</button><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'
      +'<div class="tp-lg-hero"><div><u>HỒ SƠ TPAX</u><b>'+esc(r.bien_xe||so)+'</b><span>'+esc(so)+'</span></div>'+(r.trang_thai?'<em style="--h:'+hue(r.trang_thai)+'">'+esc(r.trang_thai)+'</em>':'')+'</div>'
      +'<div class="tp-lg-seg" role="tablist"><button type="button" role="tab" data-lg-t="ls">'+I.hist+'Lịch sử<em data-lg-n="ls" hidden></em></button><button type="button" role="tab" data-lg-t="chat">'+I.chat+'Chat hồ sơ<em data-lg-n="chat" hidden></em></button></div></div><p class="tp-lg-warn" data-lg-msg role="status" hidden></p>'
      +'<div class="tp-lg-f" data-lg-f><label><span aria-hidden="true">'+I.search+'</span><input type="search" data-lg-q placeholder="Tìm nội dung, người thao tác" aria-label="Tìm trong lịch sử" autocomplete="off"></label><div class="tp-lg-chips" data-lg-chips></div></div>'
      +'<div class="tp-lg-b" data-lg-b></div>'
      +'<div class="tp-lg-c" data-lg-c><div class="tp-lg-at" data-lg-at2 hidden></div><div class="tp-lg-add"><label aria-label="Gửi ảnh">'+I.imgs+'<input type="file" accept="image/*" multiple data-lg-pick="img" hidden></label><label aria-label="Gửi tệp PDF, Word, Excel">'+svg('<path d="m20 11-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8L12.5 3a3.7 3.7 0 0 1 5.2 5.2L9.2 16.7a1.8 1.8 0 0 1-2.6-2.6L14 6.7"/>')+'<input type="file" accept=".pdf,.doc,.docx,.xls,.xlsx" multiple data-lg-doc hidden></label></div><textarea rows="1" maxlength="2000" data-lg-in placeholder="Nhập tin nhắn" aria-label="Nội dung trao đổi"></textarea><button type="button" data-lg-go aria-label="Gửi vào chat hồ sơ" disabled>'+svg('<path d="M4 12 20 4l-5 16-3.5-6.5z"/><path d="m11.5 13.5 4-4"/>')+'</button><small data-lg-me></small></div></div>';
    document.body.appendChild(bg);const release=rpPickerViewport(bg),$=k=>bg.querySelector('[data-lg-'+k+']'),box=$('b'),inp=$('in');
    const grow=()=>{inp.style.height='auto';inp.style.height=Math.min(120,inp.scrollHeight)+'px';$('go').disabled=!inp.value.trim()&&!st.att.length;};
    const atts=()=>{const b=$('at2');b.hidden=!st.att.length;b.innerHTML=st.att.map(a=>'<div class="tp-lg-a'+(a.url?'':' is-doc')+'">'+(a.url?'<img src="'+a.url+'" alt="">':'<b>'+esc(L.extOf(a.n).toUpperCase())+'</b><span>'+esc(a.n)+'</span>')+'<button type="button" data-lg-rm="'+a.id+'" aria-label="Bỏ '+esc(a.n)+'">'+I.x+'</button></div>').join('');grow();};
    const head=()=>{
      $('at').textContent=st.busy?'Đang đọc từ TPAX…':st.v?.at?'Cập nhật '+L.ago(st.v.at):'Chưa đọc từ TPAX';$('re').disabled=st.busy;$('re').classList.toggle('is-on',st.busy);
      const v=st.v,part=v?.err?.[tab==='ls'?'ls':'chat'],m=st.msg||(part?'TPAX chưa trả '+(tab==='ls'?'lịch sử':'tin nhắn')+': '+part:'')||(tab==='chat'&&(v?.chat||[]).some(x=>!x.id)?'Extension trên máy trung gian là bản cũ nên chưa lấy được ảnh, tệp. Hãy tải lại extension (bản 1.35.125) rồi F5 tab TPAX.':'');
      $('msg').textContent=m;$('msg').hidden=!m;
    };
    const paint=bottom=>{
      if(closed)return;const v=st.v,chat=tab==='chat';head();
      bg.querySelectorAll('[data-lg-t]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.lgT===tab)));
      if($('ic').dataset.t!==tab){$('ic').dataset.t=tab;$('ic').innerHTML=chat?I.chat:I.hist;$('title').textContent=chat?'Chat hồ sơ':'Lịch sử hồ sơ';}
      bg.querySelectorAll('[data-lg-n]').forEach(e=>{const n=e.dataset.lgN==='ls'?(v?.ls||[]).length:L.mark(v);e.textContent=n;e.hidden=!n;});
      $('f').hidden=chat;$('c').hidden=!chat;
      const near=box.scrollHeight-box.scrollTop-box.clientHeight<80,top=box.scrollTop;
      const wait=!v&&(st.busy||!st.msg);
      const h=wait?'<div class="dr-skel"><i></i><i></i><i></i></div>':chat?L.chatHtml(v,st.pend,undefined,so,p=>st.file.get(p)):L.eventsHtml(v?.ls,{kind,q});
      if(box.dataset.h!==tab||box._h!==h){box.innerHTML=h;box._h=h;box.scrollTop=chat&&(bottom||near||box.dataset.h!==tab)?box.scrollHeight:box.dataset.h===tab?top:0;box.dataset.h=tab;}
      if(chat){$('me').textContent=v?.me?'Gửi bằng tài khoản '+gname(v.me)+' trên máy trung gian':'Gửi bằng tài khoản TPAX trên máy trung gian';if(v?.chat){lgSeen(so,L.mark(v));lgBadge(so);if(!st.pull)setTimeout(()=>{if(!closed)void lgFiles(so);},0);}}
      else $('chips').innerHTML=L.chipsHtml(v?.ls,kind);
    };
    const go=t=>{tab=t;paint(true);};
    const shut=()=>{if(closed)return;closed=true;clearInterval(timer);st.draft=inp.value;lgUi=null;release();bg.remove();};
    lgUi={so,paint,head,shut,atts};
    const send=()=>{const t=inp.value.trim(),a=st.att;if(!t&&!a.length)return;inp.value='';st.draft='';st.att=[];atts();void lgSend(so,t,a);};
    bg.addEventListener('pointerdown',e=>{if(e.target.closest('[data-lg-go]'))e.preventDefault();});   // giữ bàn phím mở khi bấm Gửi
    bg.addEventListener('click',e=>{
      const c=k=>e.target.closest('[data-lg-'+k+']');let b;
      if(e.target===bg||e.target.closest('[data-x]'))return shut();
      if((b=c('t')))return go(b.dataset.lgT);
      if(c('redo')){const p=st.pend.find(x=>x.id===Number(c('redo').dataset.lgRedo));if(p){st.pend=st.pend.filter(x=>x!==p);inp.value=[inp.value.trim(),p.x].filter(Boolean).join('\n');st.att=[...st.att,...(p.f||[])].slice(0,5);atts();paint(true);inp.focus();}return;}
      if(c('re')){st.pend=st.pend.filter(p=>p.st!=='unk');left=20;return void lgFetch(so);}
      if((b=c('k'))){kind=b.dataset.lgK;box.scrollTop=0;return paint();}
      if((b=c('rm'))){const a=st.att.find(x=>x.id===Number(b.dataset.lgRm));if(a?.url)URL.revokeObjectURL(a.url);st.att=st.att.filter(x=>x!==a);return atts();}
      if((b=c('img')))return lgView(so,b.dataset.lgImg);
      if((b=c('get')))return void lgFiles(so,b.dataset.lgGet);
      if(c('go'))send();
    });
    bg.addEventListener('input',e=>{if(e.target===inp)grow();else if(e.target.matches('[data-lg-q]')){q=e.target.value;paint();}});
    bg.addEventListener('change',e=>{if(!e.target.matches('[data-lg-pick],[data-lg-doc]'))return;const fs=[...e.target.files];e.target.value='';void lgAttach(so,fs);});
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();shut();}else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&e.target===inp){e.preventDefault();send();}});
    swipeClose(bg,shut);
    timer=setInterval(()=>{if(openSo!==so)return shut();if(tab!=='chat'||document.hidden||st.busy||left<=0)return;left--;void lgFetch(so);},45000);
    inp.value=st.draft;paint(true);atts();
    lgLoad(so).finally(()=>{if(!closed&&!(Date.now()-Date.parse(st.v?.at)<15000))void lgFetch(so);});
  }
  function tpHeadMenuHtml(){
    const item=(attr,icon,label,tail='')=>'<button type="button" class="tp-head-item" '+attr+'><i aria-hidden="true">'+icon+'</i><span>'+label+'</span>'+tail+'</button>';
    const dots='<svg class="ws-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.75"/><circle cx="12" cy="12" r="1.75"/><circle cx="19" cy="12" r="1.75"/></svg>';
    return '<div class="tp-head-actions" data-head-actions><button type="button" class="rb-ic tp-head-trigger" data-btd-head aria-label="Tài liệu bồi thường" aria-haspopup="dialog" hidden><svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg></button><button type="button" class="rb-ic tp-head-trigger" data-lg-open="ls" aria-label="Lịch sử thay đổi hồ sơ" aria-haspopup="dialog">'+I.hist+'</button><button type="button" class="rb-ic tp-head-trigger" data-lg-open="chat" aria-label="Chat hồ sơ" aria-haspopup="dialog">'+I.chat+'<em data-lg-cnt hidden></em></button><button type="button" class="rb-ic tp-head-trigger" data-head-toggle aria-label="Công cụ hồ sơ" aria-expanded="false" aria-controls="tp-head-menu">'+dots+'<em data-head-count hidden></em></button><div class="tp-head-menu" id="tp-head-menu" role="group" aria-label="Công cụ hồ sơ" data-head-menu hidden><small class="tp-head-caption">Công cụ hồ sơ</small>'+
      item('data-tp-refresh="reload" data-tp-refresh-scope="case" aria-label="Tải lại dữ liệu đã có trên app"',refreshIcons.reload,'<span data-tp-refresh-label>Tải lại dữ liệu</span>')+
      item('data-tp-refresh="sync" data-tp-refresh-scope="case" aria-label="Đồng bộ ngay hồ sơ này từ TPAX"',refreshIcons.sync,'<span data-tp-refresh-label>Đồng bộ ngay</span>')+
      item('data-ph-load aria-label="Tải lại ảnh từ TPAX"',I.imgs,'Tải lại ảnh TPAX')+
      '<div class="tp-head-divider" aria-hidden="true"></div>'+
      item('data-zq-open aria-haspopup="dialog"',svg('<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/>').replace('<svg','<svg class="ws-icon"'),'Gửi file qua Zalo')+
      item('data-mail-new aria-haspopup="dialog" hidden','<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/></svg>','Soạn thư từ hồ sơ')+
      (root.TascoRemote?.create?item('data-rm-new aria-label="Tạo hồ sơ giám định từ xa" aria-haspopup="dialog"',RMI,'Tạo giám định từ xa'):'')+
      /* b485: tạo phiếu Chi phí giám định cho hồ sơ đang xem (chỉ admin, form điền sẵn số hồ sơ) */
      (root.TascoCpgd?.openNew?item('data-cp-new-hs aria-label="Tạo phiếu chi phí giám định cho hồ sơ này" aria-haspopup="dialog"','<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/></svg>','Tạo phiếu chi phí GĐ'):'')+
      item('data-all-open aria-label="Xem tất cả ảnh trên Drive"',I.imgs,'Xem tất cả ảnh')+
      item('data-up-open aria-label="Đẩy ảnh lên Drive"',I.up,'Đẩy ảnh lên Drive')+
      item('data-go-tab="bo_sung" data-bs-head aria-label="Bổ sung thông tin hồ sơ" aria-pressed="false"',TI.bo_sung,'Bổ sung thông tin','<em data-cnt="bo_sung" hidden></em>')+
      '</div></div>';
  }
  /* b343: nút Cài đặt ở đầu danh sách: đăng nhập đồng bộ máy tính + cài đặt AI đọc ảnh (trước nằm trong menu 3 chấm của hồ sơ) */
  /* b392: nút cảnh báo máy trung gian trên thanh đầu, chỉ hiện khi có lỗi (TascoTpaxHealth bật/tắt và mở bảng chi tiết) */
  function tpHealthBtnHtml(){
    return '<div class="tp-hb" data-tp-health hidden><button type="button" data-tp-health-btn data-tone="warn" aria-label="Cảnh báo máy trung gian" aria-haspopup="dialog" aria-expanded="false">'+svg('<path d="M10.3 4.2 2.6 17.6A2 2 0 0 0 4.3 20.6h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4M12 17h.01"/>')+'<em data-tp-health-n aria-hidden="true">1</em></button></div>';
  }
  function tpCfgBtnHtml(){
    return '<div class="tp-cfg" data-tp-cfg><button type="button" data-tp-cfg-btn aria-label="Cài đặt" aria-haspopup="true" aria-expanded="false">'+I.gear+'</button></div>';
  }
  function tpCfgSet(on){
    const m=ov?.querySelector('[data-tp-cfg-menu]');if(!m)return;
    if(on){
      const item=(attr,icon,label)=>'<button type="button" class="tp-head-item" '+attr+'><i aria-hidden="true">'+icon+'</i><span>'+label+'</span></button>';
      const sy=syMenuItem(item);
      m.innerHTML='<small class="tp-head-caption">Cài đặt</small>'+sy+(sy?'<div class="tp-head-divider" aria-hidden="true"></div>':'')+item('data-an-settings aria-label="Cài đặt mô hình AI đọc ảnh"',I.gear,'Cài đặt AI đọc ảnh');
      if(sy&&!syA.checked)syUser().then(()=>syMenuPaint());
      /* menu nằm ngoài header để không bị khung tìm kiếm đè; canh theo nút bánh răng */
      const b=ov.querySelector('[data-tp-cfg-btn]')?.getBoundingClientRect?.(),p=m.parentElement?.getBoundingClientRect?.();
      if(b&&p)m.style.top=Math.round(b.bottom-p.top+8)+'px';
    }
    m.hidden=!on;ov.querySelector('[data-tp-cfg-btn]')?.setAttribute('aria-expanded',String(on));
  }
  function tpCfgClick(e){
    const m=ov?.querySelector('[data-tp-cfg-menu]');if(!m)return false;
    if(e.target.closest('[data-tp-cfg-btn]')){tpCfgSet(m.hidden);return true;}
    if(m.hidden)return false;
    const hit=e.target.closest('.tp-head-item');
    if(hit&&m.contains(hit)){tpCfgSet(false);if(hit.matches('[data-an-settings]'))anSettings();else syAct(syA.u?'logout':'login');return true;}
    if(m.contains(e.target))return true;
    tpCfgSet(false);return true;
  }
  function tpHeadMenuSet(el,on,focus=false){
    const panel=el.querySelector('[data-head-menu]'),btn=el.querySelector('[data-head-toggle]');if(!panel||!btn)return;
    panel.hidden=!on;btn.setAttribute('aria-expanded',String(on));if(on)tpRefreshControls();
    if(focus){const target=on?panel.querySelector('button'):btn;target?.focus({preventScroll:true});}
  }
  function tpHeadClick(el,e){
    const panel=el.querySelector('[data-head-menu]');if(!panel)return false;
    if(e.target.closest('[data-head-toggle]')){tpHeadMenuSet(el,panel.hidden,true);return true;}
    if(panel.hidden)return false;
    // Bấm công cụ: đóng rồi chuyển tiếp vào handle(e). Bấm ngoài: chỉ đóng menu.
    const action=e.target.closest('.tp-head-item');
    if(action&&panel.contains(action)){tpHeadMenuSet(el,false,true);return false;}
    if(panel.contains(e.target))return true;
    tpHeadMenuSet(el,false,true);return true;
  }
  function openDetail(so){
    const r=rows.find(x=>x.so_hs===so);if(!r)return;
    closeDetail();openSo=so;dvTab='tai_nan';inView='hd';edSec=-1;edBusy=false;
    const pct=Math.max(0,Math.min(100,Number(r.pt_hoan_thanh)||0));
    const tabs=[['tai_nan','Thông tin'],['dg','Tổn thất'],['ho_so','Giấy tờ'],['pasc','Làm PASC'],['duyet','Duyệt giá']];
    const el=document.createElement('div');el.className='rb-ov rb-dov rm-ov tp-detail';
    el.innerHTML='<section class="rb-sheet rm-dv" role="dialog" aria-modal="true" aria-label="Hồ sơ '+esc(r.bien_xe||r.so_hs)+'"><div class="rb-grab"></div><header class="rb-sh tp-dhdr"><button type="button" class="rb-ic" data-dclose aria-label="Quay lại danh sách hồ sơ">'+I.back+'</button><div class="rb-sh-t"><small>Hồ sơ TPAX</small><h3>'+esc(r.bien_xe||r.so_hs)+'</h3></div>'+tpHeadMenuHtml()+'</header><div class="rb-body"><div class="rb-hero rm-dv-hero tp-hero is-gon"><div class="rm-dv-ht"><div class="rb-hero-t"><strong class="rm-gname">'+esc(r.gara||r.ten_kh||'—')+'</strong><div class="tp-hero-id">'+(r.so_hs?'<button type="button" class="tp-hero-so" data-so-copy="'+esc(r.so_hs)+'" aria-label="Sao chép số hồ sơ TPAX '+esc(r.so_hs)+'"><b>'+esc(String(r.so_hs).replace(/^TPAX\//,'')).split('-').join('\u2011').split('/').join('/<wbr>')+'</b><svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg></button>':'')+'<button type="button" class="tp-hero-dp" data-hero-dp data-dp-edit title="Điều chỉnh dự phòng">'+dpHtml(r)+'</button></div></div>'+stChipHtml(r)+'<span class="tp-lh-tag" data-lh-tag hidden></span></div><div class="tp-hq-slot" data-bs-hero></div><div class="rm-hbar"><span class="rm-bar is-on"><i style="width:'+pct+'%"></i></span><div class="rm-dv-hs"><b>Xử lý '+pct+'%</b><span>'+esc(gname(r.gdv))+' · '+dmy(r.ngay_mo)+'</span></div></div></div>'+'<div class="tp-hy-slot" data-hy-pend hidden></div><div class="rm-dtabs tp-tabs-five" role="tablist" style="--n:5">'+tabs.map(([k,l])=>'<button type="button" role="tab" data-tab="'+k+'" aria-selected="'+(k===dvTab)+'"'+(k===dvTab?' class="is-on"':'')+'><i class="rm-ti">'+TI[k]+'</i><span>'+l+'</span><em data-cnt="'+k+'" hidden></em></button>').join('')+'</div><div data-dg-top hidden></div><div class="tp-cd-host" data-tp-cd hidden></div><div class="tp-cd-host" data-tp-video hidden></div><div class="rm-dp" data-dp="tai_nan"><div class="tp-dg-view tp-in-view" role="tablist" aria-label="Phần thông tin" data-in-seg>'+inSeg()+'</div><div data-hd></div><div data-tn hidden><div class="dr-skel"><i></i></div></div></div><div class="rm-dp" data-dp="dg" hidden><div data-tp-xe></div><div data-tt><div class="dr-skel"><i></i></div></div></div><div class="rm-dp" data-dp="ho_so" hidden><div data-tp-ck></div></div><div class="rm-dp" data-dp="bo_sung" hidden><div data-bs></div></div><div class="rm-dp" data-dp="pasc" hidden><div data-dv><div class="dr-skel"><i></i><i></i></div></div></div><div class="rm-dp" data-dp="duyet" hidden><div data-dg><div class="dr-skel"><i></i><i></i></div></div></div></div><footer class="tp-dg-dock-slot" data-dg-dock hidden></footer><footer class="tp-dg-dock-slot tp-pasc-dock-slot" data-rv-dock hidden></footer></section><div class="tp-load-overlay" data-tp-load role="status" aria-live="polite" hidden><div class="tp-load-card"><span class="tp-load-orbit" aria-hidden="true"><i></i>'+TI.ho_so+'</span><b data-tp-load-title>Đang tải hồ sơ</b><small>Đang đồng bộ từ TPAX</small><span class="tp-load-track" aria-hidden="true"><i></i></span><button type="button" class="tp-load-hide" data-tp-load-hide aria-label="Ẩn màn chờ, tiếp tục tải ngầm"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 4l-6 6m0 0V5m0 5h5M4 20l6-6m0 0v5m0-5H5"/></svg>Ẩn</button></div></div>';
    if(typeof btdHead==='function')queueMicrotask(()=>btdHead(r.so_hs));
    if(typeof mailHead==='function')queueMicrotask(()=>void mailHead(r.so_hs));
    el.addEventListener('click',e=>{if(tpHeadClick(el,e))return;if(e.target===el)closeDetail();else handle(e);});
    el.addEventListener('keydown',e=>{const p=el.querySelector('[data-head-menu]');if(!p||p.hidden)return;if(e.key==='Escape'){e.preventDefault();e.stopPropagation();tpHeadMenuSet(el,false,true);}else if(e.key==='Tab'){const buttons=[el.querySelector('[data-head-toggle]'),...p.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(i>=0){e.preventDefault();buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus({preventScroll:true});}}});
    el.addEventListener('change',onChange);
    /* b218: bấm × không làm ô mất focus, bàn phím không bị đóng rồi bật lại */
    const keepFocus=e=>{if(e.target.closest&&e.target.closest('[data-tp-clr]'))e.preventDefault();};
    el.addEventListener('pointerdown',keepFocus);el.addEventListener('mousedown',keepFocus);
    el.addEventListener('input',e=>{if(typeof rvFormatInput==='function')rvFormatInput(e);if(typeof rvGgLive==='function')rvGgLive(e);});
    document.body.appendChild(el);document.documentElement.classList.add('rb-lock');
    inApply();tagsPaint(so);tpRefreshControls();paintFiles(so);loadExtra(so);phLoad(so);lgLoad(so);
    if(typeof posSave==='function')posSave();
  }
  function closeDetail(){if(typeof lgUi!=='undefined'){lgUi?.shut();lgS.clear();}if(typeof dgYearCancel==='function')dgYearCancel(openSo);if(typeof btdUi!=='undefined')btdUi?.shut();if(typeof zqUi!=='undefined')zqUi?.close();gcnSheetClose?.();gcnCache?.leave();gcnPreloads.clear();pqLeave();dEl()?.remove();document.documentElement.classList.remove('rb-lock');openSo='';if(typeof posSave==='function')posSave();}
  function pick(kind){
    /* b361: bộ lọc trạng thái xếp theo quy trình TPAX (mã TTHS 02→17); trạng thái lạ đứng trước "HSBT hủy" */
    const ST_FLOW=['chờ giám định hiện trường','đã giám định hiện trường','chờ giám định chi tiết','đã giám định chi tiết','chờ duyệt pasc','đã duyệt pasc','chờ duyệt hsbt','đã duyệt hsbt','chờ duyệt bảo lãnh','đã duyệt bảo lãnh','chờ duyệt đntt','đã duyệt đntt','kế toán duyệt','đã thanh toán'];
    const stRank=t=>{const k=String(t||'').normalize('NFC').trim().toLowerCase(),i=ST_FLOW.indexOf(k);return i>=0?i:/hủy|huỷ/.test(k)?ST_FLOW.length+1:ST_FLOW.length;};
    const stSort=(a,b)=>stRank(a)-stRank(b)||String(a).localeCompare(String(b),'vi');
    const multi=kind!=='gdv',title=multi?'Trạng thái':'Giám định viên';
    const opts=kind==='gdv'?[...new Set(rows.map(r=>r.gdv).filter(Boolean))].sort().map(v=>[v,gname(v),rows.filter(r=>r.gdv===v).length]):[...new Set(rows.map(r=>r.trang_thai).filter(Boolean))].sort(stSort).map(v=>[v,v,rows.filter(r=>r.trang_thai===v).length]);
    const selected=()=>pendingOnly?pendingStatuses():sts;
    const on=v=>multi?(v===''?!pendingOnly&&!sts.size:selected().has(v)):v===gdv;
    const mark=v=>multi?'<em class="tp-mck" aria-hidden="true"></em>':(on(v)?I.check:'');
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-pick'+(multi?' is-multi':'');
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-label="'+title+'"><div class="dr-sheet-h"><h4>'+title+(multi?'<small>Chọn được nhiều trạng thái</small>':'')+'</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="dr-opts" role="listbox"'+(multi?' aria-multiselectable="true"':'')+'>'+[['','Tất cả',rows.length]].concat(opts).map(([v,l,n])=>'<button type="button" class="dr-opt" role="option" aria-selected="'+on(v)+'" data-v="'+esc(v)+'"><i style="--h:'+hue(v)+'"></i><span>'+esc(l)+'</span><small>'+n+'</small>'+mark(v)+'</button>').join('')+'</div>'
      +(multi?'<div class="tp-pick-f"><button type="button" class="tp-pick-done" data-pdone></button></div>':'')+'</div>';
    /* Trạng thái: chạm để bật/tắt từng mục, danh sách phía sau cập nhật ngay; "Tất cả" bỏ hết lựa chọn. */
    const sync=()=>{bg.querySelectorAll('[data-v]').forEach(o=>o.setAttribute('aria-selected',String(on(o.dataset.v))));
      const d=bg.querySelector('[data-pdone]');if(d)d.textContent='Xem '+filtered().length+' hồ sơ'+(selected().size>1?' · '+selected().size+' trạng thái':'');};
    sync();
    document.body.appendChild(bg);
    bg.addEventListener('click',e=>{
      const o=e.target.closest('[data-v]');
      if(o){const v=o.dataset.v;shown=60;
        if(!multi){gdv=v;bg.remove();return paint();}
        if(pendingOnly){sts=pendingStatuses();pendingOnly=false;}
        if(v==='')sts.clear();else if(sts.has(v))sts.delete(v);else sts.add(v);
        sync();return paint();}
      if(e.target===bg||e.target.closest('[data-x]')||e.target.closest('[data-pdone]'))bg.remove();
    });
  }

  /* ---------- tài liệu đính kèm ---------- */
  async function loadFiles(so){
    const r=await client.from('tpax_claim_files').select('*').eq('so_hs',so).order('created_at',{ascending:true});
    return r.error?null:r.data;
  }
  function fileRow(f,mine){
    const t=TPST[f.tpax_status]||TPST.pending,img=/^image\//.test(f.mime);
    return '<div class="tp-file"><button type="button" class="tp-th" data-open="'+esc(f.drive_file_id)+'" aria-label="Mở '+esc(f.name)+'">'+(img?'<img alt="" data-thumb="'+esc(f.drive_file_id)+'">':(f.mime==='application/pdf'?'<i class="tp-pdf-mk">PDF</i>':'<span>VIDEO</span>'))+'</button><div class="dr-who"><b>'+esc(f.name)+'</b><small>'+size(f.size)+' · '+esc(gname(f.uploaded_by_email))+' · '+new Date(f.created_at).toLocaleDateString('vi-VN')+'</small></div><i class="dr-st" style="--h:'+t[1]+'" title="'+esc(f.tpax_note||'')+'">'+t[0]+'</i>'+(mine?'<button type="button" class="tp-del" data-del="'+esc(f.drive_file_id)+'" aria-label="Xóa tệp">'+I.x+'</button>':'')+'</div>';
  }
  async function paintFiles(so){
    const el=dEl();if(!el)return;
    const list=await loadFiles(so);
    if(!dEl()||openSo!==so)return;
    if(!list){el.querySelectorAll('[data-tp-files]').forEach(b=>{b.innerHTML='<div class="dr-empty">Không đọc được danh sách tài liệu.</div>';});return;}
    const me=(await client.auth.getUser()).data?.user?.id;
    CATS.forEach(([k,l,hint])=>{
      const items=list.filter(f=>f.category===k),box=el.querySelector('[data-tp-files="'+k+'"]'),c=el.querySelector('[data-cnt="'+k+'"]');
      if(c){c.textContent=items.length;c.hidden=!items.length;}
      if(!box)return;
      box.innerHTML='<section class="rb-sec rm-dv-sec"><h4><span>'+l+'</span><label class="dt-btn tp-add">'+I.plus+'Thêm<input type="file" multiple accept="image/*,application/pdf" data-up="'+k+'" hidden></label></h4><p class="tp-hint">'+hint+'</p><div class="tp-fl">'+(items.length?items.map(f=>fileRow(f,f.uploaded_by===me&&f.tpax_status==='pending')).join(''):'<p class="tp-none">Chưa có tệp nào.</p>')+'</div></section>';
      box.querySelectorAll('img[data-thumb]').forEach(async(im,i)=>{if(i>11)return;try{im.src=await thumbUrl(im.dataset.thumb);}catch(_){im.replaceWith(Object.assign(document.createElement('span'),{textContent:'ẢNH'}));}});
    });
  }
  /* Vuốt xuống ở phần tay nắm/tiêu đề để ẩn bảng; onClose trả false nếu chưa đóng (bảng sẽ bật lại) */
  function swipeClose(bg,onClose,canStart=()=>true){
    let y0=0,dy=0,t0=0,drag=false,held=false,sh=null,id=0;
    bg.addEventListener('pointerdown',e=>{
      const sd=e.target.closest('.dr-sheet');if(!canStart()||!sd||(e.pointerType==='mouse'&&e.button!==0))return;
      if(e.clientY-sd.getBoundingClientRect().top>76||e.target.closest('[data-x]'))return;
      sh=sd;drag=true;y0=e.clientY;dy=0;t0=Date.now();id=e.pointerId;sd.style.transition='none';held=false;
    });
    bg.addEventListener('pointermove',e=>{
      if(!drag||e.pointerId!==id)return;dy=Math.max(0,e.clientY-y0);sh.style.transform='translateY('+dy+'px)';
      /* giữ con trỏ khi đã kéo thật; giữ ngay lúc nhấn thì bấm chuột vào nút trên tiêu đề không ăn */
      if(!held&&dy>6){held=true;try{sh.setPointerCapture(id);}catch(_){}}
      bg.style.setProperty('--sw',String(Math.max(0,1-dy/500)));
    });
    const end=e=>{
      if(!drag||(e&&e.pointerId!==id))return;drag=false;
      const v=dy/Math.max(1,Date.now()-t0),away=dy>110||(v>0.6&&dy>40),sd=sh;
      sd.style.transition='transform .22s cubic-bezier(.3,.8,.3,1)';
      if(away){sd.style.transform='translateY(110%)';setTimeout(()=>{if(onClose()===false){sd.style.transform='';bg.style.removeProperty('--sw');}},200);}
      else{sd.style.transform='';bg.style.removeProperty('--sw');}
    };
    bg.addEventListener('pointerup',end);bg.addEventListener('pointercancel',end);
  }
  /* ---------- Tạo nhanh hồ sơ Giám định từ xa từ hồ sơ TPAX ----------
     Chỉ chuyển dữ liệu sang form tạo hồ sơ của trang Giám định từ xa để người dùng xem lại rồi tự bấm lưu;
     không lưu thay, không ghi gì lên TPAX. */
  const RMI='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.3-2h5.2l1.3 2h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.4"/></svg>';
  /* Ánh xạ hồ sơ TPAX -> hồ sơ Giám định từ xa.
     intake = thongTinVuTonThat (cùng khoá với tin nhắn báo tổn thất, webapp tự suy ra chủ xe, lái xe, ngày giờ, địa điểm, diễn biến, hãng/tên xe, VCX + GCN tự nguyện);
     tb = lớp thongTinTaiNan của Thông báo tai nạn cho các ô mà thongTinVuTonThat không chứa (địa chỉ, SĐT, email chủ xe, số khung, GPLX, đăng kiểm,
     GCN bắt buộc, số chỗ, loại hình BH). Giá trị đang sửa trong app (t = bảng Vụ tai nạn, đã gồm phần sửa chưa đẩy) được ưu tiên hơn dữ liệu đồng bộ. */
  function remotePrefill(r,t,rec,ov){
    t=t||{};ov=ov||{};
    const ok=v=>{const x=String(v??'').replace(/\s+/g,' ').trim();return x&&x!=='—'&&x!=='-'&&x!=='null'?x:'';};
    const join=(a,sep)=>[...new Set(a.map(ok).filter(Boolean))].join(sep);
    const two=n=>String(Number(n)).padStart(2,'0');
    const day=x=>{const s=String(x??''),m=s.match(/(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);if(m)return two(m[1])+'/'+two(m[2])+'/'+m[3];const k=s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);return k?two(k[3])+'/'+two(k[2])+'/'+k[1]:'';};
    const hm=x=>{const m=String(x??'').match(/(?:^|\s)(\d{1,2}):(\d{2})(?::\d{2})?(?:\s|$)/);return m?two(m[1])+':'+m[2]:'';};
    const range=x=>{const p=String(x??'').split(/\s+-\s+/);return [day(p[0]),day(p[1])];};
    const phone=x=>{const m=String(x??'').replace(/[.\s]/g,'').match(/(?<!\d)(?:\+?84|0)\d{9,10}(?!\d)/);return m?m[0].replace(/^\+?84/,'0'):'';};
    const mail=x=>{const s=ok(x);return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:'';};
    const name=x=>{const s=ok(x);return /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(s)?'':s;};
    const d=rec&&rec.detail||{},h=d.ho_so||{},v=(Array.isArray(d.ds_vu_tt)&&d.ds_vu_tt[0])||{},T=l=>ok(t[l]);
    const owner=ok(h.chu_xe)||ok(r.ten_kh),isOwner=k=>String(h[k]||'').toUpperCase()==='OWNER';
    const driver=T('Tên lái xe')||ok(v.ten_lxe)||ok(h.ten_lxe),driverPhone=phone(T('Điện thoại'))||phone(v.dthoai_lxe);
    /* Ngày giờ xảy ra: "dd/mm/yyyy hh:mm" để webapp tự đổi thành "hh:mm ngày dd/mm/yyyy" như mẫu. */
    const when=String(v.ngay_xr||h.ngay_xr||''),xDay=day(T('Ngày xảy ra'))||day(when)||day(r.ngay_tai_nan),xTime=hm(T('Giờ xảy ra'))||hm(when);
    const place=ok(ov.dia_diem)||ok(v.dia_diem)||join([T('Địa điểm xảy ra'),T('Phường/xã'),T('Tỉnh/thành')],', ');
    /* Loại hình bảo hiểm: danh sách nghiệp vụ của hồ sơ + nghiệp vụ chính. */
    const lines=(Array.isArray(d.lh_nv)?d.lh_nv:[]).concat([{ma:h.lh_nv||h.ma_nv_ct||r.lh_nv,loai:h.ma_nv}]),lh={};
    lines.forEach(x=>{const m=String(x&&x.ma||'').toUpperCase(),g=String(x&&x.nhom||'').toUpperCase(),l=String(x&&x.loai||'').toUpperCase();
      if(!m&&!g)return;
      if(g==='VCX'||/^VCX/.test(m))lh.vcx=true;
      else if(/(^|_)HH(_|$)|HANG_?HOA/.test(m))lh.tndsHh=true;
      else if(g==='TNDS'||/^TNDS/.test(m)){if(l==='BB'||/_BB(_|$)/.test(m))lh.tndsbb=true;else lh.tndsTn=true;}});
    const main=String(h.lh_nv||h.ma_nv_ct||r.lh_nv||'').toUpperCase(),gcn=ok(h.gcn)||ok(r.gcn),[gFrom,gTo]=range(h.hieu_luc);
    const tnMain=/^VCX/.test(main)||String(h.ma_nv||'').toUpperCase()==='TN';
    const [gxF,gxT]=range(h.thoi_han_gplx),[dkF,dkT]=range(h.thoi_han_dangkiem);
    const brand=name(h.hang_xe_ten)||name(h.ten_hang_xe)||name(h.hang_xe),model=name(h.hieu_xe_ten)||name(h.ten_hieu_xe);
    const intake={
      maVuTonThat:ok(r.so_hs),bienSo:ok(r.bien_xe)||ok(h.doi_tuong),chuXe:owner,
      ngayThongBao:join([day(h.ngay_tb)||day(r.ngay_mo),hm(h.ngay_tb)],' '),ngayVTT:join([xDay,xTime],' '),
      diaDiemVTT:place,nguyenNhan:T('Nguyên nhân')||ok(v.nguyen_nhan)||T('Nhóm nguyên nhân'),moTaTonThat:T('Hậu quả')||ok(v.hau_qua),
      hienTruong:ok(h.hien_truong_hthi),laiXe:join([driver,driverPhone],' - '),
      nguoiLienHe:join([h.nguoi_lhe,phone(h.dthoai_lhe)],' - '),
      hangXe:brand?brand+(model&&!brand.toLowerCase().includes(model.toLowerCase())?' / Hiệu xe: '+model:''):model,
      vcx:lh.vcx?'Có':'',hieuLuc:lh.vcx&&tnMain&&(gFrom||gcn)?join([join([gFrom,gTo],' - '),gcn?'(GCNBH: '+gcn+')':''],' '):'',
      donViCapDon:ok(h.ten_cnhanh_cap),canBoXuLy:ok(h.ten_gdv)||ok(h.ten_btv)};
    const tb={
      ownerAddress:ok(h.chu_xe_dchi)||ok(h.dchi_chu_xe),
      ownerPhone:phone(h.dthoai_chu_xe)||(isOwner('moi_qh_tb')?phone(h.dthoai_tb):'')||(isOwner('moi_qh_lhe')?phone(h.dthoai_lhe):''),
      email:mail(h.email)||(isOwner('moi_qh_tb')?mail(h.email_tb):'')||(isOwner('moi_qh_lhe')?mail(h.email_lhe):''),
      vin:ok(h.so_khung),
      gplxSo:T('Số GPLX')||ok(v.gplx_so)||ok(h.gplx_so),gplxHang:T('Hạng GPLX')||ok(v.gplx_hang),
      gplxFrom:day(T('Ngày cấp GPLX'))||day(v.gplx_hieu_luc)||gxF,gplxTo:day(T('Ngày hết hạn GPLX'))||day(v.gplx_het_han)||gxT,
      dkSo:T('Số đăng kiểm')||ok(v.dangkiem_so)||ok(h.dangkiem_so),dkFrom:day(T('Đăng kiểm từ ngày'))||day(v.dangkiem_hieu_luc)||dkF,dkTo:day(T('Đến ngày'))||day(v.dangkiem_het_han)||dkT,
      taiTrong:Number(h.so_cho)>0?Number(h.so_cho)+' chỗ':''};
    /* GCN: nghiệp vụ tự nguyện ngoài VCX ghi vào ô tự nguyện; bắt buộc ghi vào ô bắt buộc (GCN tự nguyện VCX đã đi qua "hieuLuc"). */
    if(gcn||gFrom){if(!tnMain){tb.bhBbSo=gcn;tb.bhBbFrom=gFrom;tb.bhBbTo=gTo;}else if(!lh.vcx){tb.bhTnSo=gcn;tb.bhTnFrom=gFrom;tb.bhTnTo=gTo;}}
    Object.keys(intake).forEach(k=>{if(!intake[k])delete intake[k];});Object.keys(tb).forEach(k=>{if(!tb[k])delete tb[k];});
    const boxes=Object.keys(lh).filter(k=>lh[k]);if(boxes.length)tb.loaiHinh=Object.fromEntries(boxes.map(k=>[k,true]));
    return {plate:ok(r.bien_xe),garage:ok(r.gara)||ok(h.ten_gara)||ok(h.gara),intake,tb};
  }
  /* Số liệu một hồ sơ cho tab "Soạn văn bản" (tasco-soan.js): cùng cách đọc với remotePrefill, nhãn tiếng Việt cho AI.
     Không đưa số dự phòng vào: đó không phải số tiền bồi thường. */
  async function soanData(so){
    const cl=client||getClient?.();if(!cl)throw Error('Chưa đăng nhập.');
    const x=await cl.from('tpax_claims').select('so_hs,bien_xe,ten_kh,gara,ngay_mo,ngay_tai_nan,lh_nv,gcn,detail,ton_that').eq('so_hs',so).maybeSingle();
    if(x.error)throw Error(x.error.message);if(!x.data)throw Error('Không thấy hồ sơ.');
    const r=x.data,{intake:i,tb}=remotePrefill(r,{},r,{}),d=r.detail||{};
    const join=a=>a.map(v=>String(v??'').trim()).filter(Boolean).join(', ');
    const out={'Số hồ sơ':r.so_hs,'Biển số xe':i.bienSo,'Chủ xe':i.chuXe,'Địa chỉ chủ xe':tb.ownerAddress,'Số điện thoại chủ xe':tb.ownerPhone,'Email chủ xe':tb.email,
      'Số khung':tb.vin,'Hãng / hiệu xe':i.hangXe,'Lái xe':i.laiXe,'Số GPLX':tb.gplxSo,'Hạng GPLX':tb.gplxHang,'GPLX hiệu lực':join([tb.gplxFrom,tb.gplxTo]),
      'Số đăng kiểm':tb.dkSo,'Đăng kiểm hiệu lực':join([tb.dkFrom,tb.dkTo]),'Ngày giờ tai nạn':i.ngayVTT,'Nơi xảy ra':i.diaDiemVTT,'Nguyên nhân':i.nguyenNhan,'Hậu quả':i.moTaTonThat,
      'Ngày thông báo':i.ngayThongBao,'Người liên hệ':i.nguoiLienHe,'Giấy chứng nhận bảo hiểm':r.gcn,'Đơn vị cấp đơn':i.donViCapDon,'Cán bộ xử lý':i.canBoXuLy,'Gara':r.gara,
      'Người liên quan':(Array.isArray(d.ds_nguoi_tham_gia)?d.ds_nguoi_tham_gia:[]).slice(0,6).map(p=>join([p.ten,p.dia_chi,p.dien_thoai])).filter(Boolean).join('; '),
      'Hạng mục tổn thất':(Array.isArray(r.ton_that)?r.ton_that:[]).slice(0,40).map(t=>join([t.ten||t.hang_muc,t.muc_do_ten])).filter(Boolean).join('; ')};
    Object.keys(out).forEach(k=>{if(!out[k])delete out[k];});
    return out;
  }
  async function remoteNew(){
    const so=openSo,R=root.TascoRemote,r=rows.find(x=>x.so_hs===so);
    if(!r||!R?.create)return tpToast('Chưa mở được trang Giám định từ xa.');
    /* Bấm sớm khi chi tiết TPAX chưa tải xong: đọc luôn bản chi tiết (chỉ đọc) để không thiếu trường. */
    if(!recBySo[so]){try{const x=await client.from('tpax_claims').select('data,detail').eq('so_hs',so).maybeSingle();if(!x.error&&x.data)recBySo[so]=x.data;}catch(_){}if(openSo!==so)return;}
    R.create(remotePrefill(r,tnVals[openSo]||{},recBySo[openSo],edOver[openSo]));
    close();
    if(typeof root.tascoGo==='function')root.tascoGo('remote');else root.updateView?.('remote');
  }
  /* ---------- Xem tất cả ảnh/tệp của hồ sơ trên Drive ---------- */
  const TRASH=svg('<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>');
  /* b211: nút thêm ảnh trong Hồ sơ TPAX mở thẳng thư viện Ảnh (app iPhone có tascoPickPhotos). iOS luôn hiện bảng
     "Thư viện / Chụp ảnh / Chọn tệp" cho ô chọn tệp của web và không cho tắt, nên chặn ô đó rồi gọi bảng chọn native.
     Trình duyệt hoặc bản app cũ chưa có hàm này: giữ nguyên cách cũ. */
  const PICK_ATTR=[['data-xeadd',12],['data-tpup',6],['data-ttadd',24],['data-nfile',24],['data-rv-file',24],['data-ocr-lib',4],['data-lg-pick',5]];
  let picking=false;
  const nativePick=()=>{const c=root.Capacitor,p=c?.Plugins?.CameraPreview;return c?.isNativePlatform?.()&&typeof p?.tascoPickPhotos==='function'?p:null;};
  async function pickClick(e){
    /* b388: ô nhận cả PDF giữ bảng chọn của hệ thống (Thư viện ảnh / Chụp ảnh / Chọn tệp) vì bảng chọn ảnh native không chọn được PDF */
    const inp=e.target,at=inp?.matches?.('input[type=file]')&&!inp.hasAttribute('data-pdf')&&PICK_ATTR.find(([a])=>inp.hasAttribute(a)),p=at&&!inp.disabled&&nativePick();if(!p)return;
    e.preventDefault();if(picking)return;picking=true;
    try{
      const r=await p.tascoPickPhotos({limit:inp.multiple?at[1]:1,maxSide:2600}),dt=new DataTransfer();
      for(const x of r?.photos||[]){const b=atob(x.data),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);dt.items.add(new File([u],x.name||'anh.jpg',{type:'image/jpeg'}));}
      if(r?.failed)tpToast(r.failed+' ảnh không đọc được (có thể chưa tải về từ iCloud).');
      if(!dt.files.length)return;
      /* Màn hình có thể đã vẽ lại trong lúc chọn: đưa ảnh vào ô đang hiển thị cùng mục */
      const v=inp.getAttribute(at[0]),to=inp.isConnected?inp:[...document.querySelectorAll('input['+at[0]+']')].find(n=>n.getAttribute(at[0])===v)||inp;
      to.files=dt.files;to.dispatchEvent(new Event('change',{bubbles:true}));
    }catch(err){tpToast('Chưa mở được thư viện ảnh: '+String(err?.message||err).slice(0,80));}
    finally{picking=false;}
  }
  document.addEventListener('click',pickClick,true);
  /* ms: giữ thông báo lâu hơn cho câu hướng dẫn dài (cùng kiểu al-toast của app) */
  function tpToast(t,ms){if(root.toast&&!ms){try{return root.toast(t);}catch(_){}}const e=document.createElement('div');e.className='al-toast';e.setAttribute('role','status');e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),ms||3800);}
  /* Hộp xác nhận xoá theo kiểu bottom sheet của app (thay confirm() gốc của trình duyệt). Trả về true khi bấm nút xoá. */
  /* no: chữ nút lui (mặc định "Hủy"); quote: đoạn trích hiện dưới lời nhắc; cls: lớp thêm cho bảng */
  function askDel({title,text,ok,icon,go,no,quote,cls}){
    return new Promise(res=>{
      const bg=document.createElement('div');bg.className='dr-sheet-bg tp-cf-sheet'+(go?' is-go':'')+(cls?' '+cls:'');
      bg.innerHTML='<div class="dr-sheet tp-cf" role="alertdialog" aria-modal="true" aria-labelledby="tpCfT" aria-describedby="tpCfD"><span class="tp-cf-i">'+(icon?svg(icon):TRASH)+'</span><h4 id="tpCfT">'+esc(title)+'</h4><p id="tpCfD">'+esc(text)+'</p>'+(quote?'<p class="tp-cf-q">“'+esc(quote)+'”</p>':'')+'<div class="tp-cf-a"><button type="button" data-cf="0">'+esc(no||'Hủy')+'</button><button type="button" class="is-danger" data-cf="1">'+esc(ok)+'</button></div></div>';
      let done=false;
      const end=v=>{if(done)return;done=true;document.removeEventListener('keydown',key,true);bg.remove();res(v);};
      const key=e=>{if(e.key==='Escape'){e.stopPropagation();end(false);}};
      bg.addEventListener('click',e=>{const b=e.target.closest('[data-cf]');if(b)return end(b.dataset.cf==='1');if(e.target===bg)end(false);});
      document.addEventListener('keydown',key,true);
      document.body.appendChild(bg);
      bg.querySelector('[data-cf="0"]').focus({preventScroll:true});
    });
  }
  async function allOpen(){
    const so=openSo;if(!so||document.querySelector('.tp-all-sheet'))return;
    /* sel: null = đang xem; Set(drive_file_id) = đang ở chế độ chọn nhiều. busy: đang xoá hàng loạt (khoá đóng/chọn). */
    let tab='all',list=null,me=null,io=null,sel=null,busy=false,note='',fail=new Set(),prog=null;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-all-sheet';document.body.appendChild(bg);
    const fill=im=>thumbUrl(im.dataset.t).then(u=>{im.src=u;im.parentElement?.classList.add('is-ld');}).catch(()=>{im.parentElement?.classList.add('is-er');});
    /* Cùng quy tắc với nút × (máy chủ vẫn kiểm tra quyền lần nữa khi xoá). */
    const canDel=f=>!!f&&f.uploaded_by===me&&f.tpax_status!=='done';
    const byId=id=>list?.find(f=>f.drive_file_id===id);
    const shownList=()=>!list?[]:tab==='all'?list:list.filter(f=>f.category===tab);
    const tabDel=()=>shownList().filter(canDel).map(f=>f.drive_file_id);
    const forget=id=>{for(const m of [blobs,thumbs]){const u=m.get(id);if(u){try{URL.revokeObjectURL(u);}catch(_){}m.delete(id);}}};
    /* Cập nhật trạng thái chọn tại chỗ (không dựng lại lưới) để không mất vị trí cuộn và không nháy ảnh. */
    const sync=()=>{
      const sh=bg.querySelector('.tp-all');if(!sh)return;
      const on=!!sel,n=on?sel.size:0,ids=tabDel(),all=on&&ids.length>0&&ids.every(id=>sel.has(id));
      sh.classList.toggle('is-sel',on);sh.classList.toggle('is-busy',busy);
      const h=sh.querySelector('[data-at-title]');if(h)h.textContent=!on?'Tất cả ảnh trên Drive':(n?'Đã chọn '+n+' ảnh':'Chọn ảnh để xóa');
      sh.querySelectorAll('.tp-ac[data-id]').forEach(c=>{const id=c.dataset.id,s=on&&sel.has(id);c.classList.toggle('is-on',s);c.classList.toggle('is-fail',fail.has(id));
        const b=c.querySelector('.tp-ac-b');if(on){b.setAttribute('aria-pressed',String(s));}else b.removeAttribute('aria-pressed');});
      const sa=sh.querySelector('[data-sall]');if(sa){sa.classList.toggle('is-on',all);sa.disabled=busy||!ids.length;sa.querySelector('span').textContent=all?'Bỏ chọn tất cả':'Chọn tất cả'+(ids.length?' ('+ids.length+')':'');}
      const d=sh.querySelector('[data-sdel]');if(d){d.disabled=busy||!n;d.querySelector('span').textContent=busy&&prog?'Đang xóa '+prog.done+'/'+prog.total:'Xóa';const b=d.querySelector('b');b.textContent=n;b.hidden=busy||!n;}
      const bar=sh.querySelector('.tp-sb');if(bar)bar.style.setProperty('--p',busy&&prog?Math.round(prog.done*100/Math.max(1,prog.total))+'%':'0%');
      const nt=sh.querySelector('[data-snote]');if(nt){nt.hidden=!note;nt.textContent=note;}
      const pk=sh.querySelector('[data-asel]');if(pk)pk.hidden=on||!(list||[]).some(canDel);
    };
    const paint=keep=>{
      io?.disconnect();
      if(!list){bg.innerHTML='<div class="dr-sheet"><div class="dr-sheet-h"><h4>Tất cả ảnh trên Drive</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb"><div class="dr-skel"><i></i></div></div></div>';return;}
      const top=keep?bg.querySelector('.tp-all-b')?.scrollTop||0:0;
      const cnt={all:list.length};CATS.forEach(([k])=>{cnt[k]=list.filter(f=>f.category===k).length;});
      const shown=shownList();
      const tabs=[['all','Tất cả'],...CATS.map(([k,l])=>[k,l])].map(([k,l])=>'<button type="button" role="tab" data-at="'+k+'" aria-selected="'+(k===tab)+'">'+esc(l)+'<em>'+(cnt[k]||0)+'</em></button>').join('');
      const cell=f=>{const img=/^image\//.test(f.mime),mine=canDel(f),id=esc(f.drive_file_id);
        return '<div class="tp-ac'+(mine?'':' is-lock')+'" data-id="'+id+'"><button type="button" class="tp-ac-b" data-aopen="'+id+'" aria-label="'+esc(f.name)+'">'+(img?'<img alt="" draggable="false" data-t="'+id+'"'+(thumbs.has(f.drive_file_id)?' src="'+thumbs.get(f.drive_file_id)+'"':'')+'>':'<span class="tp-ac-f">'+(f.mime==='application/pdf'?'<i class="tp-pdf-mk">PDF</i>':'TỆP')+'</span>')+'<small>'+esc(CATS.find(c=>c[0]===f.category)?.[1]||'')+'</small></button>'
          +(mine?'<button type="button" class="tp-ac-x" data-adel="'+id+'" aria-label="Xóa tệp">×</button><i class="tp-ac-ck" aria-hidden="true"></i>':'')+'</div>';};
      bg.innerHTML='<div class="dr-sheet tp-all"><div class="dr-sheet-h"><h4 data-at-title aria-live="polite">Tất cả ảnh trên Drive</h4><div class="tp-all-hb"><button type="button" class="tp-all-pill" data-asel hidden>Chọn</button><button type="button" class="tp-all-pill tp-all-done" data-aend>Xong</button><button type="button" class="tp-all-x" data-x aria-label="Đóng">'+I.x+'</button></div></div>'
        +'<div class="tp-vb tp-all-b"><div class="tp-all-top"><div class="tp-up-seg tp-all-seg" role="tablist">'+tabs+'</div></div>'
        +(shown.length?'<div class="tp-ag">'+shown.map(cell).join('')+'</div>':'<div class="dr-empty">Chưa có tệp nào trong mục này. Dùng nút mũi tên lên ở góc trên để đẩy ảnh lên Drive.</div>')+'</div>'
        +'<div class="tp-sb"><p class="tp-sb-note" data-snote role="status" hidden></p><div class="tp-sb-r"><button type="button" class="tp-sb-all" data-sall><i class="tp-sb-ck" aria-hidden="true"></i><span>Chọn tất cả</span></button><button type="button" class="tp-sb-del" data-sdel disabled>'+TRASH+'<span>Xóa</span><b hidden>0</b></button></div></div></div>';
      const sc=bg.querySelector('.tp-all-b');if(top)sc.scrollTop=top;
      io=new IntersectionObserver(es=>{es.reverse().forEach(e=>{if(e.isIntersecting){io.unobserve(e.target);if(!e.target.src)fill(e.target);}});},{root:sc,rootMargin:'200px'});
      bg.querySelectorAll('img[data-t]:not([src])').forEach(im=>io.observe(im));
      sync();
    };
    const enter=id=>{if(busy)return;sel=new Set();note='';fail.clear();if(id&&canDel(byId(id)))sel.add(id);sync();};
    const leave=()=>{if(busy)return;sel=null;note='';fail.clear();sync();};
    const toggle=id=>{const f=byId(id);if(!canDel(f)){tpToast('Ảnh đã đưa vào TPAX nên không xóa ở đây được.');return;}fail.delete(id);if(sel.has(id))sel.delete(id);else sel.add(id);note='';sync();};
    /* Xoá hàng loạt: 3 luồng song song, mỗi ảnh xử lý lỗi riêng; ảnh xoá lỗi vẫn được chọn để thử lại. */
    async function delMany(){
      if(busy||!sel)return;
      const ids=[...sel].filter(id=>canDel(byId(id)));if(!ids.length)return;
      const n=ids.length;
      if(!await askDel({title:'Xóa '+n+' ảnh đã chọn?',text:'Ảnh sẽ bị gỡ khỏi hồ sơ và chuyển vào thùng rác Google Drive (khôi phục được trong 30 ngày).',ok:'Xóa '+n+' ảnh'}))return;
      if(!bg.isConnected)return;
      busy=true;note='';fail.clear();prog={done:0,total:n};
      ids.forEach(id=>bg.querySelector('.tp-ac[data-id="'+CSS.escape(id)+'"]')?.classList.add('is-del'));sync();
      const errs=[];let i=0;
      const worker=async()=>{for(;;){const id=ids[i++];if(id===undefined)return;
        try{await root.TascoDrive.remove(id);sel.delete(id);forget(id);}
        catch(x){/* Tệp đã bị xoá ở nơi khác thì coi như xong. */if(x?.code==='FILE_NOT_FOUND'){sel.delete(id);forget(id);}else{fail.add(id);errs.push(String(x?.message||'Không xóa được tệp.'));}}
        finally{prog.done++;bg.querySelector('.tp-ac[data-id="'+CSS.escape(id)+'"]')?.classList.remove('is-del');sync();}}};
      try{await Promise.all(Array.from({length:Math.min(3,n)},worker));}
      finally{busy=false;prog=null;}
      list=(await loadFiles(so))||list;
      if(sel)sel=new Set([...sel].filter(id=>byId(id)));
      const ok=n-fail.size;
      if(!fail.size){sel=null;note='';tpToast('Đã xóa '+n+' ảnh trên Drive.');}
      else{const why=[...new Set(errs)].slice(0,2).join(' ');note=(ok?'Đã xóa '+ok+'/'+n+' ảnh. ':'')+fail.size+' ảnh chưa xóa được và vẫn đang được chọn: '+why;}
      if(bg.isConnected)paint(true);
      if(openSo===so)paintFiles(so);
    }
    /* Nhấn giữ một ảnh (~0,45 giây) để vào chế độ chọn nhiều. */
    let lp=0,lpX=0,lpY=0,eat=false;
    const lpStop=()=>{clearTimeout(lp);lp=0;};
    bg.addEventListener('pointerdown',e=>{
      eat=false;if(sel||busy||(e.pointerType==='mouse'&&e.button!==0))return;
      const c=e.target.closest('.tp-ac[data-id]');if(!c||e.target.closest('[data-adel]')||c.classList.contains('is-lock'))return;
      lpX=e.clientX;lpY=e.clientY;lpStop();
      lp=setTimeout(()=>{lp=0;eat=true;try{navigator.vibrate?.(12);}catch(_){}enter(c.dataset.id);},450);
    });
    bg.addEventListener('pointermove',e=>{if(lp&&Math.hypot(e.clientX-lpX,e.clientY-lpY)>10)lpStop();});
    ['pointerup','pointercancel','pointerleave'].forEach(t=>bg.addEventListener(t,lpStop));
    bg.addEventListener('scroll',lpStop,true);
    bg.addEventListener('contextmenu',e=>{if(e.target.closest('.tp-ac'))e.preventDefault();});
    const shut=()=>{if(busy){tpToast('Đang xóa ảnh, chờ xong rồi đóng.');return false;}io?.disconnect();bg.remove();return true;};
    bg.addEventListener('click',async e=>{
      if(eat){eat=false;if(e.target.closest('.tp-ac'))return;}
      if(e.target===bg||e.target.closest('[data-x]'))return void shut();
      if(e.target.closest('[data-asel]'))return enter();
      if(e.target.closest('[data-aend]'))return leave();
      if(e.target.closest('[data-sall]')){if(busy||!sel)return;const ids=tabDel(),all=ids.length&&ids.every(id=>sel.has(id));ids.forEach(id=>{if(all)sel.delete(id);else sel.add(id);fail.delete(id);});note='';return sync();}
      if(e.target.closest('[data-sdel]'))return delMany();
      const t=e.target.closest('[data-at]');if(t){if(busy)return;tab=t.dataset.at;return paint();}
      if(sel){const c=e.target.closest('.tp-ac[data-id]');if(c&&!busy)toggle(c.dataset.id);return;}
      const d=e.target.closest('[data-adel]');
      if(d){if(!await askDel({title:'Xóa ảnh này?',text:'Ảnh sẽ bị gỡ khỏi hồ sơ và chuyển vào thùng rác Google Drive (khôi phục được trong 30 ngày).',ok:'Xóa ảnh'}))return;d.disabled=true;
        try{await root.TascoDrive.remove(d.dataset.adel);forget(d.dataset.adel);}catch(x){if(x?.code!=='FILE_NOT_FOUND')tpToast(x?.message||'Không xóa được tệp.');}
        list=(await loadFiles(so,true))||list;if(bg.isConnected)paint(true);if(openSo===so)paintFiles(so);return;}
      const o=e.target.closest('[data-aopen]');if(o)openFile(o.dataset.aopen);
    });
    swipeClose(bg,shut);
    paint();
    me=(await client.auth.getUser()).data?.user?.id;list=(await loadFiles(so))||[];paint();
  }
  /* ---------- Đẩy ảnh lên Drive: nhiều luồng song song, tự giảm dung lượng ảnh ----------
     b226: UP_PAR tệp cùng lúc (gặp giới hạn tốc độ / mạng yếu thì tự giảm, không dưới UP_MIN). Nén tối đa UP_PREP ảnh một lúc vì mỗi ảnh
     12 MP giải nén ra ~48 MB bộ nhớ. Cỡ ảnh: TPAX tự thu ảnh về 1800 px khi nhận, AI đọc giấy tờ ở 2200 px, nên các mức dưới không mất thông tin. */
  const UP_PAR=10,UP_MIN=3,UP_PREP=2,UP_BIG=500*1024,UP_IMG={ho_so:[2200,.86],ton_that:[2000,.82]};
  const upMime=f=>(f.type||'').split(';')[0]||(/\.pdf$/i.test(f.name)?'application/pdf':(/\.jpe?g$/i.test(f.name)?'image/jpeg':(/\.png$/i.test(f.name)?'image/png':'')));
  const upSize=n=>n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB';
  const upShrinkOn=()=>{try{return localStorage.getItem('tp_up_shrink')!=='0';}catch(_){return true;}};
  /* Nén lại qua canvas làm mất EXIF (giờ chụp, vị trí, máy chụp): lấy nguyên đoạn EXIF của ảnh gốc, chỉ đổi chiều xoay về thẳng vì
     ảnh nén đã xoay đúng. Không đọc chắc được thì bỏ, tránh ảnh bị xoay sai. */
  async function upExif(f){
    try{
      const b=new Uint8Array(await f.slice(0,196608).arrayBuffer());if(b[0]!==0xFF||b[1]!==0xD8)return null;
      for(let p=2;p+10<b.length&&b[p]===0xFF;){
        const m=b[p+1],n=(b[p+2]<<8)|b[p+3];if(m===0xDA||n<2)return null;
        if(m===0xE1&&String.fromCharCode(b[p+4],b[p+5],b[p+6],b[p+7])==='Exif'){
          if(p+2+n>b.length)return null;
          const seg=b.slice(p,p+2+n),v=new DataView(seg.buffer),le=v.getUint16(10)===0x4949,at=10+v.getUint32(14,le);
          for(let k=0,c=v.getUint16(at,le);k<c;k++){const e=at+2+k*12;if(v.getUint16(e,le)===0x0112)v.setUint16(e+8,1,le);}
          return seg;
        }
        p+=2+n;
      }
    }catch(_){}
    return null;
  }
  async function upPrep(f,shrink,cat){
    const mime=upMime(f);
    if(!/^image\/(?!svg)/.test(mime)&&mime!=='application/pdf')throw Error('Chỉ nhận ảnh hoặc PDF');
    if(!shrink||!/^image\/(jpeg|png|webp)$/.test(mime)||f.size<UP_BIG)return {blob:f,name:f.name,mime};
    try{
      const [max,q]=UP_IMG[cat]||UP_IMG.ho_so,bm=await createImageBitmap(f),sc=Math.min(1,max/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
      c.width=Math.round(bm.width*sc);c.height=Math.round(bm.height*sc);
      const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(bm,0,0,c.width,c.height);bm.close?.();
      const out=await new Promise(res=>c.toBlob(res,'image/jpeg',q));c.width=c.height=0;
      if(out&&out.size<f.size*0.9){
        const ex=mime==='image/jpeg'?await upExif(f):null;
        return {blob:ex?new Blob([out.slice(0,2),ex,out.slice(2)],{type:'image/jpeg'}):out,name:f.name.replace(/\.(png|webp|jpe?g)$/i,'')+'.jpg',mime:'image/jpeg'};
      }
    }catch(_){}
    return {blob:f,name:f.name,mime};
  }
  /* Tiến độ theo số tệp: dung lượng chỉ biết sau khi nén nên không tính % theo tổng dung lượng gốc */
  const upFrac=it=>it.st==='ok'||it.st==='err'||it.st==='cancel'?1:it.st==='up'&&it.total?Math.min(.95,it.sent/it.total*.95):0;
  /* Giữ màn hình sáng khi đang tải: iPhone khóa máy hoặc thoát app là tạm dừng tải */
  let upLock=null,upRuns=0;
  const upSent=new WeakMap();   // tệp đã nằm trên Drive nhưng chưa ghi được danh sách: bấm tải tiếp chỉ ghi lại, không tải trùng
  async function upWake(){
    try{
      if(!upRuns){const l=upLock;upLock=null;await l?.release?.();return;}
      if((upLock&&!upLock.released)||document.hidden||!navigator.wakeLock?.request)return;
      const l=await navigator.wakeLock.request('screen');if(!upRuns)return void await l.release();upLock=l;
    }catch(_){upLock=null;}
  }
  document.addEventListener('visibilitychange',()=>{if(upRuns)upWake();});
  /* Tải song song. Tệp đầu tiên mở phiên trước (để Drive tạo thư mục hồ sơ đúng một lần), rồi mở đủ UP_PAR luồng. */
  async function upRun(so,cat,files,o={}){
    const D=root.TascoDrive;if(!D)throw Error('Chưa sẵn sàng tải lên Drive.');
    const s0=await D.status({force:true});if(!s0.connected)throw Error('Quản trị viên chưa kết nối Google Drive cho hệ thống.');
    const email=(await client.auth.getUser()).data?.user?.email||null;
    const items=[...files].map((f,i)=>({i,f,name:f.name,st:'wait',sent:0,total:f.size,msg:''}));
    const emit=it=>o.on&&o.on(it,items);
    let lim=1,opened=false,busyAt=0,good=0,active=0,next=0,prepN=0,finish;const prepQ=[],ended=new Promise(r=>{finish=r;});
    const open=()=>{if(!opened){opened=true;lim=UP_PAR;pump();}};
    /* Nhiều tệp cùng báo bận trong một lúc chỉ tính là một lần, để không tụt luồng quá nhanh. Chạy êm trở lại thì tăng dần lên như cũ. */
    const busy=()=>{good=0;if(!opened||Date.now()-busyAt<4000)return;busyAt=Date.now();lim=Math.max(UP_MIN,lim-2);};
    const calm=()=>{if(opened&&++good>=6&&lim<UP_PAR&&Date.now()-busyAt>5000){good=0;lim++;}};
    const prep=async f=>{
      if(prepN>=UP_PREP)await new Promise(r=>prepQ.push(r));else prepN++;
      try{return await upPrep(f,o.shrink,cat);}finally{const n=prepQ.shift();if(n)n();else prepN--;}   // nhường thẳng lượt cho ảnh đang chờ
    };
    /* Tệp đã nằm trên Drive mà chưa ghi được danh sách thì app không thấy: thử lại vài lần. 23505 = lần trước đã ghi rồi. */
    const addRow=async row=>{
      for(let i=0;;i++){
        let e=null;try{e=(await client.from('tpax_claim_files').insert(row)).error;}catch(x){e=x;}
        if(!e||e.code==='23505')return;if(i>=4||/^(22|23|42|PGRST(?!30))/.test(e.code||''))throw e;
        await new Promise(r=>setTimeout(r,700*2**i));
      }
    };
    const one=async it=>{
      try{
        let row=upSent.get(it.f);if(row&&(row.so_hs!==so||row.category!==cat))row=null;
        if(!row){
          it.st='prep';emit(it);
          const {blob,name,mime}=await prep(it.f);if(o.signal?.aborted)throw {code:'ABORTED'};
          it.name=name;it.total=blob.size;it.st='up';emit(it);
          const d=await D.upload(blob,{key:'tpax:'+so+':'+cat+':'+name+':'+blob.size,name,mime,extra:{claim:so,category:cat},signal:o.signal,onBusy:busy,
            onProgress:(a,t)=>{it.sent=a;it.total=t;open();emit(it);}});
          row={so_hs:so,category:cat,name:String(d.name||name).slice(0,200),mime,size:Number(d.size)||blob.size,drive_file_id:d.id,uploaded_by_email:email};
          upSent.set(it.f,row);
        }
        await addRow(row);upSent.delete(it.f);
        it.total=row.size;it.sent=it.total;it.st='ok';calm();
      }catch(e){if(e?.code==='ABORTED'||o.signal?.aborted)it.st='cancel';else{it.st='err';it.msg=String(e?.message||'lỗi').slice(0,140);}}
      finally{emit(it);}
    };
    /* Đủ lượt thì mở thêm tệp; mỗi tệp xong gọi lại, nên số luồng tăng giảm ngay giữa chừng mà không sót tệp nào */
    const pump=()=>{
      while(active<lim&&next<items.length&&!o.signal?.aborted){active++;one(items[next++]).then(()=>{active--;open();pump();});}
      if(!active&&(next>=items.length||o.signal?.aborted))finish();
    };
    upRuns++;upWake();
    try{pump();await ended;}finally{upRuns--;upWake();}
    items.forEach(it=>{if(it.st==='wait'){it.st='cancel';}});
    return items;
  }
  async function uploadFiles(so,cat,files){if(so&&files.length)upAdd(so,cat,files,upShrinkOn());}
  /* ---------- b238: tải lên Drive chạy ngầm ----------
     Mỗi lần chọn ảnh là một lượt trong upJobs, chạy lần lượt (mỗi lượt vẫn UP_PAR luồng) và không gắn với bảng hay hồ sơ đang mở.
     Nút nổi .tp-ud báo tiến độ ở mọi màn hình; chạm vào để mở lại bảng chi tiết. Đăng xuất hoặc đổi tài khoản thì dừng và bỏ hết. */
  const upJobs=[];
  let upSeq=0,upBusy=false,upUid='',upAuth=null,upView=null,udEl=null,udPeekT=0,udHideT=0,udRaf=0;
  const upPlates=new Map();   // biển số của các lượt dựng lại khi danh sách hồ sơ chưa mở
  const upPlate=so=>rows.find(r=>r.so_hs===so)?.bien_xe||upPlates.get(so)||so;
  const upCat=k=>(CATS.find(c=>c[0]===k)||[])[1]||'';
  const upRedo=j=>j.items.filter(x=>(x.f||x.bg)&&(x.st==='err'||x.st==='cancel'));
  const upCnt=(j,s)=>j.items.filter(x=>x.st===s).length;
  const upActive=()=>upJobs.some(j=>j.st!=='done');
  /* Phần còn cần app mở. Lượt đã giao hết cho iPhone (j.handed) thì thoát hay nạp lại app đều được. */
  const upNeed=()=>upJobs.some(j=>j.st!=='done'&&!j.handed);
  const upIn=j=>j.items.filter(x=>x.bg||['ok','err','cancel'].includes(x.st)).length;
  const upItems=fs=>[...fs].map((f,i)=>({i,f,name:f.name,st:'wait',sent:0,total:f.size,msg:''}));
  function upAdd(so,cat,files,shrink){
    if(!upActive())upSweep();
    const j={id:++upSeq,so,cat,shrink,items:upItems(files),st:'wait',round:0,t0:0,ctl:null};upJobs.push(j);
    upWatch();
    udPeek();upPaint();void upPump();return j;
  }
  function upWatch(){if(!upAuth)upAuth=client.auth.onAuthStateChange?.((ev,s)=>{const id=s?.user?.id||'';if(ev==='SIGNED_OUT'||(upUid&&id&&id!==upUid))upDrop();if(id)upUid=id;})||true;}
  async function upPump(){
    if(upBusy)return;upBusy=true;
    try{for(let j;(j=upJobs.find(x=>x.st==='wait'));)await upJob(j);}finally{upBusy=false;}
    if(upJobs.length){udPeek();upPaint();void bgTick();}
  }
  async function upJob(j){
    j.st='run';j.t0=Date.now();j.ctl=new AbortController();upPaint();
    j.bg=!!await root.TascoBgUpload?.ok();
    if(j.bg&&await bgHand(j))return;
    j.bg=false;
    try{j.items=await upRun(j.so,j.cat,j.items.map(x=>x.f),{shrink:j.shrink,signal:j.ctl.signal,on:(it,all)=>{j.items=all;upSoon();}});}
    catch(e){const m=String(e?.message||'Không tải lên được.').slice(0,140);j.items.forEach(x=>{if(x.st!=='ok'){x.st='err';x.msg=m;}});}
    j.items.forEach(x=>{if(x.st==='ok')x.f=null;});   // xong thì nhả tệp gốc khỏi bộ nhớ
    j.st='done';if(!upJobs.includes(j))return;        // đã đăng xuất
    upPaint();if(openSo===j.so)paintFiles(j.so);
  }
  function upStop(j){if(j.bg&&j.st==='run')return bgStop(j);if(j.st==='run')j.ctl?.abort();else if(j.st==='wait'){j.items.forEach(x=>{x.st='cancel';});j.st='done';}upPaint();}
  function upAgain(j){const l=upRedo(j);if(j.st!=='done'||!l.length)return;
    if(j.bg){bgForget(j);j.items=l.map(x=>({...x,st:'wait',sent:0,msg:'',re:0}));j.handed=false;}else j.items=upItems(l.map(x=>x.f));
    j.round++;j.st='wait';upPaint();void upPump();}
  /* Dọn các lượt đã xong; lượt còn tệp lỗi giữ lại để tải tiếp */
  function upSweep(){for(let i=upJobs.length;i--;)if(upJobs[i].st==='done'&&!upCnt(upJobs[i],'err'))upJobs.splice(i,1);}
  /* ---------- b239: app iPhone (vỏ 4+) tự tải nền ----------
     Web chỉ nén ảnh, xin phiên tải rồi giao cho iPhone; giao xong là thoát app được. Mọi lượt giao liên tiếp nhau, không chờ lượt trước tải xong.
     Trạng thái thật nằm trong máy: bgTick hỏi lại khi app đang mở, bgBack dựng lại các lượt khi mở app. Ghi vào hồ sơ do iPhone + máy chủ làm. */
  const BG_PAR=5;
  let bgT=0,bgBusy=false,bgHolds=0,bgPrepN=0;const bgPrepQ=[];
  const bgFin=x=>x.st==='ok'||x.st==='err'||x.st==='cancel';
  async function bgPrep(f,shrink,cat){
    if(bgPrepN>=UP_PREP)await new Promise(r=>bgPrepQ.push(r));else bgPrepN++;
    try{return await upPrep(f,shrink,cat);}finally{const n=bgPrepQ.shift();if(n)n();else bgPrepN--;}
  }
  async function bgSend(j,it,uid){
    const B=root.TascoBgUpload,D=root.TascoDrive,sig=j.ctl.signal,ex={claim:j.so,category:j.cat},off=()=>{if(sig.aborted)throw {code:'ABORTED'};};
    try{
      it.st='prep';upSoon();off();
      if(it.bg){   // iPhone còn giữ tệp: chỉ xin phiên mới
        try{const s=await D.session({size:it.total},it.name,it.mime,ex,{signal:sig});off();await B.renew(it.bg,s.uploadUrl,s.ticket);it.st='up';return;}
        catch(e){if(e?.code==='ABORTED'||!it.f)throw e;it.bg='';}
      }
      const {blob,name,mime}=await bgPrep(it.f,j.shrink,j.cat);off();
      it.name=name;it.total=blob.size;it.mime=mime;
      const s=await D.session(blob,name,mime,ex,{signal:sig});off();
      if(!s.ticket)throw {code:'NO_TICKET',message:'Máy chủ chưa cho tải nền.'};
      const k=await B.send(blob,{job:j.key,uid,so:j.so,cat:j.cat,name:s.name||name,mime,url:s.uploadUrl,ticket:s.ticket});
      if(sig.aborted){B.remove([k]).catch(()=>{});off();}
      it.bg=k;it.sent=0;it.st='up';
    }catch(e){if(e?.code==='ABORTED'||sig.aborted)it.st='cancel';else{if(e?.code==='NO_TICKET')j.noBg=true;it.st='err';it.msg=String(e?.message||'lỗi').slice(0,140);}}
    finally{upSoon();}
  }
  function bgHold(on){bgHolds+=on?1:-1;if(on?bgHolds===1:bgHolds===0)root.TascoBgUpload.hold(on);}
  /* Trả false khi máy chủ không cấp phiếu tải nền: lượt này tải theo cách cũ (cần app mở) */
  async function bgHand(j){
    j.key=j.key||Date.now().toString(36)+'-'+j.id;upRuns++;upWake();bgHold(true);
    try{
      const s0=await root.TascoDrive.status({force:true});if(!s0.connected)throw Error('Quản trị viên chưa kết nối Google Drive cho hệ thống.');
      const uid=(await client.auth.getSession()).data?.session?.user?.id;if(!uid)throw Error('Cần đăng nhập lại để tải ảnh.');
      upUid=upUid||uid;
      const l=j.items.slice();let n=0;
      if(l.length)await bgSend(j,l[n++],uid);   // tệp đầu mở thư mục hồ sơ trên Drive trước
      if(j.noBg&&!j.ctl.signal.aborted){l[0].st='wait';l[0].msg='';return false;}
      void bgTick();
      await Promise.all(Array.from({length:BG_PAR},async()=>{while(n<l.length&&!j.ctl.signal.aborted)await bgSend(j,l[n++],uid);}));
    }catch(e){const m=String(e?.message||'Không tải lên được.').slice(0,140);j.items.forEach(x=>{if(!bgFin(x)&&!x.bg){x.st='err';x.msg=m;}});}
    finally{upRuns--;upWake();bgHold(false);}
    j.items.forEach(x=>{if(x.st==='wait')x.st='cancel';});
    j.handed=true;if(!upJobs.includes(j))return true;
    udPeek();upPaint();void bgTick();return true;
  }
  async function bgTick(){
    clearTimeout(bgT);bgT=0;
    const js=upJobs.filter(j=>j.bg&&j.st==='run');if(!js.length||document.hidden||bgBusy)return;
    bgBusy=true;
    try{
      const ask=js.flatMap(j=>j.items.filter(x=>x.bg&&x.st==='up').map(x=>[j,x,x.bg])),m=ask.length?new Map((await root.TascoBgUpload.list(upUid)).map(r=>[r.id,r])):new Map();
      for(const [j,x,k] of ask){
        if(x.st!=='up'||x.bg!==k)continue;const r=m.get(k);
        if(!r){x.st='err';x.bg='';x.msg='iPhone không còn giữ tệp này';continue;}
        x.sent=Math.min(x.total,Number(r.sent)||0);x.save=r.st==='sent';
        if(r.st==='ok'){x.st='ok';x.sent=x.total;}
        else if(r.st==='err'){
          if(r.code==='session'&&!x.re&&!j.ctl?.signal.aborted){x.re=1;x.st='prep';j.ctl=j.ctl||new AbortController();void bgSend(j,x,upUid);}   // phiên hết hiệu lực: tự xin lại một lần
          else{x.st='err';x.msg=String(r.msg||'Chưa tải được').slice(0,140);}
        }
      }
      for(const j of js)if(j.handed&&j.st==='run'&&j.items.every(bgFin))bgEnd(j);
    }catch(_){}finally{bgBusy=false;}
    upPaint();if(!bgT&&upJobs.some(j=>j.bg&&j.st==='run'))bgT=setTimeout(bgTick,900);
  }
  /* Xong thì bảo iPhone xóa bản ghi của các tệp đã ổn; tệp lỗi giữ lại để tải tiếp */
  function bgForget(j,all=false){const ids=j.items.filter(x=>x.bg&&(all||x.st==='ok')).map(x=>x.bg);if(ids.length)root.TascoBgUpload.remove(ids).catch(()=>{});}
  function bgEnd(j){j.st='done';bgForget(j);j.items.forEach(x=>{if(x.st==='ok'){x.f=null;x.bg='';}});if(openSo===j.so)paintFiles(j.so);}
  function bgStop(j){
    j.ctl?.abort();const ids=[];
    j.items.forEach(x=>{if(x.st==='up'&&x.bg){ids.push(x.bg);x.bg='';x.st='cancel';}});
    root.TascoBgUpload.remove(ids).catch(()=>{});upPaint();void bgTick();
  }
  /* Mở lại app: lấy các lượt iPhone đang tải hoặc vừa tải xong của đúng tài khoản này */
  async function bgBack(uid){
    if(!uid||!await root.TascoBgUpload?.ok())return;
    try{
      client=client||getClient?.();
      const l=await root.TascoBgUpload.list(uid),know=new Set(upJobs.flatMap(j=>j.items.map(x=>x.bg))),g=new Map(),keys=new Set(upJobs.map(j=>j.key));
      for(const r of l)if(!know.has(r.id)&&!keys.has(r.job)){if(!g.has(r.job))g.set(r.job,[]);g.get(r.job).push(r);}
      if(!g.size)return;upUid=uid;
      try{const {data}=await client.from('tpax_claims').select('so_hs,bien_xe').in('so_hs',[...new Set([...g.values()].map(rs=>rs[0].so))]);(data||[]).forEach(r=>r.bien_xe&&upPlates.set(r.so_hs,r.bien_xe));}catch(_){}
      if(upJobs.some(j=>g.has(j.key)))return;
      for(const [key,rs] of g)upJobs.push({id:++upSeq,key,so:rs[0].so,cat:rs[0].cat,shrink:true,bg:true,handed:true,back:true,st:'run',round:0,t0:0,ctl:null,
        items:rs.map((r,i)=>({i,f:null,name:r.name,mime:r.mime,bg:r.id,st:'up',sent:Number(r.sent)||0,total:Number(r.size)||1,msg:''}))});
      upWatch();udPeek();await bgTick();
    }catch(_){}
  }
  let bgBooted=false;
  function bgBoot(){
    if(bgBooted||!root.TascoBgUpload||!getClient)return;const c=getClient();if(!c?.auth?.onAuthStateChange)return;bgBooted=true;
    c.auth.onAuthStateChange((ev,s)=>{const id=s?.user?.id;if(id&&(ev==='INITIAL_SESSION'||ev==='SIGNED_IN'))setTimeout(()=>void bgBack(id),0);});
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void bgTick();});
  }
  function upDrop(){const a=upJobs.splice(0);a.forEach(j=>j.ctl?.abort());upUid='';upView?.shut();upPaint();}
  /* vài trăm tệp × 10 luồng: vẽ tối đa ~7 lần/giây để dành máy cho việc nén và gửi ảnh */
  function upSoon(){if(!udRaf)udRaf=setTimeout(upPaint,150);}
  function upPaint(){clearTimeout(udRaf);udRaf=0;upView?.paint();udPaint();}
  function udPeek(){clearTimeout(udPeekT);udPeekT=setTimeout(()=>{udPeekT=0;udPaint();},4200);}
  function udMake(){
    const b=document.createElement('button');b.type='button';b.className='tp-ud';
    b.innerHTML='<span class="tp-ud-r"><b data-udp></b></span><span class="tp-ud-t"><b data-udt></b><small data-uds></small></span>';
    try{const y=+localStorage.getItem('tp_ud_y');if(y>0)b.style.setProperty('--ud-y',y+'px');}catch(_){}
    /* Kéo lên xuống để không che nội dung đang làm */
    let y0=0,b0=0,mv=false,id=null;
    b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;id=e.pointerId;y0=e.clientY;b0=innerHeight-b.getBoundingClientRect().bottom;mv=false;try{b.setPointerCapture(id);}catch(_){}});
    b.addEventListener('pointermove',e=>{
      if(e.pointerId!==id)return;const d=y0-e.clientY;
      if(Math.abs(d)>6)mv=true;
      if(mv)b.style.setProperty('--ud-y',Math.round(Math.max(20,Math.min(innerHeight-130,b0+d)))+'px');
    });
    const end=e=>{if(e.pointerId!==id)return;id=null;if(mv){try{localStorage.setItem('tp_ud_y',String(parseInt(b.style.getPropertyValue('--ud-y'),10)||0));}catch(_){}setTimeout(()=>{mv=false;},0);}};
    b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);
    b.addEventListener('click',()=>{if(!mv)upSheet('');});
    document.body.appendChild(b);return b;
  }
  function udPaint(){
    if(!upJobs.length||upView){clearTimeout(udHideT);udHideT=0;udEl?.remove();udEl=null;return;}
    if(!udEl?.isConnected)udEl=udMake();
    const all=upJobs.flatMap(j=>j.items),n=all.length,ok=all.filter(x=>x.st==='ok').length,bad=all.filter(x=>x.st==='err').length,act=upActive(),
      j=upJobs.find(x=>x.st==='run')||upJobs.find(x=>x.st==='wait')||upJobs.at(-1),k=act?'run':bad?'err':ok?'ok':'off',
      pc=act?Math.floor(upJobs.reduce((a,x)=>a+(x.st==='wait'?0:x.items.reduce((s,i)=>s+upFrac(i),0)),0)*100/n):100,
      more=upJobs.length>1?' · '+upJobs.length+' lượt':'';
    const set=(q,t)=>{const e=udEl.querySelector(q);if(e.textContent!==t)e.textContent=t;};
    const cls='tp-ud is-'+k+(!act||udPeekT?' is-open':'');if(udEl.className!==cls)udEl.className=cls;
    udEl.style.setProperty('--p',pc+'%');
    if(k==='run')set('[data-udp]',pc+'%');else if(udEl.dataset.k!==k)udEl.querySelector('[data-udp]').innerHTML=k==='ok'?I.check:k==='err'?'!':I.x;
    const out=k==='run'&&!upNeed();
    set('[data-udt]',{run:out?'Thoát app vẫn tải tiếp':'Đang tải lên Drive',ok:'Đã tải xong '+ok+' tệp',err:bad+' tệp chưa tải được',off:'Đã dừng tải'}[k]);
    set('[data-uds]',k==='err'?'Chạm để tải tiếp':upPlate(j.so)+' · '+ok+'/'+n+more);
    if(udEl.dataset.k!==k){udEl.dataset.k=k;udEl.setAttribute('aria-label',{run:'Đang tải ảnh lên Drive, mở chi tiết',ok:'Đã tải xong lên Drive, mở chi tiết',err:'Có tệp chưa tải được, mở để tải tiếp',off:'Đã dừng tải lên Drive'}[k]);}
    if(k==='ok'||k==='off'){if(!udHideT)udHideT=setTimeout(()=>{udHideT=0;if(!upActive()&&!upView){upSweep();udPaint();}},6000);}
    else{clearTimeout(udHideT);udHideT=0;}
  }
  root.addEventListener('beforeunload',e=>{if(upNeed()){e.preventDefault();e.returnValue='';}});
  /* Trang khác hỏi trước khi nạp lại app (nút Cập nhật ứng dụng) */
  root.TascoDriveQueue={active:upNeed,
    leave:()=>upNeed()?askDel({title:'Đang tải ảnh lên Drive',text:'Cập nhật bây giờ sẽ ngắt '+upJobs.flatMap(j=>j.items).filter(x=>!x.bg&&!['ok','err','cancel'].includes(x.st)).length+' tệp chưa xong. Bạn nên chờ tải xong rồi cập nhật.',ok:'Vẫn cập nhật',icon:'<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'}):Promise.resolve(true)};
  function upOpen(){if(openSo)upSheet(openSo);}
  /* so có giá trị: mở từ hồ sơ (chọn ảnh). Rỗng: mở từ nút nổi (xem tiến độ). */
  function upSheet(from){
    if(upView)return;
    let cat=['ho_so','bo_sung','tai_nan'].includes(dvTab)?'ho_so':'ton_that';const so=from||openSo;
    const first=l=>l.find(j=>j.st==='run')||l.find(j=>j.st==='wait');
    let cur=from?first(upJobs.filter(j=>j.so===so)):first(upJobs)||upJobs.find(j=>upCnt(j,'err'))||upJobs.at(-1);
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-up-sheet';document.body.appendChild(bg);
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-label="Đẩy ảnh lên Drive"><div class="dr-sheet-h"><h4>Đẩy ảnh lên Drive</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb tp-up-b"><div class="tp-up-q" data-q hidden></div><div data-main></div></div></div>';
    const body=bg.querySelector('.tp-up-b'),main=bg.querySelector('[data-main]'),q=bg.querySelector('[data-q]');
    const text=(e,t)=>{if(e&&e.textContent!==t)e.textContent=t;};
    const seg=()=>CATS.map(([k,l])=>'<button type="button" role="tab" data-uc="'+k+'" aria-selected="'+(k===cat)+'">'+esc(l)+'</button>').join('');
    const FORM=()=>'<div class="tp-up-seg" role="tablist">'+seg()+'</div>'
        +'<label class="tp-up-drop" data-drop><span class="tp-up-di">'+I.up+'</span><b>Chọn ảnh hoặc PDF</b><small>Có thể chọn nhiều tệp, hoặc kéo thả vào đây</small><input type="file" multiple accept="image/*,application/pdf" hidden></label>'
        +'<label class="tp-up-opt"><span class="tp-up-oi" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/></svg></span><span class="tp-up-ot"><b>Tối ưu dung lượng ảnh</b><small>Giấy tờ '+UP_IMG.ho_so[0]+' px, ảnh tổn thất '+UP_IMG.ton_that[0]+' px: tải nhanh hơn nhiều, vẫn rõ nét, giữ giờ chụp. PDF giữ nguyên.</small></span><span class="tp-up-tg"><input type="checkbox" data-shrink'+(upShrinkOn()?' checked':'')+'><i></i></span></label>'
    const lab=it=>{const pc=it.st==='ok'?100:(it.total?Math.min(100,Math.round(it.sent*100/it.total)):0);
      return {pc,txt:(it.st==='ok'||it.st==='up'?upSize(it.total)+' · ':'')+({wait:'Chờ đến lượt',prep:'Đang nén ảnh',up:it.save?'Đang ghi vào hồ sơ':it.bg&&!it.sent?'Đã giao cho iPhone':pc+'%',ok:'Đã lên Drive',err:it.msg||'Lỗi',cancel:'Đã hủy'}[it.st])};};
    const pct=j=>j.st==='run'?Math.floor(j.items.reduce((a,x)=>a+upFrac(x),0)*100/j.items.length):j.st==='wait'?0:Math.round(upCnt(j,'ok')*100/j.items.length);
    /* Danh sách các lượt: hiện khi có từ hai lượt, hoặc khi đang ở ô chọn ảnh mà có lượt chạy ngầm */
    const paintQ=()=>{
      const show=cur?upJobs.length>1:upJobs.length>0;q.hidden=!show;if(!show){q.innerHTML='';q.dataset.k='';return;}
      const key=upJobs.map(j=>j.id).join()+'|'+(cur?.id||0);
      if(q.dataset.k!==key){q.dataset.k=key;q.innerHTML=upJobs.map(j=>'<button type="button" class="tp-up-qr" data-uj="'+j.id+'" aria-pressed="'+(j===cur)+'"><b>'+esc(upPlate(j.so))+'</b><small>'+esc(upCat(j.cat))+'</small><em></em><i></i></button>').join('');}
      upJobs.forEach((j,k)=>{const r=q.children[k],bad=upCnt(j,'err');r.classList.toggle('is-err',j.st==='done'&&bad>0);
        text(r.querySelector('em'),j.st==='wait'?'Chờ đến lượt':j.st==='run'?upCnt(j,'ok')+'/'+j.items.length:bad?bad+' lỗi':upCnt(j,'ok')?'Xong '+upCnt(j,'ok'):'Đã hủy');r.querySelector('i').style.setProperty('--p',pct(j)+'%');});
    };
    /* Chỉ dựng lại khi đổi lượt/trạng thái; trong lúc tải chỉ cập nhật chữ và thanh tiến độ tại chỗ nên không bị chớp */
    const paint=()=>{
      if(cur&&!upJobs.includes(cur))cur=null;
      if(!cur&&!so)return shut();
      paintQ();
      if(!cur){if(main.dataset.k!=='form'){main.dataset.k='form';body.dataset.mode='idle';main.innerHTML=FORM();}return;}
      const j=cur,items=j.items,ok=upCnt(j,'ok'),bad=upCnt(j,'err'),run=upCnt(j,'up')+upCnt(j,'prep'),sent=items.reduce((a,x)=>a+x.sent,0),sec=Math.max(.5,(Date.now()-j.t0)/1000),frac=items.reduce((a,x)=>a+upFrac(x),0),p=pct(j),
        left=j.st==='run'&&!j.back&&sec>4&&frac>=1?sec/frac*(items.length-frac):0,key=j.id+':'+j.round;
      if(main.dataset.k!==key){
        main.dataset.k=key;body.dataset.mode='';
        main.innerHTML='<div class="tp-up-sum"><div class="tp-up-ring"><b><span data-pc></span><small>%</small></b></div><div><small class="tp-up-who">'+esc(upPlate(j.so)+' · '+upCat(j.cat))+'</small><strong data-st></strong><em data-sub></em></div></div><ul class="tp-up-l">'+items.map(()=>'<li><span class="n"></span><em></em><i></i></li>').join('')+'</ul><div class="tp-up-f" data-ft></div>';
      }
      main.querySelector('.tp-up-ring').style.setProperty('--p',p+'%');text(main.querySelector('[data-pc]'),String(p));
      text(main.querySelector('[data-st]'),j.st==='wait'?'Chờ lượt trước tải xong':j.st==='run'?'Đang tải lên Drive'+(left?left<60?' · còn dưới 1 phút':' · còn ~'+Math.ceil(left/60)+' phút':''):bad?'Xong, có '+bad+' tệp lỗi':upCnt(j,'cancel')?'Đã dừng':'Đã tải xong');
      text(main.querySelector('[data-sub]'),ok+'/'+items.length+' tệp'+(j.st!=='run'?'':j.bg?(j.handed?'':' · đã giao iPhone '+upIn(j))+(j.back||!sent?'':' · '+upSize(sent/sec)+'/giây'):' · '+run+' luồng · '+upSize(sent/sec)+'/giây'));
      const lis=main.querySelectorAll('.tp-up-l li');
      items.forEach((it,k)=>{const li=lis[k];if(!li)return;const L=lab(it),cls='is-'+it.st;
        if(li.className!==cls)li.className=cls;
        text(li.querySelector('.n'),it.name);text(li.querySelector('em'),L.txt);li.querySelector('i').style.setProperty('--p',L.pc+'%');});
      if(body.dataset.mode!==j.st){
        body.dataset.mode=j.st;const n=upRedo(j).length,here=openSo===j.so;
        main.querySelector('[data-ft]').innerHTML=j.st!=='done'?'<button type="button" class="dt-btn is-main is-wide" data-x>Ẩn bảng, tải ngầm</button><button type="button" class="dt-btn" data-ucancel>Hủy phần còn lại</button>'+(so?'<button type="button" class="dt-btn" data-uform>Thêm ảnh khác</button>':'')+'<p class="tp-up-tip" data-tip></p>'
          :n?'<button type="button" class="dt-btn" data-uskip>Bỏ '+n+' tệp này</button><button type="button" class="dt-btn is-main" data-uretry>Tải tiếp '+n+' tệp</button>'
          :'<button type="button" class="dt-btn" data-x>Đóng</button>'+(!here?'<button type="button" class="dt-btn is-main" data-ugo>Mở hồ sơ</button>':j.cat==='ho_so'&&ok?'<button type="button" class="dt-btn is-main" data-ugo>Bổ sung bằng AI</button>':'<button type="button" class="dt-btn is-main" data-uform>Thêm ảnh khác</button>');
      }
      const tip=main.querySelector('[data-tip]');
      if(tip){const go=j.bg&&j.handed;tip.classList.toggle('is-go',!!go);
        text(tip,go?'iPhone đang tự tải. Bạn thoát app hoặc khóa máy đều được, ảnh tự vào hồ sơ.'
          :j.bg?'Giữ app mở tới khi giao xong cho iPhone ('+upIn(j)+'/'+items.length+'), sau đó thoát app vẫn tải tiếp.'
          :'Bạn cứ làm việc khác trong app, ảnh vẫn tải tiếp. '+(root.TascoBgUpload?.old()?'Muốn tải cả khi thoát app, hãy cài bản app iPhone mới.':'Thoát hẳn ra ngoài thì tạm dừng, mở lại app sẽ tải tiếp.'));}
    };
    const start=files=>{
      files=[...files];if(!files.length||cur||!so)return;
      const sh=bg.querySelector('[data-shrink]')?.checked??true;try{localStorage.setItem('tp_up_shrink',sh?'1':'0');}catch(_){}
      cur=upAdd(so,cat,files,sh);paint();
    };
    /* Đóng bảng không hủy tải: phần đang chạy chuyển xuống nút nổi */
    const shut=()=>{if(!bg.isConnected)return true;bg.remove();upView=null;if(!upActive())upSweep();udPaint();return true;};
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return void shut();
      const c=e.target.closest('[data-uc]');if(c){cat=c.dataset.uc;main.querySelectorAll('[data-uc]').forEach(b=>b.setAttribute('aria-selected',String(b===c)));return;}
      const r=e.target.closest('[data-uj]');if(r){cur=upJobs.find(j=>j.id===+r.dataset.uj)||cur;return paint();}
      if(e.target.closest('[data-uform]')){cur=null;return paint();}
      if(!cur)return;
      if(e.target.closest('[data-ucancel]'))return upStop(cur);
      if(e.target.closest('[data-uretry]'))return upAgain(cur);
      if(e.target.closest('[data-uskip]')){if(cur.bg)bgForget(cur,true);upJobs.splice(upJobs.indexOf(cur),1);return void shut();}
      if(e.target.closest('[data-ugo]')){const s=cur.so;shut();if(openSo===s)setTab('bo_sung');else noticeOpen(s);}
    });
    bg.addEventListener('change',e=>{const f=e.target.closest('input[type=file]');if(f)start(f.files);if(e.target.matches('[data-shrink]'))try{localStorage.setItem('tp_up_shrink',e.target.checked?'1':'0');}catch(_){}});
    bg.addEventListener('dragover',e=>{if(!cur){e.preventDefault();bg.querySelector('[data-drop]')?.classList.add('is-over');}});
    bg.addEventListener('dragleave',()=>{bg.querySelector('[data-drop]')?.classList.remove('is-over');});
    bg.addEventListener('drop',e=>{if(cur)return;e.preventDefault();start(e.dataTransfer?.files||[]);});
    swipeClose(bg,shut);
    upView={paint,shut};paint();udPaint();
  }
  async function removeFile(fid,btn){
    btn.disabled=true;
    try{await root.TascoDrive.remove(fid);blobs.delete(fid);thumbs.delete(fid);}catch(e){alert(e?.message||'Không xóa được tệp.');}
    if(openSo)await paintFiles(openSo);
  }
  async function openFile(fid){
    const all=(await loadFiles(openSo))||[],f=all.find(x=>x.drive_file_id===fid);if(!f)return;
    if(/^image\//.test(f.mime)&&root.TascoPhotoViewer){
      /* Dùng trình xem ảnh chung của app (vuốt, zoom, xoay, dải ảnh thu nhỏ). */
      const catName=Object.fromEntries(CATS.map(c=>[c[0],c[1]])),imgs=all.filter(x=>x.category===f.category&&/^image\//.test(x.mime));
      /* b236: mở ngay, ảnh gốc chỉ tải khi xem tới (trước đây tải cả 60 ảnh gốc một lúc rồi mới mở) */
      const items=imgs.map(x=>({id:x.drive_file_id,url:'',preview:thumbs.get(x.drive_file_id)||'',thumb:()=>thumbUrl(x.drive_file_id),load:async signal=>URL.createObjectURL(await root.TascoDrive.download(x.drive_file_id,{signal})),title:x.name,captured_at:x.created_at,category:catName[x.category],size:x.size}));
      if(items.some(x=>x.id===fid)){root.TascoPhotoViewer.open({items,id:fid,total:items.length,theme:'mobile',email:'',restoreFocus(){}});return;}
    }
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view';
    bg.innerHTML='<div class="dr-sheet"><div class="dr-sheet-h"><h4>'+esc(f.name)+'</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb"><div class="dr-skel"><i></i></div></div></div>';
    document.body.appendChild(bg);
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))bg.remove();});
    const bx=bg.querySelector('.tp-vb');
    try{
      const u=await blobUrl(fid);
      if(/^image\//.test(f.mime))bx.innerHTML='<img alt="" src="'+u+'">';
      else bx.innerHTML='<div class="dr-acts"><a class="dt-btn" href="'+u+'" download="'+esc(f.name)+'">Tải về '+esc(f.name)+'</a></div>';
    }catch(e){bx.innerHTML='<div class="dr-empty">'+esc(e.message||'Không mở được tệp.')+'</div>';}
  }

  /* ---------- Ảnh hồ sơ trên TPAX: app tạo lệnh -> extension lấy qua tab TPAX -> bảng tpax_photos (tạm 2 giờ) ---------- */
  const PHL={TT:'Ảnh hạng mục tổn thất',TC:'Toàn cảnh, hiện trường',TL:'Tài liệu',CPL:'Chưa phân loại'};
  let ph={so:'',list:[],busy:'',msg:'',seq:0},phAuto='';
  const phBox=()=>dEl()?.querySelector('[data-tpx-ph]');
  /* ---------- Checklist giấy tờ bắt buộc (cùng danh sách với extension: giay-to-bat-buoc.js), đối chiếu với ảnh tài liệu trên TPAX ---------- */
  const REQ=[
    {k:'gplx',l:'Bằng lái xe',re:/bang lai|\bgplx\b/},
    {k:'dk',l:'Đăng kiểm xe',re:/dang kiem/,not:/\btem\b/},
    {k:'dkx',l:'Đăng ký xe',re:/dang ky|cavet|ca vet/},
    {k:'sk',l:'Số khung',re:/so khung/},
    {k:'tem',l:'Tem đăng kiểm',re:/\btem\b/},
    {k:'bg',l:'Báo giá',re:/bao gia|du toan/},
    {k:'gcn',l:'Giấy chứng nhận bảo hiểm',re:/chung nhan bao hiem|\bgcn\b/},
    {k:'tb',l:'Thông báo tai nạn',re:/thong bao tai nan|bao tai nan/},
    {k:'bb',l:'Biên bản giám định',re:/bien ban giam dinh/}
  ];
  const nrm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase();
  const reqOf=x=>{const n=nrm(x.nhom_anh||x.ten_file);return REQ.find(q=>q.re.test(n)&&!(q.not&&q.not.test(n)))||null;};
  /* b151: ảnh bổ sung hiện cùng danh sách giấy tờ (Giấy tờ + Duyệt giấy tờ): ảnh tổng thể (nhóm "Ảnh toàn cảnh xe") và ảnh thông số lốp.
     Tách khỏi REQ vì REQ còn dùng cho AI đọc ảnh và đẩy tự động lên TPAX, hai mục này chưa hỗ trợ. Ảnh tổn thất (TT) không tính. */
  /* b155: Ảnh tổng thể gồm cả 4 góc xe. TPAX đặt tên nhóm "Ảnh bên lái/phụ trước/sau xe" (lái = trái, phụ = phải); gom luôn các tên
     kiểu "góc trước trái", "góc sau phải". Ảnh tổn thất (TT) không tính, "Ảnh hiện trường" không thuộc mục này. */
  /* b208: nhận thêm các cách đặt tên góc xe (trước trái, trái sau, trước bên phải, 4 góc, góc chéo); số máy gộp chung mục thông số lốp. */
  const REQ_X=[{k:'tc',l:'Ảnh tổng thể',re:/toan canh|tong the|\bphia (truoc|sau) xe\b|\bben (lai|phu) (truoc|sau)\b|\bgoc (truoc|sau|trai|phai|cheo|xe)\b|\b(4|bon) goc\b|\b(truoc|sau)( ben| phia)? (trai|phai)\b|\b(trai|phai)( phia)? (truoc|sau)\b/,x:1},
    {k:'lop',l:'Ảnh thông số lốp, số máy',re:/\blop\b|\bso may\b/,x:1}];
  const REQ_ALL=REQ.concat(REQ_X);
  /* b209: ảnh chụp xe (4 góc, toàn cảnh, số khung, số máy, lốp) nằm ở tab Tổn thất và đẩy ảnh từ máy lên được; tab Giấy tờ chỉ còn giấy tờ.
     Duyệt giấy tờ vẫn soát đủ REQ_ALL. ma = mã nhóm ảnh của TPAX (danh mục TAI_LIEU / TOAN_CANH). */
  const REQ_DOC=REQ.filter(q=>q.k!=='sk');
  const XE_SLOTS=[{k:'lt',l:'Lái trước',ten:'Ảnh bên lái trước xe',ma:'53'},{k:'pt',l:'Phụ trước',ten:'Ảnh bên phụ trước xe',ma:'55'},{k:'ls',l:'Lái sau',ten:'Ảnh bên lái sau xe',ma:'54'},{k:'ps',l:'Phụ sau',ten:'Ảnh bên phụ sau xe',ma:'56'},
    {k:'tc',l:'Toàn cảnh',ten:'Ảnh toàn cảnh xe',ma:'58'},{k:'sk',l:'Số khung',ten:'Số khung',ma:'15'},{k:'tem',l:'Tem ĐK',ten:'Tem đăng kiểm',ma:'17'},{k:'sm',l:'Số máy',ten:'Số máy',ma:'16'},{k:'lop',l:'Lốp',ten:'Thông số lốp',ma:'18'}];
  const xeSlot=x=>{
    if(!x||x.loai==='TT')return '';
    const by=XE_SLOTS.find(s=>x.ma_file==='TPAX/GTTL/'+s.ma);if(by)return by.k;
    const n=nrm(x.nhom_anh||x.ten_file),q=reqOf(x)||xOf(x);if(!q)return '';
    if(q.k==='sk'||q.k==='tem')return q.k;if(q.k==='lop')return /\bso may\b/.test(n)?'sm':'lop';if(q.k!=='tc')return '';
    const side=/\b(lai|trai)\b/.test(n)?'l':/\b(phu|phai)\b/.test(n)?'p':'',end=/\btruoc\b/.test(n)?'t':/\bsau\b/.test(n)?'s':'';
    return side&&end?side+end:'tc';
  };
  const xOf=x=>{if(!x||x.loai==='TT')return null;const n=nrm(x.nhom_anh||x.ten_file);return REQ_X.find(q=>q.re.test(n))||null;};
  const docOf=x=>reqOf(x)||xOf(x);
  const isDocPh=x=>x.loai==='TL'||x.loai==='CPL'||!!xOf(x);
  /* ---------- hiệu ứng chờ ảnh TPAX: skeleton, tiến trình theo bước, mờ → nét ---------- */
  const PH_LO=20000;                                   // thumb TPAX gốc ~4 KB (base64 <20k ký tự); sau khi làm nét ≈ 75k
  /* b129: mở hồ sơ là máy trung gian tự kéo ảnh gốc từ TPAX về, thu về bản nét 720px rồi đưa lên app (lệnh photos_full mode medium,
     mỗi lô SH_BATCH ảnh, ưu tiên tab đang xem). Ảnh thu nhỏ hiện ngay, có bản nét đến đâu thay đến đó; rời hồ sơ là dừng.
     sh.ok: bt -> độ dài thumb đã làm nét (để ảnh giấy tờ nhỏ dưới PH_LO vẫn được coi là nét, và không làm nét lại vô hạn). */
  const SH_BATCH=6,SH_MAX=80;
  let sh={so:'',ok:new Map(),tried:new Set(),on:false,err:''};
  /* b130: ảnh hồ sơ đưa lên Cloudinary (riêng tư, giữ 1 ngày). cl.map: bt -> {grid, view} là đường dẫn có chữ ký do Edge Function tasco-tpax-cloud cấp.
     cl.fb: extension/máy chủ chưa hỗ trợ -> quay về cách làm nét theo lô (shRun, b129). */
  let cl={so:'',map:new Map(),on:false,err:'',fb:false,asked:false};
  const cloudOf=x=>cl.so===ph.so?cl.map.get(Number(x.bt))||null:null;
  const phLow=x=>{if(cloudOf(x))return false;const n=(x.thumb||'').length;if(n>=PH_LO)return false;return !(sh.so===ph.so&&sh.ok.get(Number(x.bt))===n);};
  let phFx={so:'',seen:new Set(),lo:new Set()};
  // Extension chỉ tự làm nét 12 ảnh đầu (TT trước, theo pos); ảnh khác làm nét khi mở xem
  const PH_AUTO=12,byPos=(a,b)=>(a.pos||0)-(b.pos||0);
  const phAutoList=()=>[];   // b129: việc tự làm nét chuyển sang shRun (máy trung gian kéo ảnh về theo lô); ảnh gốc đầy đủ vẫn chỉ tải khi bấm 'Xem ảnh gốc'
  const shActive=()=>(sh.on&&sh.so===ph.so)||(cl.on&&cl.so===ph.so);
  const phWorking=()=>!!ph.busy||shActive()||(!!ph.up&&phAutoList().some(phLow));
  function phBtn(x,i,k){
    if(phFx.so!==ph.so)phFx={so:ph.so,seen:new Set(),lo:new Set()};
    if(x.up||x.pdfUp)return pqBtn(x);
    const loc=pqLocal.get(Number(x.bt)),b=String(x.bt),lo=!loc&&phLow(x);
    let c='tp-ph-'+k+(lo?' is-lo':'');
    if(!phFx.seen.has(b))c+=' is-new';else if(!lo&&phFx.lo.has(b))c+=' is-up';
    const co=cloudOf(x);if(co)c+=' is-cl';
    return '<button type="button" class="'+c+'" style="--i:'+Math.min(i,14)+(co?';background-image:url('+(loc||'data:image/jpeg;base64,'+x.thumb)+')':'')+'" data-ph-open="'+x.bt+'" aria-label="'+esc('Xem ảnh '+(x.nhom_anh||x.ten_file||'TPAX')+' '+(i+1))+'"'+(k==='i'?' title="'+esc(x.nhom_anh||x.ten_file||'')+'"':'')+'><img loading="lazy" decoding="async" alt="" src="'+(co?esc(co.grid):loc||'data:image/jpeg;base64,'+x.thumb)+'"></button>';
  }
  function phCommit(){
    if(phFx.so!==ph.so)phFx={so:ph.so,seen:new Set(),lo:new Set()};
    phFx.lo=new Set();ph.list.forEach(x=>{phFx.seen.add(String(x.bt));if(phLow(x))phFx.lo.add(String(x.bt));});
  }
  const LD_STEPS=['Gửi yêu cầu','Lấy ảnh','Hoàn tất'];
  const LD_HTML='<div class="tp-ld" aria-busy="true"><span class="tp-ld-ic" aria-hidden="true"><i></i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="14" rx="3"/><circle cx="9" cy="10.5" r="1.5"/><path d="m20.5 16-4.2-4.2L8 19"/></svg></span><div class="tp-ld-t"><b data-ld-t></b><small data-ld-s></small></div><span class="tp-ld-n" data-ld-n hidden></span><ol class="tp-ld-st">'+LD_STEPS.map(t=>'<li>'+t+'</li>').join('')+'</ol><span class="tp-ld-b" aria-hidden="true"></span></div>';
  function phLdPut(el){
    let r=el.firstElementChild;if(!r||!r.classList.contains('tp-ld')){el.innerHTML=LD_HTML;r=el.firstElementChild;}
    const al=ph.busy||shActive()?ph.list:phAutoList(),n=al.length,lo=al.filter(phLow).length,st=ph.busy?(ph.stage>=1?1:0):2;
    let t,sub;
    if(ph.busy){t=st?'Đang lấy ảnh từ TPAX':'Đang gửi yêu cầu';sub=st?(n?'Đã nhận '+n+' ảnh…':'Máy trung gian đang tải ảnh…'):'Kết nối máy trung gian…';}
    else{t=cl.on&&cl.so===ph.so?'Máy trung gian đang đưa ảnh lên Cloudinary':shActive()?'Máy trung gian đang tải ảnh nét':'Đang làm nét ảnh';sub=(n-lo)+'/'+n+' ảnh đã nét';}
    r.classList.toggle('is-up',!ph.busy);
    r.style.setProperty('--p',(ph.busy?0:Math.round((n-lo)*100/Math.max(n,1)))+'%');
    r.querySelector('[data-ld-t]').textContent=t;r.querySelector('[data-ld-s]').textContent=sub;const nb=r.querySelector('[data-ld-n]');if(nb){nb.hidden=!(ph.busy&&n>0);nb.textContent=n+' ảnh';}
    r.querySelectorAll('.tp-ld-st li').forEach((li,i)=>{li.className=i<st?'is-done':(i===st?'is-on':'');});
  }
  const skStrip=()=>[0,1,2].map(k=>'<span class="tp-ph-s tp-sk" style="--i:'+k+'"></span>').join('');
  const skGrid=()=>'<div class="tp-sk-g" aria-hidden="true">'+[0,1,2,3,4,5].map(k=>'<i class="tp-sk" style="--i:'+k+'"></i>').join('')+'</div>';
  const skRows=()=>[0,1,2].map(k=>'<div class="tp-ck-r tp-ck-sk" aria-hidden="true"><i class="tp-sk" style="--i:'+k+'"></i><div><u class="tp-sk" style="--i:'+k+'"></u><u class="tp-sk" style="--i:'+(k+1)+'"></u></div><span class="tp-sk" style="--i:'+k+'"></span></div>').join('');
  /* ---------- Đẩy ảnh giấy tờ từ app lên TPAX (nút "TPAX"): ảnh -> Storage tạm -> lệnh doc_upload -> extension đặt vào đúng mục rồi bấm Tải lên ---------- */
  const DOCMA={gplx:'03',dk:'05',dkx:'04',sk:'15',tem:'17',bg:'19',gcn:'06',tb:'01',bb:'14'};
  async function tpShrink(f){
    try{
      const bm=await createImageBitmap(f),sc=Math.min(1,2200/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
      c.width=Math.round(bm.width*sc);c.height=Math.round(bm.height*sc);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
      const b=await new Promise(r=>c.toBlob(r,'image/jpeg',0.85));return b||f;
    }catch(_){return f;}
  }
  /* b388: ba mục Báo giá, Thông báo tai nạn, Biên bản giám định nhận cả ảnh lẫn PDF (gara thường gửi bản PDF).
     PDF đi nguyên bản, không qua nén ảnh (nén ảnh đọc PDF thất bại và trước đây làm cả lô bị loại). */
  const PDF_DOC=new Set(['bg','tb','bb']),PDF_MAX=10*1024*1024,PDF_PER=6;
  const isPdfFile=f=>f?.type==='application/pdf'||(!f?.type||f.type==='application/octet-stream')&&/\.pdf$/i.test(f?.name||'');
  const isImgFile=f=>/^image\//.test(f?.type||'')||/\.(jpe?g|png|webp|heic|heif)$/i.test(f?.name||'');
  async function tpUpload(k,files){
    const so=openSo,q=REQ.find(r=>r.k===k),ma=DOCMA[k];if(!so||!q||!ma)return;
    const pdfOk=PDF_DOC.has(k),all=files.filter(f=>isImgFile(f)||(pdfOk&&isPdfFile(f))),pdfs=all.filter(isPdfFile),imgs=all.filter(f=>!isPdfFile(f));
    const skip=files.length-all.length;
    if(!all.length)return tpToast(pdfOk?'Chỉ thêm được ảnh (JPG, PNG) hoặc tệp PDF.':'Mục '+q.l+' chỉ nhận ảnh (JPG, PNG).');
    if(skip)tpToast(skip+' tệp không phải ảnh'+(pdfOk?' hoặc PDF':'')+' nên bỏ qua.');
    if(imgs.length>6)tpToast('Mỗi lần thêm tối đa 6 ảnh, đang lấy 6 ảnh đầu.');
    if(imgs.length)tpUploadBox(so,imgs.slice(0,6),{label:q.l,sub:'Đồng bộ ảnh giấy tờ',kind:'doc_upload',loai:'TL',ma:'TPAX/GTTL/'+ma,changes:paths=>({k,ma:'TPAX/GTTL/'+ma,label:q.l,paths})});
    if(pdfs.length)return tpPdfUpload(so,k,q,'TPAX/GTTL/'+ma,pdfs);
  }
  /* Kiểm tra PDF trước khi gửi: đúng tệp PDF (đầu tệp %PDF-), không rỗng, không quá PDF_MAX. Trả {ok:[{f,buf}], bad:[lý do]} */
  async function pdfCheck(files){
    const ok=[],bad=[];
    for(const f of files){
      const nm=String(f.name||'tệp PDF');
      if(!f.size){bad.push(nm+' rỗng');continue;}
      if(f.size>PDF_MAX){bad.push(nm+' nặng '+(f.size/1048576).toFixed(1).replace('.',',')+' MB, quá '+(PDF_MAX/1048576)+' MB');continue;}
      let buf;try{buf=await f.arrayBuffer();}catch(_){bad.push(nm+' không đọc được (có thể chưa tải về từ iCloud)');continue;}
      if(String.fromCharCode(...new Uint8Array(buf,0,Math.min(5,buf.byteLength)))!=='%PDF-'){bad.push(nm+' không phải tệp PDF hợp lệ');continue;}
      ok.push({f,buf});
    }
    return {ok,bad};
  }
  function pdfName(n,i){const b=String(n||'').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').replace(/\.pdf$/i,'').replace(/\s+/g,' ').trim().slice(0,80).trim();return (b||'tai-lieu-'+(i+1))+'.pdf';}
  async function tpPdfUpload(so,k,q,ma,files){
    if(files.length>PDF_PER)tpToast('Mỗi lần thêm tối đa '+PDF_PER+' tệp PDF, đang lấy '+PDF_PER+' tệp đầu.');
    const list=files.slice(0,PDF_PER),names=list.map((f,i)=>pdfName(f.name,i)),
      id=root.crypto?.randomUUID?.()||'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),
      e={id,so,plate:upPlate(so),st:'prep',pdf:true,label:q.l,kind:'doc_upload',loai:'TL',ma,files:names.map((name,i)=>({name,size:list[i].size}))};
    pqTmp.set(id,e);pqPaint(so);
    try{
      const {ok,bad}=await pdfCheck(list);
      if(bad.length)tpToast('Chưa thêm '+bad.length+' tệp: '+bad.join('; ').slice(0,180)+'.');
      if(!ok.length){pqTmp.delete(id);pqPaint(so);return;}
      const keep=ok.map(x=>names[list.indexOf(x.f)]),ses=await pqClient().auth.getSession(),uid=ses.data?.session?.user?.id,qq=pqGet();
      if(!uid)throw Error('Cần đăng nhập lại để đẩy tệp.');
      if(qq.uid()!==uid)await qq.start(uid);
      const w=qq.add({id,so,plate:e.plate,label:q.l,kind:'doc_upload',loai:'TL',ma,pdf:true,n:ok.length,files:keep.map((name,i)=>({name,size:ok[i].f.size})),
        mime:'application/pdf',ext:'.pdf',names:keep,per:3,expect:'pdf',expectMsg:'Extension trên máy trung gian chưa nhận tệp PDF (cần bản cập nhật theo đặc tả đẩy PDF). Chưa tải tệp nào lên TPAX.',
        bufs:ok.map(x=>x.buf),changes:paths=>({k,ma,label:q.l,paths})});
      pqTmp.delete(id);pqPaint(so);await w;
    }catch(x){pqTmp.delete(id);pqPaint(so);tpToast('Chưa thêm được PDF vào '+q.l+'. '+String(x?.message||x).slice(0,140));}
  }
  /* b209: đẩy ảnh xe từ máy lên đúng nhóm ảnh trên TPAX. Gắn vào xe được bảo hiểm (VCX) khi biết chắc, không thì để chung cho hồ sơ. */
  function xeUpload(k,files){
    const so=openSo,s=XE_SLOTS.find(x=>x.k===k);if(!so||!s||document.querySelector('.tp-docup-bg'))return;
    const all=files.filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||''));
    if(!all.length)return tpToast('Chỉ thêm được ảnh.');
    if(all.length>12)tpToast('Mỗi lần thêm tối đa 12 ảnh, đang lấy 12 ảnh đầu.');
    const o=ttObjects(recBySo[so]||lastRec).find(x=>x.lh.startsWith('VCX'));
    return tpUploadBox(so,all.slice(0,12),{label:s.ten,sub:'Ảnh xe',ask:true,kind:'doc_upload',loai:'TC',ma:'TPAX/GTTL/'+s.ma,
      changes:paths=>({k:'xe_'+k,ma:'TPAX/GTTL/'+s.ma,label:s.ten,...(o?{so_id_doi_tuong:o.dt}:{}),paths})});
  }
  /* b210: biểu tượng riêng cho từng góc chụp. Xe nhìn từ trên, đầu xe hướng lên; chấm đặc là góc cần chụp (lái = trái, phụ = phải) */
  const XE_I=(()=>{
    const car='<rect x="7.6" y="3" width="8.8" height="18" rx="3.4"/><path d="M9.6 8.8c1.5-.8 3.3-.8 4.8 0M9.6 16.4c1.5.6 3.3.6 4.8 0"/>',dot=(x,y)=>svg(car+'<circle cx="'+x+'" cy="'+y+'" r="2.3" fill="currentColor" stroke="none"/>');
    return {lt:dot(4.2,5),pt:dot(19.8,5),ls:dot(4.2,19),ps:dot(19.8,19),
      tc:svg('<path d="M3.5 8V5.5a2 2 0 0 1 2-2H8M16 3.5h2.5a2 2 0 0 1 2 2V8M20.5 16v2.5a2 2 0 0 1-2 2H16M8 20.5H5.5a2 2 0 0 1-2-2V16"/><path d="M6.8 14.8v-2.2l1.5-3.1h7.4l1.5 3.1v2.2zM6.8 12.6h10.4"/>'),
      sk:svg('<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M6.5 9.5v5M9 9.5v5M12 9.5v5M14.2 9.5v5M17.5 9.5v5"/>'),
      tem:svg('<path d="M6 3.5h12A2.5 2.5 0 0 1 20.5 6v8.5l-6 6H6A2.5 2.5 0 0 1 3.5 18V6A2.5 2.5 0 0 1 6 3.5z"/><path d="M20.5 14.5h-3.5a2.5 2.5 0 0 0-2.5 2.5v3.5M7.5 7.5h9M8 13l2.2 2.2 4.3-4.4"/>'),
      sm:svg('<path d="M7 9h2.5l1.5-1.5h4L17 9.5h1.5V12H21v5h-2.5v-1.5H17L15.5 18H9l-2-2zM11 7.5V5M9 5h5M3.5 10.5v5M3.5 13H7"/>'),
      lop:svg('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r="1"/><path d="M12 7.3V11M16.5 10.5l-3.5 1.2M14.8 15.8l-2.2-3M9.2 15.8l2.2-3M7.5 10.5l3.5 1.2"/>')};
  })();
  function xePaint(){
    const b=dEl()?.querySelector('[data-tp-xe]');if(!b)return;
    /* Ảnh vừa thêm (đang đồng bộ) đứng trước để thấy ngay */
    const by={};[...pqPhotos(openSo),...ph.list].forEach(x=>{const k=xeSlot(x);if(k)(by[k]=by[k]||[]).push(x);});
    const okS=s=>by[s.k]?.some(x=>x.st!=='error'),N=XE_SLOTS.length,have=XE_SLOTS.filter(okS).length,wait=!ph.list.length&&!!ph.busy,all=XE_SLOTS.flatMap(s=>by[s.k]||[]).filter(x=>!x.up);
    const html='<section class="tp-xe" aria-label="Ảnh xe"><h5><span>Ảnh xe</span>'+(wait?'<em>Đang tải</em>':ph.list.length?'<em class="'+(have===N?'is-full':'')+'"><i aria-hidden="true">'+XE_SLOTS.map(s=>'<u'+(okS(s)?' class="on"':'')+'></u>').join('')+'</i>'+(have===N?'Đủ '+N+' ảnh':'Thiếu '+(N-have))+'</em>':'<em>Chưa tải ảnh từ TPAX</em>')+'</h5><div class="tp-xe-g" data-ph-bts="'+esc(all.map(x=>x.bt).join(','))+'">'+XE_SLOTS.map((s,i)=>{
      const a=by[s.k]||[],pick='<input type="file" accept="image/*" multiple data-xeadd="'+s.k+'" aria-label="Thêm ảnh '+esc(s.ten)+'">';
      return '<div class="tp-xe-t'+(a.length?' is-ok':'')+'"><div class="tp-xe-p">'+(wait&&!a.length?'<span class="tp-sk" style="--i:'+i+'"></span>':a.length?phBtn(a[0],0,'s')+'<label class="tp-xe-add"><i>'+I.plus+'</i>'+pick+'</label>':'<label class="tp-xe-new">'+XE_I[s.k]+pick+'</label>')+'</div><span>'+esc(s.l)+(a.length>1?' <b>'+a.length+'</b>':'')+'</span></div>';
    }).join('')+'</div></section>';
    /* Không vẽ lại khi không đổi: giữ ảnh đã giải mã, vị trí cuộn và ô chọn ảnh đang mở */
    const sig=html.replace(/ is-(new|up)\b/g,'');if(b._sig===sig)return;b._sig=sig;
    const at=b.querySelector('.tp-xe-g')?.scrollLeft||0;b.innerHTML=html;if(at)b.querySelector('.tp-xe-g').scrollLeft=at;
    /* Nghe trực tiếp trên ô chọn: danh sách vẽ lại lúc đang chọn ảnh thì vẫn nhận được ảnh */
    b.querySelectorAll('[data-xeadd]').forEach(f=>f.addEventListener('change',e=>{e.stopPropagation();const fs=[...f.files];f.value='';if(fs.length)xeUpload(f.dataset.xeadd,fs);}));
  }
  /* b203: bổ sung ảnh vào một hạng mục tổn thất đã có trên TPAX (lệnh tt_photo, append). Xem lại ảnh rồi mới đẩy. */
  const TT_ADD_MAX=24;
  async function ttAddPhotos(ix,files){
    const so=openSo,rec=recBySo[so]||lastRec,h=ttRenameRows(rec)?.[ix];if(!so||!h||document.querySelector('.tp-docup-bg'))return;
    const name=String(h.ten||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()||'Hạng mục';
    if(!h.hang_muc||!/^\d+$/.test(String(h.so_id_doi_tuong??'')))return tpToast('Hạng mục thiếu mã TPAX, hãy đồng bộ lại hồ sơ.');
    const all=files.filter(f=>/^image\//.test(f.type)||/\.(jpe?g|png|webp|heic|heif)$/i.test(f.name||''));
    if(!all.length)return tpToast('Chỉ thêm được ảnh.');
    if(all.length>TT_ADD_MAX)tpToast('Mỗi lần thêm tối đa '+TT_ADD_MAX+' ảnh, đang lấy '+TT_ADD_MAX+' ảnh đầu.');
    return tpUploadBox(so,all.slice(0,TT_ADD_MAX),{label:name,sub:'Bổ sung ảnh giám định',ask:true,kind:'tt_photo',loai:'TT',ma:h.hang_muc,
      changes:paths=>({hang_muc:h.hang_muc,ten:name,so_id_doi_tuong:String(h.so_id_doi_tuong),lh_nv:h.lh_nv||'',create:false,append:true,paths})});
  }
  /* b204: thêm hạng mục tổn thất mới bằng tay. TPAX tạo hạng mục bằng cách phân loại ảnh, nên cần ít nhất một ảnh.
     Lô ảnh đầu tạo hạng mục (create), các lô sau bổ sung vào chính hạng mục đó (append). */
  function ttObjects(rec){
    const strip=v=>String(v||'').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim(),out=new Map();
    for(const h of Array.isArray(rec?.ton_that)?rec.ton_that:[])if(h&&/^\d+$/.test(String(h.so_id_doi_tuong??''))&&h.lh_nv){const k=h.so_id_doi_tuong+'|'+h.lh_nv;if(!out.has(k))out.set(k,{dt:String(h.so_id_doi_tuong),lh:String(h.lh_nv),ten:strip(h.ten_doi_tuong)||'Đối tượng '+(out.size+1)});}
    if(!out.size){const o=rpObject(rec);if(o.so_id_doi_tuong&&o.lh_nv)out.set('0',{dt:o.so_id_doi_tuong,lh:o.lh_nv,ten:''});}
    return [...out.values()].sort((a,b)=>Number(b.lh.startsWith('VCX'))-Number(a.lh.startsWith('VCX')));
  }
  /* b427: mức độ tổn thất ở "Thêm hạng mục" chọn bằng danh sách thả xuống: 8 mức độ hay dùng lên đầu, còn lại giữ thứ tự danh mục TPAX. */
  const TT_MD_HOT=['TPAX/MĐTT/04','TPAX/MĐTT/05','TPAX/MĐTT/06','TPAX/MĐTT/07','TPAX/MĐTT/08','TPAX/MĐTT/09','TPAX/MĐTT/10','TPAX/MĐTT/11'];
  function ttMdGroups(list){
    const all=Array.isArray(list)?list.filter(x=>Array.isArray(x)&&x[0]):[];
    const hot=TT_MD_HOT.map(c=>all.find(x=>x[0]===c)).filter(Boolean);
    return {hot,rest:all.filter(x=>!TT_MD_HOT.includes(x[0]))};
  }
  async function ttNew(){
    const so=openSo;let rec=lastRec;if(!so||!rec||backBusy||document.querySelector('.tp-tte-sheet,.tp-docup-bg'))return;
    const g=ttNewStage(rec);
    if(g.k==='trinh')return stSheet();
    if(g.k==='reopen'){
      const ok=await caseBack({q:'Mở lại giám định để thêm hạng mục?',d:'Hồ sơ về "Chờ giám định chi tiết", báo giá gara đã kết thúc (nếu có) cũng được mở lại. Thêm xong thì bấm nhãn trạng thái để kết thúc giám định.'});
      if(!ok||openSo!==so||document.querySelector('.tp-tte-sheet,.tp-docup-bg'))return;rec=lastRec;
    }else if(g.k!=='open')return tpToast('Hồ sơ đang ở trạng thái không thêm được hạng mục.');
    const objs=ttObjects(rec);if(!objs.length)return tpToast('Chưa xác định được xe của hồ sơ. Hãy đồng bộ lại hồ sơ từ TPAX.');
    let pick=null,obj=objs[0],md='',pa='',busy=false,closed=false,mdOpen=false,mdQ='';const pics=[];
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-tte-sheet tp-ttn';
    const levels=()=>ttCat.list||TT_MD;
    const mdName=c=>(levels().find(x=>x[0]===c)||TT_MD.find(x=>x[0]===c)||[0,String(c).split('/').pop()])[1];
    /* Cùng kiểu danh sách thả xuống .sc-dd của bảng "Bên tham gia giám định": một dòng, mở danh sách bên dưới, chọn xong tự đóng */
    /* Gõ để lọc theo tên, không phân biệt dấu: "chay" ra Cháy, "mat cap" ra hai mục Mất cắp */
    const mdFold=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'d').toLowerCase().replace(/\s+/g,' ').trim();
    const mdList=()=>{const g=ttMdGroups(levels()),k=mdFold(mdQ);return g.hot.concat(g.rest).filter(([c,l])=>!k||mdFold(l).includes(k));};
    const mdOpts=()=>{const m=mdList();return m.length?m.map(([c,l])=>'<li><button type="button" role="option" class="sc-dd-opt'+(md===c?' on':'')+'" data-nmdv="'+esc(c)+'" aria-selected="'+(md===c)+'"><span>'+esc(l)+'</span>'+I.check+'</button></li>').join(''):'<li class="tp-ttn-mdno">Không có mức độ nào khớp “'+esc(mdQ)+'”.</li>';};
    const mdField=()=>{
      return '<div class="tp-tte-f"><label>Mức độ tổn thất</label><div class="sc-dd tp-ttn-md"><button type="button" class="sc-dd-btn'+(md?' has-v':'')+'" data-nmdo aria-haspopup="listbox" aria-expanded="'+mdOpen+'"><b>'+esc(md?mdName(md):'Chọn mức độ tổn thất')+'</b>'+I.down+'</button>'+
        (mdOpen?'<div class="sc-dd-menu"><div class="tp-ttn-mdq" role="search">'+I.search+'<input type="search" data-nmdq value="'+esc(mdQ)+'" placeholder="Gõ để tìm mức độ" aria-label="Tìm mức độ tổn thất" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><button type="button" data-nmdqx aria-label="Xoá chữ đã gõ"'+(mdQ?'':' hidden')+'>'+I.x+'</button></div><ul class="tp-ttn-mdo" role="listbox" aria-label="Mức độ tổn thất theo TPAX">'+mdOpts()+'</ul></div>':'')+
        '</div></div>';
    };
    /* Danh sách nổi đè lên các phần bên dưới, bảng giữ nguyên chiều cao. Đặt theo vị trí ô chọn trong khung nhìn
       (cả khi bàn phím đang mở), dưới không đủ chỗ thì bật lên trên. */
    const mdFloat=()=>{
      const m=q('.tp-ttn-md .sc-dd-menu'),btn=q('[data-nmdo]');if(!m||!btn)return;
      const vv=root.visualViewport,vh=vv?vv.height:root.innerHeight,vt=vv?vv.offsetTop:0,r=btn.getBoundingClientRect(),gap=6,edge=10;
      const below=vt+vh-r.bottom-gap-edge,above=r.top-vt-gap-edge,full=Math.min(360,m.scrollHeight+2),up=below<Math.min(full,240)&&above>below;
      const h=Math.max(120,Math.min(full,up?above:below));
      Object.assign(m.style,{left:r.left+'px',width:r.width+'px',maxHeight:h+'px',top:(up?r.top-gap-Math.min(h,m.scrollHeight+2):r.bottom+gap)+'px'});
      m.classList.toggle('up',up);m.classList.add('is-on');
    };
    const seg=(k,opts,cur)=>'<div class="tp-tte-seg" role="radiogroup">'+opts.map(([v,l])=>'<button type="button" role="radio" aria-checked="'+(cur===v)+'" data-nk="'+k+'" data-nv="'+esc(v)+'">'+esc(l)+'</button>').join('')+'</div>';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Thêm hạng mục"><div class="dr-sheet-h"><h4>Thêm hạng mục</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb tp-tte" data-nb></div><footer class="tp-ttn-foot"><p data-nmiss></p><button type="button" class="tp-tte-save" data-nsave></button></footer></div>';
    const q=s=>bg.querySelector(s);
    const paint=()=>{
      if(closed)return;const y=q('[data-nb]').scrollTop;
      q('[data-nb]').innerHTML='<div class="tp-tte-f"><label>Tên hạng mục <span class="tp-tte-source-tag">Danh mục TPAX</span></label><button type="button" data-npick class="tp-tte-name"><span><b>'+esc(pick?.ten||'Chọn hạng mục')+'</b><small>'+esc(pick?(pick.phu?'Hạng mục phụ':'Hạng mục chính')+' · '+pick.ma:'Tìm theo tên hoặc mã')+'</small></span>'+I.search+'</button></div>'+
        (objs.length>1?'<div class="tp-tte-f"><label>Thuộc</label><div class="tp-ttn-objs" role="radiogroup">'+objs.map((o,i)=>'<button type="button" role="radio" aria-checked="'+(o===obj)+'" data-nobj="'+i+'"><b>'+esc(o.ten)+'</b><small>'+esc(o.lh)+'</small></button>').join('')+'</div></div>':'')+
        mdField()+
        '<div class="tp-tte-f"><label>Phương án</label>'+seg('pa',[['S','Sửa chữa'],['T','Thay thế']],pa)+'</div>'+
        '<div class="tp-tte-f"><label>Ảnh tổn thất'+(pics.length?' · '+pics.length:'')+'</label><div class="tp-ttn-pics">'+pics.map((p,i)=>'<div><img alt="Ảnh '+(i+1)+'" src="'+esc(p.url)+'"><button type="button" data-ndel="'+i+'" aria-label="Bỏ ảnh '+(i+1)+'">'+I.x+'</button></div>').join('')+(pics.length<TT_ADD_MAX?'<label class="tp-ttn-addpic'+(busy?' is-busy':'')+'">'+I.addph+'<span>'+(busy?'Đang xử lý':'Thêm ảnh')+'</span><input type="file" accept="image/*" multiple data-nfile'+(busy?' disabled':'')+'></label>':'')+'</div></div>';
      q('[data-nb]').scrollTop=y;if(mdOpen)mdFloat();
      const miss=[!pick&&'tên hạng mục',!md&&'mức độ',!pa&&'phương án',!pics.length&&'ít nhất 1 ảnh'].filter(Boolean);
      q('[data-nmiss]').textContent=miss.length?'Còn thiếu: '+miss.join(', ')+'.':'Hạng mục sẽ được tạo ngay trên TPAX. Muốn xóa phải vào TPAX.';
      const sv=q('[data-nsave]');sv.disabled=miss.length>0||busy;sv.textContent='Tạo hạng mục'+(pics.length?' · '+pics.length+' ảnh':'');
    };
    const release=()=>pics.forEach(p=>URL.revokeObjectURL(p.url));
    const close=()=>{if(closed)return;closed=true;stop();release();root.removeEventListener('resize',mdRe);root.visualViewport?.removeEventListener('resize',mdRe);root.visualViewport?.removeEventListener('scroll',mdRe);ttCloseEdit(bg);};
    /* Đã nhập dở thì hỏi trước khi bỏ */
    const leave=async()=>{if(!busy&&(pics.length||pick)&&!await askDel({title:'Bỏ hạng mục đang nhập?',text:'Thông tin và ảnh vừa chọn sẽ mất.',ok:'Bỏ'}))return;close();};
    bg.addEventListener('change',async e=>{
      const f=e.target.closest('[data-nfile]');if(!f)return;const files=[...f.files];f.value='';if(!files.length||busy)return;
      busy=true;paint();let bad=0;
      for(const x of files){if(closed)return;if(pics.length>=TT_ADD_MAX){tpToast('Mỗi hạng mục thêm tối đa '+TT_ADD_MAX+' ảnh một lần.');break;}const b=await tpShrink(x);if(b.type!=='image/jpeg'){bad++;continue;}pics.push({b,url:URL.createObjectURL(b)});}
      busy=false;if(closed)return release();paint();if(bad)tpToast(bad+' tệp không đọc được, hãy dùng ảnh JPG hoặc PNG.');
    });
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return leave();
      /* Bấm ra ngoài danh sách thì đóng lại (vẫn xử lý tiếp thao tác vừa bấm) */
      if(mdOpen&&!e.target.closest('.tp-ttn-md')){mdOpen=false;mdQ='';paint();}
      if(e.target.closest('[data-npick]'))return ttNamePicker(bg,{hang_muc:'',so_id_doi_tuong:obj.dt},Array.isArray(lastRec?.ton_that)?lastRec.ton_that:[],x=>{pick=x;if(x.phu){md=md||'TPAX/MĐTT/16';pa=pa||'S';}paint();});
      const ob=e.target.closest('[data-nobj]');if(ob){obj=objs[+ob.dataset.nobj];if(pick&&(lastRec?.ton_that||[]).some(h=>String(h.so_id_doi_tuong)===obj.dt&&h.hang_muc===pick.ma)){pick=null;tpToast('Hạng mục vừa chọn đã có ở đối tượng này, hãy chọn lại.');}return paint();}
      if(e.target.closest('[data-nmdo]')){mdOpen=!mdOpen;mdQ='';paint();return;}
      if(e.target.closest('[data-nmdqx]')){mdQ='';mdRefilter();q('[data-nmdq]')?.focus({preventScroll:true});return;}
      if(e.target.closest('[data-nmdq]'))return;
      const m=e.target.closest('[data-nmdv]');if(m){md=m.dataset.nmdv;mdOpen=false;mdQ='';paint();q('[data-nmdo]')?.focus({preventScroll:true});return;}
      const k=e.target.closest('[data-nk]');if(k){pa=k.dataset.nv;return paint();}
      const d=e.target.closest('[data-ndel]');if(d){const [x]=pics.splice(+d.dataset.ndel,1);if(x)URL.revokeObjectURL(x.url);return paint();}
      if(e.target.closest('[data-nsave]')&&pick&&md&&pa&&pics.length&&!busy){
        const x=pick,o=obj,m0=md,p0=pa,blobs=pics.map(p=>p.b);close();
        tpUploadBox(so,blobs,{label:x.ten,sub:'Tạo hạng mục mới',ready:true,neu:true,kind:'tt_photo',loai:'TT',ma:x.ma,
          changes:(paths,sent)=>({hang_muc:x.ma,ten:x.ten,so_id_doi_tuong:o.dt,lh_nv:o.lh,muc_do:m0,thay_the_sc:p0,create:!sent,...(sent?{append:true}:{}),paths})});
      }
    });
    /* Chỉ vẽ lại danh sách khi gõ, để ô tìm giữ nguyên bàn phím và con trỏ */
    const mdRefilter=()=>{const u=q('.tp-ttn-mdo'),x=q('[data-nmdqx]'),i=q('[data-nmdq]');if(i&&i.value!==mdQ)i.value=mdQ;if(x)x.hidden=!mdQ;if(u){u.innerHTML=mdOpts();u.closest('.sc-dd-menu').scrollTop=0;mdFloat();}};
    bg.addEventListener('input',e=>{const t=e.target.closest('[data-nmdq]');if(!t)return;mdQ=t.value;if(!e.isComposing)mdRefilter();});
    bg.addEventListener('compositionend',e=>{if(e.target.closest('[data-nmdq]')){mdQ=e.target.value;mdRefilter();}});
    bg.addEventListener('keydown',e=>{
      if(!mdOpen)return;
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();mdOpen=false;mdQ='';paint();q('[data-nmdo]')?.focus({preventScroll:true});}
      else if(e.key==='Enter'&&e.target.closest('[data-nmdq]')){e.preventDefault();const m=mdList();if(m.length===1||(m.length&&mdQ)){md=m[0][0];mdOpen=false;mdQ='';paint();}}
    });
    /* Cuộn bảng, xoay máy, bật/tắt bàn phím: đặt lại danh sách theo ô chọn */
    const mdRe=()=>{if(mdOpen)root.requestAnimationFrame(mdFloat);};
    bg.addEventListener('scroll',mdRe,true);root.addEventListener('resize',mdRe);root.visualViewport?.addEventListener('resize',mdRe);root.visualViewport?.addEventListener('scroll',mdRe);
    document.body.appendChild(bg);const stop=rpPickerViewport(bg);paint();
    swipeClose(bg,()=>{leave();return false;});
    if(!ttCat.list)ttCatLoad().then(ok=>{if(ok)paint();});
  }
  /* Hộp tải ảnh lên TPAX dùng chung (b241: chạy ngầm). Ảnh hiện ngay vào đúng mục với vòng xoay nhỏ, việc đẩy lên TPAX do hàng đợi
     tasco-tpax-push.js làm; chỉ báo khi có lỗi. pqTmp: đang nén. pqSet: TPAX đã nhận, chờ đọc lại danh sách ảnh để thay bằng ảnh thật.
     pqLocal: bt -> ảnh nét vừa chọn, dùng thay ảnh nhỏ mờ của TPAX tới khi đóng hồ sơ. */
  const pqTmp=new Map(),pqSet=new Map(),pqUrl=new Map(),pqLocal=new Map(),pqRf=new Map();
  let pqQ=null,pqView=null,pqBooted=false;
  const pqClient=()=>client||(client=getClient?.());
  function pqGet(){return pqQ||(pqQ=root.TascoTpaxPush.create({client:pqClient,on:(ev,e)=>{
    if(ev==='done')return pqDone(e);
    pqPaint(e.so);pqView?.paint();
    if(ev==='error'){pqBanner(e);if([...pqSet.values()].some(x=>x.so===e.so))pqRefresh(e.so);}else if(ev==='slow')pqBanner(e,true);
  }}));}
  async function pqSmall(b){
    try{const bm=await createImageBitmap(b),sc=Math.min(1,480/Math.max(bm.width,bm.height)),c=document.createElement('canvas');c.width=Math.round(bm.width*sc);c.height=Math.round(bm.height*sc);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);bm.close?.();
      const o=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));c.width=c.height=0;return o||b;}catch(_){return b;}
  }
  /* Nén lần lượt từng ảnh, xong ảnh nào hiện ảnh đó */
  function pqPrep(files,ready){
    const p={pics:files.map(()=>({})),on:null};
    p.all=(async()=>{for(const [i,f] of files.entries()){const x=p.pics[i];x.b=ready?f:await tpShrink(f);if(x.b.type!=='image/jpeg')x.bad=true;else{x.s=await pqSmall(x.b);x.url=URL.createObjectURL(x.s);}p.on?.();}return p;})();
    return p;
  }
  /* o: {label, sub, kind, loai, ma, mk, neu, ask, ready, changes} */
  function tpUploadBox(so,imgs,o){const p=pqPrep([...imgs],o.ready);return o.ask?pqAsk(so,p,o):pqAdd(so,p,o);}
  function pqAdd(so,p,o){
    const {changes,ask,ready,...info}=o,id=root.crypto?.randomUUID?.()||'p'+Date.now().toString(36)+Math.random().toString(36).slice(2,8),
      e={...info,id,so,plate:upPlate(so),st:'prep',pics:p.pics,known:ph.so===so&&ph.list.length?new Set(ph.list.map(x=>Number(x.bt))):null};
    pqTmp.set(id,e);p.on=()=>pqPaint(so);pqPaint(so);
    p.all.then(async()=>{
      const good=p.pics.filter(x=>!x.bad),lost=p.pics.length-good.length;
      if(!good.length)throw Error('Ảnh không đọc được. Hãy chọn ảnh JPG hoặc PNG.');
      const [bufs,prevs,ses]=await Promise.all([Promise.all(good.map(x=>x.b.arrayBuffer())),Promise.all(good.map(x=>x.s.arrayBuffer())),pqClient().auth.getSession()]),uid=ses.data?.session?.user?.id,q=pqGet();
      if(!uid)throw Error('Cần đăng nhập lại để đẩy ảnh.');
      if(q.uid()!==uid)await q.start(uid);
      pqUrl.set(id,good.map(x=>x.url));
      const w=q.add({...info,id,so,plate:e.plate,n:good.length,known:e.known?[...e.known]:null,prevs,bufs,changes});
      pqTmp.delete(id);pqPaint(so);await w;
      if(lost)tpToast(lost+' ảnh không đọc được nên chưa đẩy. Hãy chọn ảnh JPG hoặc PNG.');
    }).catch(x=>{pqTmp.delete(id);p.pics.forEach(i=>i.url&&URL.revokeObjectURL(i.url));pqPaint(so);tpToast('Chưa thêm được ảnh vào '+o.label+'. '+String(x?.message||x).slice(0,140));});
  }
  const pqUrls=e=>{if(e.pdf)return [];let u=pqUrl.get(e.id);if(!u&&e.prevs){u=e.prevs.map(b=>URL.createObjectURL(new Blob([b],{type:'image/jpeg'})));pqUrl.set(e.id,u);}return u||(e.pics||[]).map(x=>x.url||'');};
  const pqFree=id=>{(pqUrl.get(id)||[]).forEach(u=>URL.revokeObjectURL(u));pqUrl.delete(id);};
  const pqAll=so=>[...pqTmp.values(),...(pqQ?.list()||[]),...pqSet.values()].filter(e=>e.so===so);
  const pqStage=e=>e.st==='prep'?'prep':pqSet.has(e.id)?'ok':pqQ.stage(e);
  /* Ảnh thật của mục vừa đẩy đã có trong danh sách TPAX: thay ảnh chờ bằng ảnh thật, giữ bản nét vừa chọn */
  function pqMatch(so){
    if(ph.so!==so)return;
    for(const e of [...pqSet.values()])if(e.so===so&&e.known){
      const k=new Set(e.known),f=ph.list.filter(x=>x.ma_file===e.ma&&!k.has(Number(x.bt))&&!pqLocal.has(Number(x.bt))).sort((a,b)=>a.bt-b.bt);if(f.length<e.n)continue;
      const u=pqUrls(e);if(phFx.so!==so)phFx={so,seen:new Set(),lo:new Set()};
      f.slice(0,e.n).forEach((x,i)=>{pqLocal.set(Number(x.bt),u[i]);phFx.seen.add(String(x.bt));});   // cùng một ảnh: thay êm, không chạy hiệu ứng hiện ảnh mới
pqUrl.delete(e.id);pqSet.delete(e.id);
    }
  }
  function pqPhotos(so){
    pqMatch(so);
    return pqAll(so).flatMap(e=>{const st=pqStage(e);
      if(e.pdf)return (e.files||[]).map((f,i)=>({up:e.id,bt:'up-'+e.id+'-'+i,pdf:true,name:f.name,st,loai:e.loai,ma_file:e.ma,nhom_anh:e.label,ten_file:e.label}));
      return pqUrls(e).map((url,i)=>({up:e.id,bt:'up-'+e.id+'-'+i,url,st,neu:e.neu,loai:e.loai,ma_file:e.ma,nhom_anh:e.label,ten_file:e.label}));}).concat(pdfUpList(so));
  }
  /* b388: PDF đã lên TPAX trong phiên này. Danh sách ảnh của TPAX không có PDF, nên giữ bản vừa gửi để xem lại ngay trong app
     (ô "PDF · Xem" như Giấy chứng nhận bảo hiểm). Đóng app là mất; trạng thái "Đã bổ sung" sau đó lấy từ TPAX. */
  const pdfUp=new Map();
  function pdfUpKeep(e){
    const k=reqOf({nhom_anh:e.label})?.k;if(!k||!Array.isArray(e.bufs))return;
    const key=e.so+'|'+k,l=pdfUp.get(key)||[];
    e.bufs.forEach((b,i)=>{if(b)l.push({id:e.id+'-'+i,name:e.files?.[i]?.name||'Tài liệu.pdf',buf:b,label:e.label,ma:e.ma});});
    pdfUp.set(key,l.slice(-12));
  }
  const pdfUpList=so=>[...pdfUp.entries()].filter(([key])=>key.startsWith(so+'|')).flatMap(([,l])=>l.map(x=>({pdfUp:x.id,bt:'pdf-'+x.id,pdf:true,name:x.name,st:'ok',loai:'TL',ma_file:x.ma,nhom_anh:x.label,ten_file:x.label})));
  function pdfUpOpen(id){
    const x=[...pdfUp.values()].flat().find(v=>v.id===id),F=root.TascoForms;if(!x)return;
    if(!F?.openPrivatePdf){const u=URL.createObjectURL(new Blob([x.buf],{type:'application/pdf'}));root.open(u,'_blank');setTimeout(()=>URL.revokeObjectURL(u),60000);return;}
    F.preparePrivatePdf?.();F.openPrivatePdf(x.name,x.buf.slice(0),'pdfup|'+id);
  }
  const pdfTileBtn=x=>{
    const st=x.pdfUp?'ok':x.st,cls=st==='error'?'err':st==='ok'?'ok':'wait',nm=String(x.name||'PDF');
    const lab=nm+(st==='error'?': PDF chưa lên TPAX, bấm để xem lỗi':st==='ok'?(x.pdfUp?': đã lên TPAX, bấm để xem':': đã lên TPAX'):': đang đồng bộ lên TPAX');
    return '<button type="button" class="tp-pdf-tile tp-pq is-'+cls+'" '+(x.pdfUp?'data-pdfup="'+esc(x.pdfUp)+'"':'data-pq="'+esc(x.up)+'"')+' aria-label="'+esc(lab)+'" title="'+esc(nm)+'"><i>PDF</i><small>'+(st==='ok'?'Xem':st==='error'?'Lỗi':'Đang gửi')+'</small>'+(st==='ok'?'':'<span class="tp-pq-i" aria-hidden="true">'+(st==='error'?'!':'')+'</span>')+'</button>';
  };
  const pqBtn=x=>x.pdf?pdfTileBtn(x):'<button type="button" class="tp-ph-s tp-pq is-'+(x.st==='error'?'err':x.st==='ok'?'ok':'wait')+'" data-pq="'+esc(x.up)+'" aria-label="'+esc(x.nhom_anh+(x.st==='error'?': ảnh chưa lên TPAX, bấm để xem lỗi':x.st==='ok'?': đã lên TPAX':': đang đồng bộ lên TPAX'))+'">'+(x.url?'<img alt="" src="'+esc(x.url)+'">':'<span class="tp-sk"></span>')+(x.st==='ok'?'':'<i class="tp-pq-i" aria-hidden="true">'+(x.st==='error'?'!':'')+'</i>')+'</button>';
  function pqPaint(so){if(openSo!==so)return;if(ttEditing()){ttDeferredPhoto=true;return;}phAttach();}
  /* Hạng mục mới chưa có trên TPAX: hiện thẻ chờ phía trên danh sách */
  function pqNewPaint(){
    const tt=dEl()?.querySelector('[data-tt]');if(!tt)return;let b=tt.previousElementSibling;if(!b?.classList.contains('tp-pq-new'))b=null;
    const g=new Map();pqPhotos(openSo).filter(x=>x.neu).forEach(x=>{if(!g.has(x.up))g.set(x.up,[]);g.get(x.up).push(x);});
    if(!g.size)return b?.remove();
    const html=[...g.values()].map(a=>'<div class="tp-pq-row'+(a[0].st==='error'?' is-err':'')+'"><b>'+esc(a[0].nhom_anh)+'</b><span class="tp-tt-sync-tag">'+(a[0].st==='error'?'':'<i></i>')+(a[0].st==='error'?'Chưa tạo được':a[0].st==='ok'?'Đang cập nhật danh sách':'Đang tạo trên TPAX')+'</span><div class="tp-tt-ph">'+a.map(pqBtn).join('')+'</div></div>').join('');
    if(!b){b=document.createElement('section');b.className='tp-pq-new';b.setAttribute('aria-label','Hạng mục đang tạo');tt.before(b);}
    if(b._h!==html){b._h=html;b.innerHTML=html;}
  }
  function pqDone(e){if(e.pdf){pdfUpKeep(e);pqPaint(e.so);pqView?.paint();document.querySelector('.tp-pqb[data-id="'+e.id+'"]')?.remove();return;}pqSet.set(e.id,{...e,bufs:null});pqPaint(e.so);pqView?.paint();document.querySelector('.tp-pqb[data-id="'+e.id+'"]')?.remove();pqRefresh(e.so);}
  /* Đọc lại ảnh từ TPAX một lần sau khi các mục của hồ sơ đã xong */
  function pqRefresh(so,ms=700){
    clearTimeout(pqRf.get(so));
    pqRf.set(so,setTimeout(async()=>{
      pqRf.delete(so);const l=[...pqSet.values()].filter(e=>e.so===so);if(!l.length||pqQ.list(so).some(e=>e.st==='run'))return;
      if(openSo!==so){   // hồ sơ không mở: chỉ nhờ máy trung gian cập nhật danh sách ảnh
        l.forEach(e=>{pqSet.delete(e.id);pqFree(e.id);});try{await pqClient().from('tpax_jobs').insert({kind:'photos_list',so_hs:so,changes:{}});}catch(_){}return;
      }
      if(ph.busy)return pqRefresh(so,1500);
      if(l.some(e=>e.kind==='tt_photo'))await loadExtra(so,true,true);
      if(openSo!==so)return pqRefresh(so,0);
      if(ph.busy)return pqRefresh(so,1500);
      await phStart(true);
      l.forEach(e=>{if(pqSet.delete(e.id))pqFree(e.id);});pqPaint(so);
    },ms));
  }
  const PQ_PDF={prep:'Đang đọc tệp PDF…',send:'Đang gửi PDF…',queue:'Chờ máy trung gian nhận…',relay:'Máy trung gian đang đưa PDF vào đúng mục…',ok:'PDF đã có trên TPAX.'};
  const PQ_ST={prep:'Đang nén ảnh…',send:'Đang gửi ảnh…',queue:'Chờ máy trung gian nhận…',relay:'Máy trung gian đang đưa ảnh vào đúng mục…',ok:'Ảnh đã có trên TPAX.'};
  function pqMsg(e){
    let m=String(e.msg||'Không đẩy được ảnh.');
    if(/Loại yêu cầu chưa được hỗ trợ/.test(m))m='Extension trên máy trung gian là bản cũ, chưa hỗ trợ lệnh này. Hãy cập nhật extension rồi F5 tab TPAX.';
    else if(/Mã mục giấy tờ không hợp lệ/.test(m))m='Extension trên máy trung gian là bản cũ, chưa nhận nhóm ảnh này. Cần bản 1.35.119. Chưa tải ảnh nào.';
    else if(/đã có ảnh trên TPAX/.test(m))m=e.neu?'Hạng mục này đã có trên TPAX kèm ảnh. Hãy tải lại hồ sơ rồi dùng nút thêm ảnh của hạng mục.':'Extension trên máy trung gian là bản cũ, chưa bổ sung được cho hạng mục đã có ảnh. Cần bản 1.35.114. Chưa tải ảnh nào.';
    m=m.replace(/[.\s]*$/,'.');
    const w=e.pdf?'tệp':'ảnh';
    return (e.left&&e.left<e.n?'Đã xong '+(e.n-e.left)+'/'+e.n+' '+w+'. ':'')+m+(e.sure||/chưa (tải|gửi|tạo|lên)|không tải|kiểm tra/i.test(m)?'':' Kiểm tra '+w+' trên TPAX trước khi đẩy lại để tránh trùng.');
  }
  function pqBanner(e,slow){
    document.querySelector('.tp-pqb')?.remove();
    const b=document.createElement('div'),n=pqQ.list().filter(x=>x.st==='error').length;b.className='tp-aib tp-pqb is-'+(slow?'warn':'err');b.dataset.id=e.id;b.setAttribute('role','alert');
    b.innerHTML='<span class="tp-aib-i" aria-hidden="true">'+svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5m0 4h.01"/>')+'</span><button type="button" class="tp-aib-t" data-go><b>'+(slow?'Máy trung gian chưa nhận '+(e.pdf?'PDF':'ảnh'):n>1?n+' mục chưa đẩy được lên TPAX':'Chưa đẩy được '+(e.pdf?'PDF':'ảnh')+' lên TPAX')+'</b><small>'+esc(e.label+' · '+(e.plate||e.so)+'. '+(slow?(e.pdf?'Tệp':'Ảnh')+' vẫn nằm trong hàng đợi. Kiểm tra tab claim.tpax.vn trên máy trung gian.':pqMsg(e)))+'</small></button><button type="button" class="tp-aib-go" data-go>Xem</button><button type="button" class="tp-aib-x" data-x aria-label="Đóng thông báo">'+I.x+'</button>';
    const off=()=>{b.classList.remove('is-in');b.classList.add('is-out');setTimeout(()=>b.remove(),280);};
    b.addEventListener('click',x=>{if(x.target.closest('[data-x]'))off();else if(x.target.closest('[data-go]')){off();pqSheet(e.id);}});
    document.body.appendChild(b);requestAnimationFrame(()=>requestAnimationFrame(()=>b.classList.add('is-in')));if(slow)setTimeout(off,15000);
  }
  /* Khung bảng dùng chung cho bước xác nhận và khi xem ảnh đang đồng bộ */
  function pqBox(so,o){
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-docup-bg';
    bg.innerHTML='<div class="dr-sheet tp-docup" role="dialog" aria-modal="true" aria-labelledby="tp-docup-title"><div class="dr-sheet-h"><div class="tp-docup-heading"><span class="tp-docup-brand" aria-hidden="true">'+I.up+'</span><div><h4 id="tp-docup-title">Đẩy lên TPAX</h4><small>'+esc(o.sub)+'</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-docup-body"><div class="tp-docup-preview'+(o.n===1?' is-single':'')+'"><div class="tp-docup-target"><div><small>Mục tải lên</small><b>'+esc(o.label)+'</b></div><span>'+o.n+(o.pdf?' PDF':' ảnh')+'</span><p>'+(o.plate&&o.plate!==so?'<strong>'+esc(o.plate)+'</strong> · ':'')+esc(so)+'</p></div><div class="tp-docup-photos" aria-label="'+(o.pdf?'Tệp PDF đã chọn':'Ảnh đã chọn')+'"></div></div>'+
      '<div class="tp-docup-status" data-ts role="status" aria-live="polite" aria-atomic="true"><span class="tp-docup-state-icon" data-ti aria-hidden="true"></span><div><b data-tt></b><small data-tm></small></div></div></div>'+
      '<div class="tp-docup-footer" data-tb><button type="button" data-tc></button><button type="button" data-tg></button></div></div>';
    document.body.appendChild(bg);const stop=rpPickerViewport(bg),q=s=>bg.querySelector(s);let dead=false;
    const x={bg,q,shut(){if(dead)return;dead=true;bg.remove();stop();x.off?.();},
      pics(l){const h=l.map((u,i)=>u?'<img alt="Ảnh '+(i+1)+'" src="'+esc(u)+'">':'<span class="tp-sk"></span>').join('');if(x._p!==h){x._p=h;q('.tp-docup-photos').innerHTML=h;}},
      files(l){const h=l.map(f=>'<span class="tp-pdf-tile tp-docup-pdf" title="'+esc(f.name)+'"><i>PDF</i><small>'+esc(String(f.name||'').replace(/\.pdf$/i,''))+'</small></span>').join('');if(x._p!==h){x._p=h;q('.tp-docup-photos').innerHTML=h;}},
      state(type,title,msg,left,right){q('[data-ts]').dataset.state=type;q('[data-tt]').textContent=title;q('[data-tm]').textContent=msg;
        const ic=type==='done'?I.check:type==='ask'?I.imgs:type==='error'?svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5m0 4h.01"/>'):'<i class="tp-docup-spin"></i>';if(x._i!==type){x._i=type;q('[data-ti]').innerHTML=ic;}
        q('[data-tc]').textContent=left;const g=q('[data-tg]');g.hidden=!right;q('[data-tb]').classList.toggle('is-one',!right);if(right)g.innerHTML=I.up+' '+esc(right);}};
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))x.shut();else if(e.target.closest('[data-tg]'))x.go?.();else if(e.target.closest('[data-tc]'))(x.no||x.shut)();});
    return x;
  }
  function pqAsk(so,p,o){
    const x=pqBox(so,{...o,n:p.pics.length,plate:upPlate(so)});let sent=false;
    const paint=()=>x.pics(p.pics.map(i=>i.url||''));p.on=paint;paint();
    x.state('ask','Kiểm tra ảnh rồi bấm đẩy','Bấm xong bạn làm việc khác được ngay, ảnh tự lên TPAX. Ảnh đã lên TPAX chỉ xóa được trên TPAX.','Hủy','Đẩy '+p.pics.length+' ảnh');
    x.go=()=>{sent=true;x.shut();pqAdd(so,p,o);};
    x.off=()=>{if(!sent)p.all.then(()=>p.pics.forEach(i=>i.url&&URL.revokeObjectURL(i.url)));};
  }
  function pqSheet(id){
    const get=()=>pqTmp.get(id)||pqQ?.get(id)||pqSet.get(id);let e=get();if(!e||pqView)return;
    const x=pqBox(e.so,{...e,n:e.pdf?(e.files||[]).length:pqUrls(e).length});pqView={paint(){
      e=get();if(!e)return x.shut();if(e.pdf)x.files(e.files||[]);else x.pics(pqUrls(e));const st=pqStage(e),w=e.pdf?'PDF':'Ảnh';
      if(st==='error')x.state('error',w+' chưa lên TPAX',pqMsg(e),'Bỏ '+(e.pdf?'PDF':'ảnh'),'Đẩy lại');
      else x.state(st==='ok'?'done':'busy',st==='ok'?'Đã lên TPAX':'Đang đồng bộ lên TPAX',(e.pdf?PQ_PDF[st]:PQ_ST[st])+(st==='ok'?'':' Bạn cứ làm việc khác.'),'Đóng','');
    }};
    x.off=()=>{pqView=null;};
    x.go=()=>{x.shut();pqQ.retry(id);};
    x.no=async()=>{if(e?.st!=='error')return x.shut();const w=e.pdf?'PDF':'ảnh';if(!await askDel({title:'Bỏ '+w+' chưa đẩy được?',text:(e.pdf?'Tệp PDF':'Ảnh')+' sẽ không còn trong hàng đợi của app. Tệp trong máy bạn vẫn giữ nguyên.',ok:'Bỏ '+w}))return;x.shut();await pqQ.drop(id);pqFree(id);pqPaint(e.so);};
    pqView.paint();
  }
  /* Đóng hồ sơ: trả bộ nhớ của các ảnh nét tạm */
  function pqLeave(){pqLocal.forEach(u=>URL.revokeObjectURL(u));pqLocal.clear();}
  /* Mở app: chạy tiếp các mục còn dở của đúng tài khoản. Đăng xuất: dừng, giữ lại trong máy. */
  function pqBoot(){
    if(pqBooted||!root.TascoTpaxPush||!getClient)return;const c=getClient();if(!c?.auth?.onAuthStateChange)return;pqBooted=true;
    c.auth.onAuthStateChange((ev,s)=>{
      const id=s?.user?.id;
      if(ev==='SIGNED_OUT'){pqQ?.stop();pqTmp.clear();pqSet.clear();[...pqUrl.keys()].forEach(pqFree);document.querySelector('.tp-pqb')?.remove();pqView?.paint();}
      else if(id&&(ev==='INITIAL_SESSION'||ev==='SIGNED_IN'))setTimeout(()=>void pqGet().start(id),0);
    });
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)pqQ?.wake();});
    root.addEventListener('online',()=>pqQ?.wake());
    root.addEventListener('beforeunload',e=>{if(pqTmp.size){e.preventDefault();e.returnValue='';}});
  }
  const ckAddLabel=q=>(PDF_DOC.has(q.k)?'Đẩy ảnh hoặc PDF ':'Đẩy ảnh ')+q.l+' lên TPAX';
  function ckPaint(){
    if(ttEditing()){ttDeferredPhoto=true;return;}
    setTimeout(bsPaint,0);setTimeout(()=>{rvPaint();dgPaint();},0);xePaint();
    const b=dEl()?.querySelector('[data-tp-ck]');if(!b)return;
    const pend=pqPhotos(openSo),docs=[...pend,...ph.list].filter(x=>isDocPh(x)&&(!xeSlot(x)||xeSlot(x)==='tem'));   // tem đăng kiểm hiện ở cả Ảnh xe lẫn Giấy tờ
    if(!ph.list.length&&!pend.length&&!PDF_K.some(k=>sysPdfStatus(openSo,k).present)){
      if(ph.busy){if(b.dataset.sk==='1')return;b.dataset.sk='1';b.innerHTML='<section class="rb-sec rm-dv-sec tp-ck" aria-busy="true"><h4><span>Giấy tờ bắt buộc</span></h4>'+skRows()+'</section>';return;}
      delete b.dataset.sk;b.innerHTML='<section class="rb-sec rm-dv-sec tp-ck"><h4><span>Giấy tờ bắt buộc</span></h4><p class="tp-hint">Chưa có dữ liệu giấy tờ từ TPAX.</p><button type="button" class="dt-btn" data-ph-load>Tải từ TPAX</button></section>';return;
    }
    delete b.dataset.sk;
    const by={};docs.forEach(x=>{const q=(x.loai==='TL'||x.loai==='CPL'?docOf(x):xOf(x));if(q)(by[q.k]=by[q.k]||[]).push(x);});
    const have=REQ_DOC.filter(q=>by[q.k]?.some(x=>x.st!=='error')||sysPdfStatus(openSo,q.k).present).length,miss=REQ_DOC.length-have;
    b.innerHTML='<section class="rb-sec rm-dv-sec tp-ck"><h4><span>Giấy tờ bắt buộc</span><em class="tp-ck-n">'+have+'/'+REQ_DOC.length+' đã có</em></h4>'+'<p class="tp-ck-f '+(miss?'is-miss':'is-full')+'">Bắt buộc: '+have+'/'+REQ_DOC.length+(miss?' · THIẾU '+miss:' · ĐỦ')+'</p><p class="tp-hint">Đối chiếu theo tên tài liệu ảnh trên TPAX. Bấm dấu cộng để thêm ảnh, ảnh được đẩy thẳng vào mục đó trên TPAX (chỉ quản trị).</p>'+shLine(docs.filter(x=>!x.up))+REQ_DOC.map(q=>{
      const a=by[q.k]||[],p=sysPdfStatus(openSo,q.k),ok=a.some(x=>x.st!=='error')||p.present,names=[...new Set(a.map(x=>String(x.nhom_anh||x.ten_file||'').replace(/\s+/g,' ').trim()))].filter(n=>nrm(n)!==nrm(q.l));
      const unit=a.some(x=>x.pdf)||p.n?' tệp':' ảnh',tot=a.length+(a.length?p.n:0);
      const busy=!ok&&p.busy,badge=a.length&&!ok?'Chưa lên TPAX':a.length?'Có · '+tot+unit:q.k==='gcn'&&p.filed?'Có trên TPAX':q.k==='gcn'&&p.n?'Có · PDF hợp đồng':p.n?'Có · '+p.n+' PDF':p.present?'Đã bổ sung':busy?'Đang lấy':'Chưa có';
      return '<div class="tp-ck-r '+(ok?'is-ok':'is-no')+(busy?' is-busy':'')+'"><i class="tp-ck-i">'+(ok?'✓':busy?'<i class="tp-docup-spin" aria-hidden="true"></i>':'!')+'</i><div class="tp-ck-m"><div class="tp-ck-title"><b>'+esc(q.l)+'</b><span class="tp-ck-b">'+badge+'</span></div>'+(names.length?'<small>'+esc(names.join(' · '))+'</small>':'')+'</div>'+('<div class="tp-ck-actions"><button type="button" class="tp-ck-a tp-ck-t" data-ck-tp aria-label="'+esc(ckAddLabel(q))+'" title="'+esc(ckAddLabel(q))+'"><i>'+I.plus+'</i></button><input type="file" multiple accept="'+(PDF_DOC.has(q.k)?'image/*,application/pdf,.pdf':'image/*')+'" data-tpup="'+q.k+'"'+(PDF_DOC.has(q.k)?' data-pdf':'')+' hidden></div>')+sysPdfMedia(openSo,q.k,'tp-ck-ph',a.map((x,i)=>phBtn(x,i,'s')).join(''))+'</div>';
    }).join('')+'</section>';
  }
  function ttPhotoStrip(bx,arr){
    // Reuse the exact photo button/img on a rename. Chunk uploads and URL changes
    // update only the photos whose bytes or source actually changed.
    const states=arr.map((x,i)=>({x,bt:String(x.bt),thumb:x.up?x.url+x.st:x.thumb,grid:cloudOf(x)?.grid||'',lo:!x.up&&phLow(x),label:'Xem ảnh '+(x.nhom_anh||x.ten_file||'TPAX')+' '+(i+1)}));
    const prev=bx._ttPhotos,children=[...bx.children];
    if(prev&&prev.length===states.length&&children.length===states.length&&prev.every((v,i)=>v.bt===states[i].bt)){
      for(let i=0;i<states.length;i++){
        const a=prev[i],v=states[i],b=children[i];
        if(a.thumb!==v.thumb||a.grid!==v.grid||a.lo!==v.lo){const t=document.createElement('template');t.innerHTML=phBtn(v.x,i,'s');b.replaceWith(t.content);}
        else if(a.label!==v.label)b.setAttribute('aria-label',v.label);
      }
    }else bx.innerHTML=arr.map((x,i)=>phBtn(x,i,'s')).join('');
    bx._ttPhotos=states;
  }
  function phAttach(ttOnly=false){
    const d=dEl();if(!d)return;if(!ttOnly){ckPaint();htPaint();}
    const tt=ph.list.map(x=>ttRenamePhoto(x)).filter(x=>x.loai==='TT'&&x.ma_file);
    const groups=new Map();for(const x of [...pqPhotos(openSo).filter(x=>x.loai==='TT'&&!x.neu),...tt]){if(!groups.has(x.ma_file))groups.set(x.ma_file,[]);groups.get(x.ma_file).push(x);}
    d.querySelectorAll('[data-hmph]').forEach(bx=>{
      const c=bx.dataset.hmph,arr=groups.get(c)||[];
      if(!arr.length){
        bx._ttPhotos=null;
        if(c&&ph.busy){if(bx.dataset.sk!=='1'){bx.dataset.sk='1';bx.hidden=false;bx.innerHTML=skStrip();}return;}
        delete bx.dataset.sk;bx.hidden=true;if(bx.firstChild)bx.replaceChildren();return;
      }
      delete bx.dataset.sk;bx.hidden=false;ttPhotoStrip(bx,arr);
    });
    ttPhotoBar(d.querySelector('[data-ttpb]'),tt.length);
    pqNewPaint();
  }
  // Khi đã có ảnh, không chiếm thêm dòng đếm ảnh; nút tải lại nằm trong menu ⋯.
  // Chỉ hiện tiến trình lấy danh sách thật sự hoặc phần hướng dẫn khi chưa có ảnh.
  function ttPhotoBar(pb,n){
    if(!pb)return;
    if(phWorking()&&(!n||ph.busy)){phLdPut(pb);return;}
    if(n){if(pb.firstChild)pb.replaceChildren();return;}
    pb.innerHTML=(ph.msg?'<span class="tp-ph-m">'+esc(ph.msg)+'</span> ':'')+'<button type="button" class="dt-btn" data-ph-load>Tải ảnh các hạng mục</button>'+(sh.so===ph.so&&(sh.err||(cl.so===ph.so&&cl.err))?'<span class="tp-ph-m">⚠ Chưa làm nét được ảnh: '+esc((cl.so===ph.so&&cl.err)||sh.err)+'</span>':'');
  }
  function phPaint(){document.querySelector('.tp-pasc-editor')?._photos?.();if(ttEditing()){ttDeferredPhoto=true;return;}phAttach();phGrid();phCommit();if(zqUi&&zqUi.so===ph.so)zqUi.paint();soatRe();}
  /* b430: ảnh hồ sơ về sau bản soát thì vẽ lại bản soát một lần để đối chiếu số ảnh giấy tờ (chỉ khi số ảnh theo nhóm đổi) */
  let soatSig='';
  function soatRe(){if(dvTab!=='duyet'||!openSo||!dgS[openSo]?.soat)return;const d=soatDocs(openSo),k=openSo+'|'+JSON.stringify(d);if(!d||k===soatSig)return;soatSig=k;dgPaint();}
  function phGrid(){
    const b=phBox();if(!b)return;
    const cell=(x,i)=>phBtn(x,i,'i');
    let secs='';
    const tt=ph.list.filter(x=>x.loai==='TT');
    if(tt.length){
      const g=new Map();tt.forEach(x=>{const k=(x.hang_muc??0)+'|'+(x.nhom_anh||'');if(!g.has(k))g.set(k,[]);g.get(k).push(x);});
      secs+='<h5 class="tp-ph-h">'+PHL.TT+' <em>'+tt.length+' ảnh · '+g.size+' hạng mục</em></h5>'+[...g.values()].map(arr=>{const f=arr[0];return '<div class="tp-ph-hm"><div class="tp-ph-ht"><b>'+esc(f.nhom_anh||'Hạng mục')+'</b>'+(f.muc_do?'<span>'+esc(f.muc_do)+'</span>':'')+(f.thay_the_sc?'<span class="is-'+(/thay/i.test(f.thay_the_sc)?'tt':'sc')+'">'+esc(f.thay_the_sc)+'</span>':'')+'<em>'+arr.length+'</em></div><div class="tp-ph-g">'+arr.map(cell).join('')+'</div></div>';}).join('');
    }
    for(const k of ['TC','TL','CPL']){const arr=ph.list.filter(x=>x.loai===k);if(arr.length)secs+='<h5 class="tp-ph-h">'+PHL[k]+' <em>'+arr.length+'</em></h5><div class="tp-ph-g">'+arr.map(cell).join('')+'</div>';}
    const other=ph.list.filter(x=>!PHL[x.loai]);if(other.length)secs+='<h5 class="tp-ph-h">Khác <em>'+other.length+'</em></h5><div class="tp-ph-g">'+other.map(cell).join('')+'</div>';
    const work=phWorking(),keep=b.querySelector('.tp-ld');
    b.innerHTML='<div class="tp-ph-top"><strong>Ảnh trên TPAX</strong><button type="button" class="dt-btn" data-ph-load'+(ph.busy?' disabled':'')+'>'+(ph.busy?'Đang lấy…':(ph.list.length?'Tải lại':'Tải ảnh từ TPAX'))+'</button></div>'+(work?'<div class="tp-ph-ld" data-ldbox></div>':'')+(ph.msg&&!work?'<p class="tp-ph-m">'+esc(ph.msg)+'</p>':'')+(!work&&sh.so===ph.so&&(sh.err||(cl.so===ph.so&&cl.err))?'<p class="tp-ph-m">⚠ Chưa làm nét được ảnh: '+esc((cl.so===ph.so&&cl.err)||sh.err)+'</p>':'')+(secs||(ph.busy?skGrid():'<p class="tp-ph-m">Chưa tải ảnh. Bấm nút để lấy toàn bộ ảnh các hạng mục từ TPAX (cần mở tab claim.tpax.vn trên máy có extension).</p>'));
    const sl=b.querySelector('[data-ldbox]');if(sl){if(keep)sl.appendChild(keep);phLdPut(sl);}
  }
  let phPurged=0;
  // Tải thumb theo nhóm nhỏ (tối đa 2 nhóm song song) để không bắt máy chủ đọc hàng chục MB trong một câu truy vấn
  async function phThumbs(so,bts){
    const out=new Map(),parts=[];for(let k=0;k<bts.length;k+=8)parts.push(bts.slice(k,k+8));
    let i=0;
    await Promise.all([0,1].map(async()=>{for(;;){const p=parts[i++];if(!p)return;try{const r=await client.from('tpax_photos').select('bt,thumb').eq('so_hs',so).in('bt',p);(r.data||[]).forEach(x=>{if(x.thumb)out.set(Number(x.bt),x.thumb);});}catch(_){}}}));
    return out;
  }
  async function phLoad(so,silent=false){
    const stop=!silent&&(ph.so!==so||!ph.list.length)?tpLoadBegin(so,'Đang tải ảnh hồ sơ'):()=>{};let failed=false;
    try{
    {const same=ph.so===so;ph={so,list:same?ph.list:[],busy:same?ph.busy:'',msg:same?ph.msg:'',seq:ph.seq,sig:same?ph.sig:'',stage:same?ph.stage:0,up:same?ph.up:false};if(!same)phPaint();}
    if(!phPurged){phPurged=1;try{client.rpc('tpax_photos_purge').then(()=>{},()=>{});}catch(_){}}
    try{
      // Bước 1 (rất nhẹ): chỉ lấy thông tin + độ dài thumb, không đọc dữ liệu ảnh
      const [m,at]=await Promise.all([client.rpc('tpax_photos_meta',{p_so:so}),tpListAt(so)]);
      if(openSo!==so)return;
      ph.listAt=at;
      if(m.error)throw m.error;
      const meta=Array.isArray(m.data)?m.data:[];
      // D alone means only that TPAX has supplied a document. It may be photos, not a PDF.
      // Wait for the lightweight image metadata (no image downloads needed) before prefetching.
      ph.pdfAbsent=at?PDF_K.filter(k=>!meta.some(x=>isDocPh(x)&&docOf(x)?.k===k)):null;
      gcnPrefetch(so);
      if([...ttRenameTasks.values()].some(t=>t.so===so&&t.state==='pending')&&meta.length<ph.list.length)return;
      const sig=meta.map(x=>[x.bt,x.tl,x.ma_file,x.loai,x.so_id_dt||x.so_id_doi_tuong].join(':')).join(',');
      if(sig===ph.sig&&ph.list.length)return;
      // Bước 2: chỉ tải thumb của ảnh mới hoặc vừa được làm nét
      const old=new Map(ph.list.map(x=>[Number(x.bt),x]));
      const need=meta.filter(x=>{const o=old.get(Number(x.bt));return !o||(o.thumb||'').length!==x.tl;}).map(x=>Number(x.bt));
      const th=need.length?await phThumbs(so,need):new Map();
      if(openSo!==so)return;
      ph.sig=need.every(b=>th.has(b))?sig:'';     // còn thiếu thumb thì lần sau thử lại
      ph.list=meta.map(x=>{const b=Number(x.bt),o=old.get(b),{tl,...r}=x;return {...r,thumb:th.get(b)||(o&&(o.thumb||'').length===tl?o.thumb:'')||(o&&o.thumb)||''};}).filter(x=>x.thumb);
    }catch(_){failed=true;}
    phPaint();
    if((!ph.list.length||!ph.listAt||Date.now()-ph.listAt>AN_DOC_AGE)&&!ph.busy&&phAuto!==so&&openSo===so){phAuto=so;phStart(silent);}
    if(!ph.busy&&openSo===so&&ph.so===so)clRun(so);
    }finally{stop(failed);}
  }
  /* b130: mở hồ sơ -> lấy đường dẫn ảnh đã có trên Cloudinary (bộ còn hạn 1 ngày); thiếu ảnh nào thì giao lệnh photos_cloud
     cho máy trung gian (1 lệnh/lần mở) rồi cập nhật dần. Extension bản cũ hoặc máy chủ chưa sẵn sàng -> làm nét theo lô như b129. */
  const CL_FN='tasco-tpax-cloud',CL_POLL=2500,CL_MAX=150;
  async function clUrls(so){
    const r=await client.functions.invoke(CL_FN,{body:{action:'urls',so}});
    if(r.error)throw r.error;
    const m=new Map();(r.data?.items||[]).forEach(it=>{if(it&&/^https:\/\/res\.cloudinary\.com\//.test(it.grid||'')&&/^https:\/\/res\.cloudinary\.com\//.test(it.view||''))m.set(Number(it.bt),{grid:it.grid,view:it.view});});
    return m;
  }
  async function clRun(so){
    if(cl.so!==so)cl={so,map:new Map(),on:false,err:'',fb:false,asked:false};
    const C=cl,live=()=>cl===C&&openSo===so&&ph.so===so;
    if(C.fb)return shRun(so);
    if(C.on||C.err||!live())return;
    if(!client.functions?.invoke){C.fb=true;return shRun(so);}
    const missing=()=>ph.list.map((x,i)=>({x,i,r:shRank(x)})).filter(o=>!C.map.has(Number(o.x.bt))).sort((a,b)=>a.r-b.r||a.i-b.i).map(o=>Number(o.x.bt));
    C.on=true;
    const put=m=>{let n=0;m.forEach((v,b)=>{if(!C.map.has(b))n++;C.map.set(b,v);});if(n&&live())phPaint();};
    try{
      put(await clUrls(so));
      if(!live())return;
      let need=missing();
      if(!need.length||C.asked)return;
      C.asked=true;phPaint();
      // Đã có lệnh đang chờ/đang chạy cho hồ sơ này (vd mở lại ngay) thì theo dõi lệnh đó, không giao trùng
      let id='';
      try{const q=await client.from('tpax_jobs').select('id,created_at').eq('so_hs',so).eq('kind','photos_cloud').in('status',['pending','running']).order('created_at',{ascending:false}).limit(1);
        const j=q.data?.[0];if(j&&Date.now()-Date.parse(j.created_at)<10*60000)id=j.id;}catch(_){}
      if(!id){const r=await client.from('tpax_jobs').insert({kind:'photos_cloud',so_hs:so,changes:{bts:need}}).select('id').single();if(r.error)throw r.error;id=r.data.id;}
      for(let k=0;k<CL_MAX&&live();k++){
        await new Promise(r=>setTimeout(r,CL_POLL));
        const j=(await client.from('tpax_jobs').select('status,result').eq('id',id).maybeSingle()).data;
        if(!live())break;
        try{put(await clUrls(so));}catch(_){}
        need=missing();
        if(!need.length)break;
        if(j&&j.status==='done')break;
        if(j&&['error','conflict'].includes(j.status)){
          const m=j.result||'Lỗi';
          if(/chưa được hỗ trợ|không hỗ trợ|photos_cloud/i.test(m)){C.fb=true;break;}
          throw Error(m);
        }
      }
    }catch(e){
      if(cl!==C)return;
      // Máy chủ chưa có hàm Cloudinary / chưa cấu hình: dùng cách cũ
      if(!C.asked||/CLOUDINARY_NOT_CONFIGURED|FunctionsHttpError|FunctionsFetchError|FunctionsRelayError|404|Failed to send/i.test(String(e&&(e.name+' '+e.message)||'')))C.fb=true;
      else C.err=String(e&&e.message||'Không đưa được ảnh lên Cloudinary.');
    }finally{
      C.on=false;
      if(cl===C&&openSo===so){phPaint();if(C.fb)shRun(so);}
    }
  }
  /* b129: tự làm nét toàn bộ ảnh của hồ sơ đang mở (xem ghi chú ở SH_BATCH). Lỗi (phiên TPAX hết hạn, extension cũ…) thì dừng,
     không thử lại liên tục; bấm "Tải lại" ảnh để chạy lại. */
  const shRank=x=>{if(dvTab==='tai_nan'&&isHtPh(x))return -1;const d=x.loai==='TL'||x.loai==='CPL',t=x.loai==='TT';return dvTab==='dg'?(t?0:d?1:2):(d?0:t?1:2);};
  function shLine(docs){
    if(sh.so!==ph.so)return '';
    if(shActive()){const lo=docs.filter(phLow).length;return lo?'<p class="tp-hint tp-sh-m" aria-live="polite">⏳ Máy trung gian đang tải ảnh nét: '+(docs.length-lo)+'/'+docs.length+' ảnh giấy tờ.</p>':'';}
    const er=(cl.so===ph.so&&cl.err)||sh.err;
    return er?'<p class="tp-hint tp-sh-m is-err">⚠ Chưa làm nét được ảnh: '+esc(er)+'</p>':'';
  }
  async function shRun(so){
    if(sh.so!==so)sh={so,ok:new Map(),tried:new Set(),on:false,err:''};
    const S=sh,live=()=>sh===S&&openSo===so&&ph.so===so&&!ph.busy;
    if(S.on||S.err||!live())return;
    const next=()=>ph.list.map((x,i)=>({x,i,r:shRank(x)})).filter(o=>phLow(o.x)&&!S.tried.has(Number(o.x.bt))).sort((a,b)=>a.r-b.r||a.i-b.i).slice(0,SH_BATCH).map(o=>o.x);
    if(!next().length)return;
    S.on=true;phPaint();
    try{
      for(let k=0;k<SH_MAX&&live();k++){
        const batch=next();if(!batch.length)break;
        const bts=batch.map(x=>Number(x.bt));bts.forEach(b=>S.tried.add(b));
        const r=await client.from('tpax_jobs').insert({kind:'photos_full',so_hs:so,changes:{mode:'medium',items:batch.map(x=>({bt:Number(x.bt),so_id_dt:x.so_id_dt||''}))}}).select('id').single();
        if(r.error)throw r.error;
        const w=await phWait(r.data.id,90,1000);
        if(!w.ok)throw Error(w.msg);
        if(!live())break;
        const th=await phThumbs(so,bts);
        if(!live())break;
        bts.forEach(b=>{const t=th.get(b),row=ph.list.find(x=>Number(x.bt)===b);if(t&&row){row.thumb=t;S.ok.set(b,t.length);}});
        phPaint();
      }
    }catch(e){if(sh===S)S.err=String(e&&e.message||'Không làm nét được ảnh.');}
    finally{S.on=false;if(sh===S&&openSo===so)phPaint();}
  }
  async function phWait(id,tries,every){
    for(let i=0;i<tries;i++){
      await new Promise(r=>setTimeout(r,every));
      const r=await client.from('tpax_jobs').select('status,result').eq('id',id).maybeSingle();const j=r.data;if(!j)continue;
      if(j.status==='done')return {ok:true,msg:j.result||''};
      if(['error','conflict'].includes(j.status)){const m=j.result||'Lỗi';return {ok:false,msg:/Loại yêu cầu chưa được hỗ trợ/.test(m)?'Extension trên máy trung gian là bản cũ, chưa hỗ trợ lệnh này. Hãy tải lại extension (bản 1.35.77 trở lên) ở brave://extensions rồi F5 tab TPAX.':m};}
    }
    return {ok:false,msg:'Chờ quá lâu — kiểm tra tab claim.tpax.vn đã mở trên máy trung gian chưa.'};
  }
  async function phStart(silent=false){
    const so=openSo;if(!so||ph.busy)return;
    const stop=silent?()=>{}:tpLoadBegin(so,'Đang lấy ảnh từ TPAX');
    try{
    if(sh.so===so){sh.err='';sh.tried=new Set();}
    if(cl.so===so&&!cl.on){cl.err='';cl.asked=false;}
    ph.busy='list';ph.stage=0;ph.up=false;ph.msg='⏳ Đang yêu cầu lấy ảnh từ TPAX…';phPaint();
    try{
      let w;
      for(let at=0;at<3;at++){   // lỗi tạm của máy chủ (quá thời gian/ mạng): tự thử lại, tối đa 3 lần
        const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:so,changes:{}}).select('id').single();
        if(r.error)throw r.error;
        ph.stage=1;ph.msg=at?'⏳ Lần '+(at+1)+': máy trung gian đang lấy lại ảnh từ TPAX…':'⏳ Máy trung gian đang lấy ảnh từ TPAX…';phPaint();
        const iv=setInterval(()=>{if(openSo===so)phLoad(so);},4000);
        try{w=await phWait(r.data.id,100,1500);}finally{clearInterval(iv);}
        if(w.ok||!/timeout|statement|network|fetch|failed to/i.test(w.msg||''))break;
        await new Promise(res=>setTimeout(res,3000));
      }
      ph.msg=w.ok?w.msg:'⚠ '+w.msg;
    }catch(e){ph.msg='⚠ '+(e.message||'Không tạo được yêu cầu.');}
    ph.busy='';ph.up=true;ph.sig='';await phLoad(so);
    for(let i=0;i<24&&openSo===so&&phAutoList().some(phLow);i++){await new Promise(r=>setTimeout(r,4000));if(openSo===so&&!ph.busy)await phLoad(so);}
    await new Promise(r=>setTimeout(r,1000));   // chờ hiệu ứng mờ → nét chạy xong rồi mới gỡ thẻ tiến trình
    if(openSo===so&&!ph.busy){ph.up=false;phPaint();if(String(ph.msg||'').startsWith('⚠'))tpToast(ph.msg);}
    }finally{stop(ph.so===so&&String(ph.msg||'').startsWith('⚠'));}
  }
  // Ảnh gốc nằm ở Supabase Storage (bucket riêng tư): lấy đường dẫn ký ngắn hạn, ảnh cũ trong DB vẫn dùng được
  async function phSrc(row){
    if(row&&row.full_path){const r=await client.storage.from('tpax-cache').createSignedUrl(row.full_path,3600);if(r.error||!r.data)throw (r.error||Error('Không ký được đường dẫn ảnh.'));return r.data.signedUrl;}
    if(row&&row.full)return 'data:image/jpeg;base64,'+row.full;
    return '';
  }
  async function phOpenLegacy(bt){
    const so=openSo,it=ph.list.find(x=>String(x.bt)===String(bt));if(!it)return;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view';
    bg.innerHTML='<div class="dr-sheet"><div class="dr-sheet-h"><h4>'+esc(it.nhom_anh||it.ten_file||'Ảnh')+'</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb"><img alt="" src="data:image/jpeg;base64,'+it.thumb+'"><p class="tp-ph-m" data-vm>⏳ Đang tải ảnh gốc…</p></div></div>';
    document.body.appendChild(bg);let dead=false;
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]')){dead=true;bg.remove();}});
    const vm=bg.querySelector('[data-vm]'),im=bg.querySelector('img');
    try{
      const q=()=>client.from('tpax_photos').select('full,full_path').eq('so_hs',so).eq('bt',Number(bt)).maybeSingle();
      let f=await phSrc((await q()).data);
      if(!f){
        const r=await client.from('tpax_jobs').insert({kind:'photos_full',so_hs:so,changes:{bt:Number(bt),so_id_dt:it.so_id_dt||''}}).select('id').single();if(r.error)throw r.error;
        const w=await phWait(r.data.id,100,400);if(dead)return;
        if(!w.ok)throw Error(w.msg);
        f=await phSrc((await q()).data);
      }
      if(dead)return;if(!f)throw Error('Chưa nhận được ảnh gốc.');
      im.src=f;vm.remove();
    }catch(e){if(!dead&&vm)vm.textContent='⚠ '+(e.message||'Không tải được ảnh gốc')+' (đang hiển thị ảnh thu nhỏ).';}
  }

  /* Trình xem ảnh dùng chung của app (TascoPhotoViewer): vuốt chuyển ảnh, chụm/chạm đúp phóng to, xoay, thông tin, lưu ảnh.
     Mở ngay bằng ảnh nét 720px; ảnh gốc tải nền qua extension rồi thay vào đúng ảnh đang xem. */
  const phDate=v=>{const m=/(\d+)\/(\d+)\/(\d+)(?:\s+(\d+):(\d+))?/.exec(v||'');return (m?new Date(+m[3],+m[2]-1,+m[1],+(m[4]||0),+(m[5]||0)):new Date()).toISOString();};
  const phCat=x=>x.loai==='TT'?[x.nhom_anh,x.muc_do,x.thay_the_sc].filter(Boolean).join(' · ').replace(/\s+/g,' '):((PHL[x.loai]||'Ảnh TPAX')+(x.nhom_anh?' · '+String(x.nhom_anh).replace(/\s+/g,' ').trim():''));
  const phItem=x=>{const u='data:image/jpeg;base64,'+x.thumb,co=cloudOf(x);return {id:'tpax-'+x.bt,bt:x.bt,so_id_dt:x.so_id_dt,url:co?co.view:u,preview:co?co.grid:u,...(co?{full:1,cloud:1}:{}),title:String(x.nhom_anh||x.ten_file||'Ảnh TPAX').replace(/\s+/g,' ').trim(),captured_at:phDate(x.ngay),category:phCat(x),file_name:'tasco_tpax_'+x.bt+'.jpg'};};
  const phCtx=b=>{const all=b.closest('[data-ph-bts]')?.dataset?.phBts;if(all)return all.split(',');const c=b.closest('.tp-ph-g,.tp-tt-ph,.tp-ck-ph');return c?[...c.querySelectorAll('[data-ph-open]')].map(n=>n.dataset.phOpen):[];};
  async function phFullFor(so,it){
    const q=()=>client.from('tpax_photos').select('full,full_path').eq('so_hs',so).eq('bt',Number(it.bt)).maybeSingle();
    let f=await phSrc((await q()).data);
    if(!f){
      const r=await client.from('tpax_jobs').insert({kind:'photos_full',so_hs:so,changes:{bt:Number(it.bt),so_id_dt:it.so_id_dt||''}}).select('id').single();if(r.error)throw r.error;
      const w=await phWait(r.data.id,100,400);if(!w.ok)throw Error(w.msg);
      f=await phSrc((await q()).data);
    }
    if(!f)throw Error('Chưa nhận được ảnh gốc.');
    return f;
  }
  /* b250: bỏ hàng "Vuốt · Chạm đúp / chất lượng ảnh / 100%" cho rộng chỗ. Nút chất lượng chỉ nổi trên ảnh khi đang tải hoặc lỗi. */
  function phViewerClean(ov,pill){ov.classList.add('tp-view-clean');ov.appendChild(pill);}
  /* b140: khung đối chiếu giấy tờ trong trình xem ảnh. Lấy số liệu trên hồ sơ TPAX để người duyệt soi ngay với ảnh giấy tờ. */
  const dcGet=(rec,keys)=>{const d=rec?.detail||{},srcs=[(Array.isArray(d.ds_vu_tt)&&d.ds_vu_tt[0])||{},d.ho_so||{},rec?.data||{}];
    for(const s of srcs)for(const k of keys)if(s[k]!=null&&s[k]!==''&&typeof s[k]!=='object')return tnVal(s[k]);return '';};
  const dcDate=v=>{const m=/^(\d{2})\/(\d{2})\/(\d{4})/.exec(String(v||''));return m?new Date(+m[3],+m[2]-1,+m[1]).getTime():NaN;};
  const dcDay=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(String(v||''));return m?new Date(+m[1],+m[2]-1,+m[3]).getTime():NaN;};
  function phDocInfo(so,it){
    const row=ph.list.find(r=>String(r.bt)===String(it.bt)),q=it.docK?REQ.find(x=>x.k===it.docK):row&&reqOf(row);if(!q)return null;
    const rec=recBySo[so],hs=rows.find(x=>x.so_hs===so)||{},cur=(rec&&tnCur(rec,so))||{},R=(l,v,s,n)=>({l,v:v||'',s:v?(s||'ok'):'miss',n:n||''});
    const plate=hs.bien_xe||dcGet(rec,['doi_tuong_hthi','doi_tuong','bien_so']),owner=hs.ten_kh||'';
    const frame=dcGet(rec,['so_khung']),engine=dcGet(rec,['so_may']);
    /* b306: gara đối chiếu theo tên đầy đủ (detail.ho_so.ten_gara), tên viết tắt trên danh sách chỉ là tên khớp phụ */
    const garaFull=String(rec?.detail?.ho_so?.ten_gara||'').trim(),gara=()=>({...R('Gara',garaFull||hs.gara),alt:garaFull&&hs.gara&&garaFull!==hs.gara?[hs.gara]:[]});
    const xr=dcDay(hs.ngay_tai_nan)||dcDate(dcGet(rec,['ngay_xr','ngay_xay_ra','ngay_tn']));
    /* hạn giấy tờ phải còn hiệu lực tại ngày tai nạn */
    const exp=(v,label)=>{const t=dcDate(v);return !v?'ok':(isNaN(t)||isNaN(xr))?'ok':t<xr?'warn':'ok';};
    const expN=(v)=>exp(v)==='warn'?'Hết hạn trước ngày tai nạn':'';
    let rowsOut=[],note='';
    switch(q.k){
      case 'gplx':{
        const no=cur.gplx_so,rank=cur.gplx_hang;
        const rankText=rank?(/^hạng\s/i.test(rank)?rank:'Hạng '+rank):'Chưa có hạng';
        const license=no||rank?(no||'Chưa có số GPLX')+' - '+rankText:'';
        rowsOut=[R('Họ tên lái xe',cur.ten_lxe),R('Số GPLX - hạng',license,no&&rank?'ok':'miss'),R('Ngày cấp',cur.gplx_hieu_luc),R('Có giá trị đến',cur.gplx_het_han,exp(cur.gplx_het_han),expN(cur.gplx_het_han))];
        break;
      }
      /* b269: bỏ Chủ xe; thêm Số đăng kiểm (= dangkiem_so, số seri tem kiểm định, không phải số phiếu) và Hiệu lực từ, xếp 3 cặp */
      case 'dk':rowsOut=[R('Biển số',plate),R('Số đăng kiểm',cur.dangkiem_so),R('Số khung',frame),R('Số máy',engine),R('Hiệu lực từ',cur.dangkiem_hieu_luc),R('Hiệu lực đến',cur.dangkiem_het_han,exp(cur.dangkiem_het_han),expN(cur.dangkiem_het_han))];break;
      case 'tem':rowsOut=[R('Biển số',plate),R('Số seri tem',cur.dangkiem_so)];break;   /* b307: bỏ hai ô ngày (tem chỉ in tháng/năm); hạn đăng kiểm soát ở thẻ Đăng kiểm */
      /* b270: bỏ Nhãn hiệu (hieu_xe trên TPAX là mã id, không phải tên hãng) */
      case 'dkx':rowsOut=[R('Biển số',plate),R('Chủ xe',owner),R('Số khung',frame),R('Số máy',engine)];break;
      case 'sk':rowsOut=[R('Số khung',frame),R('Số máy',engine)];break;
      case 'bg':rowsOut=[R('Biển số',plate),gara(),R('Khách hàng',owner),R('Ước tổn thất',hs.so_tien!=null&&hs.so_tien!==''?money(hs.so_tien):'')];break;
      case 'gcn':rowsOut=[R('Số GCN',hs.gcn),lhRow(rec,hs,R),R('Biển số',plate),R('Chủ xe',owner)];break;
      /* b264: TBTN không đối chiếu Giờ xảy ra và Điện thoại (ngày đã kèm giờ; SĐT không cần soát trên giấy) */
      case 'tb':rowsOut=[R('Biển số',plate),R('Ngày xảy ra',dcGet(rec,['ngay_xr','ngay_xay_ra','ngay_tn'])),R('Địa điểm',cur.dia_diem),R('Nguyên nhân',cur.nguyen_nhan),R('Lái xe',cur.ten_lxe)];break;
      /* b307: bỏ Số hồ sơ; GĐV hiện họ tên (ho_so.ten_gdv), chưa tải được chi tiết mới dùng tên đăng nhập */
      case 'bb':rowsOut=[R('Biển số',plate),gara(),R('Ngày mở',dmy(hs.ngay_mo)),R('Ngày tai nạn',dmy(hs.ngay_tai_nan)),R('Giám định viên',String(rec?.detail?.ho_so?.ten_gdv||'').trim()||(hs.gdv?gname(hs.gdv):''))];break;
      default:return null;
    }
    if(!rec){note='Đang tải dữ liệu hồ sơ…';}
    /* fill: ô lẻ đứng một mình trên hàng thì giãn hết chiều ngang, không chừa ô trống bên cạnh (thẻ TBTN, Đăng kiểm, Đăng ký xe) */
    return {title:q.l,rows:rowsOut,note,paired:q.k==='gplx'||q.k==='gcn'||q.k==='sk',fill:q.k==='tb'||q.k==='dk'||q.k==='dkx'||q.k==='bb'};
  }
  /* nhớ chiều xoay/lật từng ảnh TPAX: thoát ra vào lại vẫn giữ (lưu trong máy, theo hồ sơ + mã ảnh) */
  const PHDIR_K='tpaxPhDir',phDir=(()=>{try{return JSON.parse(localStorage.getItem(PHDIR_K)||'{}')||{};}catch(_){return {};}})();
  const phDirKey=(so,it)=>so+'|'+String(it.bt);
  const phDirGet=(so,it)=>phDir[phDirKey(so,it)]||null;
  const phDirSet=(so,it,v)=>{const k=phDirKey(so,it);if(v.rotation||v.flipped)phDir[k]={rotation:v.rotation,flipped:!!v.flipped};else delete phDir[k];
    try{const ks=Object.keys(phDir);if(ks.length>400)ks.slice(0,ks.length-400).forEach(x=>delete phDir[x]);localStorage.setItem(PHDIR_K,JSON.stringify(phDir));}catch(_){}};
  /* b252: ảnh báo giá của hồ sơ cho khung xem nhanh; ảnh chưa nét thì tải bản gốc khi xem tới */
  async function phQuote(so){
    if(ph.so!==so)return [];
    return ph.list.filter(x=>reqOf(x)?.k==='bg').map(x=>{const it=phItem(ttRenamePhoto(x,so));return {key:it.id,url:it.url,title:it.title,category:'Báo giá · '+(it.captured_at?new Date(it.captured_at).toLocaleDateString('vi-VN'):''),full:!!it.full,sharpen:it.full?null:()=>phFullFor(so,it)};});
  }
  /* b256: duyệt ngay trên ảnh giấy tờ. Dùng chung đánh giá với danh sách "Duyệt giấy tờ" (lưu trên app, không ghi TPAX) */
  /* b257: "Tiếp theo" sang loại giấy tờ kế có ảnh (theo thứ tự danh sách giấy tờ, hết thì quay lại đầu) */
  function phDocNext(so,k){
    const groups=dgReq().map(q=>({k:q.k,a:ph.list.filter(x=>isDocPh(x)&&reqOf(x)?.k===q.k)}));
    const i=groups.findIndex(g=>g.k===k);
    for(let n=1;n<groups.length;n++){const g=groups[(i+n)%groups.length];if((g.a.length||pdfHas(so,g.k))&&g.k!==k)return g;}
    return null;
  }
  /* Mở một loại giấy tờ: ảnh chụp trước, không có ảnh thì mở trang PDF (chưa dựng thì lấy và dựng trước) */
  function docOpenGroup(so,g){
    const go=()=>{const bts=g.a.map(x=>String(x.bt)),first=bts[0]||pdfItems(so,g.k)[0]?.bt;if(first)phOpen(first,bts);};
    if(!pdfHas(so,g.k)||pdfItems(so,g.k).length)return go();
    tpToast('Đang mở PDF '+pdfLabel(g.k)+'…');
    pdfLoad(so,g.k).catch(e=>tpToast(e.message||'Chưa mở được PDF.')).then(()=>{if(openSo===so)go();});
  }
  /* b278: giấy tờ kế tiếp còn Chờ duyệt (chưa Duyệt, chưa Chưa hợp lệ), theo thứ tự danh sách; hết thì null */
  function phDocPending(so,k){
    const hs=typeof hsOn==='function'&&hsOn(so),rows=hs?null:dgDocs(so).rows;
    const pending=kk=>{const r=hs?hsRow(so,kk):rows.find(x=>x.k===kk);return !!r&&!r.mark;};
    const groups=dgReq().map(q=>({k:q.k,l:q.l,a:ph.list.filter(x=>isDocPh(x)&&reqOf(x)?.k===q.k)})),n=groups.length,i=groups.findIndex(g=>g.k===k);
    for(let j=1;j<=n;j++){const g=groups[((i+j)%n+n)%n];if(g.k!==k&&(g.a.length||pdfHas(so,g.k))&&pending(g.k))return g;}
    return null;
  }
  /* b278: mở giấy tờ kế còn Chờ duyệt với hiệu ứng trượt; không còn thì báo đã soát xong.
     still(): còn đúng trạng thái vừa bấm (bấm Bỏ duyệt trong lúc chờ thì huỷ chuyển). ov, api: trình xem đang mở và {close,notice} của nó (ov=null khi trình xem đã đóng, ví dụ sau khi lưu lý do Chưa hợp lệ). */
  const PHGO_MS={hold:420,out:200};
  function phDocAdvance(so,k,ov,api,still){
    const g=phDocPending(so,k),live=()=>openSo===so&&(!ov||ov.isConnected);
    const slideIn=()=>{const nov=document.getElementById('cloudLightbox');if(!nov)return;nov.classList.add('tp-doc-in');setTimeout(()=>nov.classList.remove('tp-doc-in'),400);};
    if(!g){
      if(ov){api?.notice?.('Đã soát hết giấy tờ cần duyệt.');setTimeout(()=>{if(live())api?.close?.();},1300);}
      else tpToast('Đã soát hết giấy tờ cần duyệt.');
      return false;
    }
    if(!ov){docOpenGroup(so,g);slideIn();return true;}
    api?.notice?.('Đã duyệt. Sang '+g.l);
    setTimeout(()=>{
      if(!live()||(still&&!still())||phDocPending(so,k)?.k!==g.k)return;
      ov.classList.add('tp-doc-out');
      setTimeout(()=>{if(!live())return;docOpenGroup(so,g);slideIn();},PHGO_MS.out);
    },PHGO_MS.hold);
    return true;
  }
  /* b283: "AI kiểm tra" trên khung đối chiếu. AI đọc từng ảnh của đúng loại giấy tờ mà KHÔNG được biết giá trị trên hồ sơ,
     app tự so từng ô nên kết quả không bị "đọc theo" dữ liệu đang hiển thị. Chỉ báo trên màn hình, không sửa và không duyệt gì. */
  const CHK_MAX=8,chkS=new Map();
  const chkFold=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const chkAlnum=v=>chkFold(v).replace(/ /g,'');
  const chkDate=v=>{const t=String(v||''),m=/(\d{1,2})\s*[\/.-]\s*(\d{1,2})\s*[\/.-]\s*(\d{4})/.exec(t);if(m)return m[1].padStart(2,'0')+'/'+m[2].padStart(2,'0')+'/'+m[3];const i=/(\d{4})-(\d{2})-(\d{2})/.exec(t);return i?i[3]+'/'+i[2]+'/'+i[1]:'';};
  const chkKind=l=>/^ngày|hiệu lực|giá trị đến|^đến ngày/i.test(l)?'date':/^ước|số tiền/i.test(l)?'money':/^(biển số|số |seri|hạng)/i.test(l)?'code':/địa điểm|nguyên nhân|gara|loại/i.test(l)?'text':'name';
  /* b304: chữ cuối biển số (T trắng, V vàng, X xanh) chỉ là màu biển, không tính là lệch */
  const chkPlate=v=>chkAlnum(v).replace(/^(\d{2}[a-z]{1,2}\d{4,6})[tvx]$/,'$1');
  /* b304: "Số đăng kiểm" trên TPAX là số seri tem (VB-2646014), không phải số phiếu / số chứng nhận (26KĐG/023764/4701D).
     Hỏi AI bằng tên mục nói rõ; giá trị có dấu "/" là số phiếu nên bỏ (coi như không thấy, không báo lệch). */
  const CHK_SERI='Số seri tem kiểm định (dòng "Số seri tem KĐ", dạng VB-2646014; KHÔNG lấy số phiếu hay số chứng nhận kiểm định)';
  const chkAsk=l=>l==='Số đăng kiểm'||l==='Số seri tem'?CHK_SERI:l==='Loại hình'&&typeof CHK_LH==='string'?CHK_LH:l;
  const chkFields=(f,labels)=>{const out={};for(const l of labels){const v=String(f?.[chkAsk(l)]??'').trim();if(v&&!(chkAsk(l)===CHK_SERI&&v.includes('/')))out[l]=v;}return out;};
  /* b306: tên gara so theo phần tên riêng: bỏ cụm loại hình doanh nghiệp ("Công ty TNHH" = "Công ty trách nhiệm hữu hạn") */
  const chkGaraKey=v=>(' '+chkFold(v)+' ').replace(/ o to /g,' oto ').replace(/ (trach nhiem huu han|mot thanh vien|doanh nghiep tu nhan|cong ty|co phan|tnhh|mtv|dntn|cp)(?= )/g,'').trim();
  function chkGara(a,b){
    const x=chkGaraKey(a),y=chkGaraKey(b);if(!x||!y)return false;if(x===y)return true;
    const p=x.split(' '),q=new Set(y.split(' '));
    return Math.min(p.length,q.size)>=3&&p.filter(w=>q.has(w)).length/Math.max(p.length,q.size)>=0.75;
  }
  /* b306: loại hình bảo hiểm: hiển thị VCX / TNDS và so với phần đã mua trên giấy chứng nhận */
  const lhKind=c=>{const t=String(c||'').toUpperCase();return t.startsWith('VCX')?'VCX':t.startsWith('TNDS_BB')?'TNDS bắt buộc':t.startsWith('TNDS')?'TNDS tự nguyện':'';};
  const lhRead=v=>[...new Set(String(v||'').split(/[,;+|\n]/).map(chkFold).flatMap(t=>[
    /\bvcx|vat chat/.test(t)?'VCX':'',
    /tnds|trach nhiem dan su/.test(t)?(/tu nguyen|\btn\b/.test(t)?'TNDS tự nguyện':/bat buoc|\bbb\b/.test(t)?'TNDS bắt buộc':'TNDS'):''
  ]).filter(Boolean))];
  function lhRow(rec,hs,R){
    const list=Array.isArray(rec?.detail?.lh_nv)?rec.detail.lh_nv.map(x=>x?.ma).filter(Boolean):[];
    const codes=list.length?list:[hs.lh_nv].filter(Boolean),need=[...new Set(codes.map(lhKind))];
    return need.length&&need.every(Boolean)?{...R('Loại hình',need.join(' + ')),need}:R('Loại hình',codes.join(', '));
  }
  const CHK_LH='Loại hình bảo hiểm ĐÃ MUA theo giấy chứng nhận (chỉ ghi trong: VCX, TNDS bắt buộc, TNDS tự nguyện; cách nhau bằng dấu phẩy. Phần để dấu x hoặc không có số tiền, phí là KHÔNG mua)';
  function chkSame(label,a,b){
    const k=chkKind(label);
    if(/^gara$/i.test(label))return chkGara(a,b);
    if(/^biển số/i.test(label))return chkPlate(a)===chkPlate(b);
    if(k==='date')return !!chkDate(a)&&chkDate(a)===chkDate(b);
    if(k==='money')return String(a).replace(/\D/g,'')===String(b).replace(/\D/g,'');
    if(k==='code')return chkAlnum(String(a).replace(/h[ạa]ng/ig,''))===chkAlnum(String(b).replace(/h[ạa]ng/ig,''));
    if(chkAlnum(a)===chkAlnum(b))return true;
    if(k!=='text')return false;
    const x=chkFold(a).split(' '),y=new Set(chkFold(b).split(' '));
    return x.filter(w=>y.has(w)).length/Math.max(x.length,y.size)>=0.7;
  }
  /* Một ô "Số GPLX - hạng" hỏi AI thành hai mục để so riêng từng phần */
  const chkParts=r=>{const m=/^Số GPLX - hạng$/.test(r.l);if(!m)return [[r.l,r.v]];const [so,hang]=String(r.v||'').split(' - ');return [['Số GPLX',/^Chưa/.test(so||'')?'':so||''],['Hạng GPLX',/^Chưa/.test(hang||'')?'':hang||'']];};
  function chkRow(r,reads){
    let bad=[],miss=[],hit=0,extra=[];
    for(const [label,shown] of chkParts(r)){
      const vals=[...new Set(reads.map(x=>String(x[label]||'').trim()).filter(Boolean))];
      if(!vals.length)miss.push(label);
      else if(!shown)extra.push(vals[0]);
      else if(label==='Loại hình'&&r.need){
        const got=lhRead(vals.join(', '));
        if(!got.length)miss.push(label);
        else if(r.need.every(n=>got.includes(n)||(n.startsWith('TNDS')&&got.includes('TNDS'))))hit++;
        else bad.push(got.join(', '));
      }
      else if([shown,...(r.alt||[])].some(x=>vals.some(v=>chkSame(label,x,v))))hit++;
      else bad.push(vals.join(' | '));
    }
    const keep=r.s==='warn'&&r.n?r.n+' · ':'';
    if(bad.length)return {...r,s:'warn',n:keep+(chkKind(r.l)==='text'?'AI: cần xem lại, ảnh ghi ':'✗ AI: ảnh ghi ')+bad.join(', '),ai:'bad',seen:bad.join(', ')};
    if(extra.length)return {...r,s:'warn',n:keep+'AI đọc trên ảnh: '+extra.join(', ')+' (hồ sơ chưa có)',ai:'bad',seen:extra.join(', ')};
    if(hit&&!miss.length)return {...r,n:keep+'✓ AI: khớp với ảnh',ai:'ok'};
    return {...r,n:keep+(hit?'✓ AI: khớp một phần, không thấy '+miss.join(', '):'AI: không thấy trên ảnh'),ai:'none'};
  }
  /* b299: AI đã soát thấy lệch thì soạn sẵn câu ghi chú cho "Chưa hợp lệ": gộp tất cả, từng ô, và câu đề nghị sửa */
  function chkTexts(rows){
    const bad=(rows||[]).filter(r=>r.ai==='bad'&&r.seen),one=r=>r.l+': hồ sơ ghi '+(r.v||'(trống)')+', giấy tờ ghi '+r.seen;
    if(!bad.length)return [];
    const all=bad.map(one).join('; '),out=bad.length>1?[all.length<=200?all:'Thông tin lệch giấy tờ: '+bad.map(r=>r.l).join(', ')]:[];
    for(const r of bad)out.push(one(r),'Đề nghị sửa '+r.l+' thành '+r.seen+' theo giấy tờ');
    return [...new Set(out.map(t=>t.slice(0,200)))].slice(0,7);
  }
  function chkNotes(so,k){
    const st=chkS.get(so+'|'+k);if(!st||st.busy||!st.reads.length)return [];
    return chkTexts(chkApply(so,k,phDocInfo(so,{docK:k}))?.rows);
  }
  const chkAble=()=>!!(root.tascoAiAllowed?.()&&root.TascoAsk?.readDocument);
  function chkApply(so,k,d){
    if(!chkAble()||!d?.rows?.length)return d;
    const st=chkS.get(so+'|'+k),check={k:'doc-ai|'+k,label:'AI soát',busy:false,sum:''};
    if(!st)return {...d,check};
    if(st.busy)return {...d,check:{...check,busy:true,label:'Đọc '+st.done+'/'+st.total}};
    if(!st.reads.length)return {...d,check:{...check,label:'AI soát lại',sum:st.msg||'AI chưa đọc được ảnh nào.',bad:true}};
    const rowsAi=d.rows.map(r=>chkRow(r,st.reads)),n=x=>rowsAi.filter(r=>r.ai===x).length;
    const sum=[n('ok')+' ô khớp',n('bad')?n('bad')+' ô lệch':'',n('none')?n('none')+' ô không thấy':''].filter(Boolean).join(' · ')+(st.fail?' · '+st.fail+' ảnh chưa đọc được':'')+(st.more?' · còn '+st.more+' ảnh chưa đọc':'');
    return {...d,rows:rowsAi,check:{...check,label:'AI soát lại',sum,bad:!!n('bad')}};
  }
  /* b297: soát một loại hay toàn bộ giấy tờ dùng chung một hàng đợi, chạy song song AN_PAR ảnh; máy trung gian chậm thì tự giảm luồng và đọc lại ảnh lỗi một lần.
     Soát toàn bộ ở màn duyệt hồ sơ bồi thường thì đọc luôn phần đối chiếu TPAX (trước đây là nút riêng), dùng chung ảnh đã tải. */
  const allS=new Map();
  const chkHas=(so,k)=>ph.list.some(x=>isDocPh(x)&&reqOf(x)?.k===k)||pdfItems(so,k).length>0||(PDF_K.includes(k)&&!!(sysPdfStatus(so,k).present||sysPdfStatus(so,k).n));
  const chkRun=(so,k)=>chkMany(so,[k]);
  const chkAll=so=>chkMany(so,REQ.map(q=>q.k),true);
  async function chkMany(so,keys,all){
    if(!chkAble()||openSo!==so||(all&&allS.get(so)?.busy))return;
    const A=all?{busy:true,done:0,total:0,lim:AN_PAR,msg:''}:null;
    const paint=()=>{if(openSo!==so)return;document.getElementById('cloudLightbox')?.dispatchEvent(new Event('tp-docrefresh'));dgPaint();};
    const queue=[],files=new Map(),waits=[];let lim=AN_PAR,running=0,pending=0,fatal='',slowAt=0,finish;
    const ended=new Promise(r=>{finish=r;});
    const pump=()=>{
      if(openSo!==so||fatal)queue.length=0;
      while(running<lim&&queue.length){const t=queue.shift();running++;exec(t);}
      if(!running&&!queue.length&&(!pending||openSo!==so||fatal))finish();
    };
    /* một ảnh chỉ tải và thu nhỏ một lần dù được đọc hai kiểu */
    const prep=x=>{
      const id=String(x.bt);let f=files.get(id);
      if(!f){
        f=anLimit(async()=>{const c=x.pdf?null:cloudOf(x),u=x.pdf?x.url:c?.view||await phFullFor(so,x).catch(()=>'data:image/jpeg;base64,'+x.thumb),r=await fetch(u);if(!r.ok)throw Error('Không tải được ảnh ('+r.status+').');return r.blob();},AN_T.dl,'Tải ảnh')
          .then(anShrink).then(sm=>new File([sm],'giay-to.jpg',{type:sm.type||'image/jpeg'}));
        files.set(id,f);f.catch(()=>files.delete(id));
      }
      return f;
    };
    const exec=async t=>{
      let again=false;
      try{const file=await prep(t.x);t.ok(await anLimit(sg=>root.TascoAsk.readDocument(file,{signal:sg,...t.opt}),AN_T.read,'AI đọc ảnh',' (máy trung gian AI đang bận)'));}
      catch(e){
        const m=anMsg(e);
        if(AN_FATAL.test(m)){fatal=m;t.fail(m);}
        else if(!t.retried&&(AN_BUSY.test(m)||e?.late)){
          t.retried=again=true;
          if(Date.now()-slowAt>5000){slowAt=Date.now();lim=Math.max(1,Math.floor(lim/2));if(A)A.lim=lim;}
          queue.push(t);
        }else t.fail(m);
      }
      finally{running--;if(!again){t.done();if(A)A.done++;paint();}pump();}
    };
    const addDoc=k=>{
      const key=so+'|'+k;if(chkS.get(key)?.busy||!chkHas(so,k))return;
      const d=phDocInfo(so,{docK:k});if(!d?.rows?.length)return;
      const labels=[...new Set(d.rows.flatMap(r=>chkParts(r).map(x=>x[0])))],st={busy:true,done:0,total:0,reads:[],fail:0,more:0,msg:''};
      chkS.set(key,st);
      const enqueue=pages=>{
        const all2=pages.concat(ph.list.filter(x=>isDocPh(x)&&reqOf(x)?.k===k)),pick=all2.slice(0,CHK_MAX);
        st.total=pick.length;st.more=all2.length-pick.length;if(A)A.total+=pick.length;if(!pick.length)st.busy=false;
        const end=()=>{if(++st.done>=st.total)st.busy=false;};
        for(const x of pick)queue.push({x,opt:{check:{title:d.title,labels:typeof chkAsk==='function'?labels.map(chkAsk):labels}},ok:r=>{const f=typeof chkFields==='function'?chkFields(r?.fields,labels):r?.fields||{};if(Object.keys(f).length)st.reads.push(f);},fail:m=>{st.fail++;st.msg=m;},done:end});
        paint();pump();
      };
      waits.push(st);
      if(pdfItems(so,k).length||!chkHas(so,k)||!PDF_K.includes(k)||!(sysPdfStatus(so,k).present||sysPdfStatus(so,k).n))return enqueue(pdfItems(so,k));
      /* PDF chưa dựng: lấy song song, ảnh của loại khác vẫn đọc trong lúc chờ */
      pending++;
      pdfLoad(so,k).catch(e=>{st.fail++;st.msg=anMsg(e);return [];}).then(p=>{pending--;enqueue(p);pump();});
    };
    keys.forEach(addDoc);
    /* đối chiếu với TPAX (kết quả dùng cho bảng quyết định duyệt hồ sơ) */
    let hs=null;
    if(all&&hsOn(so)){
      const rows=hsState(so).ds.rows,by={},jobs=[];HS().AI_KEYS.forEach(k=>(rows.find(r=>r.k===k)?.photos||[]).slice(0,2).forEach(p=>jobs.push([k,p.x])));
      hs={by,n:jobs.length,ok:0,done:0,msg:''};
      for(const [k,x] of jobs){A.total++;queue.push({x,opt:{},ok:o=>{(by[k]=by[k]||[]).push({type:o?.type,fields:o?.fields||{}});hs.ok++;},fail:m=>{hs.msg=hs.msg||m;},done:()=>{hs.done++;}});}
    }
    if(!queue.length&&!pending){if(A)tpToast('Chưa có ảnh hoặc PDF giấy tờ để soát.');return;}
    if(A)allS.set(so,A);
    paint();pump();await ended;
    waits.forEach(st=>{if(st.busy){st.busy=false;if(fatal)st.msg=fatal;}});
    if(A){A.busy=false;A.msg=fatal;}
    if(hs&&hs.n&&openSo===so){
      const st=dgGet(so);st.hsErr=hs.ok<hs.n?(hs.n-hs.ok)+' ảnh chưa đối chiếu được'+(hs.msg||fatal?': '+(hs.msg||fatal):'.'):'';
      if(hs.ok){st.hsai={at:new Date().toISOString(),by:hs.by};try{const r=await client.from('tpax_catalog').upsert({k:'hsai:'+so,v:st.hsai},{onConflict:'k'});if(r.error)throw r.error;}catch(_){st.hsErr=(st.hsErr?st.hsErr+' ':'')+'Chưa lưu được kết quả đối chiếu.';}}
    }
    paint();
  }
  /* Nút và bảng kết quả soát toàn bộ, đặt trong khối tổng kết giấy tờ */
  function chkAllHtml(so,head){
    /* b302: nút AI nằm cùng hàng với đầu khối giấy tờ (head); không có AI thì chỉ còn đầu khối */
    const bar=btn=>head?'<div class="tp-dgd-bar">'+head+btn+'</div>':btn;
    if(!chkAble()||!REQ.some(q=>chkHas(so,q.k)))return head?bar(''):'';
    const A=allS.get(so),busy=!!A?.busy,pct=busy&&A.total?Math.round(A.done*100/A.total):0;
    const items=REQ.map(q=>{
      const st=chkS.get(so+'|'+q.k);if(!st)return '';
      let cls='wait',text='Đang đọc '+st.done+'/'+st.total;
      if(!st.busy){
        const d=st.reads.length?chkApply(so,q.k,phDocInfo(so,{docK:q.k})):null,bad=d?d.rows.filter(r=>r.ai==='bad').map(r=>r.l):[],ok=d?d.rows.filter(r=>r.ai==='ok').length:0,none=d?d.rows.filter(r=>r.ai==='none').length:0;
        cls=bad.length?'bad':d&&ok&&!st.fail?'ok':'none';
        text=bad.length?'Lệch: '+bad.join(', '):d?[ok+' ô khớp',none?none+' ô không thấy':'',st.fail?st.fail+' ảnh lỗi':''].filter(Boolean).join(' · '):st.msg||'AI chưa đọc được';
      }
      return '<button type="button" class="tp-ai-r is-'+cls+'" data-chk-open="'+q.k+'"><i aria-hidden="true">'+(cls==='wait'?'<i class="tp-docup-spin"></i>':cls==='ok'?'✓':cls==='bad'?'!':'?')+'</i><span><b>'+esc(q.l)+'</b><small>'+esc(text)+'</small></span>'+I.chev+'</button>';
    }).join('');
    const full=(A?'AI soát lại toàn bộ':'AI soát toàn bộ giấy tờ')+(typeof soatCan==='function'&&soatCan(so)?' và chạy lại bản soát LV2':'');
    return '<div class="tp-ai-all">'+bar('<button type="button" class="tp-ai-go'+(busy?' is-busy':'')+'" data-chk-all'+(busy?' disabled aria-busy="true"':'')+' style="--p:'+pct+'%" aria-label="'+(busy?'Đang soát '+A.done+'/'+A.total+' ảnh':full)+'">'+RVI.ai+'<span>'+(busy?A.done+'/'+A.total:A?'Soát lại':'AI soát')+'</span></button>')+(A?.msg?'<p class="tp-hs-aerr">'+esc(A.msg)+'</p>':'')+(items?'<div class="tp-ai-list">'+items+'</div>':'')+'</div>';
  }
  function phDocReview(so,it){
    let d=phDocInfo(so,it);if(!d||openSo!==so)return d;
    const q=it.docK?{k:it.docK}:reqOf(ph.list.find(r=>String(r.bt)===String(it.bt))),st=dgGet(so);
    d=chkApply(so,q.k,d);
    if(!st.loaded)return {...d,actions:[{k:'doc-wait',label:'Đang tải đánh giá…',cls:'is-ghost',off:true}]};
    const next={k:'doc-next|'+q.k,label:'Tiếp theo',cls:'is-ghost is-next',off:!phDocNext(so,q.k)};
    const r=hsOn(so)?hsRow(so,q.k):dgDocs(so).rows.find(x=>x.k===q.k);if(!r)return {...d,actions:[next]};
    const ok=r.mark==='ok',bad=r.mark==='bad',tag=ok?'Đã duyệt':bad?'Chưa hợp lệ':'Chờ duyệt',tagCls=ok?'ok':bad?'warn':'';
    if(docRo(so))return {...d,...(r.mark?{tag,tagCls}:{}),actions:[next]};
    return {...d,tag,tagCls,note:bad&&r.note?'⚠ '+r.note:d.note,actions:[{k:'doc-bad|'+q.k,label:bad?'Sửa lý do':'Chưa hợp lệ',cls:'is-ghost'},{k:'doc-ok|'+q.k,label:ok?'Bỏ duyệt':'Duyệt',cls:ok?'is-ghost':'is-main'},next]};
  }
  function phDocAct(so,act,api){
    const [a,k]=String(act).split('|');if(!k||openSo!==so)return;
    if(a==='doc-ai'){chkRun(so,k);return;}
    if(a==='doc-next'){const g=phDocNext(so,k);if(!g)return;api.close();docOpenGroup(so,g);return;}
    if(docRo(so))return;
    const st=dgGet(so);
    /* b278: lưu lý do Chưa hợp lệ xong thì mở tiếp giấy tờ kế còn Chờ duyệt */
    if(a==='doc-bad'){api.close();dgDocReason(k,{after:()=>phDocAdvance(so,k,null)});return;}
    if(a==='doc-ok'){
      st.docs=DG().setDocMark(st.docs,k,'ok');dgDocDirty(so);dgPaint();
      const ov=document.getElementById('cloudLightbox');ov?.dispatchEvent(new Event('tp-docrefresh'));
      /* b278: vừa Duyệt (không phải Bỏ duyệt) thì tự chuyển sang giấy tờ kế còn Chờ duyệt */
      if(st.docs?.[k]?.m==='ok'&&ov)phDocAdvance(so,k,ov,api,()=>st.docs?.[k]?.m==='ok');
    }
  }
  /* mở ảnh trước khi đọc xong đánh giá: đọc rồi vẽ lại khung đối chiếu */
  function phDocWatch(so,ov){
    const st=dgGet(so);if(st.loaded||!recBySo[so])return;
    if(!st.loading){st.loading=true;dgLoad(so).finally(()=>{st.loading=false;});}
    const t=setInterval(()=>{if(ov.isConnected&&!st.loaded)return;clearInterval(t);if(ov.isConnected)ov.dispatchEvent(new Event('tp-docrefresh'));},300);
  }
  /* b427: xoá MỘT ảnh hồ sơ trên TPAX từ trình xem ảnh (lệnh photo_del, extension 1.35.186). Luôn hỏi xác nhận; chạy nền, lỗi thì báo. */
  const phDelBusy=new Set();
  async function phRemove(so,id){
    const bt=/^tpax-(\d+)$/.exec(id||'')?.[1],x=bt&&openSo===so&&ph.list.find(r=>String(r.bt)===bt);
    if(!x||phDelBusy.has(so+'|'+bt))return;
    const ten=String(x.nhom_anh||x.ten_file||'Ảnh này').replace(/\s+/g,' ').trim();
    const bien=String(rows.find(r=>r.so_hs===so)?.bien_xe||'').trim();
    if(!await askDel({title:'Xoá ảnh này trên TPAX?',text:'“'+ten+'” sẽ bị gỡ khỏi hồ sơ '+(bien||'này')+'. TPAX vẫn khôi phục được ở mục ảnh đã xoá.',ok:'Xoá ảnh'}))return;
    if(openSo!==so)return;
    document.querySelector('#cloudLightbox [data-viewer-action=close]')?.click();
    phDelBusy.add(so+'|'+bt);tpToast('Đang xoá ảnh trên TPAX…');
    try{
      const w=await dgJob('photo_del',{bt:Number(bt)},80);
      if(!w.ok)return tpToast(w.msg);
      if(ph.so===so){ph.list=ph.list.filter(r=>String(r.bt)!==bt);phPaint();}
      tpToast(w.msg||'Đã xoá ảnh trên TPAX.');
    }catch(e){tpToast(String(e?.message||e));}
    finally{phDelBusy.delete(so+'|'+bt);}
  }
  function phOpen(bt,ctx,extra){
    if(!window.TascoPhotoViewer)return phOpenLegacy(bt);
    const so=openSo;
    const fromPdf=String(bt).startsWith('pdf-');
    /* b303: tab Tổn thất và Giấy tờ chỉ xem ảnh: không khung đối chiếu, không nút Cấp đơn / Báo giá. Duyệt giá giữ đủ. */
    const plain=!extra&&(dvTab==='dg'||dvTab==='ho_so');
    const src=(ctx&&ctx.length?ctx.map(b=>ph.list.find(x=>String(x.bt)===String(b))).filter(Boolean):fromPdf?[]:ph.list);
    let items=src.map(x=>phItem(ttRenamePhoto(x)));
    /* b296: đang xem đúng một loại giấy tờ thì ghép luôn các trang PDF của loại đó */
    if(!extra){
      const keys=new Set(ctx&&ctx.length?src.map(x=>reqOf(x)?.k||''):[]),k=fromPdf?String(bt).split('-')[1]:keys.size===1?[...keys][0]:'';
      if(PDF_K.includes(k))items=fromPdf?pdfItems(so,k).concat(items):items.concat(pdfItems(so,k));
    }if(!items.some(i=>i.id==='tpax-'+bt))return;
    items.forEach(i=>{if(!/^tpax-\d+$/.test(i.id))i.noDelete=1;});   // trang PDF ghép thêm không xoá được ở đây
    window.TascoPhotoViewer.open({remove:plain?id=>phRemove(so,id):null,items,id:'tpax-'+bt,theme:'mobile',email:'',total:items.length,docInfo:plain?null:it=>extra?.info?extra.info(it):phDocReview(so,it),onDocAction:extra?.act||((k,api)=>phDocAct(so,k,api)),direction:it=>phDirGet(so,it),onDirection:(it,v)=>{if(!it.pdf)phDirSet(so,it,v);}});
    const ov=document.getElementById('cloudLightbox');if(!ov)return;
    if(!recBySo[so])client.from('tpax_claims').select('data,detail').eq('so_hs',so).maybeSingle().then(x=>{if(!x.error&&x.data){recBySo[so]=x.data;if(ov.isConnected)ov.dispatchEvent(new Event('tp-docrefresh'));}},()=>{});
    // Xem bằng ảnh 720px (đủ đọc giấy tờ). Ảnh còn mờ: xin làm nét ảnh đang xem + ảnh kế bên. Ảnh gốc chỉ tải khi bấm nút "Xem ảnh gốc".
    const pill=document.createElement('button');pill.type='button';pill.className='tp-vp';pill.setAttribute('aria-live','polite');
    pill.innerHTML='<span class="tp-vp-r" aria-hidden="true"></span><span class="tp-vp-t"></span><i class="tp-vp-b" aria-hidden="true"></i>';
    phViewerClean(ov,pill);const pt=pill.querySelector('.tp-vp-t');
    if(!extra?.info&&!plain)phDocWatch(so,ov);
    const cmp=root.TascoTpaxCmp?.attach(ov,{plain,so,client,checkRelay:tpRefreshRelay,wait:phWait,quote:()=>phQuote(so)});
    const cur=()=>items.find(i=>i.id===ov.dataset.photoId)||items.find(i=>i.id==='tpax-'+bt);
    const busyFull=new Set(),wantMed=new Set(),medBusy=new Set();let errMsg='';
    items.forEach(i=>{i.first=i.preview;});
    const pillSet=()=>{const it=cur();if(!it)return;pill.hidden=!!it.pdf;const b=busyFull.has(it.id),m=medBusy.has(it.id);pt.textContent=errMsg||(it.full?(it.cloud?'Ảnh nét từ Cloudinary':'Đang xem ảnh gốc'):(b?'Đang làm nét ảnh gốc…':(m?'Đang làm nét…':'Xem ảnh gốc')));pill.title=pt.textContent;pill.classList.toggle('is-done',!!it.full);pill.classList.toggle('is-busy',(b||m)&&!it.full);pill.disabled=b||!!it.full;pill.style.setProperty('--p',it.full?'100%':'0%');cmp?.busy((b||m)&&!it.full&&!errMsg,!!it.full||(!errMsg&&!b&&!m&&it.preview!==it.first));};
    const showUrl=(it,u)=>{it.url=u;if(ov.isConnected&&ov.dataset.photoId===it.id){const im=ov.querySelector('.viewer-image');if(im)im.src=u;}};
    const apply=(it,u)=>{it.full=1;showUrl(it,u);pillSet();};
    const rowOf=it=>ph.list.find(r=>String(r.bt)===String(it.bt));
    const askMedium=async()=>{
      const k=items.findIndex(i=>i.id===(ov.dataset.photoId||'tpax-'+bt));if(k<0)return;
      const need=[items[k]].filter(Boolean).filter(i=>!i.full&&!wantMed.has(i.id)&&rowOf(i)&&phLow(rowOf(i)));
      if(!need.length)return;need.forEach(i=>{wantMed.add(i.id);medBusy.add(i.id);});pillSet();
      try{
        const r=await client.from('tpax_jobs').insert({kind:'photos_full',so_hs:so,changes:{mode:'medium',items:need.map(i=>({bt:Number(i.bt),so_id_dt:i.so_id_dt||''}))}}).select('id').single();if(r.error)throw r.error;
        let left=need.slice();
        for(let n=0;n<40&&ov.isConnected&&left.length;n++){
          await new Promise(res=>setTimeout(res,1500));
          const th=await phThumbs(so,left.map(i=>Number(i.bt)));
          left=left.filter(i=>{const t=th.get(Number(i.bt));if(!t||t.length<PH_LO)return true;const row=rowOf(i);if(row)row.thumb=t;const u='data:image/jpeg;base64,'+t;i.preview=u;if(!i.full)showUrl(i,u);return false;});
        }
        phPaint();
      }catch(_){need.forEach(i=>wantMed.delete(i.id));}
      finally{need.forEach(i=>medBusy.delete(i.id));pillSet();}
    };
    pill.addEventListener('click',async()=>{
      const it=cur();if(!it||it.full||busyFull.has(it.id))return;busyFull.add(it.id);errMsg='';pillSet();
      try{
        let u='';
        const rr=await client.rpc('tpax_photos_ready',{p_so:so,p_bts:[Number(it.bt)]});
        const hit=(Array.isArray(rr.data)?rr.data:[]).find(x=>Number(typeof x==='object'?x.bt:x)===Number(it.bt));
        if(hit)u=await phSrc(hit.p?{full_path:hit.p}:(await client.from('tpax_photos').select('full').eq('so_hs',so).eq('bt',Number(it.bt)).maybeSingle()).data);
        if(!u){
          const j=await client.from('tpax_jobs').insert({kind:'photos_full',so_hs:so,changes:{bt:Number(it.bt),so_id_dt:it.so_id_dt||''}}).select('id').single();if(j.error)throw j.error;
          const w=await phWait(j.data.id,100,800);if(!w.ok)throw Error(w.msg);
          u=await phSrc((await client.from('tpax_photos').select('full,full_path').eq('so_hs',so).eq('bt',Number(it.bt)).maybeSingle()).data);
        }
        if(!u)throw Error('Chưa nhận được ảnh gốc.');
        apply(it,u);
      }catch(e){errMsg='⚠ '+(e.message||'Không tải được ảnh gốc');setTimeout(()=>{errMsg='';pillSet();},3500);}
      finally{busyFull.delete(it.id);pillSet();}
    });
    let lastId='';
    let medT=0;const place=()=>{const st=ov.querySelector('.viewer-stage');if(!st)return;const o=ov.getBoundingClientRect(),r=st.getBoundingClientRect();pill.style.bottom='auto';pill.style.top=Math.max(8,r.top-o.top+8)+'px';pill.style.right=Math.max(8,o.right-r.right+12)+'px';};
    const iv=setInterval(()=>{if(!ov.isConnected){clearInterval(iv);return;}place();if(ov.dataset.photoId!==lastId){lastId=ov.dataset.photoId;errMsg='';pillSet();const at=lastId;clearTimeout(medT);medT=setTimeout(()=>{if(ov.isConnected&&ov.dataset.photoId===at)autoFull(at);},600);}},400);   /* xem tới ảnh nào làm nét ảnh đó; lướt nhanh qua thì bỏ qua (chỉ làm nét ảnh dừng lại ≥0,6 giây) */
    /* b140: xem giấy tờ luôn ở chất lượng cao — làm nét xong thì tự nạp ảnh gốc cho đúng ảnh đang xem (ảnh lướt qua nhanh thì bỏ qua) */
    const autoFull=async at=>{await askMedium();const it=cur();if(ov.isConnected&&it&&it.id===at&&ov.dataset.photoId===at&&!it.full&&!busyFull.has(it.id))pill.click();};
    pillSet();place();autoFull(ov.dataset.photoId||('tpax-'+bt));
  }

  /* ---------- b132 (b133 đổi tên): tab "Làm PASC" — dựng phương án sửa chữa từ báo giá gara ngay trên app ----------
     (Tính năng Duyệt giá riêng theo đúng Khung duyệt giá của extension sẽ làm sau, khi có mô tả đọc từ mã extension.)
     Từng dòng báo giá gara (không gộp), tên gara báo + hạng mục hệ thống đang ghép, phụ tùng / nhân công / sơn, tiền trình và duyệt,
     khấu hao % (phụ tùng thay mới), nơi sửa, giảm giá, tổng, kho giá tham khảo, Gửi Zalo, Lưu lên TPAX, Hoàn tất "Đồng ý phê duyệt".
     Nguồn dòng báo giá: AI đọc ảnh báo giá ngay trên app (ảnh mục Báo giá của TPAX hoặc ảnh chọn từ máy), hoặc extension lấy
     Khung duyệt giá từ TPAX (lệnh price_get). Khung lưu ở tpax_catalog k='price:'+so_hs (tự lưu khi sửa). Tính toán ở tasco-tpax-review.js. */
  const RV=()=>root.TascoTpaxReview;
  const rvS={};                 // so -> {s, loaded, saved, pushed, busy, msg, mk, after, ref:Map(id->advice|0)}
  const rvGet=so=>rvS[so]||(rvS[so]={s:null,loaded:false,saved:'',pushed:'',busy:'',msg:'',mk:'',after:'',ref:new Map(),t:0});
  const RVI={zalo:svg('<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/>'),ai:svg('<path d="M12 3l1.9 4.6L18.5 9l-4.6 1.4L12 15l-1.9-4.6L5.5 9l4.6-1.4z"/>'),cam:svg('<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.6l1.3-2h5.2l1.3 2h1.6A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3.4"/>'),dl:svg('<path d="M12 4v12m0 0-4-4m4 4 4-4"/><path d="M4 18v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/>'),ok:svg('<path d="m5 12 5 5 9-10"/>'),warn:svg('<path d="M12 8v5m0 3.5h.01"/><circle cx="12" cy="12" r="9"/>'),save:svg('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h8V4M8 20v-6h8v6"/>'),shield:svg('<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>'),eye:svg('<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>'),plan:svg('<path d="M9 4.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V6.5a2 2 0 0 0-2-2h-2"/><rect x="9" y="3" width="6" height="3.6" rx="1.2"/><path d="m9 13.5 2.2 2.2 4-4.2"/>')};
  const LOAI_S={PT:'PT',NC:'NC',SON:'Sơn'};
  /* b233: Làm PASC theo trạng thái hồ sơ. TPAX chỉ nhận phương án khi hồ sơ ở 05 "Đã giám định chi tiết":
     02-04 lập nháp được, chưa đẩy được (draft); 05 làm đủ (open); 06 trở đi, hồ sơ hủy / từ chối: khóa, chỉ xem (lock).
     Không có mã trạng thái thì để mở như cũ, extension vẫn kiểm tra lại trạng thái thật trên TPAX trước khi ghi. */
  function rvStage(so,rec=recBySo[so]){
    const n=Number((/^TPAX\/TTHS\/(\d+)$/.exec(stCode(rec))||[])[1]||0),t=clean(rows.find(x=>x.so_hs===so)?.trang_thai||rec?.data?.trang_thai||rec?.detail?.ho_so?.trang_thai||'');
    if(/hủy|từ chối/i.test(t))return {k:'lock',t,title:'Hồ sơ không còn xử lý',sub:'Hồ sơ đang "'+t+'" nên không làm phương án sửa chữa.'};
    if(!n||n===5)return {k:'open',t};
    if(n<5)return {k:'draft',t};
    if(n===6)return {k:'lock',t,wait:1,go:1,title:'PASC đang chờ duyệt',sub:'Muốn sửa thì hủy trình để hồ sơ về "Đã giám định chi tiết", sửa xong trình lại.'};
    return {k:'lock',t,go:1,title:'Đã qua bước làm PASC',sub:'Hồ sơ đang "'+t+'". Muốn làm lại phương án thì phải xóa phê duyệt trên TPAX trước.'};
  }
  const rvLocked=so=>rvStage(so).k==='lock';
  async function rvLoad(so,force){
    const st=rvGet(so);if(st.loaded&&!force)return;
    try{const r=await client.from('tpax_catalog').select('v').eq('k','price:'+so).maybeSingle();
      if(r.error)throw r.error;st.loadError=false;st.msg='';
      const s=RV().sheet(r.data&&r.data.v);if(s||force||!st.s){st.s=s;st.saved=RV().stamp(s);if(s&&s.tpax)st.pushed=st.saved;st.ref=new Map();}
    }catch(_){st.loadError=true;st.msg='Chưa tải được bản nháp. Thử lại để tránh ghi đè dữ liệu.';st.mk='err';}
    st.loaded=true;if(openSo===so)rvPaint();
    if(!st.loadError&&!st.mapTried&&st.s&&recBySo[so]?.ton_that){st.mapTried=true;rvAiMap(so);}
  }
  /* b376: tự nhờ AI ghép các dòng còn cam. Chỉ hỏi lại khi dòng hoặc danh mục hạng mục thay đổi. */
  async function rvAiMap(so){
    const st=rvGet(so),R=RV(),s=st.s,ask=root.TascoAsk;
    if(!s||st.mapping||!ask?.readVision||!R.mapInput||(root.tascoAiAllowed&&!root.tascoAiAllowed())||rvLocked(so))return 0;
    const input=R.mapInput(s,recBySo[so]?.ton_that);if(!input||s.aimap===input.sig)return 0;
    st.mapping=true;st.msg='AI đang đối chiếu '+input.lines.length+' dòng với hạng mục TPAX…';st.mk='wait';if(openSo===so)rvPaint();
    let n=0;
    try{
      const res=await ask.readVision({textOnly:true,prompt:R.MAP_PROMPT,intro:input.text,maxTokens:2500,timeout:90000});
      if(st.s===s){
        n=R.mapApply(s,input,res.text);
        s.aimap=R.mapInput(s,recBySo[so]?.ton_that)?.sig||'';
        const left=s.lines.filter(l=>!l.hang_muc||l.phu).length;
        st.msg='✓ AI ghép được '+n+' dòng'+(left?', còn '+left+' dòng cần bạn chọn':'')+'. Kiểm tra lại các dòng ghi "AI ghép".';st.mk='ok';
        await rvStore(so);
      }
    }catch(e){st.msg='⚠ AI chưa đối chiếu được: '+(e?.message||e);st.mk='err';}
    st.mapping=false;if(openSo===so)rvPaint();
    return n;
  }
  /* Tự lưu khung lên Supabase sau mỗi lần sửa (để mở lại trên máy khác vẫn còn); lỗi thì báo, giữ bản trong máy */
  function rvDirty(so){
    const st=rvGet(so);clearTimeout(st.t);
    st.t=setTimeout(()=>rvStore(so),900);
  }
  async function rvStore(so,extra){
    const st=rvGet(so);if(st.loadError)return false;if(!st.s)return true;
    const savedStamp=RV().stamp(st.s),v=JSON.parse(JSON.stringify({...st.s,...(extra||{}),at:new Date().toISOString()}));
    try{const r=await client.from('tpax_catalog').upsert({k:'price:'+so,v},{onConflict:'k'});if(r.error)throw r.error;st.saved=savedStamp;if(extra&&extra.tpax)st.s.tpax=extra.tpax;return true;}
    catch(e){if(openSo===so){st.msg='⚠ Chưa lưu được PASC: '+(e.message||e);st.mk='err';rvPaint();}return false;}
  }
  /* Ảnh mục "Báo giá" của hồ sơ trên TPAX (ảnh Cloudinary b130, không có thì ảnh gốc qua máy trung gian) -> dataURL ≤ 2000px cho AI */
  const rvBgPhotos=()=>ph.so===openSo?ph.list.filter(x=>(x.loai==='TL'||x.loai==='CPL')&&reqOf(x)?.k==='bg'):[];
  async function rvDataUrl(src){
    let blob;
    if(src instanceof Blob)blob=src;else{const r=await fetch(src);if(!r.ok)throw Error('Không tải được ảnh báo giá ('+r.status+').');blob=await r.blob();}
    const bm=await createImageBitmap(blob),sc=Math.min(1,2000/Math.max(bm.width,bm.height)),c=document.createElement('canvas');
    c.width=Math.round(bm.width*sc);c.height=Math.round(bm.height*sc);c.getContext('2d').drawImage(bm,0,0,c.width,c.height);
    return c.toDataURL('image/jpeg',0.85);
  }
  /* b389: PDF báo giá đang có trên app của hồ sơ: PDF vừa đẩy lên TPAX trong phiên (pdfUp) và PDF còn trong hàng đợi
     (đang gửi hoặc lỗi, vẫn giữ nguyên tệp trong máy). Danh sách ảnh của TPAX không có PDF nên không lấy được từ đó. */
  function rvBgPdfs(so){
    const out=[],seen=new Set(),add=(name,buf)=>{if(!(buf instanceof ArrayBuffer)||!buf.byteLength)return;const key=name+'|'+buf.byteLength;if(seen.has(key))return;seen.add(key);out.push({name,buf});};
    (pdfUp.get(so+'|bg')||[]).forEach(x=>add(x.name,x.buf));
    (pqQ?.list(so)||[]).filter(e=>e.pdf&&reqOf({nhom_anh:e.label})?.k==='bg'&&Array.isArray(e.bufs)).forEach(e=>e.bufs.forEach((b,i)=>add(e.files?.[i]?.name||'Báo giá.pdf',b)));
    return out;
  }
  /* Trang PDF -> ảnh cho AI (dùng trình dựng PDF sẵn có của app). Trả {imgs, total, read, bad:[tên]} */
  const RV_MAX=10;
  async function rvPdfPages(pdfs,room){
    const F=root.TascoForms,imgs=[],bad=[];let total=0,read=0;
    if(!pdfs.length||room<=0)return {imgs,total,read,bad};
    if(!F?.pdfImages)throw Error('Bản app này chưa đọc được PDF. Hãy tải lại app rồi thử lại.');
    for(const p of pdfs){
      if(room-imgs.length<=0){bad.push(p.name+' (đã đủ '+RV_MAX+' trang)');continue;}
      try{const r=await F.pdfImages(p.buf,room-imgs.length);total+=r.total||r.pages.length;read+=r.pages.length;for(const u of r.pages)imgs.push(await rvDataUrl(u));}
      catch(e){bad.push(p.name+(/password/i.test(String(e?.name||e?.message||''))?' (có mật khẩu)':' (không mở được)'));}
    }
    return {imgs,total,read,bad};
  }
  /* b390: PDF đang nằm trong mục Báo giá trên TPAX, lấy qua kênh mã hoá contract_pdf loại 'bg' (extension 1.35.166+), cùng
     bộ nhớ đệm 5 phút với PDF hệ thống. Trả {docs:[{name,buf}], total} hoặc ném lỗi có câu dễ hiểu. */
  async function rvTpaxPdfs(so,onStatus){
    const G=root.TascoTpaxGcn;if(!G?.TYPES?.bg)throw Error('Bản app này chưa lấy được PDF báo giá trên TPAX. Hãy tải lại app.');
    const active=()=>openSo===so,owner=await gcnSession(so,active);
    if(!active())return {docs:[],total:0,closed:true};if(!owner)throw Error('Phiên đăng nhập đã hết, hãy đăng nhập lại.');
    const r=await gcnCache.load(client,owner,so,'bg',{onStatus});
    if(r.closed)return {docs:[],total:0,closed:true};
    if(!r.docs)throw Error(r.message||'Máy trung gian chưa trả PDF báo giá.');
    return {docs:r.docs.map(d=>({name:String(d.name||'Báo giá.pdf'),buf:d.buffer})),total:r.total||r.docs.total||r.docs.length};
  }
  /* Bỏ PDF trùng theo nội dung (cùng tệp có thể vừa ở hàng đợi, vừa trên TPAX với tên khác) */
  async function rvPdfUniq(list){
    const out=[],seen=new Set();
    for(const p of list){
      if(!(p.buf instanceof ArrayBuffer)){out.push(p);continue;}
      let key;try{key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',p.buf)),b=>b.toString(16).padStart(2,'0')).join('');}catch(_){key=p.buf.byteLength+'|'+p.name;}
      if(seen.has(key))continue;seen.add(key);out.push(p);
    }
    return out;
  }
  const rvIsPdf=f=>f?.type==='application/pdf'||(!f?.type||f.type==='application/octet-stream')&&/\.pdf$/i.test(f?.name||'');
  async function rvAi(files){
    const so=openSo,st=rvGet(so),rec=recBySo[so],R=RV();if(!rec||st.busy)return;
    if(!window.TascoAsk?.readVision||(root.tascoAiAllowed&&!root.tascoAiAllowed()))return tpToast('AI đọc báo giá chỉ dành cho quản trị viên đã đăng nhập AI nghiệp vụ.');
    const photos=files?files.filter(f=>!rvIsPdf(f)):rvBgPhotos();
    const pdfs=files?await Promise.all(files.filter(rvIsPdf).map(async f=>({name:String(f.name||'Báo giá.pdf'),buf:await f.arrayBuffer().catch(()=>null)}))):rvBgPdfs(so);
    if(files&&!photos.length&&!pdfs.length)return tpToast('Chỉ đọc được ảnh hoặc tệp PDF báo giá.');
    /* Lấy PDF trên TPAX khi TPAX ghi mục Báo giá đã bổ sung, hoặc khi app chưa có nguồn nào khác (gara có thể vừa tải lên) */
    const askTpax=!files&&(docFiled(so,'bg')||!photos.length&&!pdfs.length);
    if(st.s&&st.s.lines.length&&!await askDel({title:'Đọc lại báo giá?',text:'PASC hiện có '+st.s.lines.length+' dòng sẽ được thay bằng kết quả AI đọc mới.',ok:'Đọc lại'}))return;
    st.busy='ai';st.msg='AI đang đọc báo giá…';st.mk='wait';rvPaint();
    try{
      const imgs=[];let tpNote='';
      if(askTpax){
        const say=s=>{if(openSo!==so)return;st.msg=s==='running'?'Máy trung gian đang lấy PDF báo giá trên TPAX…':s==='done'?'Đang mở PDF báo giá từ TPAX…':'Đang chờ máy trung gian lấy PDF báo giá trên TPAX…';rvPaint();};
        say('pending');
        try{
          const t=await rvTpaxPdfs(so,say);if(t.closed){st.busy='';st.msg='';return;}
          pdfs.push(...t.docs);
          if(t.total>t.docs.length)tpNote=' Mục Báo giá trên TPAX có '+t.total+' PDF, mới lấy '+t.docs.length+' (giới hạn 6 tệp, 6 MB).';
        }catch(e){
          const m=String(e?.message||e).replace(/[.\s]*$/,'');
          if(!photos.length&&!pdfs.length)throw Error((docFiled(so,'bg')?'Mục Báo giá trên TPAX đã có tệp nhưng chưa lấy được PDF về: ':'Hồ sơ chưa có ảnh hay PDF báo giá trên app, và chưa lấy được PDF trên TPAX: ')+m+'. Bạn có thể bấm "Ảnh từ máy" để chọn ảnh hoặc PDF báo giá trong máy.');
          tpNote=' Chưa lấy được PDF báo giá trên TPAX ('+m+'), AI đọc từ nguồn đang có trên app.';
        }
      }
      if(!photos.length&&!pdfs.length)throw Error('Mục Báo giá trên TPAX chưa có ảnh hay PDF nào. Bấm "Ảnh từ máy" để chọn ảnh hoặc PDF báo giá trong máy.');
      const uniq=await rvPdfUniq(pdfs);pdfs.length=0;pdfs.push(...uniq);
      /* PDF đi trước: báo giá PDF thường là bản đầy đủ của gara; ảnh chụp thêm xếp sau, tổng tối đa RV_MAX trang */
      if(pdfs.length){st.msg='Đang chuyển '+pdfs.length+' tệp PDF báo giá thành trang ảnh…';rvPaint();}
      const pg=await rvPdfPages(pdfs.filter(p=>p.buf),RV_MAX);imgs.push(...pg.imgs);
      pdfs.filter(p=>!p.buf).forEach(p=>pg.bad.push(p.name+' (không đọc được tệp)'));
      if(files){for(const f of photos.slice(0,RV_MAX-imgs.length))imgs.push(await rvDataUrl(f));}
      else for(const x of photos.slice(0,RV_MAX-imgs.length)){const co=cloudOf(x);imgs.push(await rvDataUrl(co?co.view:await phFullFor(so,x)));}
      if(!imgs.length)throw Error('Không mở được tệp báo giá: '+pg.bad.join(', ')+'.');
      const cut=pg.total>pg.read?' PDF có '+pg.total+' trang, AI đọc '+pg.read+' trang đầu.':'',skip=pg.bad.length?' Bỏ qua '+pg.bad.join(', ')+'.':'';
      st.msg='AI đang đọc '+imgs.length+(pg.read?' trang báo giá…':' ảnh báo giá…');rvPaint();
      const res=await window.TascoAsk.readVision({prompt:R.PROMPT,intro:'Đọc '+imgs.length+' '+(pg.read?'trang':'ảnh')+' báo giá sửa chữa dưới đây (cùng một báo giá, theo thứ tự trang).',images:imgs,label:'Trang ',maxTokens:Math.min(6000,900+imgs.length*900),timeout:180000});
      const read=R.parseAi(res.text);
      st.s=R.build(read,rec,{ai:true,src:'AI',canon:root.TascoTpaxItems?.canon});st.s.gg=0;st.ref=new Map();st.pushed='';
      const saved=await rvStore(so);
      st.busy='';if(saved){st.msg='✓ AI đọc được '+st.s.lines.length+' dòng báo giá ('+(res.engine||'AI')+'). Hãy đối chiếu ảnh rồi chỉnh giá đề xuất.'+cut+skip+tpNote;st.mk='ok';rvAiMap(so);}
    }catch(e){st.busy='';st.msg='⚠ '+(e?.message||e);st.mk='err';}
    if(openSo===so){rvPaint();rvRefAll(so);}
  }
  /* b377: xoá báo giá đã đọc (chỉ bản nháp trên app) để đọc lại từ đầu; giữ mức giảm giá */
  async function rvClear(so){
    const st=rvGet(so),s=st.s,n=s?.lines?.length||0;if(!n||st.busy||rvLocked(so))return;
    if(!await askDel({title:'Xoá báo giá đã đọc?',text:'Xoá cả '+n+' dòng và giá đã chỉnh trong bản nháp trên app. Ảnh báo giá và dữ liệu trên TPAX không bị xoá.',ok:'Xoá '+n+' dòng'}))return;
    if(st.s!==s||st.busy)return;
    clearTimeout(st.t);st.s={...s,lines:[],aimap:'',tpax:''};st.ref=new Map();st.pushed='';st.msg='';
    if(await rvStore(so))tpToast('Đã xoá báo giá. Bạn có thể đọc lại.');
    else st.s=s;   // chưa lưu được thì giữ nguyên bản cũ
    if(openSo===so)rvPaint();
  }
  async function rvTpax(){
    tpToast('Đọc bảng báo giá gốc TPAX đang chờ xác minh. Có thể đọc ảnh hoặc sửa bản nháp.');
  }
  /* Kho giá tham khảo cho dòng phụ tùng: cùng hãng + dòng xe, tên khớp hạng mục đang ghép (hoặc tên gara báo) */
  async function rvRef(so,l){
    const st=rvGet(so),rec=recBySo[so],R=RV();if(!rec||l.loai!=='PT'||st.ref.has(l.id))return;
    const i=R.info(rec);if(!i.hang||!i.hieu){st.ref.set(l.id,0);return;}
    st.ref.set(l.id,'…');
    const names=[...new Set([l.phu?'':l.ten_hm,l.ten_bg].filter(Boolean))];
    let adv=null;
    try{
      for(const n of names){
        const r=await client.from('lich_su_bao_gia').select('ten_phu_tung,chinh_hang,gia_duyet,ngay_bao_gia').eq('_kgpt_ai_brand_key',i.hang.toUpperCase().replace(/\s+/g,' ')).eq('_kgpt_ai_model_key',i.hieu.toUpperCase().replace(/\s+/g,' ')).ilike('ten_phu_tung',n.replace(/[%_]/g,'')).order('ngay_bao_gia',{ascending:false}).limit(60);
        if(!r.error&&r.data&&r.data.length){adv=R.refAdvice(r.data,l.ch);if(adv)break;}
      }
    }catch(_){}
    st.ref.set(l.id,adv||0);
    if(openSo===so){const el=[...(dEl()?.querySelectorAll('[data-rv-ref]')||[])].find(x=>x.dataset.rvRef===l.id);if(el)el.outerHTML=rvRefHtml(l,adv||0);}
  }
  function rvRefAll(so){const st=rvGet(so);(st.s?.lines||[]).filter(l=>l.loai==='PT').slice(0,40).forEach(l=>rvRef(so,l));}
  /* b161: dấu giá kho gọn trên thẻ dòng (không có nút để thẻ bấm được cả khối); nút "Dùng giá kho" nằm trong bảng sửa dòng */
  function rvRefHtml(l,a){
    const R=RV(),id=esc(l.id);
    if(a==='…')return '<small class="tp-pasc-kho is-wait" data-rv-ref="'+id+'">Đang tra kho giá…</small>';
    if(!a)return '<small class="tp-pasc-kho" data-rv-ref="'+id+'" hidden></small>';
    const v=l.duyet??l.tien,hi=v!=null&&a.price&&v>a.price*1.05;
    return '<small class="tp-pasc-kho'+(hi?' is-high':'')+'" data-rv-ref="'+id+'">Kho '+R.fmt(a.price)+(hi?' · cao hơn '+R.fmt(v-a.price):'')+'</small>';
  }
  /* b161: thẻ đầu tab — ba số chính, trạng thái bản nháp, số dòng cần xử lý */
  function rvSummaryHtml(rec,st,i,t,R){
    const lines=st.s?.lines||[],n=lines.length,need=lines.filter(l=>!l.hang_muc||l.phu).length;
    const metric=(label,v,cl='')=>'<div class="'+cl+'"><dt>'+label+'</dt>'+(v==null?'<dd class="is-na">Chưa tính</dd>':'<dd>'+R.fmt(v)+'</dd>')+'</div>';
    const saved=n&&st.saved===R.stamp(st.s),lk=rvLocked(openSo);
    return '<section class="tp-rv-summary tp-pasc-hero"><div class="tp-rv-summary-head"><span class="tp-rv-summary-icon">'+RVI.shield+'</span><div class="tp-rv-summary-title"><b>Phương án sửa chữa</b><small>'+esc([i.gara||rec.gara,i.hang,i.hieu,i.nam].filter(Boolean).join(' · '))+'</small></div><em class="tp-rv-summary-tag'+(n&&!lk?' is-draft':'')+'">'+(lk?'Chỉ xem':!st.loaded?'Đang tải':n?'Bản nháp':'Chưa có báo giá')+'</em></div>'+
      (n?'<dl class="tp-rv-summary-values">'+metric('Gara báo',t.gara)+metric('Đề xuất',t.proposal)+metric('Sau giảm',t.net,'is-main')+'</dl><p class="tp-rv-summary-src tp-pasc-state"><span>'+n+' dòng</span>'+(need?'<span class="is-warn">'+need+' cần ghép hạng mục</span>':'')+(lk?'':'<span class="'+(saved?'is-ok':'is-wait')+'">'+(saved?'Đã lưu nháp':'Chưa lưu thay đổi')+'</span>')+'</p>':'')+'</section>';
  }
  /* b190: khối Giảm giá — hàng Chung nổi bật; từng loại tiền một hàng: số dòng, "theo chung" hay mức riêng, tiền giảm của loại, ô % riêng */
  function rvGgInfo(s){
    const R=RV(),draft=R.pascDraftTotals(s),p=draft.by,by=s.ggBy||{},pct=v=>String(v).replace('.',',')+'%';
    const rows=[['PT','Phụ tùng'],['NC','Nhân công'],['SON','Sơn']].map(([k,label])=>{const own=by[k]!=null;return {k,label,own,n:p[k].n,cut:p[k].cut,sub:p[k].n?(own?'Riêng '+pct(by[k]):'Chung '+pct(s.gg||0))+'\n'+p[k].n+' dòng'+(p[k].own?', '+p[k].own+' riêng':''):'Chưa có dòng'};});
    return {rows,cut:draft.discount,fmt:R.fmt};
  }
  function rvGgHtml(s,dis){
    const g=rvGgInfo(s),by=s.ggBy||{},num=v=>esc(String(v).replace('.',','));
    const row=r=>'<div class="tp-pasc-ggr'+(r.own?' is-own':'')+(r.n?'':' is-none')+'"><b>'+r.label+'</b><label class="tp-pasc-ggr-in"><input data-rv-ggk="'+r.k+'" inputmode="decimal" enterkeyhint="done" value="'+(by[r.k]!=null?num(by[r.k]):'')+'" placeholder="–" aria-label="Giảm giá '+r.label+' (%), để trống theo chung"'+dis+'><i>%</i></label><span class="tp-pasc-ggr-amt" data-gg-amt="'+r.k+'">'+(r.cut==null?'Chưa tính':r.cut?'− '+g.fmt(r.cut):'0')+'</span><small data-gg-sub="'+r.k+'">'+esc(r.sub)+'</small></div>';
    /* b198: thẻ tổng gọn: ba loại tiền nằm ngang, "Chung" cùng hàng với tổng giảm */
    return '<section class="tp-pasc-gg"><div class="tp-pasc-gg-top"><div><span class="tp-pasc-gg-k">Giảm giá</span><b data-gg-tot>'+(g.cut==null?'Chưa tính':g.cut?'− '+g.fmt(g.cut)+' đ':'Chưa giảm')+'</b></div><label class="tp-pasc-gg-all"><span>Chung</span><span class="tp-pasc-ggr-in is-all"><input data-rv-gg inputmode="decimal" enterkeyhint="done" value="'+num(s.gg||0)+'" aria-label="Giảm giá chung (%)"'+dis+'><i>%</i></span></label></div>'+
      '<div class="tp-pasc-ggrows">'+g.rows.map(row).join('')+'</div><p class="tp-pasc-gg-note">Để trống thì theo mức chung · % riêng của dòng được ưu tiên</p></section>';
  }
  const rvNote=(kind,ic,title,sub)=>'<div class="tp-dg-note is-'+kind+'"><span class="tp-dg-note-icon">'+(ic||'')+'</span><div class="tp-dg-note-copy">'+(sub==null?esc(title):'<b>'+esc(title)+'</b><small>'+esc(sub)+'</small>')+'</div></div>';
  const RV_TYPE={PT:['Phụ tùng','pt'],NC:['Nhân công','nc'],SON:['Sơn','son']};
  /* Một dòng báo giá = một thẻ bấm được (như danh sách Duyệt giá): tên gara báo, loại tiền, hạng mục TPAX đang ghép, giá kho; bên phải là tiền đề xuất */
  function rvLineHtml(s,l,ix,st,R,phuItem,ro){
    const no=!l.hang_muc||!!l.phu,ty=RV_TYPE[l.loai]||RV_TYPE.PT,rate=R.pascRate(s,l),bad=l.duyet!=null&&l.tien!=null&&l.duyet>l.tien;
    const meta='<span class="tp-dg-meta"><span class="tp-dg-tag tp-pasc-ty is-'+ty[1]+'">'+ty[0]+'</span>'+(!l.hang_muc?'<span class="tp-dg-tag tp-pasc-nomap">Chưa ghép hạng mục</span>':phuItem?'<span class="tp-dg-tag tp-pasc-hmptag">Hạng mục phụ</span><span class="tp-dg-severity">'+esc(l.ten_hm)+'</span>':l.phu?'<span class="tp-dg-tag tp-pasc-nomap">Kiểm tra hạng mục</span><span class="tp-dg-severity">gần giống '+esc(l.ten_hm)+'</span>':'<span class="tp-dg-severity">'+(l.aiHm&&l.aiHm===l.hang_muc?'AI ghép · ':'')+esc(l.ten_hm)+'</span>')+(Number(l.sl)>1?'<span class="tp-dg-severity">SL '+esc(l.sl)+'</span>':'')+'</span>';
    const ref=l.loai==='PT'?rvRefHtml(l,st.ref.get(l.id)):'';
    const right=l.duyet==null?'<b class="tp-pasc-empty">Chưa có</b><small>Gara '+R.fmt(l.tien)+'</small>':'<b>'+R.fmt(l.duyet)+'</b>'+(l.tien!=null&&l.tien!==l.duyet?'<small class="tp-dg-dx">'+R.fmt(l.tien)+'</small>':'')+(rate||l.rate!=null?'<small>giảm '+esc(rate)+'%'+(l.rate!=null?' riêng':'')+'</small>':'');
    return '<li class="tp-dg-c tp-pasc-c'+(no||bad?' is-warn':'')+'"><button type="button" data-rv-edit="'+esc(l.id)+'" aria-label="'+(ro?'Dòng ':'Sửa dòng ')+esc(l.ten_bg||ix+1)+'"'+(ro?' disabled':'')+'><i class="tp-dg-ci">'+(ix+1)+'</i><span class="tp-dg-cm"><b>'+esc(String(l.ten_bg||'—').replace(/_+/g,' '))+'</b>'+meta+ref+(bad?'<small class="tp-dg-cw">'+(RVI.warn||'')+'Đề xuất cao hơn giá gara</small>':'')+(l.ghi_chu?'<small>'+esc(l.ghi_chu)+'</small>':'')+'</span><span class="tp-dg-cv">'+right+'</span></button></li>';
  }
  function rvHtml(rec){
    const R=RV();if(!R||!rec)return '<div class="dr-skel"><i></i><i></i></div>';
    const st=rvGet(openSo),s=st.s,i=R.info(rec),p=R.pascPlan(s,rec),d=R.pascDraftTotals(s),t={...d,missing:p.total.missing,net:p.complete?d.net:null},bg=rvBgPhotos().length,bgPdf=typeof rvBgPdfs==='function'?rvBgPdfs(openSo).length:0,dis=st.busy?' disabled':'';
    const hero=rvSummaryHtml(rec,st,i,t,R);
    const mk=['ok','err','wait'].includes(st.mk)?st.mk:'info';
    const msg=st.msg?rvNote(mk,mk==='ok'?RVI.ok:mk==='wait'?RVI.ai:RVI.warn,st.msg.replace(/^[✓⚠]\s*/u,'')):'';
    if(!st.loaded)return hero+'<div class="dr-skel"><i></i><i></i></div>';
    if(st.loadError)return hero+(msg?'<section class="tp-dg-notices">'+msg+'</section>':'')+'<button class="dt-btn tp-pasc-add" data-rv-retry>Tải lại bản nháp</button>';
    const n=s?.lines?.length||0,sg=rvStage(openSo);
    if(sg.k==='lock'){
      const T=root.TascoTpaxTrinh,sub=[i.hang,i.hieu,i.nam,n?n+' dòng':''].filter(Boolean).join(' · ');
      const card=T?T.pascCard({step:T.stepOf(stCode(recBySo[openSo])),stage:sg,sub,n,gara:t.gara,proposal:t.proposal,net:t.net},{esc,icons:{shield:RVI.shield,lock:DGI.lock,ok:DGI.ok}}):hero+rvNote('info',DGI.lock,sg.title,sg.sub);
      if(!n)return card;
      const tt=Array.isArray(rec.ton_that)?rec.ton_that:[];
      return card+'<section class="rb-sec rm-dv-sec tp-rv-sec tp-dg-list tp-pasc-list"><div class="tp-dg-listhead"><h4><span>Bản nháp trên app</span><em class="tp-ck-n">'+n+'</em></h4></div><ol class="tp-dg-ls">'+s.lines.map((l,ix)=>rvLineHtml(s,l,ix,st,R,R.isPhuLine?R.isPhuLine(l,tt):false,true)).join('')+'</ol><p class="tp-hint">Bản nháp lúc lập phương án, giá đã duyệt xem ở tab Duyệt giá.</p></section>';
    }
    const early=sg.k==='draft'?rvNote('info',DGI.lock,'Mới lập nháp được','Hồ sơ đang "'+sg.t+'". Kết thúc giám định xong mới đẩy và trình PASC lên TPAX.'):'';
    const file='<input type="file" accept="image/*,application/pdf,.pdf" multiple data-rv-file data-pdf hidden>';
    const tpBg=!bgPdf&&typeof docFiled==='function'&&docFiled(openSo,'bg');   // b390: PDF còn nằm trên TPAX, AI lấy về khi bấm đọc
    const srcN=[bg?bg+' ảnh':'',bgPdf?bgPdf+' PDF':'',tpBg?'PDF trên TPAX':''].filter(Boolean).join(', ');
    const aiLabel=st.busy==='ai'?'AI đang đọc…':(n?'Đọc lại bằng AI':'Đọc báo giá bằng AI')+(srcN?' ('+srcN+')':'');
    if(!n)return hero+(msg||early?'<section class="tp-dg-notices">'+early+msg+'</section>':'')+
      '<section class="tp-pasc-empty-card"><span class="tp-pasc-empty-ic">'+(RVI.cam||'')+'</span><b>Chưa có dòng báo giá</b><p>'+(srcN?'Hồ sơ có báo giá ('+srcN+'). AI đọc thành từng dòng để bạn chỉnh giá đề xuất.':'Chọn ảnh hoặc PDF báo giá của gara để AI đọc, hoặc nhập từng dòng.')+'</p>'+
      '<button type="button" class="dt-btn is-main" data-rv-ai'+dis+'>'+(RVI.ai||'')+aiLabel+'</button><div class="tp-pasc-empty-2"><button type="button" class="dt-btn" data-rv-pick'+dis+'>'+(RVI.cam||'')+'Ảnh từ máy</button><button type="button" class="dt-btn" data-rv-add'+dis+'>+ Nhập tay</button></div>'+file+'</section>';
    const issues=p.issues,notes=p.notes,ul=a=>'<ul class="tp-dg-conf-items">'+a.slice(0,4).map(x=>'<li>'+esc(x)+'</li>').join('')+(a.length>4?'<li class="is-more">+'+(a.length-4)+' điểm khác</li>':'')+'</ul>';
    const notice=msg||early||issues.length||notes.length?'<section class="tp-dg-notices">'+early+msg+(issues.length?'<div class="tp-dg-conflict">'+rvNote('wait',RVI.warn,issues.length+' điểm cần sửa trước khi ghi','Bấm vào dòng có viền cam để sửa')+ul(issues)+'</div>':'')+(notes.length?'<div class="tp-dg-conflict tp-pasc-notes">'+rvNote('info',RVI.ok,notes.length+' điểm cần xác nhận','Đối chiếu khi xem trước TPAX')+ul(notes)+'</div>':'')+'</section>':'';
    const empty=s.lines.filter(l=>l.duyet==null&&l.tien!=null).length;
    const src='<section class="tp-dg-kho tp-pasc-tools"><div class="tp-dg-kho-head"><span>Báo giá gara</span><span class="tp-pasc-src-btns"><button type="button" class="tp-dg-rl" data-rv-ai'+dis+'>'+(RVI.ai||'')+(st.busy==='ai'?'Đang đọc…':'Đọc lại'+(bg+bgPdf?' ('+(bg+bgPdf)+')':''))+'</button><button type="button" class="tp-dg-rl" data-rv-pick'+dis+'>'+(RVI.cam||'')+'Ảnh từ máy</button></span></div>'+
      (empty?'<button type="button" class="tp-pasc-fill" data-rv-fill'+dis+'>Lấy giá gara làm đề xuất cho '+empty+' dòng chưa có</button>':'')+file+'</section>';
    /* b192: khối Giảm giá nằm ngay trong thẻ tổng cuối danh sách: Tổng gara báo, Tổng đề xuất, Giảm giá (Chung + từng loại), Sau giảm */
    const tot='<div class="tp-pasc-sum"><dl class="tp-rv-tot tp-dg-tot tp-pasc-tot" data-pt="a"><div><dt>Tổng gara báo</dt><dd>'+R.fmt(t.gara)+'</dd></div><div class="is-mid"><dt>Tổng đề xuất'+(t.proposal!==t.gara?'<small>chênh '+(t.proposal-t.gara>0?'+':'')+R.fmt(t.proposal-t.gara)+' so với gara</small>':'')+'</dt><dd>'+R.fmt(t.proposal)+'</dd></div></dl>'+
      rvGgHtml(s,dis)+
      '<dl class="tp-rv-tot tp-dg-tot tp-pasc-tot is-net" data-pt="b"><div class="is-sum"><dt>Sau giảm (tạm tính)'+(t.net==null?'<small>Còn '+t.missing+' dòng cần xử lý</small>':'')+'</dt><dd'+(t.net==null?' class="is-na"':'')+'>'+(t.net==null?'Chưa tính':R.fmt(t.net)+' đ')+'</dd></div></dl></div>';
    /* b189: một danh sách chung như bạn yêu cầu; hạng mục phụ TPAX (loại PHU) chỉ có thẻ nhỏ "Hạng mục phụ".
       Mục phụ đã có trên TPAX mà chưa có dòng giá nằm cuối danh sách; chọn mục phụ trong danh mục từ bảng sửa dòng. */
    const tt=Array.isArray(rec.ton_that)?rec.ton_that:[],isP=l=>R.isPhuLine?R.isPhuLine(l,tt):false;
    const phuTodo=tt.filter(h=>R.isPhuItem&&R.isPhuItem(h)&&h.hang_muc&&!s.lines.some(l=>l.hang_muc===h.hang_muc&&String(l.so_id_doi_tuong??'')===String(h.so_id_doi_tuong??'')));
    const todoHtml=h=>'<li class="tp-dg-c tp-pasc-c is-todo"><button type="button" data-rv-addphu="'+esc(h.hang_muc+'|'+String(h.so_id_doi_tuong??'')+'|'+(h.lh_nv||''))+'"'+dis+'><i class="tp-dg-ci">+</i><span class="tp-dg-cm"><b>'+esc(String(h.ten||'').trim())+'</b><span class="tp-dg-meta"><span class="tp-dg-tag tp-pasc-hmptag">Hạng mục phụ</span><span class="tp-dg-severity">Có trên TPAX, chưa có dòng báo giá</span></span></span><span class="tp-dg-cv"><small class="tp-pasc-addprice">Thêm giá</small></span></button></li>';
    const list='<section class="rb-sec rm-dv-sec tp-rv-sec tp-dg-list tp-pasc-list"><div class="tp-dg-listhead"><h4><span>Dòng báo giá</span><em class="tp-ck-n">'+n+'</em></h4><button type="button" class="tp-pasc-clear" data-rv-clear'+dis+'><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>Xoá báo giá</button></div><ol class="tp-dg-ls">'+s.lines.map((l,ix)=>rvLineHtml(s,l,ix,st,R,isP(l))).join('')+phuTodo.map(todoHtml).join('')+'</ol>'+
      '<button type="button" class="tp-pasc-add" data-rv-add'+dis+'>+ Thêm dòng báo giá</button>'+tot+'</section>';
    /* b243: cùng thành phần thanh nút với tab Duyệt giá: hàng công cụ ba nút đều nhau, nút chính trải hết chiều ngang */
    const act='<div class="tp-pasc-act tp-dg-dock" aria-label="Thao tác phương án"><div class="tp-dg-dock-tools"><button type="button" class="dt-btn" data-rv-push'+dis+'>'+RVI.save+'Lưu nháp</button><button type="button" class="dt-btn" data-rv-plan'+(early?' disabled':'')+' aria-label="Phương án và trình duyệt">'+RVI.plan+'Trình duyệt</button></div><button type="button" class="dt-btn is-main tp-dg-dock-done" data-rv-done'+(early?' disabled':dis)+'>'+RVI.eye+'<span class="tp-dg-done-t"><b>Xem trước TPAX</b><small>'+(s?.lines?.length||0)+' dòng báo giá</small></span></button><button type="button" class="dt-btn tp-dg-more" data-dg-more aria-expanded="false" aria-label="Thao tác khác"><u></u><u></u><u></u><u></u></button><i class="tp-dg-scrim" data-dg-scrim aria-hidden="true"></i></div>';
    return hero+notice+src+list+act;
  }
  function rvPaint(){
    if(ttEditing()){ttDeferredReview=true;return;}
    const box=dEl()?.querySelector('[data-dv]');if(!box)return;
    const a=document.activeElement;if(a&&box.contains(a)&&a.matches('input'))return;   // đang gõ số thì không vẽ lại
    const rec=recBySo[openSo]||null,body=dEl().querySelector('.rb-body'),sc=body?.scrollTop;
    box.innerHTML=rvHtml(rec);
    /* b196: Lưu nháp / Xem trước TPAX nằm ở thanh đáy cố định như tab Duyệt giá, không nổi đè lên danh sách */
    {const dock=dEl().querySelector('[data-rv-dock]'),act=box.querySelector('.tp-pasc-act');if(dock){dock.replaceChildren(...(act?[act]:[]));dock.hidden=dvTab!=='pasc'||!act;}}
    const st=rvGet(openSo),c=dEl().querySelector('[data-cnt="pasc"]');
    if(c&&rvLocked(openSo)){c.textContent='';c.hidden=true;}else if(c&&st.s){const n=RV().pascPlan(st.s,rec).issues.length;c.textContent=n;c.hidden=!n;}
    if(sc!=null&&dvTab==='pasc'&&body)body.scrollTop=sc;
    if(rec&&!st.loaded)rvLoad(openSo);
  }
  const rvLine=(so,id)=>rvGet(so).s?.lines.find(l=>l.id===id);
  function rvChanged(so){const st=rvGet(so);st.msg='';rvDirty(so);rvPaint();}
  /* b161: giá kho trong bảng sửa dòng (chỉ dòng phụ tùng) — nút Dùng điền vào Đề xuất */
  function rvSheetKho(l){
    if(l.loai!=='PT')return '';const a=rvGet(openSo).ref.get(l.id),R=RV();
    if(a==='…')return '<p class="tp-rv-ref"><span>Đang tra kho giá…</span></p>';
    if(!a)return '';
    return '<p class="tp-rv-ref"><span>Kho giá <b>'+R.fmt(a.price)+'</b> · '+a.n+'/'+a.total+' báo giá'+(a.min!==a.max?' · '+R.fmt(a.min)+'–'+R.fmt(a.max):'')+'</span><button type="button" data-e-kho="'+a.price+'">Dùng</button></p>';
  }
  /* b188: danh mục hạng mục phụ TPAX (loại PHU) từ tpax_catalog k=hang_muc_ton_that, tải một lần */
  let rvPhuCatP=null;
  function rvPhuCat(){
    if(!rvPhuCatP)rvPhuCatP=client.from('tpax_catalog').select('v').eq('k','hang_muc_ton_that').maybeSingle().then(r=>{if(r.error)throw r.error;const l=RV().phuCatalog(r.data?.v);if(!l.length)throw Error('Chưa có danh mục hạng mục phụ TPAX. Hãy đồng bộ danh mục từ máy trung gian.');return l;}).catch(e=>{rvPhuCatP=null;throw e;});
    return rvPhuCatP;
  }
  /* Thông tin ghép cho một hạng mục phụ: có sẵn trong tổn thất TPAX, hoặc mục danh mục gắn vào đối tượng chính của hồ sơ */
  function rvPhuPreset(rec,x){
    const R=RV(),tt=Array.isArray(rec?.ton_that)?rec.ton_that:[];
    if(x.h)return {hang_muc:x.h.hang_muc,ten_hm:clean(x.h.ten),so_id_doi_tuong:String(x.h.so_id_doi_tuong??''),lh_nv:x.h.lh_nv||'',muc_do_ten:'Chưa xác định',phu:false,hmp:false};
    const o=R.mainObject(tt);if(!o)return null;
    return {hang_muc:x.ma,ten_hm:x.ten,so_id_doi_tuong:o.so_id_doi_tuong,lh_nv:o.lh_nv,muc_do_ten:'Chưa xác định',phu:false,hmp:true};
  }
  /* Bảng chọn hạng mục phụ: mục phụ đã có trên TPAX trước, rồi danh mục; onPick(x) nhận {h} hoặc {ma,ten} */
  async function rvPhuPick(onPick){
    const so=openSo,rec=recBySo[so],R=RV();if(!rec||document.querySelector('.tp-pasc-phupick'))return;
    const tt=(Array.isArray(rec.ton_that)?rec.ton_that:[]).filter(h=>R.isPhuItem(h)&&h.hang_muc);
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-pasc-phupick';
    const row=(attr,ten,sub)=>'<button type="button" class="tp-pasc-pp-row" '+attr+'><b>'+esc(ten)+'</b><small>'+sub+'</small></button>';
    let cat=null,err='';
    const paint=q=>{
      const f=R.fold(q||''),has=new Set(tt.map(h=>h.hang_muc)),hit=t=>!f||R.fold(t).includes(f);
      const a=tt.filter(h=>hit(h.ten)).map(h=>row('data-pp-tt="'+esc(h.hang_muc+'|'+String(h.so_id_doi_tuong??''))+'"',String(h.ten||'').trim(),'Đã có trên TPAX · Chưa xác định'));
      const b=cat?cat.filter(x=>!has.has(x.ma)&&hit(x.ten)).slice(0,f?80:40).map(x=>row('data-pp-ma="'+esc(x.ma)+'"',x.ten,'Danh mục TPAX · thêm mới')):[];
      bg.querySelector('[data-pp-list]').innerHTML=(a.length?'<p class="tp-pasc-pp-h">Trên hồ sơ</p>'+a.join(''):'')+'<p class="tp-pasc-pp-h">Danh mục hạng mục phụ TPAX</p>'+(cat?(b.length?b.join(''):'<p class="tp-hint">Không thấy mục phù hợp.</p>'):err?'<p class="tp-hint">'+esc(err)+'</p>':'<p class="tp-hint">Đang tải danh mục…</p>');
    };
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Chọn hạng mục phụ"><div class="dr-sheet-h"><h4>Chọn hạng mục phụ</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb"><input class="tp-in tp-pasc-pp-q" data-pp-q placeholder="Tìm: công thay thế, keo kính…" autocomplete="off" enterkeyhint="search"><div class="tp-pasc-pp-list" data-pp-list></div></div></div>';
    document.body.appendChild(bg);const release=rpPickerViewport(bg);let closed=false;const close=()=>{if(closed)return;closed=true;release();bg.remove();};
    paint('');
    rvPhuCat().then(l=>{cat=l;}).catch(e=>{err=e.message||String(e);}).finally(()=>{if(!closed)paint(bg.querySelector('[data-pp-q]').value);});
    bg.addEventListener('input',e=>{if(e.target.matches('[data-pp-q]'))paint(e.target.value);});
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const t=e.target.closest('[data-pp-tt]');if(t){const h=tt.find(x=>x.hang_muc+'|'+String(x.so_id_doi_tuong??'')===t.dataset.ppTt);if(h){close();onPick({h});}return;}
      const m=e.target.closest('[data-pp-ma]');if(m){const x=cat&&cat.find(c=>c.ma===m.dataset.ppMa);if(x){close();onPick(x);}return;}
    });
    swipeClose(bg,close,()=>document.activeElement?.matches?.('[data-pp-q]'));
  }
  /* Thêm dòng báo giá cho một hạng mục phụ */
  function rvAddPhu(x){
    const rec=recBySo[openSo],p=rec&&rvPhuPreset(rec,x);if(!p)return tpToast('Hồ sơ chưa có đối tượng bảo hiểm để gắn hạng mục phụ.');
    rvEdit('',{...p,ten_bg:p.ten_hm,loai:RV().loaiOf(p.ten_hm)});
  }
  /* Dòng báo giá: ghép trước, giá gara -> đề xuất -> thành tiền sau giảm. Chỉ lưu bản nháp. */
  function rvEdit(id,preset){
    const so=openSo,st=rvGet(so),rec=recBySo[so],R=RV();if(!rec||st.busy||document.querySelector('.tp-rv-es'))return;
    const isNew=!id,base=st.s||{at:new Date().toISOString(),src:'app',gara:clean(rec.gara),gg:0,lines:[]};
    const l0=isNew?{id:R.newId(),ten_bg:'',loai:'PT',sl:1,don_gia:null,tien:null,hang_muc:'',ten_hm:'',so_id_doi_tuong:'',lh_nv:'',phu:false,muc_do_ten:'Chưa xác định',duyet:null,kh:0,ch:'',ghi_chu:'',...(preset||{})}:rvLine(so,id);
    if(!l0)return;
    const l={...l0},items=Array.isArray(rec.ton_that)?rec.ton_that:[];
    const hmKey=h=>h.hang_muc+'|'+String(h.so_id_doi_tuong??'');
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rv-es tp-pasc-editor';
    const icon=(p)=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
    const chevron=icon('<path d="m9 6 6 6-6 6"/>');
    const section=(n,t,sub)=>'<div class="pe-title"><i>'+n+'</i><div><b>'+t+'</b><small>'+sub+'</small></div></div>';
    const value=(k)=>k==='rate'?(l.rate==null||!Number.isFinite(l.rate)?'':String(l.rate).replace('.',',')):k==='sl'?String(l.sl??'').replace('.',','):k==='kh'?(l.kh&&Number.isFinite(l.kh)?String(l.kh).replace('.',','):''):(l[k]==null?'':R.fmt(l[k]));
    const field=(k,label,mode,unit)=>'<label class="pe-field"><span>'+label+'</span><div class="pe-input pe-num"><input class="tp-in" data-e="'+k+'" inputmode="'+mode+'" value="'+esc(value(k))+'" autocomplete="off" aria-label="'+label+'">'+(unit?'<small>'+unit+'</small>':'')+'<button type="button" class="pe-clear" data-clear="'+k+'" aria-label="Xóa '+label+'">'+I.x+'</button></div></label>';
    const textField=(k,label,placeholder)=>'<label class="pe-field pe-full"><span>'+label+'</span><div class="pe-input"><input class="tp-in" data-e="'+k+'" value="'+esc(l[k]||'')+'" maxlength="200" placeholder="'+placeholder+'" autocomplete="off"><button type="button" class="pe-clear" data-clear="'+k+'" aria-label="Xóa '+label+'">'+I.x+'</button></div></label>';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Chỉnh dòng báo giá"><div class="dr-sheet-h"><button type="button" class="pe-back" data-map-back aria-label="Quay lại dòng báo giá" hidden>'+icon('<path d="m15 6-6 6 6 6"/>')+'</button><div class="pe-heading"><span class="pe-overline">LÀM PASC · BẢN NHÁP</span><h4>'+(isNew?'Thêm dòng báo giá':'Chỉnh dòng báo giá')+'</h4></div><div class="pe-gbao" hidden><small>Gara báo</small><b></b></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-vb pe-body">'+
      '<section class="pe-card">'+
      textField('ten_bg','Tên theo báo giá','Nhập tên hạng mục gara báo')+
      '<div class="pe-map"><button type="button" class="pe-map-btn" data-map aria-expanded="false"><i>'+icon('<path d="m4 12 4 4L20 4"/><path d="M20 12v8H4V4h10"/>')+'</i><div><small>Hạng mục TPAX</small><b data-pe-mapname></b><span data-pe-mapstatus></span></div>'+chevron+'</button>'+
      /* b197: danh sách chọn hạng mục kiểu thẻ: ô tìm có kính lúp, mỗi hạng mục một thẻ có mức độ, hạng mục đang chọn có dấu tích */
      '<div class="tp-pasc-choices pe-hm" hidden><div class="pe-hm-head"><label class="pe-hm-search"><i aria-hidden="true">'+icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>')+'</i><input class="tp-in" data-map-search placeholder="Tìm trong '+items.filter(h=>h&&h.hang_muc).length+' hạng mục tổn thất" autocomplete="off" enterkeyhint="search" aria-label="Tìm hạng mục TPAX"></label><small class="pe-hm-n" data-map-n hidden></small></div><div class="pe-hm-chips" data-map-chips></div><div class="pe-hm-list"></div><button type="button" class="pe-pick-cat" data-map-cat>'+icon('<path d="M12 5v14M5 12h14"/>')+'Hạng mục phụ từ danh mục TPAX</button></div></div>'+
      '<div class="pe-row2"><div class="pe-seg-field"><span>Khoản mục</span><div class="pe-seg" role="radiogroup">'+[['PT','Phụ tùng','<path d="M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10"/>'],['NC','Nhân công','<path d="M14 6a5 5 0 0 0-6 6L3 17l4 4 5-5a5 5 0 0 0 6-6l-3 3-4-4z"/>'],['SON','Sơn','<path d="M4 4h13v7H4zM17 7h3v7h-8v6"/>']].map(([k,t,p])=>'<button type="button" role="radio" data-eloai="'+k+'">'+t+'</button>').join('')+'</div></div>'+
      '<div class="pe-seg-field"><span>Nơi sửa</span><div class="pe-seg" role="radiogroup"><button type="button" role="radio" data-ech="C">Chính hãng</button><button type="button" role="radio" data-ech="K">Không chính hãng</button></div></div></div></section>'+
      '<section class="pe-card pe-money"><div class="pe-photos" data-pe-photos></div><div class="pe-grid pe-grid3">'+field('sl','Số lượng','decimal','')+field('don_gia','Đơn giá (đ)','numeric','')+'<div class="pe-field pe-ro"><span>Gara báo</span><output data-pe-gara></output></div></div>'+
      '<div class="pe-mismatch" hidden><span data-pe-mismatch></span><button type="button" data-recalc>Tính lại</button></div>'+
      '<div class="pe-grid pe-prop-grid">'+field('duyet','Đề xuất (đ)','numeric','')+field('rate','Giảm (%)','decimal','')+'</div>'+
      '<div class="pe-quick"><button type="button" class="pe-quick-auto" data-quick="">Theo chung</button>'+[0,5,10,15,20].map(x=>'<button type="button" data-quick="'+x+'">'+x+'%</button>').join('')+'</div>'+
      /* b453: khấu hao, chỉ dòng phụ tùng */
      '<div class="pe-kh"><div class="pe-grid pe-prop-grid">'+field('kh','Khấu hao (%)','decimal','')+'<div class="pe-field pe-ro"><span>Tiền khấu hao</span><output data-pe-kh></output></div></div>'+
      '<div class="pe-quick">'+[0,10,15,25,35].map(x=>'<button type="button" data-quick-kh="'+x+'">'+x+'%</button>').join('')+'</div></div>'+
      '<div data-pe-kho>'+rvSheetKho(l)+'</div>'+textField('ghi_chu','Ghi chú (không bắt buộc)','Thêm ghi chú cho dòng này…')+'</section><div class="pe-error" role="status" hidden></div></div>'+
      '<footer class="pe-footer"><div class="pe-net pe-footer-total"><span><span data-pe-netlb>Sau giảm</span><small data-pe-discount></small></span><output data-pe-net aria-live="polite"></output></div>'+(isNew?'<button type="button" class="dt-btn" data-x>Hủy</button>':'<button type="button" class="dt-btn pe-delete" data-edel>'+icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>')+'Xóa dòng</button>')+'<button type="button" class="dt-btn is-main" data-eok>'+(isNew?'Thêm vào bản nháp':'Lưu dòng')+'</button></footer></div>';
    const q=s=>bg.querySelector(s),fmt=R.fmt,out=v=>v==null?'—':fmt(v)+' đ';
    const setField=k=>{const f=q('[data-e="'+k+'"]');if(f)f.value=value(k);};
    const mapped=()=>items.filter(h=>h.hang_muc===l.hang_muc&&String(h.so_id_doi_tuong??'')===String(l.so_id_doi_tuong??'')&&(h.lh_nv||'')===(l.lh_nv||''));
    const refresh=()=>{
      const total=R.pascQuoteTotal(l),rate=R.pascRate(base,l),validRate=Number.isFinite(rate)&&rate>=0&&rate<=100,validProposal=Number.isSafeInteger(l.duyet)&&l.duyet>=0&&total!=null&&l.duyet<=total,net=validRate&&validProposal?R.pascAfter(base,l):null;
      q('[data-pe-gara]').textContent=out(l.tien);
      const mismatch=total!=null&&l.tien!==total;q('.pe-mismatch').hidden=!mismatch;q('[data-pe-mismatch]').textContent=mismatch?'Theo số lượng × đơn giá: '+out(total):'';
      const kh=net==null?0:R.pascKh(base,l);q('.pe-kh').hidden=l.loai!=='PT';
      {const f=q('[data-e="kh"]');if(f)f.placeholder='0';}
      q('[data-pe-kh]').textContent=net==null||l.loai!=='PT'?'—':out(kh);
      bg.querySelectorAll('[data-quick-kh]').forEach(b=>b.setAttribute('aria-pressed',String((l.kh||0)===Number(b.dataset.quickKh))));
      q('[data-pe-netlb]').textContent=kh?'Sau giảm, khấu hao':'Sau giảm';
      q('[data-pe-net]').textContent=out(net==null?null:net-kh);
      q('[data-pe-discount]').textContent=net==null?'':[l.duyet===net?'':'đã giảm '+out(l.duyet-net),kh?'khấu hao '+out(kh):''].filter(Boolean).join(' · ');
      q('[data-pe-mapname]').textContent=l.ten_hm||'Chọn hạng mục';
      {const on=mapped();bg.querySelectorAll('[data-map-key]').forEach(b=>{const yes=on.some(m=>hmKey(m)===b.dataset.mapKey&&(m.lh_nv||'')===b.dataset.mapLh);b.classList.toggle('is-on',yes);b.setAttribute('aria-pressed',String(yes));});}
      const status=q('[data-pe-mapstatus]'),matches=mapped();const matched=matches.length===1||(!!l.hmp&&!!l.hang_muc),isPhu=!!l.hmp||(matches.length===1&&R.isPhuItem(matches[0]));
      status.textContent=matched?(isPhu?'Hạng mục phụ TPAX · Chưa xác định'+(l.hmp?' · thêm vào TPAX khi ghi':''):l.phu?'Khớp một phần · bấm để chọn lại':'Đã khớp · '+(l.muc_do_ten||'Chưa xác định')):l.ten_hm?'Cần kiểm tra tên hạng mục':'Chưa ghép · có thể lưu nháp';status.classList.toggle('is-ok',matched&&!l.phu);
      bg.querySelectorAll('[data-eloai]').forEach(b=>b.setAttribute('aria-checked',String(l.loai===b.dataset.eloai)));
      bg.querySelectorAll('[data-ech]').forEach(b=>b.setAttribute('aria-checked',String(l.ch===b.dataset.ech)));
      bg.querySelectorAll('[data-quick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quick===''?l.rate==null:(l.rate!=null&&l.rate===Number(b.dataset.quick)))));
      {const rf=q('[data-e="rate"]'),own=base.ggBy&&base.ggBy[l.loai]!=null,auto=R.ggOf?R.ggOf(base,l.loai):(base.gg||0),lb={PT:'Phụ tùng',NC:'Nhân công',SON:'Sơn'}[l.loai]||'';if(rf)rf.placeholder=String(auto).replace('.',',');const qa=q('.pe-quick-auto');if(qa)qa.textContent=(own?'Theo '+lb.toLowerCase():'Theo chung')+' '+String(auto).replace('.',',')+'%';}
      const errors=R.pascEditErrors(base,l),err=q('.pe-error');err.hidden=!errors.length;err.textContent=errors[0]||'';
      bg.querySelectorAll('[data-clear]').forEach(b=>{const f=q('[data-e="'+b.dataset.clear+'"]');b.hidden=!f?.value;});
      q('[data-eok]').disabled=!!errors.length;
      photos();
    };
    /* b202: ảnh giám định của hạng mục đang ghép, ngay trên phần nhập giá; hạng mục không có ảnh (nhân công, mục phụ) thì xem toàn bộ ảnh tổn thất */
    let phAll=false,phKey='',phSig='';
    const photos=()=>{
      const host=q('[data-pe-photos]'),tt=ph.so===so?ph.list.map(x=>ttRenamePhoto(x)).filter(x=>x.loai==='TT'):[];
      if(l.hang_muc!==phKey){phKey=l.hang_muc;phAll=false;}
      const mine=l.hang_muc?tt.filter(x=>x.ma_file===l.hang_muc):[],all=phAll||!mine.length,list=all?tt:mine,loading=ph.so===so&&!!ph.busy;
      const sig=[phKey,l.ten_hm,all,loading,mine.length,list.map(x=>x.bt+':'+(x.thumb||'').length+(cloudOf(x)?'c':'')).join()].join('|');if(sig===phSig)return;
      const keep=host.querySelector('.pe-ph-strip')?.scrollLeft||0,sameView=host.dataset.view===phKey+all;phSig=sig;host.dataset.view=phKey+all;
      host.innerHTML='<div class="pe-ph-h"><span>Ảnh giám định</span>'+(mine.length&&tt.length>mine.length?'<div class="pe-ph-tabs" role="group" aria-label="Chọn ảnh"><button type="button" data-ph-view="0" aria-pressed="'+!all+'">Hạng mục này '+mine.length+'</button><button type="button" data-ph-view="1" aria-pressed="'+all+'">Tất cả '+tt.length+'</button></div>':list.length?'<em>'+list.length+' ảnh</em>':'')+'</div>'+
        (l.hang_muc&&!mine.length&&tt.length?'<p class="pe-ph-note">'+esc(l.ten_hm||'Hạng mục này')+' không có ảnh riêng, đang hiện ảnh các hạng mục khác.</p>':'')+
        (list.length?'<div class="tp-ck-ph pe-ph-strip" aria-label="Ảnh giám định, vuốt ngang để xem thêm">'+list.map((x,i)=>phBtn(x,i,'s')).join('')+'</div>':loading?'<div class="tp-ck-ph pe-ph-strip">'+skStrip()+'</div>':'<div class="pe-ph-empty">'+I.imgs+'<span>Chưa có ảnh tổn thất trên app.</span><button type="button" data-pe-phload>Tải ảnh</button></div>');
      const strip=host.querySelector('.pe-ph-strip');if(strip&&sameView)strip.scrollLeft=keep;
    };
    bg._photos=()=>{photos();if(bg.classList.contains('is-picking'))hmRender();};
    /* Số tiền của dòng đang sửa hiện ngay trong trình xem ảnh để cân giá */
    const phInfo=()=>{
      const money=v=>v==null?'':fmt(v),rate=R.pascRate(base,l),net=Number.isFinite(rate)&&l.duyet!=null?R.pascAfter(base,l):null,row=(a,v,n)=>({l:a,v:v||'',s:v?'ok':'miss',n:n||''});
      return {title:l.ten_bg.trim()||l.ten_hm||'Dòng báo giá',cols:3,tag:R.LOAI[l.loai]||'',tagCls:'',rows:[row('Gara báo',money(l.tien),Number.isFinite(l.sl)?'SL '+String(l.sl).replace('.',','):''),row('Đề xuất',money(l.duyet)),row('Sau giảm',money(net),Number.isFinite(rate)?'giảm '+String(rate).replace('.',',')+'%':'')],mini:[{l:'Gara báo',v:money(l.tien)},{l:'Đề xuất',v:money(l.duyet)},{l:'Sau giảm',v:money(net),main:1}],note:''};
    };
    const recalc=()=>{R.pascRecalc(l);setField('duyet');refresh();};
    /* b378: danh sách chọn hạng mục: đang chọn ở trên cùng, còn lại nhóm theo vùng xe, mỗi dòng có ảnh tổn thất của hạng mục */
    let hmZone='',hmSig='';
    const ZONE={dau:'Đầu xe',than:'Thân xe',duoi:'Đuôi xe',khac:'Khác'};
    const hmFilter=()=>{
      const v=R.fold(q('[data-map-search]').value);let n=0;
      bg.querySelectorAll('[data-hm-group]').forEach(g=>{let shown=0;
        g.querySelectorAll('[data-map-row]').forEach(r=>{r.hidden=!(r.dataset.name.includes(v)&&(!hmZone||r.dataset.zone===hmZone));if(!r.hidden)shown++;});
        g.hidden=!shown;n+=shown;const em=g.querySelector('[data-hm-count]');if(em)em.textContent=shown;});
      const empty=q('[data-map-empty]');if(empty)empty.hidden=!!n;
      const c=q('[data-map-n]');c.hidden=!v;c.textContent=v?n+' kết quả':'';
      bg.querySelectorAll('[data-hm-zone]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.hmZone===hmZone)));
    };
    const hmRender=()=>{
      const all=items.filter(h=>h&&h.hang_muc),on=mapped(),tt=ph.so===so?ph.list.map(x=>ttRenamePhoto(x)).filter(x=>x.loai==='TT'):[];
      const sig=[on.map(hmKey).join(),l.phu,tt.map(x=>x.bt+':'+(x.thumb||'').length+(cloudOf(x)?'c':'')).join()].join('|');if(sig===hmSig)return;hmSig=sig;
      const picked=on.length===1?on[0]:null,zoneOf=h=>R.vungXe(clean(h.ten));
      const camera=icon('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>');
      const row=h=>{
        const md=clean(h.muc_do_ten)||'Chưa xác định',k=R.fold(md),tone=/mop|bep|lom/.test(k)?'mop':/xuoc|tray/.test(k)?'xuoc':/vo|nut|rach|gay|thung/.test(k)?'vo':'na';
        const mine=tt.filter(x=>x.ma_file===h.hang_muc),first=mine[0],src=first?(cloudOf(first)?.grid||(first.thumb?'data:image/jpeg;base64,'+first.thumb:'')):'';
        const why=h!==picked?'':l.phu?'Khớp một phần':l.aiHm&&l.aiHm===l.hang_muc?'AI ghép':R.match(l.ten_bg,all,root.TascoTpaxItems?.canon)?.hang_muc===h.hang_muc?'Khớp tên':'';
        return '<div class="pe-pick" data-map-row data-zone="'+zoneOf(h)+'" data-name="'+esc(R.fold(h.ten))+'"><button type="button" class="pe-pick-main" data-map-key="'+esc(hmKey(h))+'" data-map-lh="'+esc(h.lh_nv||'')+'">'+
          '<span class="pe-hm-th"'+(src?' style="background-image:url(\''+esc(src)+'\')"':'')+'>'+(src?'':camera)+(mine.length?'<i>'+mine.length+'</i>':'')+'</span>'+
          '<span class="pe-hm-t"><b>'+esc(clean(h.ten))+(why?'<small class="pe-hm-why'+(l.phu?' is-warn':'')+'">'+why+'</small>':'')+'</b><span class="pe-hm-tags"><em class="pe-hm-md is-'+tone+'">'+esc(md)+'</em>'+(R.isPhuItem(h)?'<em class="pe-hm-phu">Hạng mục phụ</em>':'')+'</span></span>'+
          '<i class="pe-hm-ok" aria-hidden="true">'+icon('<path d="m5 12 5 5 9-10"/>')+'</i></button></div>';
      };
      const rest=all.filter(h=>h!==picked),near=picked?zoneOf(picked):'',order=['dau','than','duoi','khac'].sort((a,b)=>(b===near)-(a===near));
      const zones=['dau','than','duoi','khac'].filter(z=>all.some(h=>zoneOf(h)===z));if(!zones.includes(hmZone))hmZone='';
      q('[data-map-chips]').innerHTML=zones.length<2?'':[['','Tất cả',all.length],...zones.map(z=>[z,ZONE[z],all.filter(h=>zoneOf(h)===z).length])].map(([z,t,n])=>'<button type="button" data-hm-zone="'+z+'" aria-pressed="false">'+t+' <em>'+n+'</em></button>').join('');
      const list=q('.pe-hm-list'),top=list.scrollTop;
      list.innerHTML=(picked?'<section data-hm-group><h5>Đang chọn</h5><div class="pe-hm-card is-picked">'+row(picked)+'</div></section>':'')+
        order.map(z=>{const g=rest.filter(h=>zoneOf(h)===z);return g.length?'<section data-hm-group><h5>'+ZONE[z]+'<em data-hm-count></em></h5><div class="pe-hm-card">'+g.map(row).join('')+'</div></section>':'';}).join('')+
        '<p class="pe-hm-empty" data-map-empty hidden>Không thấy hạng mục khớp. Thử từ khác, hoặc chọn trong danh mục TPAX bên dưới.</p>';
      bg.querySelectorAll('[data-map-key]').forEach(b=>{const yes=on.some(m=>hmKey(m)===b.dataset.mapKey&&(m.lh_nv||'')===b.dataset.mapLh);b.classList.toggle('is-on',yes);b.setAttribute('aria-pressed',String(yes));});
      hmFilter();list.scrollTop=top;
    };
    /* b199: chọn hạng mục là một màn riêng trong bảng (ẩn các ô khác và thanh Xóa/Lưu), không tự bật bàn phím */
    let bodyTop=0;
    const setPicking=on=>{
      const box=q('.tp-pasc-choices'),body=q('.pe-body');
      if(on)bodyTop=body.scrollTop;else if(box.contains(document.activeElement))document.activeElement.blur();
      box.hidden=!on;q('[data-map]').setAttribute('aria-expanded',String(on));bg.classList.toggle('is-picking',on);
      q('[data-map-back]').hidden=!on;q('.dr-sheet-h [data-x]').hidden=on;
      q('.pe-overline').textContent=on?(l.ten_bg.trim()||'DÒNG BÁO GIÁ')+' · '+(R.LOAI[l.loai]||''):'LÀM PASC · BẢN NHÁP';
      q('.pe-heading h4').textContent=on?'Chọn hạng mục':(isNew?'Thêm dòng báo giá':'Chỉnh dòng báo giá');
      {const g=q('.pe-gbao');g.hidden=!on||l.tien==null;g.querySelector('b').textContent=l.tien==null?'':fmt(l.tien);}
      if(!on){body.scrollTop=bodyTop;return;}
      hmZone='';hmSig='';q('[data-map-search]').value='';hmRender();q('.pe-hm-list').scrollTop=0;
    };
    const readField=f=>{
      const k=f.dataset.e,v=f.value;
      if(k==='ten_bg'||k==='ghi_chu'){l[k]=v;refresh();return;}
      if(k==='kh'){l.kh=v.trim()?(R.pascDecimal(v)??NaN):0;refresh();return;}
      if(k==='sl'||k==='rate'){
        /* b191: ô Giảm % để trống = theo loại / theo chung (null), chỉ số người dùng gõ mới là % riêng của dòng */
        if(k==='rate'&&!v.trim()){l.rate=null;l.rateOwn=false;}else{l[k]=R.pascDecimal(v);if(k==='rate'){if(l[k]==null)l[k]=NaN;l.rateOwn=true;}}
      }else{
        const digits=v.replace(/\D/g,'');l[k]=digits?Number(digits):null;
        const formatted=l[k]==null?'':fmt(l[k]);if(f.value!==formatted){
          const right=(v.slice(f.selectionStart??v.length).match(/\d/g)||[]).length;f.value=formatted;let pos=formatted.length,left=right;while(pos>0&&left>0){if(/\d/.test(formatted[--pos]))left--;}
          try{f.setSelectionRange(pos,pos);}catch(_){}
        }
      }
      if(k==='sl'||k==='don_gia')recalc();else refresh();
    };
    /* b199: bàn phím vừa bật làm vùng cuộn thấp lại, kéo ô đang nhập vào giữa tầm nhìn */
    let revealT=0;
    const reveal=()=>{clearTimeout(revealT);revealT=setTimeout(()=>{const f=document.activeElement,b=q('.pe-body');if(!bg.classList.contains('is-keyboard')||!f||!f.matches('[data-e]')||!b.contains(f))return;const r=f.getBoundingClientRect(),v=b.getBoundingClientRect();if(r.bottom>v.bottom-12||r.top<v.top+28)b.scrollTop+=(r.top+r.bottom)/2-(v.top+v.bottom)/2;},90);};
    root.visualViewport?.addEventListener('resize',reveal);root.addEventListener('resize',reveal);
    document.body.appendChild(bg);const release=rpPickerViewport(bg);let closed=false;const close=()=>{if(closed)return;closed=true;clearTimeout(revealT);root.visualViewport?.removeEventListener('resize',reveal);root.removeEventListener('resize',reveal);release();bg.remove();};refresh();
    bg.addEventListener('input',e=>{
      if(e.target.matches('[data-map-search]'))hmFilter();
      else if(e.target.matches('[data-e]'))readField(e.target);
    });
    bg.addEventListener('focusout',e=>{
      const f=e.target;if(f.matches('[data-e="sl"],[data-e="rate"],[data-e="kh"]')&&Number.isFinite(l[f.dataset.e]))f.value=String(l[f.dataset.e]).replace('.',',');
    });
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const clearBtn=e.target.closest('[data-clear]');if(clearBtn){const f=q('[data-e="'+clearBtn.dataset.clear+'"]');f.value='';f.focus();readField(f);return;}
      const pv=e.target.closest('[data-ph-view]');if(pv){phAll=pv.dataset.phView==='1';photos();return;}
      const po=e.target.closest('[data-ph-open]');if(po){if(bg.contains(document.activeElement))document.activeElement.blur();return phOpen(po.dataset.phOpen,phCtx(po),{info:phInfo});}
      if(e.target.closest('[data-pe-phload]')){phStart();photos();return;}
      if(e.target.closest('[data-map]'))return setPicking(true);
      const zb=e.target.closest('[data-hm-zone]');if(zb){hmZone=zb.dataset.hmZone;hmFilter();q('.pe-hm-list').scrollTop=0;return;}
      if(e.target.closest('[data-map-back]'))return setPicking(false);
      const mb=e.target.closest('[data-map-key]');if(mb){const found=items.filter(x=>hmKey(x)===mb.dataset.mapKey&&(x.lh_nv||'')===mb.dataset.mapLh);if(found.length!==1)return tpToast('Hạng mục không xác định duy nhất.');const h=found[0],wasMapped=!!l.hang_muc;l.hmp=false;l.phu=false;l.hang_muc=h.hang_muc;l.ten_hm=clean(h.ten);l.so_id_doi_tuong=String(h.so_id_doi_tuong??'');l.lh_nv=h.lh_nv||'';l.muc_do_ten=clean(h.muc_do_ten)||'Chưa xác định';if(!wasMapped&&!l.ch&&['C','K'].includes(h.chinh_hang))l.ch=h.chinh_hang;setPicking(false);q('[data-pe-kho]').innerHTML='';refresh();return;}
      if(e.target.closest('[data-map-cat]')){rvPhuPick(x=>{const pr=rvPhuPreset(rec,x);if(!pr)return tpToast('Hồ sơ chưa có đối tượng bảo hiểm để gắn hạng mục phụ.');Object.assign(l,pr);setPicking(false);q('[data-pe-kho]').innerHTML='';refresh();});return;}
      const lo=e.target.closest('[data-eloai]');if(lo){l.loai=lo.dataset.eloai;if(l.loai!=='PT'){l.kh=0;setField('kh');}q('[data-pe-kho]').innerHTML=l.loai===l0.loai&&l.hang_muc===l0.hang_muc?rvSheetKho(l):'';refresh();return;}
      const ch=e.target.closest('[data-ech]');if(ch){l.ch=ch.dataset.ech;q('[data-pe-kho]').innerHTML=l.ch===l0.ch&&l.hang_muc===l0.hang_muc?rvSheetKho(l):'';refresh();return;}
      const kb=e.target.closest('[data-e-kho]');if(kb){l.duyet=Number(kb.dataset.eKho);setField('duyet');refresh();return;}
      const quick=e.target.closest('[data-quick]');if(quick){if(quick.dataset.quick===''){l.rate=null;l.rateOwn=false;}else{l.rate=Number(quick.dataset.quick);l.rateOwn=true;}setField('rate');refresh();return;}
      const qk=e.target.closest('[data-quick-kh]');if(qk){l.kh=Number(qk.dataset.quickKh);setField('kh');refresh();return;}
      if(e.target.closest('[data-recalc]'))return recalc();
      if(e.target.closest('[data-edel],[data-eok]')&&typeof rvLocked==='function'&&rvLocked(so)){close();rvPaint();return tpToast('Hồ sơ đã qua bước làm PASC nên không sửa được nữa.');}
      if(e.target.closest('[data-edel]')){if(!await askDel({title:'Xoá dòng báo giá?',text:'Xoá "'+(l.ten_bg||'dòng này')+'" khỏi PASC.',ok:'Xoá dòng'}))return;st.s.lines=st.s.lines.filter(x=>x.id!==l.id);close();return rvChanged(so);}
      if(e.target.closest('[data-eok]')){const err=R.pascEditErrors(base,l);if(err.length)return tpToast(err[0]);
        l.ten_bg=l.ten_bg.trim();l.ghi_chu=l.ghi_chu.trim();if(isNew){if(!st.s)st.s=base;st.s.lines.push(l);}else Object.assign(l0,l);
        st.ref.delete(l.id);close();rvChanged(so);rvRef(so,isNew?l:l0);}
    });
    swipeClose(bg,close,()=>!bg.classList.contains('is-picking')&&!(document.activeElement&&bg.contains(document.activeElement)&&/INPUT|SELECT/.test(document.activeElement.tagName)));
  }
  async function rvBulk(val){
    const st=rvGet(openSo);if(!st.s)return;
    st.s.lines.forEach(l=>{l.ch=val;});st.ref=new Map();rvChanged(openSo);rvRefAll(openSo);
  }
  async function rvPush(){
    const so=openSo,st=rvGet(so);if(!st.s||st.busy)return false;
    clearTimeout(st.t);st.busy='save';rvPaint();
    const ok=await rvStore(so);st.busy='';
    if(ok){st.msg='Đã lưu bản nháp, chưa ghi TPAX.';st.mk='ok';}if(openSo===so)rvPaint();return ok;
  }
  /* b242: gửi giá sơ bộ cho gara. Ảnh dựng sẵn trước khi bấm để bảng chia sẻ mở ngay trong cú chạm; app không tự gửi, người dùng chọn người nhận. */
  function gsOpen(){
    const G=root.TascoTpaxGara,R=RV(),so=openSo,st=rvGet(so),rec=recBySo[so];if(!G||!rec||!st.s?.lines?.length||document.querySelector('.tp-gs'))return;
    const m=G.model({s:st.s,rec:{...rec,so_hs:so},R,plate:upPlate(so)===so?'':upPlate(so)});
    if(!m.done)return tpToast('Chưa có dòng nào có giá đề xuất để gửi.');
    let opt={gara:true,note:false};try{opt={...opt,...JSON.parse(localStorage.getItem('tp_gs')||'{}')};}catch(_){}
    let mode='img',file=null,url='',tick=0,busy=false,edited=null;
    const ct=G.contact(m.gara_ten,root.TascoGarageDB?.active?.()),link=ct?R.zaloLink(ct.phone):'';
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-gs';
    const text=()=>edited??G.message(m,R,{...opt,lines:mode==='txt'});
    const chip=(k,l)=>'<button type="button" data-gs-o="'+k+'" aria-pressed="'+!!opt[k]+'">'+l+'</button>';
    bg.innerHTML='<div class="dr-sheet tp-dg-zsheet" role="dialog" aria-modal="true" aria-label="Gửi giá sơ bộ cho gara"><div class="dr-sheet-h"><div class="tp-dg-zheading"><span class="tp-dg-zbrand">'+RVI.zalo+'</span><h4>Gửi giá sơ bộ<small>'+esc(m.gara_ten||'Gara')+'</small></h4></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-vb tp-dg-zbody"><div class="tp-tte-seg" role="tablist"><button type="button" role="tab" data-gs-m="img" aria-checked="true">Ảnh bảng giá</button><button type="button" role="tab" data-gs-m="txt" aria-checked="false">Tin nhắn</button></div>'+
      (m.wait?rvNote('wait',RVI.warn,m.wait+' dòng chưa có giá hợp lệ','Gửi đi sẽ ghi "Đang xem xét", không cộng vào tổng.'):'')+
      '<div class="tp-tte-chips tp-gs-chips">'+chip('gara','Giá gara báo')+(m.notes?chip('note','Ghi chú từng dòng'):'')+'</div><div class="tp-gs-view" data-gs-v></div></div>'+
      '<div class="tp-dg-zfooter"><div class="tp-dg-zsecondary" data-gs-s></div><button type="button" class="dt-btn is-main tp-dg-zopen" data-gs-go></button></div></div>';
    document.body.appendChild(bg);const q=s=>bg.querySelector(s);
    const foot=()=>{
      q('[data-gs-s]').innerHTML=(mode==='img'?'<button type="button" class="dt-btn" data-gs-save>'+RVI.dl+'Lưu ảnh</button>':'<button type="button" class="dt-btn" data-gs-copy>'+svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>')+'Sao chép</button>')+(link?'<button type="button" class="dt-btn" data-gs-zalo>'+RVI.zalo+'Zalo '+esc(ct.phone)+'</button>':'');
      const g=q('[data-gs-go]');g.innerHTML=I.up+(mode==='img'?'Gửi ảnh cho gara':'Gửi tin cho gara');g.disabled=busy||(mode==='img'&&!file);
    };
    const paint=async()=>{
      bg.querySelectorAll('[data-gs-m]').forEach(b=>b.setAttribute('aria-checked',String(b.dataset.gsM===mode)));bg.querySelectorAll('[data-gs-o]').forEach(b=>b.setAttribute('aria-pressed',String(!!opt[b.dataset.gsO])));
      const v=q('[data-gs-v]'),t=++tick;
      if(mode==='txt'){v.innerHTML='<label class="tp-dg-zmsg"><span>Nội dung tin nhắn <small>Có thể chỉnh sửa</small></span><textarea class="tp-in tp-rv-ta" rows="10" maxlength="6000" aria-label="Nội dung tin nhắn">'+esc(text())+'</textarea></label>';return foot();}
      file=null;foot();if(!v.querySelector('img'))v.innerHTML='<div class="tp-gs-img"><span class="tp-sk"></span></div>';
      try{
        await G.fonts();if(t!==tick||!bg.isConnected)return;
        const cv=G.draw(m,R,opt),b=await new Promise((r,n)=>cv.toBlob(x=>x?r(x):n(Error('máy không tạo được ảnh')),'image/png'));cv.width=cv.height=0;if(t!==tick||!bg.isConnected)return;
        const old=url;file=new File([b],G.fileName(m),{type:'image/png'});url=URL.createObjectURL(b);v.innerHTML='<div class="tp-gs-img"><img alt="Bảng giá sơ bộ xe '+esc(m.plate)+'" src="'+url+'"></div>';if(old)URL.revokeObjectURL(old);
      }catch(e){if(t===tick)v.innerHTML='<p class="tp-an-w">Chưa tạo được ảnh: '+esc(e.message||e)+'. Bạn có thể gửi dạng tin nhắn.</p>';}
      foot();
    };
    const shut=()=>{if(!bg.isConnected)return;bg.remove();if(url)URL.revokeObjectURL(url);};
    const copy=async()=>{try{await navigator.clipboard.writeText(text());return true;}catch(_){return false;}};
    const stop=e=>e?.name==='AbortError'||/cancel/i.test(String(e?.message||e?.errorMessage||''));
    /* App iPhone: đưa tệp thật cho bảng chia sẻ. Web: bảng chia sẻ của trình duyệt. Không có thì tải ảnh / sao chép tin. */
    const send=async()=>{
      if(busy)return;busy=true;foot();
      try{
        const cap=root.Capacitor,nat=!!cap?.isNativePlatform?.();
        if(mode==='img'){
          const f=file,cp=copy();   // tin ngắn kèm ảnh chép sẵn để dán vào cuộc trò chuyện
          let r=nat&&root.TascoNativeShare?await root.TascoNativeShare(f,{title:'Gửi giá sơ bộ cho gara'}):false;
          if(!r&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});r=true;}
          if(!r){const a=document.createElement('a');a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();tpToast('Đã tải ảnh về máy. Mở Zalo và gửi ảnh cho gara.');}
          else if(r!=='cancelled'&&await cp)tpToast('Tin nhắn kèm theo đã sao chép, dán vào Zalo nếu cần.');
        }else{
          const t=text().trim();if(!t){tpToast('Nội dung tin nhắn đang trống.');return;}
          const SH=nat&&cap.Plugins?.Share;
          if(SH)await SH.share({text:t,dialogTitle:'Gửi giá sơ bộ cho gara'});else if(navigator.share)await navigator.share({text:t});else tpToast(await copy()?'Đã sao chép. Dán vào Zalo để gửi.':'Không sao chép được, hãy chọn và sao chép tay.');
        }
      }catch(e){if(!stop(e))tpToast('Chưa mở được bảng chia sẻ. '+(mode==='img'?'Bấm Lưu ảnh rồi gửi từ Zalo.':'Bấm Sao chép rồi dán vào Zalo.'));}
      finally{busy=false;if(bg.isConnected)foot();}
    };
    bg.addEventListener('input',e=>{if(e.target.matches('textarea'))edited=e.target.value;});
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return shut();
      const md=e.target.closest('[data-gs-m]');if(md){if(mode!==md.dataset.gsM){mode=md.dataset.gsM;edited=null;void paint();}return;}
      const o=e.target.closest('[data-gs-o]');if(o){opt[o.dataset.gsO]=!opt[o.dataset.gsO];edited=null;try{localStorage.setItem('tp_gs',JSON.stringify(opt));}catch(_){}return void paint();}
      if(e.target.closest('[data-gs-go]'))return void send();
      if(e.target.closest('[data-gs-copy]'))return tpToast(await copy()?'Đã sao chép tin nhắn.':'Không sao chép được, hãy chọn và sao chép tay.');
      if(e.target.closest('[data-gs-save]')&&file){try{const r=await root.TascoPhotoExport.save(file);if(r==='saved')tpToast('Đã lưu vào thư viện Ảnh.');else if(r==='download')tpToast('Đã tải ảnh về máy.');}catch(x){tpToast('Chưa lưu được ảnh: '+String(x?.message||x).slice(0,100));}return;}
      if(e.target.closest('[data-gs-zalo]')){const cp=copy();window.open(link,'_blank','noopener');if(await cp)tpToast('Đã sao chép tin, dán vào Zalo rồi gửi.');}
    });
    swipeClose(bg,shut,()=>document.activeElement?.tagName!=='TEXTAREA');void paint();
  }
  function rvZalo(kind){
    const so=openSo,st=rvGet(so),rec=recBySo[so],R=RV();if(!rec||document.querySelector('.tp-rv-zs'))return;
    const i=R.info(rec),link=R.zaloLink(i.nsdPhone);
    let txt=kind==='submitter'?R.submitterMsg(rec,st.s):R.zaloMsg(rec,st.s);
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rv-zs';
    bg.innerHTML='<div class="dr-sheet"><div class="dr-sheet-h"><h4>'+(kind==='submitter'?'Gửi người trình qua Zalo':'Gửi Zalo')+'</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb"><textarea class="tp-in tp-rv-ta" rows="9" maxlength="3000">'+esc(txt)+'</textarea>'+(i.nsd?'<p class="tp-hint">Người làm hồ sơ: <b>'+esc(i.nsd)+'</b>'+(i.nsdPhone?' · '+esc(i.nsdPhone):'')+'</p>':'')+'<div class="tp-rv-zb"><button type="button" class="dt-btn" data-rv-copy>Sao chép</button>'+(navigator.share?'<button type="button" class="dt-btn" data-rv-share>Chia sẻ…</button>':'')+(link?'<button type="button" class="dt-btn is-main" data-rv-open>'+RVI.zalo+'Mở Zalo '+esc(i.nsd||'người làm hồ sơ')+'</button>':'')+'</div><p class="tp-hint">Mở Zalo: tin được sao chép sẵn, dán vào cuộc trò chuyện rồi gửi.</p></div></div>';
    document.body.appendChild(bg);
    const copy=async()=>{try{await navigator.clipboard.writeText(txt);return true;}catch(_){try{const t=bg.querySelector('textarea');t.select();return document.execCommand('copy');}catch(__){return false;}}};
    bg.addEventListener('input',e=>{if(e.target.matches('textarea'))txt=e.target.value;});
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return bg.remove();
      if(e.target.closest('[data-rv-copy]')){tpToast(await copy()?'Đã sao chép tin nhắn.':'Không sao chép được, hãy chọn và sao chép tay.');return;}
      if(e.target.closest('[data-rv-share]')){try{await navigator.share({text:txt});}catch(_){}return;}
      if(e.target.closest('[data-rv-open]')){await copy();window.open(link,'_blank','noopener');tpToast('Đã sao chép tin, dán vào Zalo rồi gửi.');}
    });
    swipeClose(bg,()=>{bg.remove();},()=>document.activeElement?.tagName!=='TEXTAREA');
  }
  /* b201: Xem trước rồi đẩy phương án lên TPAX qua máy trung gian. Mở màn là đọc TPAX (pasc_load) để biết gara, giá đang có;
     ghi bằng pasc_save sau khi người dùng xác nhận lần nữa. Không trình duyệt, không duyệt. */
  const pvS={};
  const pvGet=so=>pvS[so]||(pvS[so]={snap:null,gara:'',busy:'',msg:'',mk:'',ask:''});
  const pvOld=m=>/bản cũ, chưa hỗ trợ|chưa có lệnh Duyệt giá/.test(m)?'Extension trên máy trung gian chưa có lệnh đẩy phương án. Cần cập nhật lên bản 1.35.113 rồi F5 tab TPAX.':m;
  async function pvRead(so){const r=await client.from('tpax_catalog').select('v').eq('k','pasc:'+so).maybeSingle();if(r.error)throw r.error;return r.data?.v||null;}
  async function pvLoad(so){
    const v=pvGet(so);if(v.busy)return;
    v.busy='load';v.ask='';v.msg='';v.mk='';v.snap=null;pvPaint(so);
    try{const w=await dgJob('pasc_load',{},60);if(!w.ok)throw Error(w.msg);v.snap=await pvRead(so);if(!v.snap)throw Error('Không thấy dữ liệu máy trung gian vừa đọc.');}
    catch(e){v.msg=pvOld(String(e.message||e));v.mk='err';}
    v.busy='';pvPaint(so);
  }
  async function pvSave(so,finish){
    const v=pvGet(so),st=rvGet(so),rec=recBySo[so],R=RV();if(v.busy||st.busy||!rec)return;
    const p=R.pascPush(R.pascPlan(st.s,rec),v.snap,v.gara);v.ask='';if(!p.ok)return pvPaint(so);
    {const g=rvStage(so);if(g.k!=='open'){v.msg='Hồ sơ đang "'+g.t+'", chỉ đẩy phương án khi hồ sơ "Đã giám định chi tiết". Chưa ghi gì.';v.mk='err';return pvPaint(so);}}
    v.busy='save';v.msg='';pvPaint(so);
    try{
      clearTimeout(st.t);if(!await rvStore(so))throw Error('Chưa lưu được bản nháp nên chưa đẩy lên TPAX.');
      const g=p.gara,w=await dgJob('pasc_save',{gara:{gara:g.gara,bt_gara:g.bt_gara,so_id_doi_tuong:g.so_id_doi_tuong},sig:g.sig,rows:p.rows,proposal:p.proposal,finish:!!finish},200);
      /* Lỗi hay xong đều lấy bản đọc mới nhất; chờ quá lâu thì phải đọc lại trước khi gửi tiếp */
      v.snap=/Chờ quá lâu/.test(w.msg)?null:await pvRead(so).catch(()=>null);
      if(!w.ok)throw Error(pvOld(w.msg));
      v.msg=w.msg||'Đã lưu lên TPAX.';v.mk='ok';await rvStore(so,{tpax:new Date().toISOString()});
      st.msg='✓ '+v.msg;st.mk='ok';if(openSo===so)rvPaint();
    }catch(e){v.msg=String(e.message||e);v.mk='err';}
    v.busy='';pvPaint(so);
  }
  function pvPaint(so){
    const bg=document.querySelector('.tp-rv-ds');if(!bg||bg.dataset.so!==so)return;
    const body=bg.querySelector('.tp-pasc-preview'),foot=bg.querySelector('.pv-foot'),top=body.scrollTop;
    const h=pvHtml(so);body.innerHTML=h.body;foot.innerHTML=h.foot;body.scrollTop=top;
  }
  function pvHtml(so){
    const st=rvGet(so),rec=recBySo[so],R=RV(),v=pvGet(so),p=R.pascPlan(st.s,rec),d=R.pascDraftTotals(st.s),i=R.info(rec),push=R.pascPush(p,v.snap,v.gara);
    const TY={PT:['Phụ tùng','pt'],NC:['Nhân công','nc'],SON:['Sơn','son']},net=p.complete?p.total.net:null,off=net!=null&&d.net!=null?net-d.net:0;
    /* b335: đồng bộ với tờ Phương án: số chính to, dải số mảnh bên dưới */
    const cell=(l,x)=>'<div><dt>'+l+'</dt><dd>'+x+'</dd></div>';
    const head='<section class="pv-head"><div class="pv-id">'+(i.bien?'<span class="pv-plate">'+esc(i.bien)+'</span>':'')+'<small>'+esc(so)+'</small></div><p class="pv-gara">'+esc(push.gara?.ten||i.gara||'Chưa xác định gara')+'</p>'+
      '<p class="pv-big"><strong>'+(net!=null?R.fmt(net)+' đ':'Chưa tính')+'</strong><span>Sau giảm</span></p>'+
      '<dl class="pv-nums">'+cell('Gara báo',R.fmt(d.gara))+cell('Đề xuất',R.fmt(d.proposal))+(net!=null?cell('Giảm giá','−'+R.fmt(d.proposal-net)):'')+'</dl>'+
      (off?'<p class="pv-match is-warn">Lệch '+R.fmt(Math.abs(off))+' đ so với bản nháp do TPAX làm tròn theo hạng mục</p>':'')+'</section>';
    const state=v.busy==='load'?rvNote('wait',RVI.warn,'Đang đọc TPAX…','Máy trung gian đang lấy gara và báo giá hiện có')
      :v.busy==='save'?rvNote('wait',RVI.warn,'Đang ghi lên TPAX…','Đừng sửa hồ sơ này trên TPAX cho đến khi xong')
      :v.msg?rvNote(v.mk==='ok'?'ok':'err',v.mk==='ok'?RVI.ok:RVI.warn,v.mk==='ok'?'Đã ghi lên TPAX':'Chưa hoàn tất',v.msg)
      :push.equal&&!push.done?rvNote('ok',RVI.ok,'TPAX đã có đúng báo giá này','Có thể tạo phương án'):'';
    const pick=v.snap&&push.garas.length>1?'<section class="pv-pick" role="radiogroup" aria-label="Gara báo giá">'+push.garas.map(g=>{const k=g.gara+'|'+g.bt_gara+'|'+g.so_id_doi_tuong;return '<button type="button" role="radio" aria-checked="'+(push.gara===g)+'" data-pv-gara="'+esc(k)+'"><b>'+esc(g.ten)+'</b><small>'+(g.closed?'Đã kết thúc báo giá':'Đang mở báo giá')+'</small></button>';}).join('')+'</section>':'';
    const showIss=push.issues,all=showIss.concat(push.notes);
    const checks=all.length&&!v.busy&&!(v.mk==='ok'&&push.done)?'<section class="tp-dg-conflict pv-checks">'+rvNote(showIss.length?'wait':'info',showIss.length?RVI.warn:RVI.ok,showIss.length?showIss.length+' điểm cần xử lý':push.notes.length+' điểm cần đối chiếu',showIss.length?'Xử lý xong mới đẩy được lên TPAX':'Xem trước khi đẩy lên TPAX')+'<ul class="tp-dg-conf-items">'+all.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></section>':'';
    const rows=p.rows.map(r=>{const n=Object.values(r.cost).reduce((a,c)=>a+c.proposal-c.discount,0),es=Object.entries(r.cost),one=es.length===1;return '<li class="pv-row"><div class="pv-row-h"><b>'+esc(r.ten)+'</b><strong>'+R.fmt(n)+'</strong></div>'+es.map(([k,c])=>{const ty=TY[k]||[R.LOAI[k]||k,'pt'];return '<div class="pv-cost"><span class="pv-ty is-'+ty[1]+'">'+ty[0]+'</span><span class="pv-cost-d">'+(c.gara!==c.proposal?'<s>'+R.fmt(c.gara)+'</s> ':'')+R.fmt(c.proposal)+(c.rate?' · giảm '+String(c.rate).replace('.',',')+'%':'')+'</span>'+(one?'':'<span class="pv-cost-v">'+R.fmt(c.proposal-c.discount)+'</span>')+'</div>';}).join('')+'</li>';}).join('');
    const can=push.ok&&!!v.snap&&!v.busy;
    /* Thanh đáy cùng kiểu với tờ Phương án: nút tròn phụ + nút chính có dòng phụ */
    const sv=d0=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d0+'</svg>';
    const IC={load:sv('<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/>'),x:sv('<path d="M6 6l12 12M18 6 6 18"/>'),save:sv('<path d="M5 4h11l3 3v13H5z"/><path d="M8 4v5h7V4M8 20v-6h8v6"/>'),plan:sv('<path d="M9 4h6v3H9zM7 5H5v15h14V5h-2"/><path d="m9 14 2 2 4-4"/>')};
    const dock=(ic,label,a1,main,a2,sub,off1,off2)=>'<div class="pl-dock"><button type="button" class="pl-round" aria-label="'+label+'" title="'+label+'" '+a1+(off1?' disabled':'')+'>'+ic+'</button><button type="button" class="pl-main" '+a2+(off2?' disabled':'')+'><b>'+main+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</button></div>';
    let foot;
    if(v.ask&&can)foot='<p class="pv-ask"><b>'+(v.ask==='finish'?'Lưu và tạo phương án?':'Lưu báo giá lên TPAX?')+'</b><span>'+esc(push.gara.ten)+' · đề xuất '+R.fmt(push.proposal)+' đ, sau giảm '+R.fmt(net)+' đ.'+(v.ask==='finish'?' Báo giá sẽ được kết thúc và khóa sửa trên TPAX.':'')+'</span></p>'+dock(IC.x,'Hủy','data-pv-no','Xác nhận','data-pv-yes','');
    else if(v.busy)foot=dock(IC.x,'Đóng','data-x',v.busy==='load'?'Đang đọc TPAX…':'Đang ghi lên TPAX…','','',false,true);
    else if(push.done)foot=push.stale?dock(IC.plan,'Phương án &amp; trình duyệt','data-pv-plan','Đọc lại TPAX','data-pv-load','')
      :dock(IC.load,'Đọc lại TPAX','data-pv-load','Phương án &amp; trình duyệt','data-pv-plan','Báo giá đã kết thúc trên TPAX');
    else if(!v.snap)foot=dock(IC.x,'Đóng','data-x','Đọc lại TPAX','data-pv-load','');
    else if(!can)foot=dock(IC.load,'Đọc lại TPAX','data-pv-load','Quay lại sửa','data-x','');
    else foot=dock(IC.save,'Chỉ lưu báo giá','data-pv-ask="save"','Lưu và tạo phương án','data-pv-ask="finish"','Sau giảm '+R.fmt(net)+' đ',push.equal);
    return {body:head+state+pick+checks+'<section class="pv-items"><h5 class="pv-sec">Hạng mục TPAX <em>'+p.rows.length+'</em></h5>'+(rows?'<ul>'+rows+'</ul>':'<p class="pv-empty">Chưa có hạng mục nào lập được phương án.</p>')+'</section>',foot};
  }
  function rvDone(){
    const so=openSo,st=rvGet(so),rec=recBySo[so];if(!rec||st.busy||document.querySelector('.tp-rv-ds'))return;
    const bg=document.createElement('div'),v=pvGet(so);bg.className='dr-sheet-bg tp-view tp-rv-ds';bg.dataset.so=so;
    bg.innerHTML='<div class="dr-sheet tp-pasc-pv" role="dialog" aria-modal="true" aria-label="Đẩy phương án lên TPAX"><div class="dr-sheet-h"><h4>Đẩy phương án lên TPAX</h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb tp-pasc-preview"></div><footer class="pv-foot"></footer></div>';
    document.body.appendChild(bg);
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return bg.remove();
      const g=e.target.closest('[data-pv-gara]');if(g&&!v.busy){v.gara=g.dataset.pvGara;v.ask='';return pvPaint(so);}
      if(e.target.closest('[data-pv-plan]')){bg.remove();return plOpen();}
      if(e.target.closest('[data-pv-load]'))return pvLoad(so);
      const a=e.target.closest('[data-pv-ask]');if(a){v.ask=a.dataset.pvAsk;return pvPaint(so);}
      if(e.target.closest('[data-pv-no]')){v.ask='';return pvPaint(so);}
      if(e.target.closest('[data-pv-yes]'))return pvSave(so,v.ask==='finish');
    });
    swipeClose(bg,()=>bg.remove());
    v.ask='';pvPaint(so);if(!v.busy)pvLoad(so);
  }
  /* b290: đề xuất theo hạng mục của bản nháp "Làm PASC", để màn phương án đối chiếu với TPAX */
  function plDraft(so){
    const s=rvGet(so).s,rec=recBySo[so];if(!s||!rec)return null;
    const p=RV().pascPlan(s,rec);
    return {complete:!p.total.missing,rows:p.rows.map(r=>({hang_muc:r.hang_muc,ten:r.ten,kh:r.kh,khMix:r.khMix,dx:Object.values(r.cost).reduce((n,c)=>n+c.proposal,0)}))};
  }
  /* b205: chỉnh phương án, đánh giá bồi thường viên, trình duyệt (tasco-tpax-plan.js) */
  function plOpen(){
    const so=openSo,P=root.TascoTpaxPlan;if(!so)return;if(!P)return tpToast('Hãy tải lại app để dùng phần trình duyệt.');
    P.open({esc,I:{...I,file:TI.hop_dong},client,job:dgJob,toast:tpToast,viewport:rpPickerViewport,swipe:swipeClose,pdf:gcnOpen,confirm:askDel,plate:x=>recBySo[x]?.bien_xe||rows.find(r=>r.so_hs===x)?.bien_xe||'',ready:()=>rvLoad(so),draft:()=>plDraft(so),canUpdate:()=>openSo===so&&['TPAX/TTHS/04','TPAX/TTHS/05'].includes(stCode(lastRec)),update:on=>updatePrice(so,on),updateInfo:()=>updateInfo(so),after:k=>{if(k==='pasc_submit'){dgGet(so).loaded=false;if(openSo===so)loadExtra(so,true,true);}}},so);
  }
  /* b311: trình bồi thường / bảo lãnh sau khi duyệt phương án (tasco-tpax-trinh.js) */
  function btOpen(){
    const so=openSo,T=root.TascoTpaxTrinh;if(!so)return;if(!T)return tpToast('Hãy tải lại app để dùng phần trình duyệt.');
    T.open({esc,I,reasons:root.TascoTpaxPlan?.REASONS,client,job:dgJob,toast:tpToast,viewport:rpPickerViewport,swipe:swipeClose,plate:x=>recBySo[x]?.bien_xe||rows.find(r=>r.so_hs===x)?.bien_xe||'',after:()=>{dgGet(so).loaded=false;if(openSo===so)loadExtra(so,true,true);}},so);
  }
  function rvHandle(e){
    if(!e.target.closest('[data-dv]')&&!e.target.closest('[data-rv-dock]')&&!e.target.closest('[data-rv-zalo]'))return false;
    if(e.target.closest('[data-rv-retry]')){rvLoad(openSo,true);return true;}
    if(e.target.closest('[data-rv-clear]')){rvClear(openSo);return true;}
    if(e.target.closest('[data-bt-open]')){btOpen();return true;}
    if(rvLocked(openSo)&&e.target.closest('[data-rv-ai],[data-rv-pick],[data-rv-edit],[data-rv-add],[data-rv-phupick],[data-rv-addphu],[data-rv-bulk],[data-rv-fill],[data-rv-use],[data-rv-push],[data-rv-done],[data-rv-plan]')){rvPaint();return true;}
    if(e.target.closest('[data-rv-ai]')){rvAi();return true;}
    if(e.target.closest('[data-rv-pick]')){dEl()?.querySelector('input[data-rv-file]')?.click();return true;}
    if(e.target.closest('[data-rv-get]')){rvTpax();return true;}
    const ed=e.target.closest('[data-rv-edit]');if(ed){rvEdit(ed.dataset.rvEdit);return true;}
    if(e.target.closest('[data-rv-add]')){rvEdit('');return true;}
    if(e.target.closest('[data-rv-phupick]')){rvPhuPick(rvAddPhu);return true;}
    {const ap=e.target.closest('[data-rv-addphu]');if(ap){const rec=recBySo[openSo],h=(rec?.ton_that||[]).find(x=>x.hang_muc+'|'+String(x.so_id_doi_tuong??'')+'|'+(x.lh_nv||'')===ap.dataset.rvAddphu);if(h)rvAddPhu({h});return true;}}
    const bk=e.target.closest('[data-rv-bulk]');if(bk){rvBulk(bk.dataset.rvBulk);return true;}
    if(e.target.closest('[data-rv-fill]')){const st=rvGet(openSo);(st.s?.lines||[]).forEach(l=>{if(l.duyet==null&&l.tien!=null)l.duyet=l.tien;});rvChanged(openSo);return true;}
    const us=e.target.closest('[data-rv-use]');if(us){const [id,p]=us.dataset.rvUse.split('|'),l=rvLine(openSo,id);if(l){l.duyet=Number(p);rvChanged(openSo);}return true;}
    if(e.target.closest('[data-rv-push]')){rvPush();return true;}
    const zl=e.target.closest('[data-rv-zalo]');if(zl){rvZalo(zl.dataset.rvZalo);return true;}
    if(e.target.closest('[data-rv-done]')){rvDone();return true;}
    if(e.target.closest('[data-rv-gara]')){gsOpen();return true;}
    if(e.target.closest('[data-rv-plan]')){plOpen();return true;}
    return false;
  }
  function rvInput(e){
    const f=e.target;if(!f.closest||!f.closest('[data-dv]'))return false;
    if(f.matches('input[data-rv-file]')){const fs=[...f.files];f.value='';if(fs.length&&!rvLocked(openSo))rvAi(fs);return true;}
    const so=openSo,st=rvGet(so),R=RV();if(!st.s)return false;if(rvLocked(so)){f.blur();rvPaint();return true;}
    if(f.matches('[data-rv-duyet]')){const l=rvLine(so,f.dataset.rvDuyet);if(l){const v=f.value.trim();l.duyet=v===''?null:R.num(v);}}
    else if(f.matches('[data-rv-rate]')){const l=rvLine(so,f.dataset.rvRate);if(l)l.rate=f.value.trim()===''?null:Math.max(0,Math.min(100,R.num(f.value)||0));}
    else if(f.matches('[data-rv-kh]')){const l=rvLine(so,f.dataset.rvKh);if(l)l.kh=Math.max(0,Math.min(100,R.num(f.value)||0));}
    else if(f.matches('[data-rv-gg],[data-rv-ggk]'))rvGgSet(st,f,R);
    else return false;
    f.blur();rvChanged(so);return true;
  }
  /* ---------- b134: tab "Duyệt giá" — làm lại đúng Khung duyệt giá của extension (duyệt từng hạng mục của tờ trình) ----------
     Dữ liệu tờ trình: extension đọc bằng API TPAX (lệnh dg_load: Liet_ke_trang -> Liet_ke_chi_tiet + xemBangGiaChiTiet +
     xemToanBoThongTinHoSoBoiThuong -> LayChiTietTinhToan) rồi ghi tpax_catalog k='dg:'+so_hs. Phần làm dở trên app lưu k='dgw:'+so_hs.
     Hoàn tất: lệnh dg_save (previewDuyet + saveDuyet theo nhóm lh_nv/so_id_doi_tuong, đọc lại đối chiếu), rồi dg_approve nếu chọn duyệt.
     Trả hồ sơ: dg_return. Công thức ở tasco-tpax-dg.js. */
  const DG=()=>root.TascoTpaxDg;
  const dgS={};
  /* b455: ô đang mở hàng % chọn nhanh trong khung duyệt dòng: 'd' Giảm giá, 'kh' Khấu hao, null đã gọn */
  let dgAdj=null;
  const dgGet=so=>dgS[so]||(dgS[so]={v:null,c:null,lines:[],loaded:false,busy:'',msg:'',mk:'',f:'all',onlyCh:false,kho:'',wh:new Map(),vuEdit:[],conf:[],auto:true,after:'',t:0,view:'giay',docs:{},dt:0});
  const DGI={repair:svg('<path d="M14.7 6.3a4.2 4.2 0 0 0-5.4 5.4L4 17a2.1 2.1 0 1 0 3 3l5.3-5.3a4.2 4.2 0 0 0 5.4-5.4l-3 3-3-3z"/>'),replace:svg('<path d="M4 7h15l-4-4m4 4-4 4M20 17H5l4 4m-4-4 4-4"/>'),ok:svg('<path d="m5 12 5 5 9-10"/>'),ret:svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'),lock:svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),warn:svg('<path d="M12 8v5m0 3.5h.01"/><circle cx="12" cy="12" r="9"/>'),sync:svg('<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>'),zalo:svg('<path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12z"/>'),shield:svg('<path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z"/><path d="m9 12 2 2 4-4"/>')};
  async function dgJob(kind,changes,tries){
    if(/^dg_(save|approve|return)$/.test(kind))await dgGuard(openSo,kind);
    const r=await client.from('tpax_jobs').insert({kind,so_hs:openSo,changes:changes||{},before:{}}).select('id').single();
    if(r.error){
      if(/tpax_jobs_kind_check|violates check/i.test(r.error.message||''))throw Error('Máy chủ chưa nhận loại lệnh này.');
      throw Error(/row-level|42501|policy/i.test(r.error.message||'')?'Chỉ tài khoản quản trị mới được thao tác lên TPAX.':(r.error.message||'Không gửi được lệnh.'));
    }
    const w=await phWait(r.data.id,tries||120,1500);
    if(!w.ok&&/bản cũ, chưa hỗ trợ/.test(w.msg))w.msg='Extension trên máy trung gian chưa có lệnh Duyệt giá này. Cần cập nhật extension theo lời giao b134 (docs/tpax-duyet-gia.md), rồi tải lại extension và F5 tab TPAX.';
    return w;
  }
  /* b431: chạy lại bản soát LV2 của máy trung gian cho hồ sơ đang mở (lệnh soat_lv2). Extension soát lại với luật hiện hành (soat-lv2-luat.js)
     rồi ghi đè tpax_catalog soat:<so>, cùng định dạng cũ. App không tự soát: chỉ gửi lệnh, chờ, đọc lại kết quả mới. Rời hồ sơ vẫn chờ tiếp. */
  const soatJ=new Map(),SOAT_TRIES=480;   // 480 x 1,5 giây = 12 phút: máy trung gian đọc lại toàn bộ ảnh giấy tờ
  const soatCan=so=>!!so&&dgStage(so).k==='wait';
  function soatRunOf(so){const j=soatJ.get(so);return soatCan(so)?{can:true,busy:!!j?.busy,msg:j?.msg||''}:null;}
  const soatMsg=(m,code)=>/tpax_jobs_kind_check|violates check/i.test(m)?'Máy chủ chưa nhận lệnh soát lại. Cần chạy migration b431 (tpax_jobs_kind_soat_lv2).':
    /row-level|42501|policy/i.test(m)||code==='42501'?'Chỉ tài khoản quản trị mới được soát lại.':
    /chưa hỗ trợ|Loại yêu cầu chưa được hỗ trợ/.test(m)?'Extension trên máy trung gian chưa có lệnh soát lại. Cần cập nhật extension theo lời giao b431, tải lại extension rồi F5 tab TPAX.':m||'Không soát lại được.';
  async function soatRun(so,id){
    if(!soatCan(so)||soatJ.get(so)?.busy)return;
    const st=dgGet(so),J={busy:true,msg:''},prev=st.soat?.at||'';soatJ.set(so,J);if(openSo===so)dgPaint();
    /* đọc kết quả mới ngay khi extension ghi xong, không đợi lệnh báo done (so bằng mốc at, không so giờ máy) */
    const pull=async()=>{const x=await client.from('tpax_catalog').select('v').eq('k','soat:'+so).maybeSingle();const v=x&&x.data&&x.data.v;if(v&&v.at&&v.at!==prev&&v.at!==st.soat?.at){st.soat=v;return true;}return false;};
    let iv=0;
    try{
      if(!id){
        const trinh=rows.find(x=>x.so_hs===so)?.duyet?.trinh||'';
        const r=await client.from('tpax_jobs').insert({kind:'soat_lv2',so_hs:so,changes:{trinh,force:true},before:{}}).select('id').single();
        if(r.error)throw Object.assign(Error(r.error.message||''),{code:r.error.code});
        id=r.data.id;
      }
      iv=setInterval(()=>{pull().then(n=>{if(n&&openSo===so)dgPaint();},()=>{});},5000);
      const w=await phWait(id,SOAT_TRIES,1500);
      clearInterval(iv);iv=0;
      const got=await pull().catch(()=>false);
      if(!w.ok)J.msg=soatMsg(w.msg);
      else if(openSo===so)tpToast(w.msg||(got?'Đã soát lại giấy tờ theo luật LV2.':'Máy trung gian đã soát xong.'));
    }catch(e){J.msg=soatMsg(String(e?.message||e),e?.code);}
    finally{if(iv)clearInterval(iv);J.busy=false;if(openSo===so)dgPaint();}
  }
  /* mở lại hồ sơ (hoặc tải lại app) lúc lệnh soát lại còn chạy: chờ tiếp lệnh đó, không gửi lệnh mới */
  function soatResume(so){
    if(!soatCan(so)||soatJ.has(so))return;
    client.from('tpax_jobs').select('id').eq('so_hs',so).eq('kind','soat_lv2').in('status',['pending','running']).gte('created_at',new Date(Date.now()-15*60000).toISOString()).order('created_at',{ascending:false}).limit(1)
      .then(x=>{const id=x&&x.data&&x.data[0]&&x.data[0].id;if(id&&!soatJ.get(so)?.busy)soatRun(so,id);},()=>{});
  }
  /* b455: kết quả tải nền (soát, AI đọc chứng từ) về gần nhau thì gộp thành một lần vẽ trong khung hình kế, đỡ chớp màn */
  let dgPaintRaf=0;
  const dgPaintSoon=()=>{if(dgPaintRaf)return;const run=()=>{dgPaintRaf=0;dgPaint();};dgPaintRaf=typeof requestAnimationFrame==='function'?requestAnimationFrame(run):setTimeout(run,16);};
  async function dgLoad(so){
    const st=dgGet(so),D=DG();
    try{
      const [a,b,g,j]=await Promise.all([client.from('tpax_catalog').select('v').eq('k','dg:'+so).maybeSingle(),client.from('tpax_catalog').select('v').eq('k','dgw:'+so).maybeSingle(),client.from('tpax_catalog').select('v').eq('k','dgd:'+so).maybeSingle(),
        client.from('tpax_jobs').select('id,created_at').eq('so_hs',so).in('kind',['pasc_submit','case_back']).eq('status','done').order('created_at',{ascending:false}).limit(1)]);
      st.docs=(g&&g.data&&g.data.v&&g.data.v.marks)||{};
      if(typeof hsOn==='function'&&!st.hsai)client.from('tpax_catalog').select('v').eq('k','hsai:'+so).maybeSingle().then(x=>{if(x&&x.data&&!st.hsai){st.hsai=x.data.v;if(openSo===so)dgPaintSoon();}},()=>{});
      /* b410: kết quả soát giấy tờ của máy trung gian (tasco-tpax-soat.js), lỗi thì không hiện */
      client.from('tpax_catalog').select('v').eq('k','soat:'+so).maybeSingle().then(x=>{if(x&&x.data){st.soat=x.data.v;if(openSo===so)dgPaintSoon();}},()=>{});
      if(typeof soatResume==='function')soatResume(so);
      st.v=a.data?a.data.v:null;
      /* b224: hủy trình / trình lại thì tờ trình trên TPAX có mã khác. Bản đọc trước đó là bản cũ, phải đọc lại mới được duyệt */
      {const x=j&&j.data&&j.data[0];st.stale=x&&st.v&&Date.parse(x.created_at)>Date.parse(st.v.at)?x.id:'';if(st.retry&&(st.stale||String(st.retry.payload.bt)!==String(st.v?.bt)))st.retry=null;}
      if(st.v){
        st.c=D.caseOf(st.v);st.lines=D.toRows(st.v);
        const w=b.data&&b.data.v||{};st.vuEdit=Array.isArray(w.vuEdit)?w.vuEdit:[];st.wAt=w.at||'';
        st.conf=D.applyWork(st.lines,w.work||{});
        st.lines.forEach(l=>{if(!st.conf.some(x=>x.id===l.id))D.useWork(l);});
      }else{st.c=null;st.lines=[];}
    }catch(e){st.msg='⚠ Không đọc được dữ liệu duyệt giá: '+(e.message||e);st.mk='err';}
    st.loaded=true;st.wh=new Map();if(openSo===so)dgPaint();
    if(st.v)syPull(so);
  }
  /* Nguồn TPAX đã đổi ở dòng bạn đã sửa: giữ giá của bạn hay lấy giá mới (conflictDialog) */
  function dgConflict(keep){const so=openSo,st=dgGet(so),D=DG();st.lines.forEach(l=>{if(keep)D.useWork(l);else delete l._work;});st.conf=[];dgDirty(so);dgPaint();}
  function dgDirty(so){const st=dgGet(so);clearTimeout(st.t);st.t=setTimeout(()=>dgStore(so),700);}
  async function dgStore(so){
    const st=dgGet(so);if(!st.v)return;
    syQueue(so);
    try{const at=new Date().toISOString();const r=await client.from('tpax_catalog').upsert({k:'dgw:'+so,v:{at,bt:st.c?.bt||'',work:DG().workOf(st.lines),vuEdit:st.vuEdit}},{onConflict:'k'});if(r.error)throw r.error;st.wAt=at;}
    catch(e){if(openSo===so){st.msg='⚠ Chưa lưu được phần đang duyệt: '+(e.message||e);st.mk='err';dgPaint();}}
  }
  /* b433: manual = anh bấm "Tải lại" ở khối Hạng mục. Chỉ đọc (lệnh dg_load), không ghi gì lên TPAX.
     Giữ phần đã chỉnh của dòng còn trên tờ trình (applyWork), rồi báo dòng mới thêm / bị bỏ / đổi phương án, giá (D.reloadDiff) để duyệt lại. */
  async function dgFetch(o){
    const so=openSo,st=dgGet(so),manual=!!(o&&o.manual);if(st.busy)return;
    const D=DG(),snap=manual&&st.v&&D?.snapRows?D.snapRows(st.lines):null,prevAt=st.v?.at||'';
    st.busy='load';
    if(manual){st.rlErr='';st.rlNone=0;}else{st.msg='Chờ máy trung gian đọc tờ trình trên TPAX…';st.mk='wait';}
    dgPaint();
    try{
      const w=await dgJob('dg_load',{},120);if(!w.ok)throw Error(w.msg);st.busy='';if(openSo===so)await loadExtra(so,true,true);await dgLoad(so);
      if(manual){
        if(snap&&st.v){
          const d=D.reloadDiff(snap,st.lines);
          if(D.reloadCount(d)){if(!dgRo(so)){D.reloadMark(st.lines,d);if(!st.conf.length)dgDirty(so);}st.rl={...d,at:st.v.at||'',prev:prevAt};st.rlOnly=false;}
          else{st.rl=null;st.rlNone=Date.now();}
        }else st.rlNone=0;
        if(st.mk==='err'&&/Không đọc được dữ liệu duyệt giá/.test(st.msg||''))throw Error(st.msg.replace(/^⚠\s*/u,''));
      }else{st.msg='✓ '+(w.msg||'Đã đọc tờ trình từ TPAX.');st.mk='ok';}
    }
    catch(e){st.busy='';if(manual){st.rlErr=String(e?.message||e)||'Không tải lại được phương án.';}else{st.msg='⚠ '+(e.message||e);st.mk='err';}}
    if(openSo===so)dgPaint();
  }
  /* Lệnh bị dừng vì tờ trình trên TPAX đã khác bản app đọc: tự đọc bản mới, không bắt người dùng đoán */
  const DG_GONE=/Không thấy tờ trình này|Không còn bản tờ trình app đã đọc|đang có tờ trình khác/;
  async function dgGone(so,m){
    if(!DG_GONE.test(m)||openSo!==so)return false;
    const st=dgGet(so);st.retry=null;st.busy='';await dgFetch();
    if(st.mk==='ok'){st.msg='⚠ Tờ trình trên TPAX đã đổi nên chưa duyệt, chưa ghi gì. App vừa đọc bản mới: soát lại rồi bấm Hoàn tất.';st.mk='wait';if(openSo===so)dgPaint();}
    return true;
  }
  const dgLine=(so,id)=>dgGet(so).lines.find(l=>l.id===id);
  /* ---------- b157: đồng bộ lịch sử duyệt với extension trên máy tính ----------
     Extension lưu phần duyệt giá từng hạng mục và đánh giá giấy tờ vào dự án Supabase riêng của nó (bảng tpax_review_sync,
     theo tài khoản email + mật khẩu). App đăng nhập tài khoản đó bằng client riêng (tasco-tpax-sync.js), kéo về khi mở hồ sơ /
     quay lại app / bấm Đồng bộ, đẩy lên sau mỗi lần sửa (ghi có điều kiện revision, giữ nguyên định dạng và id dòng của extension). */
  const SY=()=>root.TascoTpaxSync;
  const syA={u:null,checked:false,off:null,live:'',lastTick:0};
  const syGet=so=>{const st=dgGet(so);return st.sy||(st.sy={rev:null,code:'',payload:null,base:null,pulled:false,busy:false,pending:false,state:'',msg:'',at:'',t:0,cf:0,got:0});};
  async function syUser(){const S=SY();if(!S)return null;if(!syA.checked){try{syA.u=await S.user();}catch(_){syA.u=null;}syA.checked=true;if(syA.u)syLive();}return syA.u;}
  /* b159: Realtime — máy tính ghi hồ sơ đang mở thì kéo về ngay (an toàn thì kéo, không thì để lượt kiểm tra định kỳ lo) */
  async function syLive(){
    const S=SY();if(!S||syA.off||!syA.u)return;
    syA.off=()=>{};
    try{syA.off=await S.watch(ch=>{
      const so=openSo;if(!so)return;const st=dgS[so];if(!st||!st.v||!st.sy)return;const y=st.sy;
      if(ch.claim_code!==(y.code||so)||ch.revision===y.rev)return;
      if(syBlocked(y))return;
      syPull(so);
    },stt=>{syA.live=stt==='SUBSCRIBED'?'on':'';});}catch(_){syA.off=null;}
  }
  function syStopLive(){try{syA.off&&syA.off();}catch(_){}syA.off=null;syA.live='';}
  const syBlocked=y=>y.busy||y.pend||!y.pulled||(typeof document!=='undefined'&&(document.querySelector?.('.tp-dg-ds,.dr-sheet-bg')||document.activeElement?.matches?.('input,textarea')));
  const syHm=iso=>{const d=new Date(iso);return Number.isFinite(d.getTime())?d.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}):'';};
  /* b158: đăng nhập / đăng xuất nằm trong menu dấu 3 chấm của hồ sơ; trong tab chỉ hiện khi đồng bộ lỗi */
  function syMenuItem(item){
    if(!SY())return '';
    const u=syA.u,label=u?'Đồng bộ máy tính':'Đăng nhập đồng bộ máy tính';
    return item('data-sy-menu aria-label="'+(u?'Tài khoản đồng bộ máy tính, bấm để đăng xuất':'Đăng nhập tài khoản đồng bộ của extension')+'"',DGI.sync,'<span data-sy-menu-label>'+label+'</span><small class="tp-sy-menu-sub" data-sy-menu-sub'+(u?'':' hidden')+'>'+esc(u?syMenuSub():'')+'</small>');
  }
  function syMenuSub(){const y=openSo&&dgS[openSo]&&dgS[openSo].sy;return (syA.u?.email||'')+(y&&y.at?' · đồng bộ '+syHm(y.at):'');}
  function syMenuPaint(){
    const el=(typeof ov!=='undefined'&&ov?.querySelector?.('[data-sy-menu]'))||dEl()?.querySelector('[data-sy-menu]');if(!el)return;
    const u=syA.u,l=el.querySelector('[data-sy-menu-label]'),sb=el.querySelector('[data-sy-menu-sub]');
    if(l)l.textContent=u?'Đồng bộ máy tính':'Đăng nhập đồng bộ máy tính';
    if(sb){sb.textContent=u?syMenuSub():'';sb.hidden=!u;}
    el.setAttribute('aria-label',u?'Tài khoản đồng bộ máy tính, bấm để đăng xuất':'Đăng nhập tài khoản đồng bộ của extension');
  }
  function syBarHtml(so){
    if(!SY())return '';
    if(!syA.checked){syUser().then(()=>{syMenuPaint();syPaint(so);});return '<section data-sy-bar hidden></section>';}
    const y=syGet(so);
    if(!syA.u||y.state!=='err'||y.busy)return '<section data-sy-bar hidden></section>';
    return '<section class="tp-dg-notices tp-sy-wrap" data-sy-bar aria-label="Đồng bộ với máy tính"><div class="tp-dg-note is-err tp-sy" role="status"><span class="tp-dg-note-icon">'+DGI.warn+'</span><div class="tp-dg-note-copy"><b>Chưa đồng bộ được với máy tính</b><small>'+esc(y.msg||'')+'</small></div><button type="button" class="tp-sy-btn" data-sy-act="sync">'+DGI.sync+'Thử lại</button></div></section>';
  }
  function syPaint(so){syMenuPaint();if(so!==openSo)return;const el=dEl()?.querySelector('[data-dg] [data-sy-bar]');if(el)el.outerHTML=syBarHtml(so);}
  function syQueue(so){const y=syGet(so);if(!syA.u)return;clearTimeout(y.t);y.pend=true;y.t=setTimeout(()=>{y.pend=false;syPush(so);},500);}
  async function syPull(so){
    const S=SY(),D=DG(),st=dgGet(so),y=syGet(so);if(!S||!D||!st.v)return;
    if(y.busy){y.pending=true;return;}
    const u=await syUser();if(!u){syPaint(so);return;}
    y.busy=true;syPaint(so);let keep=false,changed=false;
    try{
      const row=await S.fetchRow(so);
      if(!row){y.payload=null;y.rev=null;y.code=so;y.base={lines:{},docs:{}};y.got=0;keep=st.lines.some(l=>D.changed(l)||l.ok)||Object.values(st.docs||{}).some(x=>x&&x.m);}
      else{
        const res=S.pullApply({rows:st.lines,marks:st.docs,payload:row.payload,base:y.base,D,req:dgReq(),remoteAt:row.updated_at,localAt:st.wAt});
        y.payload=row.payload;y.rev=row.revision;y.code=row.claim_code||so;y.base=res.base;
        y.got=res.applied+res.docsApplied;keep=!!(res.kept||res.docsKept);
        if(y.got&&y.seen&&openSo===so)tpToast('Đã cập nhật '+y.got+' mục vừa duyệt trên máy tính.');y.seen=true;
        if(res.applied){changed=true;dgDirty(so);}
        if(res.docsApplied){st.docs=res.marks;changed=true;dgDocDirty(so);}
      }
      y.pulled=true;y.state='ok';y.msg='';y.at=new Date().toISOString();
    }catch(e){y.state='err';y.msg=e.message||String(e);}
    y.busy=false;
    if(changed&&openSo===so)dgPaint();else syPaint(so);
    if(y.state==='ok'&&(keep||y.pending)){y.pending=false;syPush(so);}
  }
  async function syPush(so){
    const S=SY(),D=DG(),st=dgGet(so),y=syGet(so);if(!S||!D||!st.v||!syA.u)return;
    if(y.busy){y.pending=true;return;}
    if(!y.pulled)return syPull(so);
    const b=S.buildPayload({so:y.code||so,rows:st.lines,marks:st.docs,prev:y.payload,base:y.base,D,req:dgReq()});
    if(!b.changed)return;
    y.busy=true;syPaint(so);
    let again=false;
    try{
      const r=await S.saveRow(y.code||so,b.payload,y.payload?y.rev:null);
      if(r.conflict){
        /* máy tính vừa ghi cùng hồ sơ: kéo bản mới (giữ phần app đã đổi), rồi ghi lại; tối đa 3 lần */
        y.cf++;if(y.cf>3){y.cf=0;throw Error('máy tính đang ghi cùng hồ sơ, bấm Đồng bộ để thử lại.');}
        again=true;
      }else{y.cf=0;y.payload=b.payload;y.rev=r.row.revision;y.base=S.baseOf(b.payload,dgReq());y.state='ok';y.msg='';y.at=new Date().toISOString();y.got=0;}
    }catch(e){y.state='err';y.msg=e.message||String(e);}
    y.busy=false;
    if(again)return syPull(so);
    syPaint(so);
    if(y.pending){y.pending=false;syQueue(so);}
  }
  async function syAct(a){
    const so=openSo,S=SY();if(!S)return;
    if(a==='login')return syLogin();
    if(a==='sync'){syGet(so).state='';return syPull(so);}
    if(a==='logout'){
      if(!await askDel({title:'Đăng xuất đồng bộ máy tính?',text:'Đang đồng bộ bằng '+(syA.u?.email||'tài khoản extension')+'. Đăng xuất thì app ngừng đồng bộ phần duyệt với máy tính cho tới khi đăng nhập lại; phần đã duyệt vẫn còn ở cả hai nơi.',ok:'Đăng xuất'}))return;
      try{await S.signOut();}catch(_){}
      syStopLive();syA.u=null;syA.checked=true;Object.values(dgS).forEach(st=>{if(st.sy){clearTimeout(st.sy.t);st.sy=null;}});syPaint(so);tpToast('Đã đăng xuất đồng bộ máy tính.');
    }
  }
  function syLogin(){
    const S=SY();if(!S||document.querySelector('.tp-sy-sheet'))return;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-dg-return-sheet tp-dgd-reason-sheet tp-sy-sheet';
    bg.innerHTML='<form class="dr-sheet tp-dg-return-form tp-dgd-reason-form" role="dialog" aria-modal="true" aria-labelledby="tp-sy-title"><div class="dr-sheet-h"><div class="tp-dg-return-heading"><span class="tp-dg-return-icon">'+DGI.sync+'</span><div><h4 id="tp-sy-title">Đồng bộ với máy tính</h4><small>Tài khoản đồng bộ của extension TPAX</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-dg-return-body"><section class="tp-dg-return-reason tp-sy-fields"><label for="tp-sy-email">Email</label><input class="tp-in" id="tp-sy-email" type="email" autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" required>'+
      '<label for="tp-sy-pw">Mật khẩu</label><input class="tp-in" id="tp-sy-pw" type="password" autocomplete="current-password" required></section>'+
      '<p class="tp-sy-err" data-sy-err role="alert" hidden></p>'+
      '<p class="tp-dgd-reason-info">'+DGI.shield+'<span>Dùng email và mật khẩu đang đăng nhập phần đồng bộ trên extension. App chỉ giữ phiên đăng nhập trên máy này, không lưu mật khẩu.</span></p></div>'+
      '<div class="tp-dg-return-footer"><button type="button" data-x>Hủy</button><button type="submit" data-sy-go>'+DGI.ok+'Đăng nhập</button></div></form>';
    const em=bg.querySelector('#tp-sy-email'),pw=bg.querySelector('#tp-sy-pw'),go=bg.querySelector('[data-sy-go]'),err=bg.querySelector('[data-sy-err]');
    let closed=false,stopFit=()=>{};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
    const close=()=>{if(closed)return;closed=true;stopFit();document.removeEventListener('keydown',key,true);bg.remove();};
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))close();});
    bg.addEventListener('submit',async e=>{
      e.preventDefault();if(closed||go.disabled)return;
      if(!em.value.trim()||!pw.value){err.textContent='Nhập email và mật khẩu.';err.hidden=false;return;}
      go.disabled=true;err.hidden=true;go.lastChild.textContent='Đang đăng nhập…';
      try{const u=await S.signIn(em.value,pw.value);pw.value='';syA.u=u;syA.checked=true;close();syMenuPaint();syLive();tpToast('Đã đăng nhập đồng bộ máy tính. Phần duyệt sẽ tự đồng bộ.');const so=openSo;if(so&&dgS[so]&&dgS[so].v){syGet(so).state='';syPull(so);}}
      catch(x){pw.value='';err.textContent=x.message||String(x);err.hidden=false;go.disabled=false;go.lastChild.textContent='Đăng nhập';pw.focus();}
    });
    document.addEventListener('keydown',key,true);
    document.body.appendChild(bg);stopFit=rpPickerViewport(bg);em.focus({preventScroll:true});
    swipeClose(bg,close,()=>!bg.classList.contains('is-keyboard'));
  }
  /* quay lại app (vừa duyệt trên máy tính): kéo bản mới của hồ sơ đang mở */
  /* b158: tự đồng bộ khi máy tính vừa duyệt. b159: bảng đã bật Realtime (syLive kéo về ngay); phần dưới là dự phòng:
     khi đang mở tab Duyệt giá, cứ 6 giây (30 giây khi Realtime đang nối) hỏi revision của hồ sơ (một dòng, hai cột); khác bản đang có thì kéo về.
     Không kéo khi đang mở bảng sửa hạng mục / form, đang gõ, đang có lần ghi chờ, hoặc app chạy nền. Quay lại app thì kéo ngay. */
  const SY_POLL=6000;
  async function syTick(force){
    const so=openSo,S=SY();if(!so||!S||!syA.u||(typeof document!=='undefined'&&document.visibilityState==='hidden'))return;
    const st=dgS[so];if(!st||!st.v||(!force&&dvTab!=='duyet'))return;
    const y=syGet(so);if(syBlocked(y))return;
    /* Realtime đang nối: lượt kiểm tra chỉ là dự phòng, 30 giây một lần; mất nối thì về 6 giây */
    if(!force&&syA.live==='on'&&Date.now()-syA.lastTick<30000)return;syA.lastTick=Date.now();
    try{const m=await S.fetchMeta(y.code||so);if(openSo!==so||y.busy)return;if((m?m.revision:null)!==y.rev)syPull(so);}catch(_){}
  }
  if(typeof document!=='undefined'&&typeof document.addEventListener==='function'){
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')syTick(true);});
    setInterval(()=>syTick(false),SY_POLL);
  }
  /* b222: chỉ được duyệt khi hồ sơ đang chờ duyệt trên TPAX. Bản tờ trình lưu trên app (dg:) vẫn còn sau khi hủy trình,
     nên phải xét trạng thái hồ sơ, không chỉ xét tờ trình đã duyệt hay chưa.
     early = chưa trình / đã hủy trình; wait = chờ duyệt; view = các bước còn lại hoặc chưa rõ, chỉ xem */
  function dgStage(so,rec=recBySo[so]){
    const code=stCode(rec),n=(/^TPAX\/TTHS\/(\d+)$/.exec(code)||[])[1]||'',t=clean(rows.find(x=>x.so_hs===so)?.trang_thai||rec?.data?.trang_thai||rec?.detail?.ho_so?.trang_thai||'');
    const k=n&&+n<=5?'early':n==='06'||n==='08'||(n!=='12'&&isWaitingApproval(t))?'wait':'view';
    return {k,t,pasc:n==='05'};
  }
  /* b396: TPAX duyệt nhiều cấp (tpax_claims.duyet: cap [{c, ai, ok, luc}], cho = cấp đang chờ). Cấp của mình lấy từ tờ trình (ls_duyet.stt),
     thiếu thì so tên người duyệt. Hồ sơ đang chờ cấp khác (mình đã duyệt LV2, đang chờ LV4; hoặc chưa tới lượt) thì chỉ xem.
     Tờ trình trên app có thể cũ (chưa ghi ngày duyệt) nên tin nhật ký cấp duyệt mới đồng bộ hơn. */
  function dgTurn(so,row=typeof rows!=='undefined'?rows.find(x=>x.so_hs===so):null){
    const lv=typeof capDuyet==='function'?capDuyet(row):null;if(!lv)return null;
    const c=dgGet(so).c||{},my=Number(c.cap)||0,me=plain(c.nsd_duyet||''),cho=Number(lv.cho);
    const mine=lv.cap.find(x=>my?Number(x.c)===my:!!me&&!!x.ai&&plain(x.ai)===me);
    if(!mine||Number(mine.c)===cho)return null;
    const at=mine.luc?' lúc '+mine.luc:'',done=!!mine.ok;
    return {cho,mine:Number(mine.c),done,cap:lv.cap,
      t:done?'Bạn đã duyệt LV'+mine.c+at+', đang chờ LV'+cho+' duyệt':'Đang chờ LV'+cho+' duyệt, chưa tới lượt LV'+mine.c,
      s:lv.cap.map(x=>'LV'+x.c+(x.ok?' '+(x.ai||'')+(x.luc?' '+String(x.luc).replace(/^\d{2}\/\d{2}\/\d{4}\s*/,''):''):Number(x.c)===cho?' đang chờ':' chưa tới lượt')).join(' · ')};
  }
  function dgTurnHtml(so){
    const w=dgTurn(so);if(!w)return '';
    return '<div class="tp-dg-note is-'+(w.done?'ok':'info')+' tp-dg-turn"><span class="tp-dg-note-icon">'+DGI.lock+'</span><div class="tp-dg-note-copy"><b>'+esc(w.t)+'</b><small>'+esc(w.s)+'</small></div><span class="tp-dg-note-tag">Chỉ xem</span></div>';
  }
  const dgRo=so=>(typeof hsOn==='function'&&hsOn(so))||!!dgGet(so).c?.approved||!!dgGet(so).stale||dgStage(so).k!=='wait'||!!dgTurn(so);
  /* b271/b273: chỉ người duyệt PASC mới ghi phương án lên TPAX (TascoTpaxDg.writeMode). Tờ trình phương án, kể cả kèm bồi thường / bảo lãnh, được ghi; tờ trình chỉ bồi thường, bảo lãnh
     hoặc Phối hợp/kiểm tra ngoài cấp LV2: khóa sửa giá, Hoàn tất chỉ duyệt. Chưa chắc: vẫn cho sửa nhưng mặc định không ghi, người dùng tự bật khi Hoàn tất. */
  const dgWrite=so=>{const st=dgGet(so),rec=recBySo[so];return DG().writeMode(rec,st.c,stCode(rec));};
  const dgPriceRo=so=>{if(dgRo(so))return true;const w=dgWrite(so);return !w.write&&w.sure;};
  /* Trước lệnh ghi (lưu giá, duyệt, trả hồ sơ): đọc lại trạng thái mới nhất, không còn chờ duyệt thì dừng */
  async function dgGuard(so,kind){
    const r=await client.from('tpax_claims').select('ma:data->>ma_trang_thai,trang_thai,duyet').eq('so_hs',so).maybeSingle();
    if(r.error||!r.data)throw Error('Chưa kiểm tra được trạng thái hồ sơ nên chưa gửi lệnh. Hãy thử lại.');
    const rec={data:{ma_trang_thai:r.data.ma,trang_thai:r.data.trang_thai}},row=rows.find(x=>x.so_hs===so),t=clean(r.data.trang_thai);
    if(row){row.trang_thai=t;if(r.data.duyet!==undefined)row.duyet=r.data.duyet;}
    if(recBySo[so]?.data)recBySo[so].data.ma_trang_thai=r.data.ma;stPaint(so);
    if(dgStage(so,rec).k!=='wait')throw Error('Hồ sơ đang "'+t+'", không ở bước chờ duyệt.');
    const turn=dgTurn(so,{trang_thai:t,duyet:r.data.duyet});if(turn)throw Error(turn.t+'. Không gửi lệnh lên TPAX.');   // b396: đã qua cấp của mình / chưa tới lượt
    if(kind==='dg_save'&&!/\/06$/.test(String(r.data.ma||'')))throw Error('Hồ sơ đang "'+t+'", không ở bước Chờ duyệt PASC nên không ghi phương án lên TPAX.');
  }
  /* b433: thanh "Phương án TPAX" trong khối Hạng mục: giờ đọc + nút Tải lại (đang tải / lỗi hiện ngay tại chỗ),
     và thẻ báo hạng mục mới thêm / đổi / bị bỏ sau lần tải lại để anh duyệt lại. */
  function dgRlSet(st){const m=new Map(),d=st.rl;if(d){d.added.forEach(x=>m.set(x.id,'new'));d.changed.forEach(x=>m.set(x.id,'ch'));}return m;}
  function dgReadAt(iso){
    const d=new Date(iso);if(!iso||!Number.isFinite(d.getTime()))return '';
    const hm=d.toLocaleTimeString('vi-VN',{hour:'2-digit',minute:'2-digit'}),now=new Date();
    const same=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
    const y=new Date(now);y.setDate(now.getDate()-1);
    return hm+' '+(same(d,now)?'hôm nay':same(d,y)?'hôm qua':String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0'));
  }
  function dgSrcHtml(so,st,D){
    const run=st.busy==='load',err=!run&&st.rlErr,at=dgReadAt(st.v?.at),other=!!st.busy&&!run,same=!run&&!err&&!!st.rlNone&&Date.now()-st.rlNone<90000;
    const sub=run?'Đang đọc phương án mới trên TPAX…':err?esc(st.rlErr):same?'Không có thay đổi so với bản đang duyệt'+(at?' · đọc '+at:''):(at?'Đọc lúc '+at:'Bản app đang dùng');
    const bar='<div class="tp-dg-src'+(run?' is-run':err?' is-err':same?' is-same':'')+'" role="status" aria-live="polite"><span class="tp-dg-src-ic" aria-hidden="true">'+(err?DGI.warn:same?DGI.ok:DGI.sync)+'</span><span class="tp-dg-src-t"><b>Phương án trên TPAX</b><small>'+sub+'</small></span>'+
      '<button type="button" class="tp-dg-src-btn" data-dg-reload aria-label="Tải lại phương án mới nhất từ TPAX"'+(run||other?' disabled':'')+'>'+DGI.sync+'<span>'+(run?'Đang tải':err?'Thử lại':'Tải lại')+'</span></button></div>';
    const d=st.rl;if(!d||run)return bar;
    const n=D.reloadCount(d),fx=v=>D.fmt(v),paT=p=>p==='T'?'Thay thế':p==='S'?'Sửa chữa':'—';
    const why=x=>x.why.map(w=>w==='pa'?paT(x.pa[0])+' → '+paT(x.pa[1]):w==='dx'?'ĐX '+fx(x.dx[0])+' → '+fx(x.dx[1]):'Giá TPAX '+fx(x.src[0])+' → '+fx(x.src[1])).join(' · ');
    const grp=(k,label,items,sub)=>items.length?'<div class="tp-dg-rlg is-'+k+'"><span class="tp-dg-rlg-h"><i aria-hidden="true"></i>'+label+'<em>'+items.length+'</em></span><ul>'+items.slice(0,5).map(x=>'<li><b>'+esc(x.name||'—')+'</b>'+(sub(x)?'<small>'+esc(sub(x))+'</small>':'')+'</li>').join('')+(items.length>5?'<li class="is-more">+'+(items.length-5)+' hạng mục khác</li>':'')+'</ul></div>':'';
    const again=d.added.length+d.changed.length;
    return bar+'<div class="tp-dg-rlc" aria-label="Thay đổi phương án"><div class="tp-dg-rlc-h"><span class="tp-dg-rlc-ic" aria-hidden="true">'+DGI.warn+'</span><span class="tp-dg-rlc-t"><b>Phương án đã đổi '+n+' hạng mục</b><small>'+(again?again+' hạng mục cần duyệt lại. ':'')+'Phần anh đã chỉnh ở hạng mục còn lại được giữ.</small></span><button type="button" class="tp-dg-rlc-x" data-dg-rl-x aria-label="Ẩn thông báo thay đổi">×</button></div>'+
      grp('new','Mới thêm',d.added,x=>(x.pa?paT(x.pa)+' · ':'')+'ĐX '+fx(x.dx))+grp('ch','Đổi phương án / giá',d.changed,why)+grp('del','Bị bỏ khỏi phương án',d.removed,x=>x.wasOk?'Anh đã duyệt dòng này, không còn trên TPAX':'')+
      (again?'<button type="button" class="tp-dg-rlc-only" data-dg-rl-only aria-pressed="'+!!st.rlOnly+'">'+(st.rlOnly?'Hiện tất cả hạng mục':'Chỉ xem '+again+' hạng mục cần duyệt lại')+'</button>':'')+'</div>';
  }
  /* đời xe tra kho: một dòng nhỏ cạnh nút Kho (chi tiết vẫn ở bảng Chọn xe) */
  function dgYearMini(so,st){
    if(!st.lines.some(dgWhOk))return '';
    const y=st.whYear||{},v=dgVeh(recBySo[so],st),ready=dgVehReady(v),full=dgYearText(so,st);
    if(y.busy)return '<span class="tp-kho-y is-wait" role="status">'+DGI.sync+'<span>Đang đọc đăng kiểm…</span></span>';
    if(ready&&!y.note)return '<button type="button" class="tp-kho-y is-ok" data-dg-year="manual" aria-label="Chỉnh xe tra kho: '+esc(full)+'">'+DGI.ok+'<span>'+esc([v.hieu,v.nam].filter(Boolean).join(' · '))+'</span></button>';
    return '<button type="button" class="tp-kho-y is-warn" data-dg-year="manual" aria-label="Chọn xe tra kho: '+esc(full)+'">'+DGI.warn+'<span>'+(y.note?'Cần chỉnh xe':'Chưa rõ xe')+'</span></button><button type="button" class="tp-kho-read" data-dg-year="read">'+((y.source==='inspection'||y.note)?'Đọc lại':'Đọc đăng kiểm')+'</button>';
  }
  function dgHtml(rec){
    const D=DG();if(!D)return '<p class="tp-hint">Đang tải Duyệt giá…</p>';
    if(!rec)return '<div class="dr-skel"><i></i><i></i></div>';
    const so=openSo,st=dgGet(so);
    if(!st.loaded)return '<div class="dr-skel"><i></i><i></i></div>';
    const dis=st.busy?' disabled':'';
    const msgType=['ok','err','wait'].includes(st.mk)?st.mk:'info';
    const msg=st.msg?'<div class="tp-dg-note is-'+msgType+(msgType==='wait'&&st.busy?' is-run':'')+'" role="status"><span class="tp-dg-note-icon">'+(msgType==='ok'?DGI.ok:msgType==='wait'?DGI.sync:DGI.warn)+'</span><div class="tp-dg-note-copy">'+esc(st.msg.replace(/^[✓⚠]\s*/u,''))+'</div></div>':'';
    const stage=dgStage(so);
    if(stage.k==='early')return '<section class="tp-pasc-empty-card tp-dg-early"><span class="tp-pasc-empty-ic">'+DGI.lock+'</span><b>Chưa tới bước duyệt</b><p>Hồ sơ đang "'+esc(stage.t)+'", '+(st.v?'tờ trình trước không còn hiệu lực':'chưa có tờ trình')+'. Khi trình PASC và hồ sơ sang "Chờ duyệt PASC", phần duyệt giấy tờ và duyệt giá sẽ mở.</p>'+(stage.pasc?'<button type="button" class="dt-btn is-main" data-dg-pasc>Tới Làm PASC</button>':'')+'</section>';
    const hs=typeof hsOn==='function'&&hsOn(so)?hsHtml(so,msg):null;
    if(typeof btdHead==='function'){btdHead(so);btdKick(so);}   // b281: tải sẵn tài liệu bồi thường khi đang ở tab Duyệt
    if(hs&&hs.tab==='giay')return hs.top+hs.seg+hs.body+hs.act;
    if(!hs&&st.v&&st.stale&&stage.k==='wait')return (msg?'<section class="tp-dg-notices" aria-label="Trạng thái tờ trình">'+msg+'</section>':'')+'<section class="tp-pasc-empty-card tp-dg-early"><span class="tp-pasc-empty-ic">'+DGI.sync+'</span><b>Hồ sơ đã được trình lại</b><p>'+(st.busy==='load'?'App đang đọc tờ trình mới từ TPAX, xong sẽ hiện hạng mục để duyệt.':'Bản trên app là tờ trình cũ. Đọc tờ trình mới để duyệt.')+'</p><button type="button" class="dt-btn is-main" data-dg-fetch'+dis+'>'+(st.busy==='load'?'Đang đọc…':'Đọc tờ trình mới')+'</button></section>';
    if(!st.v)return (msg?'<section class="tp-dg-notices" aria-label="Trạng thái tờ trình">'+msg+'</section>':'')+'<section class="rb-sec rm-dv-sec tp-rv-sec"><h4><span>Duyệt giá</span></h4><p class="tp-hint">Chưa có dữ liệu tờ trình trên app. Máy trung gian đọc tờ trình đang chờ duyệt của hồ sơ trên TPAX (hạng mục, tiền đề xuất và duyệt từng cột V.tư / N.công / Sơn, tỷ lệ giảm giá, khấu hao), rồi bạn duyệt từng hạng mục ngay trên điện thoại.</p><button type="button" class="dt-btn is-main tp-dg-wide" data-dg-fetch'+dis+'>'+DGI.sync+(st.busy==='load'?'Đang đọc tờ trình…':'Đọc tờ trình từ TPAX')+'</button></section>';
    const wm=dgWrite(so),pro0=!dgRo(so)&&!wm.write&&wm.sure;
    /* b271: không được ghi phương án thì bản nháp sửa giá trên app vô nghĩa: hiện đúng giá TPAX đang lưu (ví dụ dòng đã lỡ về 0 trong nháp) */
    /* b275: tờ trình đã duyệt cũng vậy: hiện giá TPAX, không còn hỏi Lấy giá mới / Giữ giá của tôi */
    if((pro0||st.c?.approved)&&st.lines.length&&!st.lines._stored){st.lines=st.lines.map(D.asStored);st.lines._stored=true;st.vuEdit=[];}
    if(st.c?.approved&&st.conf?.length)st.conf=[];
    const c=st.c,t=D.totals(st.lines),ro=dgRo(so),pro=ro||pro0;
    const approvedMeta=[c.ngay_duyet,c.nsd_duyet].filter(Boolean).map(esc).join(' · ');
    /* b318: cái được duyệt tùy bước hồ sơ: 07/08 mới duyệt phương án sửa chữa, 09-11 mới là hồ sơ bồi thường */
    const sn=Number((/^TPAX\/TTHS\/(\d+)$/.exec(stCode(recBySo[so]))||[])[1]||0),what=sn===7||sn===8?'Phương án sửa chữa đã được duyệt':sn>=9&&sn<=11?'Hồ sơ bồi thường đã được duyệt':'Tờ trình đã được duyệt';
    const turn=!c.approved&&stage.k==='wait'?dgTurnHtml(so):'';
    const lock=turn?turn:ro?'<div class="tp-dg-note is-'+(c.approved?'ok':'info')+'"><span class="tp-dg-note-icon">'+DGI.lock+'</span><div class="tp-dg-note-copy"><b>'+(c.approved?what:'Hồ sơ không ở bước chờ duyệt')+'</b>'+(c.approved?(approvedMeta?'<small>'+approvedMeta+'</small>':''):'<small>'+esc(stage.t||'Chưa rõ trạng thái, hãy đồng bộ lại hồ sơ')+'</small>')+'</div><span class="tp-dg-note-tag">Chỉ xem</span></div>':'';
    const conf=!ro&&st.conf.length?'<div class="tp-dg-conflict"><div class="tp-dg-note is-wait"><span class="tp-dg-note-icon">'+DGI.warn+'</span><div class="tp-dg-note-copy"><b>TPAX đã đổi '+st.conf.length+' hạng mục</b><small>Trùng với hạng mục bạn đã sửa</small></div></div><ul class="tp-dg-conf-items">'+st.conf.slice(0,6).map(x=>'<li>'+esc(x.name)+'</li>').join('')+(st.conf.length>6?'<li class="is-more">+'+(st.conf.length-6)+' hạng mục khác</li>':'')+'</ul><div class="tp-dg-conf-actions"><button type="button" data-dg-conf="new">'+DGI.sync+'Lấy giá mới</button><button type="button" class="is-main" data-dg-conf="keep">'+DGI.lock+'Giữ giá của tôi</button></div></div>':'';
    const wnote=!ro&&!wm.write?'<div class="tp-dg-note is-'+(wm.sure?'info':'wait')+' tp-dg-nowrite"><span class="tp-dg-note-icon">'+DGI.lock+'</span><div class="tp-dg-note-copy"><b>'+(wm.sure?'Không ghi phương án lên TPAX':'Chưa rõ có được ghi phương án không')+'</b><small>'+esc(wm.why+(wm.sure?' Giá chỉ để xem.':' Giá sửa ở đây chỉ ghi khi bạn bật ở bước Hoàn tất.'))+'</small></div><span class="tp-dg-note-tag">'+(wm.sure?'Chỉ duyệt':'Kiểm tra')+'</span></div>':'';
    // Thẻ "đã được duyệt" tách riêng để dgPaint đưa lên trên khối Tài liệu cấp đơn
    const head=c.approved&&lock?'<section class="tp-dg-notices tp-dg-approved" aria-label="Kết quả duyệt">'+lock+'</section>':'',rest=(head?'':lock)+wnote+msg+conf;
    const notices=head+(rest?'<section class="tp-dg-notices" aria-label="Trạng thái tờ trình">'+rest+'</section>':'');
    const vu=c.vu.map(x=>{const e=st.vuEdit.find(y=>y.lh_nv===x.lh_nv&&y.sdt===x.sdt);const n=e?e.so_vu:x.so_vu;return '<button type="button" class="tp-dg-chip" data-dg-vu="'+esc(x.lh_nv+'|'+x.sdt)+'"'+(pro?' disabled':'')+'>Số vụ <b>'+n+'</b>'+(x.tien_mien_thuong?' · khấu trừ '+D.fmt(x.tien_mien_thuong/(x.so_vu||1))+'/vụ':'')+(e&&e.so_vu!==x.so_vu?' · đã sửa':'')+'</button>';}).join('');
    /* b455: nguồn giá kho thu thành một nút chọn nhỏ dưới hàng lọc, đời xe một dòng; trước đây là cả khung riêng phía trên danh sách */
    const KHO=[['','Tất cả'],['C','Chính hãng'],['K','Không chính hãng']],khoL=(KHO.find(x=>x[0]===st.kho)||KHO[0])[1];
    const sub='<section class="tp-dg-kho tp-dg-kho-gon" aria-label="Lọc nguồn giá kho"><details class="tp-kho-dd"><summary aria-label="Nguồn giá kho: '+khoL+'">'+I.layers+'<span>Kho: <b>'+khoL+'</b></span>'+I.down+'</summary><div class="tp-kho-menu" role="group" aria-label="Nguồn giá kho">'+KHO.map(([k,l])=>'<button type="button" data-dg-kho="'+k+'" aria-pressed="'+(st.kho===k)+'">'+l+'</button>').join('')+'</div></details>'+dgYearMini(so,st)+'</section>'+dgWhSum(so,st,D,ro);
    /* b455: bốn bộ lọc + "Đã chỉnh" chung một hàng chip có số dòng */
    const flN=k=>st.lines.filter(l=>k==='all'||D.num(l.p[k])||D.num(l.a[k])).length;
    const only='<label class="tp-dg-onlych"><input type="checkbox" role="switch" data-dg-onlych'+(st.onlyCh?' checked':'')+'>'+I.edit+'<span>Đã chỉnh</span></label>';
    const fl='<div class="tp-dg-fl tp-dg-chips" role="group" aria-label="Lọc loại hạng mục">'+[['all','Tất cả'],['vt','Phụ tùng'],['nc','Nhân công'],['son','Sơn']].map(([k,l])=>'<button type="button" data-dg-f="'+k+'" aria-pressed="'+(st.f===k)+'">'+l+'<em>'+flN(k)+'</em></button>').join('')+only+'</div>';
    const ins=D.insights(st.lines);
    const rlSet=dgRlSet(st),show=st.lines.filter(l=>(st.f==='all'||D.num(l.p[st.f])||D.num(l.a[st.f]))&&(!st.onlyCh||D.changed(l))&&(!st.rlOnly||rlSet.has(l.id)));
    const card=l=>{
      const dsc=D.discount(l),kh=D.khAmt(l),w=ins.get(l.id)||[],pct=D.sum(l.a)?Math.round(dsc*1000/D.sum(l.a))/10:0;
      const pa=l.pa==='T'?'<span class="tp-dg-tag is-thay">Thay thế</span>':l.pa==='S'?'<span class="tp-dg-tag is-sua">Sửa chữa</span>':'';
      const meta=pa||l.sub?'<span class="tp-dg-meta">'+pa+(l.paEdit&&pa?'<span class="tp-dg-pa-ed">Đã đổi</span>':'')+(l.sub?'<span class="tp-dg-severity">'+esc(l.sub)+'</span>':'')+'</span>':'';
      const kc=dgWhChip(so,l,D);
      const rk=rlSet.get(l.id),rlt=rk?'<span class="tp-dg-rlt is-'+rk+'">'+(rk==='new'?'Mới thêm':'Đã đổi')+'</span>':'';
      return '<li class="tp-dg-c'+(l.ok?' is-ok':'')+(l.returned?' is-ret':'')+(D.changed(l)?' is-ch':'')+(rk?' is-rl':'')+'"><button type="button" data-dg-open="'+esc(l.id)+'"><i class="tp-dg-ci">'+(l.returned?DGI.ret:l.ok?DGI.ok:l.stt)+'</i><span class="tp-dg-cm"><b>'+rlt+esc(l.name||'—')+'</b>'+meta+
        (w.length?'<small class="tp-dg-cw">'+DGI.warn+esc(w[0])+(w.length>1?' +'+(w.length-1):'')+'</small>':'')+'</span><span class="tp-dg-cv"><b>'+D.fmt(D.sum(l.a))+'</b>'+(dsc?'<small>giảm '+D.fmt(dsc)+(pct?' ('+pct+'%)':'')+'</small>':'')+(kh?'<small>KH '+D.fmt(kh)+'</small>':'')+(D.sum(l.a)!==D.sum(l.p)?'<small class="tp-dg-dx">ĐX '+D.fmt(D.sum(l.p))+'</small>':'')+'</span>'+kc+'</button></li>';
    };
    const tot='<div class="tp-dg-totalarea">'+(vu?'<div class="tp-dg-vu-row" aria-label="Khấu trừ và số vụ">'+vu+'</div>':'')+dgTotHtml(st,D)+'</div>';
    const list='<section class="rb-sec rm-dv-sec tp-rv-sec tp-dg-list"><div class="tp-dg-listhead"><h4><span>Hạng mục</span><em class="tp-ck-n">'+show.length+'/'+t.n+'</em></h4></div>'+dgSrcHtml(so,st,D)+fl+(hs?'':sub)+'<ol class="tp-dg-ls">'+show.map(card).join('')+'</ol>'+(show.length?'':'<p class="tp-hint">Không có hạng mục phù hợp bộ lọc.</p>')+tot+'</section>';
    const after=st.after==='approved'?'<div class="tp-rv-after"><p>'+DGI.ok+'Đã duyệt hồ sơ trên TPAX.</p><button type="button" class="dt-btn" data-dg-zalo="submitter">'+DGI.zalo+'Gửi người trình qua Zalo</button><button type="button" class="dt-btn tp-zq-after" data-zq-open>'+DGI.zalo+'Gửi file cho cố vấn</button></div>':'';
    const act=ro?'<div class="tp-dg-dock" aria-label="Thao tác hồ sơ"><div class="tp-dg-dock-tools"><button type="button" class="dt-btn" data-dg-zalo="sum">'+DGI.zalo+'Gửi Zalo</button></div></div>':
      '<div class="tp-dg-dock" aria-label="Thao tác duyệt giá">'+after+(st.retry&&!st.busy?'<button type="button" class="dt-btn is-main tp-dg-wide" data-dg-reapprove>'+DGI.shield+'Duyệt lại: '+esc(st.retry.label)+'</button>':'')+'<div class="tp-dg-dock-tools"><button type="button" class="dt-btn" data-dg-reset'+(dis||(pro?' disabled':''))+'>'+DGI.sync+'<span class="tp-dg-act-t"><b>Reset giá</b><small>Về giá đề xuất ban đầu</small></span></button><button type="button" class="dt-btn" data-dg-return'+dis+'>'+DGI.ret+'<span class="tp-dg-act-t"><b>Trả hồ sơ</b><small>Gửi lại người trình</small></span></button><button type="button" class="dt-btn" data-dg-zalo="sum">'+DGI.zalo+'<span class="tp-dg-act-t"><b>Gửi Zalo</b><small>Nhắn tóm tắt hồ sơ</small></span></button></div><button type="button" class="dt-btn is-main tp-dg-dock-done'+(/^(save|approve|guar)$/.test(st.busy||'')?' is-running':'')+'" style="--p:'+(t.n?Math.round(t.ok*100/t.n):0)+'%" data-dg-done'+dis+'>'+DGI.shield+(st.busy==='save'?'Đang lưu lên TPAX…':st.busy==='approve'?'Đang duyệt trên TPAX…':st.busy==='guar'?'Đang gửi bảo lãnh…':pro?'Duyệt hồ sơ':'<span class="tp-dg-done-t"><b>Hoàn tất</b><small>'+t.ok+'/'+t.n+' đã duyệt</small></span>')+'</button><button type="button" class="dt-btn tp-dg-more" data-dg-more aria-expanded="false" aria-label="Thao tác khác"><u></u><u></u><u></u><u></u></button><i class="tp-dg-scrim" data-dg-scrim aria-hidden="true"></i></div>';
    const ds=dgDocs(so),sn2=dgSoatN(so),seg=dgSteps(st.view==='giay'?'giay':'gia',[{k:'giay',l:'Giấy tờ',sub:(sn2?sn2+' cần soát · '+ds.reviewed+'/'+ds.n:ds.reviewed+'/'+ds.n+' đã xem'),cls:ds.miss.length||ds.bad.length?'is-bad':ds.pending.length?'is-wait':'is-ok'},{k:'gia',l:'Duyệt giá',sub:c.approved?'Đã duyệt':t.ok+'/'+t.n+' đã duyệt',cls:c.approved||t.ok===t.n?'is-ok':'is-wait'}]);
    if(hs)return hs.top+hs.seg+list+hs.act;
    return notices+(typeof syBarHtml==='function'?syBarHtml(so):'')+seg+(st.view==='giay'?dgDocsHtml(so,ro):list)+act;
  }
  /* b160: tra kho tự động (như Khung duyệt giá của extension). Mỗi hạng mục có V.tư tải một lần các báo giá cùng tên
     (không phân biệt hoa thường), cùng hãng + dòng xe, năm sản xuất ±2, tối đa 200 dòng mới nhất. Chọn nguồn (theo loại hàng của
     hạng mục hoặc bộ lọc), ưu tiên đúng năm, lấy 50 mẫu, tính trung vị ở máy (DG().whPick) nên đổi bộ lọc không phải tra lại. */
  const dgCatalog=()=>typeof root!=='undefined'?root.TascoSmartSearch?.vehicleCatalog?.()||{brands:[]}: {brands:[]};
  const dgCatalogLoad=async()=>{const c=dgCatalog();if(c.brands?.length)return c;try{return await root.TascoSmartSearch?.loadVehicleCatalog?.()||c;}catch(_){return c;}};
  /* b432: xe tra kho có thể gồm NHIỀU dòng của cùng hãng (anh chọn ở bảng "Xe tra giá kho"). hieus là các khoá dòng xe
     dùng lọc kho; hieu là chuỗi gộp để hiển thị và làm khoá bộ nhớ tạm (đổi tập dòng xe thì tra lại). */
  const dgVeh=(rec,st)=>{
    const R=typeof root!=='undefined'?root.TascoTpaxReview:null,i=R?R.info(rec):{},D=DG(),y=st?.whYear||{},h=rec?.detail?.ho_so||{};
    const hang=D.whVehicleKey(y.brand||D.whVehicleName(i.hang)||D.whVehicleName(h.ten_hang_xe)),cat=st?.whCatalog||dgCatalog();
    const picks=(Array.isArray(y.models)&&y.models.length?y.models:[y.model||(!y.unresolved&&(D.whVehicleName(i.hieu)||D.whVehicleName(h.ten_hieu_xe)))||'']).map(D.whVehicleKey).filter(Boolean);
    const m=D.whVehicleMatch(hang,picks[0]||'',cat);
    const hieus=[...new Set(picks.map(x=>D.whVehicleKey(D.whVehicleMatch(hang,x,cat).model||x)))];
    return {hang:D.whVehicleKey(m.brand||hang),hieu:hieus.join(' + '),hieus,nam:D.whYear(y.year)||D.whYear(i.nam)};
  };
  const dgVehReady=v=>!!(v.hang&&v.hieu&&v.nam);
  const dgYearPhoto=so=>typeof ph!=='undefined'&&ph.so===so&&!ph.busy&&ph.listAt&&Date.now()-ph.listAt<=AN_DOC_AGE?ph.list.filter(x=>(x.loai==='TL'||x.loai==='CPL')&&reqOf(x)?.k==='dk'):[];
  const dgYearSig=photos=>photos.map(x=>[x.bt,x.ten_file,x.ngay,x.so_id_dt].join('|')).sort().join(';');
  function dgYearText(so,st){
    const y=st.whYear||{},v=dgVeh(recBySo[so],st);
    if(y.busy)return 'Đang đọc hãng, dòng xe và năm SX từ đăng kiểm…';
    if(y.note)return y.note;
    if(dgVehReady(v))return [v.hang,v.hieu,v.nam].join(' · ')+' · '+(y.source==='inspection'?'Đăng kiểm':y.source==='manual'?'Đối chiếu tay':'TPAX');
    return 'Chưa xác định '+[!v.hang?'hãng xe':'',!v.hieu?'dòng xe':'',!v.nam?'năm SX':''].filter(Boolean).join(', ')+' · đọc đăng kiểm';
  }
  function dgYearPanel(so,st){
    if(!st.lines.some(dgWhOk))return '';
    const y=st.whYear||{},v=dgVeh(recBySo[so],st),ready=dgVehReady(v),state=y.busy?'wait':y.note?'warn':ready?'ok':'warn';
    const raw=y.rawModel&&!v.hieu?'Số loại trên giấy: '+y.rawModel:'';
    return '<div class="tp-wh-year is-'+state+'"><div class="tp-wh-year-text">'+(y.busy?DGI.sync:ready&&!y.note?DGI.ok:DGI.warn)+'<span>'+esc(dgYearText(so,st))+(raw?'<small>'+esc(raw)+'</small>':'')+(y.note&&ready?'<small>Đang tra '+esc([v.hang,v.hieu,v.nam].join(' · '))+'</small>':'')+'</span></div><div class="tp-wh-year-actions"><button type="button" data-dg-year="read"'+(y.busy?' disabled':'')+'>'+((y.source==='inspection'||y.note)?'Đọc lại':'Đọc đăng kiểm')+'</button><button type="button" data-dg-year="manual">'+(ready?'Chỉnh xe':'Chọn xe')+'</button></div></div>';
  }
  function dgYearCancel(so){
    const st=typeof dgS!=='undefined'?dgS[so]:null,y=st?.whYear;if(!y?.busy)return;
    y.ctl?.abort();const {ctl,busy,tried,...old}=y;st.whYear={...old,note:''};
  }
  function dgYearApply(so,year,source,sig,extra={}){
    const st=dgGet(so);st.whYear?.ctl?.abort();st.whYear={year,source,sig:sig||'',...extra};st.wh=new Map();st.whKey='';
    if(openSo===so){dgPaint();dgWarehouse(so);}
  }
  /* OCR hãng / số loại / năm của đúng giấy đăng kiểm, không suy loại xe từ tem hoặc ảnh tổn thất. */
  async function dgYearRead(so,manual=false){
    const st=dgGet(so),rec=recBySo[so];if(openSo!==so||!rec||st.whYear?.busy)return;
    const photos=dgYearPhoto(so),prev=st.whYear||{};
    if(!photos.length){if(manual){st.whYear={...prev,note:'Chưa có ảnh đăng kiểm. Tải giấy tờ hoặc chọn xe theo giấy.'};dgPaint();}return;}
    const sig=dgYearSig(photos);
    if(!manual&&prev.tried===sig)return;
    if(!root.tascoAiAllowed?.()||!root.TascoAsk?.readVision){st.whYear={...prev,tried:sig,note:'Chưa dùng được AI đọc đăng kiểm. Chọn xe theo giấy.'};dgWhRepaint(so);return;}
    const ctl=new AbortController(),y=st.whYear={...prev,busy:true,tried:sig,ctl,note:''};
    const live=()=>openSo===so&&st.whYear===y&&!ctl.signal.aborted;
    st.wh=new Map();st.whKey='';dgWhRepaint(so);
    try{
      const imgs=[];
      for(const x of photos.slice(0,3)){if(!live())return;try{
        const co=cloudOf(x),src=co?.view||await phFullFor(so,x);
        if(!live())return;imgs.push(await rvDataUrl(src));
      }catch(_){if(!live())return;}}
      if(!live())return;if(!imgs.length)throw Error('Chưa tải được ảnh đăng kiểm.');
      const out=await root.TascoAsk.readVision({prompt:DG().WH_YEAR_PROMPT,intro:'Đọc nhãn hiệu, số loại, năm sản xuất trên giấy kiểm định và đối chiếu biển số/số khung.',images:imgs,label:'Ảnh ',maxTokens:900,timeout:45000,signal:ctl.signal});
      if(!live())return;
      if(dgYearSig(dgYearPhoto(so))!==sig){st.whYear={tried:dgYearSig(dgYearPhoto(so)),note:'Ảnh đăng kiểm đã thay đổi. Đọc lại để đối chiếu.'};return;}
      const i=rec.detail?.ho_so||{},D=DG(),res=D.whInspectionYear(out.text,{plate:rec.bien_xe||i.doi_tuong||i.bien_xe_tmp,vin:i.so_khung},imgs.length);
      const reason={conflict:'Giấy đăng kiểm có thông tin xe khác nhau. Cần đối chiếu.',mismatch:'Giấy đăng kiểm không khớp biển số/số khung. Chưa dùng để tra kho.',uncertain:'Năm trên giấy chưa rõ. Hãy đối chiếu lại.'};
      if(!res.year&&!res.brand&&!res.model)throw Error(reason[res.reason]||'Chưa đọc rõ thông tin xe trên đăng kiểm. Hãy kiểm tra lại.');
      const cat=await dgCatalogLoad();if(!live())return;st.whCatalog=cat;
      const base=dgVeh(rec,{whYear:prev,whCatalog:cat}),rawBrand=res.brand||base.hang,rawModel=res.model||'';
      const m=D.whVehicleMatch(rawBrand,rawModel,cat);
      // Đọc đúng tên trong kho thì dùng ngay. Mã số loại không khớp phải chọn,
      // không đánh đồng mã kỹ thuật với một phiên bản xe khác.
      const brand=D.whVehicleKey(m.brand||rawBrand),sameBrand=!res.brand||D.whVehicleKey(m.brand||res.brand)===base.hang;
      // b432: đăng kiểm khớp đúng một dòng trong kho thì chọn sẵn dòng đó; đọc lại mà giấy không nêu dòng khác thì giữ các dòng đang chọn.
      const retain=!!(base.hieus.length&&sameBrand&&(!rawModel||base.hieus.includes(D.whVehicleKey(rawModel))));
      const models=m.model?[D.whVehicleKey(m.model)]:retain?base.hieus:[],model=models[0]||'';
      const year=res.year||base.nam,unresolved=!model;
      const note=!brand||unresolved?'Cần đối chiếu dòng xe trong kho.':!year?'Chưa đọc rõ năm sản xuất trên đăng kiểm.':'';
      dgYearApply(so,year,'inspection',sig,{brand,model,models,rawBrand,rawModel,unresolved,tried:sig,note});
    }catch(e){if(live())st.whYear={...prev,tried:sig,note:String(e.message||'Chưa đọc được thông tin xe.').slice(0,180)};}
    finally{if(openSo===so){if(st.whYear===y)st.whYear={...prev,tried:sig,note:'Chưa đọc được thông tin xe.'};dgWhRepaint(so);}}
  }
  /* b432: "Xe tra giá kho". Ô Dòng xe là danh sách nổi có ô tìm (cùng kiểu .sc-dd của Mức độ tổn thất, b427): liệt kê mọi dòng
     của hãng đang chọn có trong kho giá, mỗi dòng kèm số phụ tùng (TascoFilterCounts, cùng nguồn đếm với bộ lọc tra cứu) và số
     phụ tùng quanh năm SX ±2 (đúng khoảng năm tra kho). Chọn được nhiều dòng; giá kho lọc theo tất cả dòng đã chọn.
     Dòng khớp từ đăng kiểm / TPAX được chọn sẵn. Chỉ đổi bộ lọc tra kho của app, không ghi gì lên TPAX. */
  function dgYearManual(so){
    if(document.querySelector('.tp-wh-year-sheet'))return;
    const st=dgGet(so),D=DG(),v=dgVeh(recBySo[so],st),y=st.whYear||{},bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-wh-overlay tp-wh-year-sheet';
    const autoTag=y.source==='manual'?'':y.source==='inspection'?'Khớp đăng kiểm':'Khớp TPAX',autoKeys=y.source==='manual'?[]:v.hieus.slice();
    bg.innerHTML='<form class="dr-sheet tp-dg-return-form" role="dialog" aria-modal="true" aria-label="Xe dùng để tra kho"><div class="dr-sheet-h"><h4>Xe tra giá kho<small>Đối chiếu giấy đăng kiểm</small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-dg-return-body"><section class="tp-wh-edit-fields"><label>Hãng xe<input class="tp-in" data-wh-brand value="'+esc(v.hang||y.rawBrand||'')+'" placeholder="Tìm hãng xe" autocomplete="off"></label><div class="tp-wh-choices" data-wh-brands></div><div class="tp-wh-mf"><span class="tp-wh-cap">Dòng xe<em data-wh-mn></em></span><div data-wh-mfield></div>'+(y.rawModel?'<small class="tp-wh-model-hint">Số loại trên giấy: '+esc(y.rawModel)+'</small>':'')+'</div>'+(y.rawModel?'<button type="button" class="tp-wh-suggest" data-wh-ai>Gợi ý dòng xe từ số loại</button>':'')+'<label>Năm sản xuất<input class="tp-in" data-wh-year type="text" inputmode="numeric" maxlength="4" value="'+(v.nam||'')+'" placeholder="VD: 2024" required></label><p data-wh-status class="tp-wh-model-hint" role="status"></p></section><p class="tp-dgd-reason-info">'+DGI.shield+'<span>Chỉ thay đổi bộ lọc giá kho, không ghi lên TPAX.</span></p></div><div class="tp-dg-return-footer"><button type="button" data-x>Hủy</button><button type="submit" disabled>Tra giá kho</button></div></form>';
    const q=s=>bg.querySelector(s),brand=q('[data-wh-brand]'),year=q('[data-wh-year]'),go=q('[type=submit]'),bs=q('[data-wh-brands]'),mf=q('[data-wh-mfield]'),mn=q('[data-wh-mn]'),status=q('[data-wh-status]'),body=q('.tp-dg-return-body'),parent=document.querySelector('.tp-dg-ds'),prior=parent?.inert;
    let closed=false,fit=()=>{},cat=dgCatalog(),suggestions=[],ctl=null,mode='',open=false,mq='',counts=null,picked=v.hieus.slice(),cur={brand:'',models:[]};
    const FC=()=>root.TascoFilterCounts||null,kk=x=>D.whVehicleKey(x);
    const key=e=>{if(e.key!=='Escape')return;e.preventDefault();e.stopPropagation();if(open)return setOpen(false);stop();};
    const reflow=()=>{if(open)float();};
    const stop=()=>{if(closed)return;closed=true;ctl?.abort();fit();document.removeEventListener('keydown',key,true);root.removeEventListener('resize',reflow);root.visualViewport?.removeEventListener('resize',reflow);root.visualViewport?.removeEventListener('scroll',reflow);bg.remove();if(parent)parent.inert=prior;};
    const choices=(a,k,q,exact)=>a.filter(x=>!q||D.fold(x).includes(D.fold(q))).slice(0,8).map(x=>'<button type="button" data-wh-'+k+'="'+esc(x)+'" aria-pressed="'+(x===exact)+'">'+esc(x)+'</button>').join('');
    const num=n=>Number(n||0).toLocaleString('vi-VN');
    /* Số phụ tùng theo dòng: tổng trong kho và số quanh năm SX ±2. Chưa đếm xong thì null (hiện "…"), không chặn việc chọn. */
    const cnt=name=>{
      const fc=FC();if(!fc||!counts||counts.brand!==cur.brand)return null;
      const k=fc.normalize(name),n=D.whYear(year.value),total=counts.rec.hieuCounts?.[k]??0;
      const near=n&&Array.isArray(counts.rec.pairs)?counts.rec.pairs.reduce((s,[h,yr,c])=>s+(fc.normalize(h)===k&&Math.abs(Number(yr)-n)<=2?c:0),0):null;
      return {total,near};
    };
    const loadCounts=b=>{
      const fc=FC();if(!fc||!b||counts?.brand===b)return;
      const have=fc.hasBrand?.(b)?fc.brandCache[fc.normalize(b)]:null;if(have){counts={brand:b,rec:have};return;}
      Promise.resolve(fc.ensureBrand?.(b)).then(rec=>{if(!closed&&rec&&cur.brand===b){counts={brand:b,rec};paintModels();}}).catch(()=>{});
    };
    const sorted=()=>{
      // Gợi ý AI lên đầu, rồi các biến thể cùng gốc với dòng khớp đăng kiểm/TPAX (vd RANGER → RANGER WILDTRAK, RANGER XLS), rồi theo số phụ tùng.
      const k=D.fold(mq),sug=new Set(suggestions),base=(autoKeys[0]||picked[0]||'').split(/\s+/)[0],fam=x=>!!base&&D.fold(x).split(/\s+/)[0]===D.fold(base);
      const a=cur.models.filter(x=>!k||D.fold(x).includes(k)).map((x,i)=>({x,i,c:cnt(x)}));
      return a.sort((p,r)=>(sug.has(r.x)-sug.has(p.x))||(fam(r.x)-fam(p.x))||((r.c?.total??-1)-(p.c?.total??-1))||p.i-r.i);
    };
    const yrs=()=>{const n=D.whYear(year.value);return n?'đời '+(n-2)+'–'+(n+2):'';};
    const optHtml=({x,c})=>{
      const on=picked.includes(x),tag=suggestions.includes(x)?'Gợi ý AI':autoKeys.includes(kk(x))?autoTag:'';
      const sub=[tag?'<i class="tp-wh-tag">'+esc(tag)+'</i>':'',c?(c.near!==null&&yrs()?'<span class="'+(c.near?'':'is-zero')+'">'+num(c.near)+' '+yrs()+'</span>':''):FC()?'<span>Đang đếm…</span>':''].filter(Boolean).join('');
      return '<li><button type="button" role="option" class="sc-dd-opt tp-wh-mdopt'+(on?' on':'')+'" data-wh-mdv="'+esc(x)+'" aria-selected="'+on+'"><i class="tp-wh-ck" aria-hidden="true">'+I.check+'</i><span class="tp-wh-mdt"><b>'+esc(x)+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><em class="tp-wh-mdc'+(c&&!c.total?' is-zero':'')+'" aria-label="'+(c?num(c.total)+' phụ tùng':'đang đếm')+'">'+(c?num(c.total):'…')+'<small>phụ tùng</small></em></button></li>';
    };
    const listHtml=()=>{const a=sorted();return a.length?a.map(optHtml).join(''):'<li class="tp-wh-mdno">Không có dòng xe nào khớp “'+esc(mq)+'”.</li>';};
    const summary=()=>picked.length?picked.join(', '):'Chọn dòng xe trong kho';
    const pickedHtml=()=>picked.map(x=>'<button type="button" data-wh-unpick="'+esc(x)+'" aria-label="Bỏ dòng '+esc(x)+'"><span>'+esc(x)+'</span>'+I.x+'</button>').join('');
    /* Danh sách nổi đè lên phần dưới (bảng giữ chiều cao); đặt theo ô chọn trong khung nhìn, kể cả khi bàn phím mở; dưới hẹp thì bật lên trên. */
    const float=()=>{
      const m=q('.tp-wh-md .sc-dd-menu'),btn=q('[data-wh-mdo]');if(!m||!btn)return;
      const vv=root.visualViewport,vh=vv?vv.height:root.innerHeight,vt=vv?vv.offsetTop:0,r=btn.getBoundingClientRect(),gap=6,edge=10;
      const below=vt+vh-r.bottom-gap-edge,above=r.top-vt-gap-edge,full=Math.min(420,m.scrollHeight+2),up=below<Math.min(full,260)&&above>below;
      const h=Math.max(150,Math.min(full,up?above:below));
      Object.assign(m.style,{left:r.left+'px',width:r.width+'px',maxHeight:h+'px',top:(up?r.top-gap-Math.min(h,m.scrollHeight+2):r.bottom+gap)+'px'});
      m.classList.toggle('up',up);m.classList.add('is-on');
    };
    const menuHtml=()=>'<div class="sc-dd-menu" role="dialog" aria-label="Chọn dòng xe"><div class="tp-wh-mdq" role="search">'+I.search+'<input type="search" data-wh-mdq value="'+esc(mq)+'" placeholder="Tìm dòng xe của '+esc(cur.brand)+'" aria-label="Tìm dòng xe" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"><button type="button" data-wh-mdqx aria-label="Xoá chữ đã gõ"'+(mq?'':' hidden')+'>'+I.x+'</button></div><div class="tp-wh-mdh"><span>'+cur.models.length+' dòng trong kho · chọn được nhiều</span><button type="button" data-wh-mdclr'+(picked.length?'':' hidden')+'>Bỏ chọn</button></div><ul class="tp-wh-mdl" role="listbox" aria-multiselectable="true" aria-label="Dòng xe trong kho giá">'+listHtml()+'</ul><div class="tp-wh-mdf"><button type="button" data-wh-mddone>'+(picked.length?'Xong · '+picked.length+' dòng':'Xong')+'</button></div></div>';
    const fieldHtml=()=>'<div class="sc-dd tp-wh-md"><button type="button" class="sc-dd-btn'+(picked.length?' has-v':'')+'" data-wh-mdo aria-haspopup="listbox" aria-expanded="'+open+'"'+(cur.brand?'':' disabled')+'><b>'+esc(cur.brand?summary():'Chọn hãng trước')+'</b>'+(picked.length>1?'<span class="tp-wh-mdn">'+picked.length+'</span>':'')+I.down+'</button>'+(open?menuHtml():'')+'</div><div class="tp-wh-picked" data-wh-picked>'+(picked.length>1?pickedHtml():'')+'</div>';
    /* Vẽ lại phần danh sách mà không thay ô tìm đang gõ (iOS giữ bàn phím). */
    const paintModels=()=>{
      if(closed||mode!=='dd')return;
      const ul=q('.tp-wh-mdl');
      if(!ul||!open){const y0=body.scrollTop;mf.innerHTML=fieldHtml();body.scrollTop=y0;if(open)float();}
      else{
        const sc=ul.scrollTop;ul.innerHTML=listHtml();ul.scrollTop=sc;
        const b=q('[data-wh-mdo]');b.classList.toggle('has-v',!!picked.length);b.querySelector('b').textContent=summary();
        b.querySelector('.tp-wh-mdn')?.remove();if(picked.length>1)b.querySelector('b').insertAdjacentHTML('afterend','<span class="tp-wh-mdn">'+picked.length+'</span>');
        q('[data-wh-picked]').innerHTML=picked.length>1?pickedHtml():'';
        const d=q('[data-wh-mddone]');d.textContent=picked.length?'Xong · '+picked.length+' dòng':'Xong';
        const c=q('[data-wh-mdclr]');c.hidden=!picked.length;float();
      }
      mn.textContent=picked.length>1?' · '+picked.length+' dòng':'';
    };
    const setOpen=o=>{if(o&&!cur.models.length)return;open=o;mq='';const y0=body.scrollTop;mf.innerHTML=fieldHtml();body.scrollTop=y0;if(open)float();else q('[data-wh-mdo]')?.focus({preventScroll:true});};
    const sync=()=>{
      const m=D.whVehicleMatch(brand.value,'',cat),available=!!cat.brands?.length;
      bs.innerHTML=choices((cat.brands||[]).map(b=>b.name),'brand-pick',m.brand?'':brand.value,m.brand);
      if(m.brand)bs.innerHTML=choices([m.brand],'brand-pick','',m.brand);
      const was=cur.brand;cur={brand:m.brand,models:m.models};
      // Dòng đã chọn phải có trong danh mục của hãng đang chọn; đổi tên về đúng cách viết trong kho.
      if(available&&m.brand)picked=[...new Set(picked.map(p=>m.models.find(x=>kk(x)===kk(p))).filter(Boolean))];
      if(was!==m.brand)open=false;
      if(m.brand)loadCounts(m.brand);
      const want=available?'dd':'in';
      if(mode!==want||was!==m.brand){mode=want;mf.innerHTML=want==='dd'?fieldHtml():'<input class="tp-in" data-wh-model value="'+esc(v.hieu||'')+'" placeholder="Nhập đúng tên dòng xe" autocomplete="off" aria-label="Dòng xe">';}
      else paintModels();
      mn.textContent=mode==='dd'&&picked.length>1?' · '+picked.length+' dòng':'';
      const free=D.whVehicleName(q('[data-wh-model]')?.value);
      go.disabled=!(D.whYear(year.value)&&(available?m.brand&&picked.length:D.whVehicleName(brand.value)&&free));
      go.textContent=available&&picked.length>1?'Tra giá kho · '+picked.length+' dòng':'Tra giá kho';
      if(!ctl)status.textContent=available?(m.brand&&picked.length?'Đã khớp danh mục kho'+(picked.length>1?' · lọc theo '+picked.length+' dòng xe':''):!m.brand?'Chọn hãng có trong kho':'Chọn ít nhất một dòng xe có trong kho'):'Chưa tải danh mục; nhập đúng tên để chỉ tra khớp chính xác.';
    };
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return stop();
      // Bấm ra ngoài danh sách thì đóng lại, vẫn xử lý tiếp thao tác vừa bấm.
      if(open&&!e.target.closest('.tp-wh-md')){open=false;mf.innerHTML=fieldHtml();}
      const b=e.target.closest('[data-wh-brand-pick]');
      if(b){ctl?.abort();brand.value=b.dataset.whBrandPick;picked=[];suggestions=[];sync();return;}
      if(e.target.closest('[data-wh-mdo]'))return setOpen(!open);
      if(e.target.closest('[data-wh-mddone]'))return setOpen(false);
      if(e.target.closest('[data-wh-mdqx]')){mq='';const i=q('[data-wh-mdq]');if(i){i.value='';i.focus({preventScroll:true});}q('[data-wh-mdqx]').hidden=true;return paintModels();}
      if(e.target.closest('[data-wh-mdclr]')){picked=[];return sync();}
      const o=e.target.closest('[data-wh-mdv]');if(o){const x=o.dataset.whMdv;picked=picked.includes(x)?picked.filter(p=>p!==x):picked.concat(x);return sync();}
      const u=e.target.closest('[data-wh-unpick]');if(u){picked=picked.filter(p=>p!==u.dataset.whUnpick);return sync();}
      const ai=e.target.closest('[data-wh-ai]');if(!ai||ctl)return;
      const selected=D.whVehicleMatch(brand.value,'',cat);if(!selected.brand||!selected.models.length){status.textContent='Chọn hãng trước khi lấy gợi ý.';return;}
      if(!root.TascoAsk?.suggestInspectionModels){status.textContent='Chưa dùng được AI; tìm và chọn dòng xe.';return;}
      const c=ctl=new AbortController();ai.disabled=true;status.textContent='Đang đối chiếu mã số loại…';
      try{const list=await root.TascoAsk.suggestInspectionModels({brand:selected.brand,model:y.rawModel,models:selected.models},{signal:c.signal});if(closed||c.signal.aborted)return;suggestions=list.map(x=>x.model).filter(x=>selected.models.includes(x));ctl=null;sync();if(suggestions.length)setOpen(true);status.textContent=suggestions.length?'Gợi ý AI nằm đầu danh sách, hãy xác nhận đúng xe trước khi tra.':'Không có gợi ý chắc chắn; chọn dòng xe thủ công.';}
      catch(_){if(!closed)status.textContent='Chưa lấy được gợi ý. Chọn dòng xe thủ công.';}finally{if(!closed){ctl=null;ai.disabled=false;}}
    });
    bg.addEventListener('input',e=>{
      if(e.target===brand){ctl?.abort();suggestions=[];picked=[];return sync();}
      if(e.target===year)return sync();
      if(e.target.matches('[data-wh-mdq]')){mq=e.target.value;q('[data-wh-mdqx]').hidden=!mq;return paintModels();}
      if(e.target.matches('[data-wh-model]')){ctl?.abort();sync();}
    });
    body.addEventListener('scroll',reflow,{passive:true});
    bg.addEventListener('submit',e=>{
      e.preventDefault();const n=D.whYear(year.value),m=D.whVehicleMatch(brand.value,'',cat),live=!!cat.brands?.length;
      const b=live?m.brand:D.whVehicleName(brand.value),models=live?picked.filter(x=>m.models.includes(x)):[D.whVehicleName(q('[data-wh-model]')?.value)].filter(Boolean);
      if(!n||!b||!models.length||openSo!==so)return;stop();dgYearApply(so,n,'manual','',{brand:b,model:models[0],models});
    });
    if(parent)parent.inert=true;document.body.appendChild(bg);document.addEventListener('keydown',key,true);
    root.addEventListener('resize',reflow);root.visualViewport?.addEventListener('resize',reflow);root.visualViewport?.addEventListener('scroll',reflow);
    fit=rpPickerViewport(bg);sync();swipeClose(bg,stop,()=>!bg.classList.contains('is-keyboard')&&!open);
    dgCatalogLoad().then(c=>{if(!closed){cat=c;st.whCatalog=c;sync();}});
  }
  const dgWhOk=l=>DG().num(l.p.vt)>0&&!!l.name;
  function dgWh(so,l){
    const st=dgGet(so),veh=dgVeh(recBySo[so],st);if(st.whYear?.busy||!dgVehReady(veh)||(st.whKey&&st.whKey!==[veh.hang,veh.hieu,veh.nam].join('|')))return undefined;const v=st.wh.get(l.id);if(v==='…'||v===undefined)return v;if(!Array.isArray(v))return 0;
    return DG().whPick(v,{nam:dgVeh(recBySo[so],st).nam,ch:st.kho||l.ch,strict:!!st.kho})||0;
  }
  const dgWhStat=so=>l=>{const s=dgWh(so,l);return s&&s!=='…'?s:null;};
  /* Thẻ giá kho: toàn bộ thẻ xem chi tiết; áp giá vẫn là thao tác riêng. */
  function dgWhRef(so,l,lk){
    const D=DG(),st=dgGet(so),wh=dgWh(so,l),icon=I.search;
    if(st.whYear?.busy||!dgVehReady(dgVeh(recBySo[so],st)))return '<div class="tp-wh-card tp-wh-year-detail">'+dgYearPanel(so,st)+'</div>';
    if(wh==='…'||wh===undefined)return '<div class="tp-wh-card tp-wh-empty" role="status">'+icon+'<span>Đang tra giá kho…</span></div>';
    if(!wh)return '<div class="tp-wh-card tp-wh-empty">'+icon+'<span>Chưa có giá kho phù hợp với hạng mục này và cùng dòng xe'+(dgVeh(recBySo[so],st).nam?', năm sản xuất ±2 năm':'')+'.</span></div>';
    const c=D.whCompare(l,wh),src=wh.kind?D.khFilter(wh.kind):'Mọi nguồn';
    return '<section class="tp-wh-card" aria-label="Giá kho"><button type="button" class="tp-wh-open" data-dg-wh-results aria-label="Xem '+wh.n+' mẫu giá kho">'+
      '<span class="tp-wh-head"><i>'+icon+'</i><span><b>Giá kho</b><small>'+esc([src,D.whYears(wh),st.whYear?.source==='inspection'?'Đăng kiểm':st.whYear?.source==='manual'?'Đối chiếu tay':'TPAX'].filter(Boolean).join(' · '))+'</small></span><em>'+wh.n+' mẫu</em>'+I.chev+'</span>'+
      '<span class="tp-wh-metrics"><span><small>Gần nhất'+(wh.old?' · giá cũ':'')+'</small><b>'+D.fmt(wh.latest)+' <i>đ</i></b></span><span><small>Trung vị</small><b>'+D.fmt(wh.median)+' <i>đ</i></b></span></span>'+
      (c&&l.sl>1?'<span class="tp-wh-qty">Trung vị × '+esc(l.sl)+' = <b>'+D.fmt(c.ref)+' đ</b></span>':'')+
      (c&&c.high?'<span class="tp-wh-warning">'+DGI.warn+'<span>Vật tư cao hơn kho <b>'+D.fmt(c.over)+' đ</b></span></span>':'')+
      '</button>'+(lk||!c?'':'<div class="tp-wh-action"><button type="button" data-dg-wh="'+c.ref+'">Áp giá kho cho vật tư</button></div>')+'</section>';
  }
  /* Xem kết quả của chính lần tra đang hiển thị, kể cả khi hạng mục đã khoá.
     Không tự áp giá, không yêu cầu dữ liệu mới. */
  function dgWhResults(so,l,parent){
    const D=DG(),wh=dgWh(so,l);if(!wh||wh==='…'||document.querySelector('.tp-wh-overlay'))return;
    const entries=wh.matches||[],v=dgVeh(recBySo[so],dgGet(so));
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-wh-overlay';
    let showAll=false,closed=false;
    const date=x=>x?new Date(x).toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit',year:'numeric'}):'Chưa rõ ngày';
    const list=()=>entries.filter(x=>showAll||x.selected).map(x=>'<li class="tp-wh-row"><span><b>'+esc(x.garage||'Chưa có tên gara')+'</b><small>'+esc([date(x.date),D.khFilter(x.kind)||'Chưa rõ nguồn',x.year?'SX '+x.year:'Chưa rõ năm'].filter(Boolean).join(' · '))+'</small>'+(x.name&&D.fold(x.name)!==D.fold(l.name)?'<small>'+esc(x.name)+'</small>':'')+'</span><span><b>'+D.fmt(x.price)+' đ</b><small class="'+(x.used?'is-used':'')+'">'+(x.used?'Tính trung vị':x.selected?'Giá lệch · loại khỏi trung vị':'Ngoài nhóm tham chiếu')+'</small></span></li>').join('');
    bg.innerHTML='<div class="dr-sheet tp-wh-sheet" role="dialog" aria-modal="true" aria-labelledby="tp-wh-title"><div class="dr-sheet-h"><div class="tp-wh-title"><i>'+I.search+'</i><h4 id="tp-wh-title">Kết quả giá kho<small>'+esc(l.name||'Hạng mục')+'</small></h4></div><button type="button" data-wh-close data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-wh-body"><div class="tp-wh-context">'+esc([v.hang,v.hieu,v.nam||''].filter(Boolean).join(' · '))+'</div><div class="tp-wh-metrics"><span><small>Gần nhất</small><b>'+D.fmt(wh.latest)+' <i>đ</i></b></span><span><small>Trung vị</small><b>'+D.fmt(wh.median)+' <i>đ</i></b></span></div>'+
      '<p class="tp-wh-note">'+esc([wh.kind?D.khFilter(wh.kind):'Mọi nguồn',D.whYears(wh)].filter(Boolean).join(' · '))+' · '+wh.usedCount+'/'+wh.n+' mẫu tính trung vị. '+(wh.usedCount<wh.n?'Loại giá lệch quá 50% khỏi trung vị ban đầu. ':'')+'Giá theo từng đơn vị, mới nhất trước.</p>'+
      '<div class="tp-wh-tabs" role="group" aria-label="Nhóm kết quả"><button type="button" data-wh-group="selected" aria-pressed="true">Tham chiếu <b>'+wh.n+'</b></button><button type="button" data-wh-group="all" aria-pressed="false">Tất cả tìm thấy <b>'+entries.length+'</b></button></div>'+
      '<div class="tp-wh-listhead"><span>Gara / Ngày báo giá</span><span>Giá duyệt (đ)</span></div><ol class="tp-wh-results" data-wh-list>'+list()+'</ol></div></div>';
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
    const inert=parent.inert;
    const close=()=>{if(closed)return;closed=true;document.removeEventListener('keydown',key,true);bg.remove();parent.inert=inert;parent.querySelector('[data-dg-wh-results]')?.focus({preventScroll:true});};
    parent.inert=true;
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-wh-close]'))return close();
      const b=e.target.closest('[data-wh-group]');if(!b)return;
      showAll=b.dataset.whGroup==='all';bg.querySelectorAll('[data-wh-group]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));bg.querySelector('[data-wh-list]').innerHTML=list();
    });
    document.addEventListener('keydown',key,true);document.body.appendChild(bg);bg.querySelector('[data-wh-close]').focus({preventScroll:true});swipeClose(bg,close);
  }
  /* b160: dòng tóm tắt tra kho tự động + nút áp giá kho cho các dòng cao hơn kho */
  function dgWhSum(so,st,D,ro){
    const L=st.lines.filter(dgWhOk);if(!L.length||st.whYear?.busy||!dgVehReady(dgVeh(recBySo[so],st)))return '';
    const done=L.filter(l=>{const v=st.wh.get(l.id);return v!==undefined&&v!=='…';}).length,has=L.filter(l=>{const wh=dgWh(so,l);return wh&&wh!=='…';}).length,hi=D.whHigh(st.lines,dgWhStat(so));
    return '<div class="tp-dg-whsum" role="status"><span>'+(done<L.length?'Đang tra kho '+done+'/'+L.length+' hạng mục có V.tư':'Đã tra kho '+L.length+' hạng mục có V.tư, '+has+' có giá')+(hi.list.length?' · <b>'+hi.list.length+' cao hơn giá kho</b>, chênh '+D.fmt(hi.over)+' đ':'')+'</span>'+(hi.list.length&&!ro?'<button type="button" data-dg-whall>Áp giá kho</button>':'')+'</div>';
  }
  function dgWhChip(so,l,D){
    if(!dgWhOk(l))return '';const s=dgWh(so,l);
    if(s==='…')return '<span class="tp-dg-kc is-wait">Đang tra kho…</span>';if(!s)return '';
    const c=D.whCompare(l,s);return c?'<span class="tp-dg-kc'+(c.high?' is-high':'')+'"><span class="tp-dg-kc-price">'+I.search+'<span>Kho</span><strong>'+D.fmt(c.ref)+'</strong></span>'+(c.high?'<span class="tp-dg-kc-diff" title="Vật tư đang duyệt cao hơn kho" aria-label="Cao hơn kho '+D.fmt(c.over)+' đồng">+ '+D.fmt(c.over)+'</span>':'')+'</span>':'';
  }
  /* b136: khung tổng chi tiết — từng khoản từ tổng đề xuất xuống số tiền bồi thường (đối chiếu số TPAX đang lưu) */
  function dgTotHtml(st,D){
    const b=D.breakdown(st.lines,st.c,st.vuEdit),f=D.fmt;
    const row=(dt,dd,cls,sub)=>'<div'+(cls?' class="'+cls+'"':'')+'><dt>'+dt+(sub?'<small>'+sub+'</small>':'')+'</dt><dd>'+dd+'</dd></div>';
    const neg=v=>v?'− '+f(v):'0';
    const cutTxt=D.COLS.filter(k=>b.cut[k]).map(k=>D.COL_L[k]+' '+f(b.cut[k])).join(' · ');
    const mtSub=b.mtRows.length?b.mtRows.map(r=>r.so_vu+' vụ × '+f(r.per)).join(' · ')+(b.mtEst?' (ước tính, số vụ đã sửa)':''):'';
    let h='<dl class="tp-rv-tot tp-dg-tot">'+
      row('Tổng đề xuất',f(b.dx))+
      '<div class="tp-dg-tsep"></div>'+
      row('V.tư',f(b.by.vt),'is-sub')+row('N.công',f(b.by.nc),'is-sub')+row('Sơn',f(b.by.son),'is-sub')+
      row('Tổng duyệt',f(b.duyet),'is-mid',b.duyet!==b.dx?'chênh '+(b.duyet-b.dx>0?'+':'')+f(b.duyet-b.dx)+' so với đề xuất':'')+
      row('Giảm giá',neg(b.giam),'is-ded',cutTxt)+
      row('Sau giảm giá',f(b.duyet-b.giam),'is-mid')+
      row('Khấu hao',neg(b.kh),'is-ded',b.kh?'chỉ dòng Thay thế, tính trên V.tư sau giảm':'')+
      row('Giảm trừ',neg(b.other[0].v),'is-ded',b.other[0].byRate?(b.other[0].rate!=null?b.other[0].rate.toLocaleString('vi-VN')+'% theo người trình, tính trên giá đang duyệt':'theo tỷ lệ từng hạng mục'):b.hasTpax?'theo TPAX':'')+
      b.other.slice(1).filter(x=>x.v).map(x=>row(x.label,neg(x.v),'is-ded',x.byRate?'theo tỷ lệ từng hạng mục':'theo TPAX')).join('')+
      row('Khấu trừ (miễn thường)',neg(b.mt),'is-ded',mtSub)+
      (b.thue?row('Thuế',f(b.thue),'','theo TPAX'):'')+
      row('Số tiền bồi thường',f(b.bt)+' đ','is-sum')+
      '</dl>';
    /* b455: mặc định chỉ hiện 3 số chính, bấm Xem chi tiết mới mở đủ các khoản */
    {const ded=Math.max(0,b.duyet-b.truocThue),open=!!st.totOpen;
      h='<div class="tp-dg-tsum'+(open?' is-open':'')+'"><div class="tp-dg-tsum-g"><div><small>Tổng duyệt</small><b>'+f(b.duyet)+'</b></div><div class="is-ded"><small>Giảm · khấu trừ</small><b>'+(ded?'− '+f(ded):'0')+'</b></div><div class="is-main"><small>Bồi thường</small><b>'+f(b.bt)+'<i>đ</i></b></div></div><button type="button" class="tp-dg-tmore" data-dg-tot aria-expanded="'+open+'"><span>'+(open?'Thu gọn':'Xem chi tiết')+'</span>'+I.down+'</button></div>'+h.replace('<dl class="tp-rv-tot tp-dg-tot">','<dl class="tp-rv-tot tp-dg-tot'+(open?' is-open':'')+'"'+(open?'':' hidden')+'>');}
    if(b.hasTpax&&Math.abs(b.diff)>1)h+='<p class="tp-dg-tnote">TPAX đang lưu bồi thường <b>'+f(b.tpaxBt)+' đ</b>. Chênh '+(b.diff>0?'+':'')+f(b.diff)+' đ do giá đang chỉnh trên app, sẽ ghi khi Hoàn tất.</p>';
    else if(b.hasTpax)h+='<p class="tp-dg-tnote">Khớp số bồi thường TPAX đang lưu.</p>';
    const cp=b.chi_phi,cps=[['Cẩu',cp.cau],['Kéo',cp.keo],['Khác',cp.khac]].filter(x=>x[1]);
    if(cps.length)h+='<p class="tp-dg-tnote">Chi phí trên bảng giá: '+cps.map(x=>x[0]+' '+f(x[1])).join(' · ')+'.</p>';
    return h;
  }
  /* b138: phần "Duyệt giấy tờ" — 9 giấy tờ bắt buộc như tab Duyệt giấy tờ của Khung duyệt giá (extension) */
  /* REQ / reqOf là danh sách giấy tờ bắt buộc dùng chung với tab Giấy tờ (khai báo ở phần ảnh hồ sơ) */
  const dgReq=()=>typeof REQ_ALL!=='undefined'?REQ_ALL:[];
  /* b388: TPAX tự ghi "Đã bổ sung" (trang_thai D) cho mục giấy tờ có tệp, kể cả PDF mà danh sách ảnh không có */
  function docFiled(so,k){
    const ma=typeof DOCMA!=='undefined'&&DOCMA[k]?'TPAX/GTTL/'+DOCMA[k]:'',l=typeof recBySo!=='undefined'?recBySo[so]?.detail?.ho_so_giay_to:null;
    return !!ma&&Array.isArray(l)&&l.some(x=>x&&x.ma_hs===ma&&x.trang_thai==='D'&&x.trang_thai_xoa!=='C');
  }
  function sysPdfStatus(so,k){
    if(!['tb','bb','gcn','bg'].includes(k))return {present:false,n:0};
    const known=typeof pdfVerified!=='undefined'?pdfVerified.get(so+'|'+k):null,n=known&&Date.now()-known.at<20*60000?known.n:0;
    /* b424: trước đây bg luôn n:0 nên PDF báo giá không bao giờ có ô xem ở tab Giấy tờ / Duyệt giấy tờ */
    if(k==='bg')return {present:docFiled(so,k)||!!n,n};
    if(k==='gcn'){
      // b220: GCN chỉ tính "có" khi đã lấy được PDF gốc theo hợp đồng; số GCN đồng bộ về chỉ để hiển thị, không tự coi là đủ.
      const c=typeof contractGcn==='function'?contractGcn(so):{gcn:'',hd:''},pull=n?null:(typeof gcnPull!=='undefined'?gcnPull.get(so):null);
      const filed=typeof gcnFiled==='function'&&gcnFiled(so),save=typeof gcnFile!=='undefined'?gcnFile.get(so):null;
      return {present:!!n||filed,n,no:c.gcn,hd:c.hd,busy:pull?.state==='busy',err:pull?.state==='error'?String(pull.msg||''):'',filed,save};
    }
    const G=typeof root!=='undefined'?root.TascoTpaxGcn:null,rec=typeof recBySo!=='undefined'?recBySo[so]:null;
    return {present:!!n||!!G?.supplemented(rec,k),n};
  }
  /* b225: hàng "Lưu vào mục trên TPAX" dưới nút xem GCN; ẩn khi mục đã có tài liệu, đang lấy PDF, hoặc hợp đồng không có PDF */
  function gcnSaveBtn(p){
    const s=p.save?.state;if(s!=='busy'&&(p.filed||p.busy||(!p.n&&(p.err||!(p.no||p.hd)))))return '';
    const [title,sub]=s==='busy'?['Đang lưu lên TPAX','Máy trung gian đang lấy PDF và tải vào mục']:s==='error'?['Lưu lại lên TPAX',p.save.msg]:['Lưu vào mục trên TPAX','Tự lấy PDF, lưu vào Giấy chứng nhận bảo hiểm'];
    return '<button type="button" class="tp-sys-pdf tp-sys-gcn tp-gcn-save is-'+(s||'idle')+'" data-gcn-save'+(s==='busy'?' disabled aria-busy="true"':'')+'><i>'+(s==='busy'?'<i class="tp-docup-spin" aria-hidden="true"></i>':I.up)+'</i><span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span></button>';
  }
  function sysPdfButton(so,k){
    if(k==='gcn'){
      // b220: nút GCN theo hợp đồng: đang lấy / xem bản đã lấy / lấy lại khi lỗi / lấy thủ công.
      const p=sysPdfStatus(so,k),no=p.no?'Số GCN '+p.no:p.hd?'Hợp đồng '+p.hd:'';
      const [state,title,sub]=p.n?['ok','Xem GCN từ hợp đồng',[no,p.save?.state==='done'?'Đã lưu vào mục':p.filed?'Mục trên TPAX đã có':p.n>1?p.n+' PDF gốc':'PDF gốc từ TPAX'].filter(Boolean).join(' · ')]:p.busy?['busy','Đang lấy GCN từ hợp đồng',[no,'chờ máy trung gian'].filter(Boolean).join(' · ')]:p.err?['error','Lấy lại GCN từ hợp đồng',p.err]:['idle','Lấy GCN từ hợp đồng',no||'Tìm giấy chứng nhận theo hợp đồng trên TPAX'];
      return '<button type="button" class="tp-sys-pdf tp-sys-gcn is-'+state+'" data-gcn-pdf="gcn"'+(p.busy?' aria-busy="true"':'')+'><i>'+(p.busy?'<i class="tp-docup-spin" aria-hidden="true"></i>':TI.hop_dong)+'</i><span><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></span>'+I.chev+'</button>'+gcnSaveBtn(p);
    }
    return '';
  }
  /* b258: chỉ hiện PDF khi đã lấy được tệp thật; hiện thành một ô cùng cỡ, nằm cạnh ảnh */
  function sysPdfTile(so,k){
    const n=sysPdfStatus(so,k).n;if(!n)return '';
    const l=k==='gcn'?'Xem GCN từ hợp đồng':k==='tb'?'Xem PDF thông báo tai nạn':k==='bg'?'Xem PDF báo giá':'Xem PDF biên bản giám định';
    return '<button type="button" class="tp-pdf-tile" data-gcn-pdf="'+k+'" aria-label="'+l+'" title="'+l+'"><i>PDF</i><small>'+(n>1?n+' tệp':'Xem')+'</small></button>';
  }
  function sysPdfMedia(so,k,cls,thumbs,attr){
    const tile=sysPdfTile(so,k),inner=thumbs+tile;
    /* GCN: có PDF thì kèm nút lưu vào mục; chưa có cả ảnh lẫn PDF mới cần nút lấy từ hợp đồng */
    const act=k!=='gcn'?'':tile?gcnSaveBtn(sysPdfStatus(so,k)):thumbs?'':sysPdfButton(so,k);
    return (inner?'<div class="'+cls+'"'+(attr||'')+'>'+inner+'</div>':'')+act;
  }
  function dgDocHave(so){const have={},by={},system={};if(typeof reqOf!=='function')return {have,by,system};(ph.so===so?ph.list:[]).filter(isDocPh).forEach(x=>{const q=(x.loai==='TL'||x.loai==='CPL'?docOf(x):xOf(x));if(q){have[q.k]=(have[q.k]||0)+1;(by[q.k]=by[q.k]||[]).push(x);}});for(const k of ['tb','bb','gcn','bg']){const p=sysPdfStatus(so,k);system[k]=p;if(p.present&&!have[k])have[k]=1;}return {have,by,system};}
  function dgDocs(so){const st=dgGet(so),h=dgDocHave(so);return DG().docState(dgReq(),h.have,st.docs);}
  /* b301: đầu khối chứng từ: biểu tượng, tên khối và vòng tiến độ (thay hàng số đếm hợp lệ / chưa hợp lệ) */
  function dgdHead(title,aria,done,total,pct){
    const full=total>0&&done>=total;
    return '<div class="tp-dgd-hero'+(full?' is-full':'')+'"><span class="tp-dgd-ring" style="--p:'+pct+'" role="progressbar" aria-label="'+aria+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'">'+(full?DGI.ok:'<b>'+pct+'<i>%</i></b>')+'</span>'+
      '<div><h4>'+title+'</h4><small><b>'+done+'/'+total+'</b> đã soát</small></div></div>';
  }
  function dgDocsHtml(so,ro){
    const st=dgGet(so),D=DG(),h=dgDocHave(so),ds=D.docState(dgReq(),h.have,st.docs);
    if((ph.so!==so||!ph.list.length)&&(ph.busy||!Object.values(h.system||{}).some(p=>p.present)))return '<section class="rb-sec rm-dv-sec tp-rv-sec"><h4><span>Duyệt giấy tờ</span></h4><p class="tp-hint">'+(ph.busy?'Đang tải giấy tờ từ TPAX…':'Chưa có ảnh giấy tờ của hồ sơ trên app.')+'</p>'+(ph.busy?'':'<button type="button" class="dt-btn is-main tp-dg-wide" data-ph-load>Tải giấy tờ từ TPAX</button>')+'</section>';
    const pct=ds.n?Math.round(ds.reviewed*100/ds.n):0;
    const sum='<div class="tp-dgd-summary">'+(typeof chkAllHtml==='function'?chkAllHtml(so,dgdHead('Giấy tờ bắt buộc','Tiến độ soát giấy tờ',ds.reviewed,ds.n,pct)):'<div class="tp-dgd-bar">'+dgdHead('Giấy tờ bắt buộc','Tiến độ soát giấy tờ',ds.reviewed,ds.n,pct)+'</div>')+'</div>';
    const row=r=>{
      const a=h.by[r.k]||[],p=h.system?.[r.k]||{},dis=ro?' disabled':'',cls=r.mark||(r.have?'wait':'no');
      const label=r.mark==='ok'?'Hợp lệ':r.mark==='bad'?'Chưa hợp lệ':r.have?'Chưa soát':'Chưa có';
      return '<article class="tp-dgd-r is-'+cls+'"><div class="tp-dgd-h"><span><b>'+esc(r.l)+'</b><small>'+ (a.length?a.length+' ảnh trên TPAX'+(p.present?' · Có tài liệu hệ thống':''):r.k==='gcn'&&p.filed?'Đã có tài liệu trong mục trên TPAX':r.k==='gcn'&&p.n?'PDF giấy chứng nhận theo hợp đồng':p.n?p.n+' PDF trên TPAX':p.present?'TPAX đã bổ sung tài liệu':r.k==='gcn'&&p.busy?'Đang lấy GCN từ hợp đồng':'Chưa có ảnh trên TPAX')+'</small></span><em class="tp-dgd-status is-'+cls+'">'+(r.mark==='ok'?DGI.ok:r.mark==='bad'?DGI.warn:'')+label+'</em></div>'+
        sysPdfMedia(so,r.k,'tp-ck-ph tp-dgd-ph',a.map((x,i)=>phBtn(x,i,'s')).join(''),' aria-label="Ảnh '+esc(r.l)+'"')+
        (r.mark==='bad'?'<div class="tp-dgd-reason">'+DGI.warn+'<span>'+esc(r.note||'Chưa nhập lý do')+'</span>'+(!ro?'<button type="button" data-dgd-edit="'+esc(r.k)+'" aria-label="Sửa lý do '+esc(r.l)+'">'+I.edit+'</button>':'')+'</div>':'')+
        '<div class="tp-dgd-act" role="group" aria-label="Đánh giá '+esc(r.l)+'"><button type="button" class="tp-dgd-b is-ok" data-dgd-m="'+r.k+'|ok" aria-pressed="'+(r.mark==='ok')+'"'+dis+'>'+DGI.ok+'Hợp lệ</button><button type="button" class="tp-dgd-b is-bad" data-dgd-m="'+r.k+'|bad" aria-pressed="'+(r.mark==='bad')+'"'+dis+'>'+DGI.warn+'Chưa hợp lệ</button></div></article>';
    };
    /* b406: người dùng bỏ dòng chú thích cuối danh sách giấy tờ cho gọn */
    return '<section class="tp-dgd" aria-label="Giấy tờ bắt buộc">'+sum+'<div class="tp-dgd-list"><i data-vd-slot hidden></i>'+ds.rows.map(row).join('')+'</div></section>';
  }
  /* Mở bản nháp lý do; chỉ đổi đánh giá khi người dùng bấm Lưu. */
  function dgDocReason(k,opt){
    const so=openSo,st=dgGet(so),D=DG(),hs=typeof hsOn==='function'&&hsOn(so),lock=()=>hs?hsDocRo(so):!st.c||dgRo(so),r=hs?hsRow(so,k):dgDocs(so).rows.find(x=>x.k===k);
    if(!r||lock()||document.querySelector('.tp-dgd-reason-sheet'))return;
    const ai=typeof chkNotes==='function'?chkNotes(so,k):[],tips=ai.concat(r.notes.filter(n=>!ai.includes(n)));
    const chip=(n,i)=>'<button type="button" data-dgd-suggestion="'+i+'">'+esc(n)+'</button>';
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-dg-return-sheet tp-dgd-reason-sheet';
    bg.innerHTML='<form class="dr-sheet tp-dg-return-form tp-dgd-reason-form" role="dialog" aria-modal="true" aria-labelledby="tp-dgd-reason-title"><div class="dr-sheet-h"><div class="tp-dg-return-heading"><span class="tp-dg-return-icon">'+DGI.warn+'</span><div><h4 id="tp-dgd-reason-title">Giấy tờ chưa hợp lệ</h4><small>'+esc(r.l)+'</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-dg-return-body"><section class="tp-dg-return-reason"><div class="tp-dg-return-label"><label for="tp-dgd-reason-text">Lý do chưa hợp lệ <em>*</em></label><small class="tp-dgd-reason-count" data-dgd-reason-count>0/200</small></div>'+(ai.length?'<div class="tp-dg-return-suggest is-ai"><span>AI thấy lệch · chạm để chọn</span><div>'+ai.map(chip).join('')+'</div></div>':'')+'<textarea class="tp-in" id="tp-dgd-reason-text" data-dgd-reason-text maxlength="200" rows="3" required aria-describedby="tp-dgd-reason-info" placeholder="Nhập lý do…">'+esc(r.note)+'</textarea>'+
      (tips.length>ai.length?'<div class="tp-dg-return-suggest"><span>Gợi ý lý do</span><div>'+tips.slice(ai.length).map((n,i)=>chip(n,i+ai.length)).join('')+'</div></div>':'')+
      '</section><p class="tp-dgd-reason-info" id="tp-dgd-reason-info">'+DGI.shield+'<span>Lưu trên app để đối chiếu khi hoàn tất hồ sơ.</span></p></div>'+
      '<div class="tp-dg-return-footer"><button type="button" data-x>Hủy</button><button type="submit" data-dgd-save disabled>'+DGI.ok+'Lưu</button></div></form>';
    const inp=bg.querySelector('[data-dgd-reason-text]'),save=bg.querySelector('[data-dgd-save]'),count=bg.querySelector('[data-dgd-reason-count]');
    let closed=false,stopFit=()=>{};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
    const close=()=>{if(closed)return;closed=true;stopFit();document.removeEventListener('keydown',key,true);bg.remove();};
    const sync=()=>{save.disabled=!inp.value.trim();if(count)count.textContent=inp.value.length+'/200';};
    inp.addEventListener('input',sync);
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const b=e.target.closest('[data-dgd-suggestion]');if(!b)return;
      const n=tips[Number(b.dataset.dgdSuggestion)];if(n&&!inp.value.split('\n').includes(n))inp.value=[inp.value.trim(),n].filter(Boolean).join('\n').slice(0,200);sync();
    });
    bg.addEventListener('submit',e=>{
      e.preventDefault();if(closed)return;
      const why=inp.value.trim();if(!why)return sync();
      if(openSo!==so||lock()){close();return;}
      close();
      if(st.docs?.[k]?.m!=='bad')st.docs=D.setDocMark(st.docs,k,'bad');
      st.docs=D.setDocNote(st.docs,k,why);dgDocDirty(so);dgPaint();
      opt?.after?.();
    });
    document.addEventListener('keydown',key,true);
    document.body.appendChild(bg);stopFit=rpPickerViewport(bg);sync();
    swipeClose(bg,close,()=>!bg.classList.contains('is-keyboard'));
  }
  function dgDocDirty(so){const st=dgGet(so);clearTimeout(st.dt);st.dt=setTimeout(async()=>{syQueue(so);try{const r=await client.from('tpax_catalog').upsert({k:'dgd:'+so,v:{at:new Date().toISOString(),marks:st.docs}},{onConflict:'k'});if(r.error)throw r.error;}catch(e){if(openSo===so){st.msg='⚠ Chưa lưu được đánh giá giấy tờ: '+(e.message||e);st.mk='err';dgPaint();}}},500);}
  /* Giấy tờ cho Hoàn tất / Zalo: theo đánh giá trên app (thiếu, chưa hợp lệ kèm ghi chú) */
  function dgDocIssues(so){const ds=dgDocs(so);return {miss:ds.miss,bad:ds.bad,pending:ds.pending};}

  /* ---------- b232: Duyệt hồ sơ bồi thường / bảo lãnh ----------
     Tờ trình bồi thường (trạng thái 08, 10 hoặc loai …BOI_THUONG / …BAO_LANH): soát toàn bộ chứng từ + đối chiếu điều kiện rồi mới quyết định.
     Giá không sửa ở bước này (dgRo luôn khóa). Tờ trình phương án (06) giữ nguyên màn Duyệt giá. Phần tính ở tasco-tpax-hsbt.js. */
  const HS=()=>typeof root!=='undefined'?root.TascoTpaxHsbt:null;
  const hsOn=so=>{const H=HS(),rec=recBySo[so];return !!(H&&rec&&H.isClaim(dgGet(so).v,stCode(rec),DG()?.trinhOf(rec).k));};
  const hsNeedRead=so=>{const st=dgGet(so);return dgStage(so).k==='wait'&&(!st.v||!!st.stale||HS().needRead(st.v,stCode(recBySo[so])));};
  const hsReady=so=>{const st=dgGet(so);return dgStage(so).k==='wait'&&!hsNeedRead(so)&&!!st.c&&!hsDone(so);};
  /* Vừa duyệt xong mà TPAX chưa đồng bộ trạng thái: không cho duyệt hay trả lần nữa đúng tờ trình đó */
  const hsDone=so=>{const st=dgGet(so);return !!dgTurn(so)||!!st.c&&(st.c.approved||(!!st.afterBt&&st.afterBt===st.c.bt));};   // b396: đang chờ cấp khác thì như đã xong phần mình
  /* b235: đánh giá chứng từ chỉ lưu trên app nên còn chờ duyệt là còn đánh dấu được, kể cả khi mình đã duyệt cấp của mình */
  const hsDocRo=so=>dgStage(so).k!=='wait';
  const docRo=so=>typeof hsOn==='function'&&hsOn(so)?hsDocRo(so):dgRo(so);
  function hsState(so){
    const H=HS(),rec=recBySo[so],st=dgGet(so),h=dgDocHave(so),claim=!!st.v&&!st.stale&&H.isLoai(st.v),v=claim?st.v:null;
    const photos=(ph.so===so?ph.list:[]).filter(x=>isDocPh(x)||x.loai==='TC').map(x=>({bt:x.bt,ma_file:x.ma_file,k:docOf(x)?.k||(x.loai==='TC'&&/hiện trường/i.test(x.nhom_anh||x.ten_file||'')?'ht':''),ten:x.nhom_anh||x.ten_file,x}));
    const ds=H.docs(rec,photos,st.docs,h.have),cs=H.checks(rec,v),ai=H.aiCompare(rec,st.hsai);
    if(!photos.length)ds.soft=[];   // ảnh chưa tải về thì chưa kết luận là thiếu ảnh
    return {H,rec,st,v,ds,cs,ai,sys:h.system||{},vd:H.verdict(ds,cs,ai),exp:v?H.expect(v):null,ready:hsReady(so),need:hsNeedRead(so),ro:hsDocRo(so)};
  }
  const HS_NOTES=['Ảnh mờ, không đọc được','Thiếu mặt sau','Chưa ký hoặc đóng dấu','Thông tin không khớp hồ sơ','Hết hiệu lực'];
  function hsRow(so,k){const s=hsState(so),r=s.ds.rows.find(x=>x.k===k);return r?{...r,notes:[...(s.ai[k]?.rows||[]).filter(x=>x.st==='bad').map(x=>x.t),...(DG().DOC_NOTES[k]||[]),...HS_NOTES]}:null;}
  const HS_ST={bad:['is-bad','Cần xử lý'],wait:['is-wait','Đang soát'],warn:['is-wait','Có lưu ý'],ok:['is-ok','Đủ điều kiện']};
  /* b455: hai phần duyệt thành 2 bước theo thứ tự anh duyệt: 1 giấy tờ rồi 2 giá; viên nền trượt theo bước đang mở */
  function dgSteps(cur,items){
    return '<div class="tp-dg-view tp-dg-steps" role="tablist" aria-label="Phần duyệt" style="--s:'+(cur==='gia'?1:0)+'">'+items.map((x,i)=>(i?'<u class="tp-st-link" aria-hidden="true"></u>':'')+'<button type="button" role="tab" data-dg-view="'+x.k+'" aria-selected="'+(cur===x.k)+'"'+(x.dis?' disabled':'')+'><i class="tp-st-n" aria-hidden="true">'+(i+1)+'</i><span class="tp-st-t"><b>'+esc(x.l)+'</b><small class="'+(x.cls||'')+'">'+esc(x.sub)+'</small></span></button>').join('')+'</div>';
  }
  /* số mục máy trung gian báo cần soát của lần trình đang chờ (0 khi chưa có bản soát) */
  function dgSoatN(so){const S=typeof root!=='undefined'?root.TascoTpaxSoat:null,st=dgGet(so);if(!S||!S.of||!st.soat)return 0;const r=S.of(st.soat,typeof rows!=='undefined'?rows.find(x=>x.so_hs===so)?.duyet?.trinh:'',typeof soatDocs==='function'?soatDocs(so):null);return r?r.soat.length:0;}
  function hsHtml(so,notices){
    const s=hsState(so),{H,st,ds,cs,vd,v,rec}=s,D=DG(),h=rec.detail?.ho_so||{},stage=dgStage(so),dis=st.busy?' disabled':'',f=n=>D.fmt(n);
    const bt=s.exp?s.exp.tien_bt:H.money(h.so_tien),th=(rec.detail?.thu_huong||[]).map(x=>clean(x.ten)).filter(Boolean);
    const nPrice=st.lines.length,tab=st.view==='gia'&&nPrice?'gia':'giay',nd=ds.rows.filter(r=>r.mark).length,tot=ds.rows.filter(r=>r.st!=='soft').length,nd2=ds.rows.filter(r=>r.mark&&r.st!=='soft').length;
    const sn2=dgSoatN(so),seg=dgSteps(tab,[{k:'giay',l:'Chứng từ',sub:(sn2?sn2+' cần soát · '+nd2+'/'+tot:nd2+'/'+tot+' đã xem'),cls:HS_ST[vd.st][0]},{k:'gia',l:'Phương án',sub:nPrice?nPrice+' hạng mục':'Chưa có tờ trình',cls:'is-n',dis:!nPrice}]);
    /* TPAX duyệt nhiều cấp: người phối hợp / kiểm tra duyệt xong thì hồ sơ vẫn chờ cấp phê duyệt */
    const half=stage.k==='wait'&&!!st.c?.approved&&/phối hợp|kiểm tra/i.test(st.c.vai_tro||''),lv0=capDuyet(rows.find(x=>x.so_hs===so)),lv=lv0?.cap.some(x=>x.ok)?lv0:null;
    const turn=stage.k==='wait'&&!st.c?.approved?dgTurnHtml(so):'';
    const lock=turn?turn:stage.k!=='wait'||(!s.need&&st.c?.approved)?'<div class="tp-dg-note is-'+(st.c?.approved?'ok':'info')+'"><span class="tp-dg-note-icon">'+DGI.lock+'</span><div class="tp-dg-note-copy"><b>'+(!(v&&st.c?.approved)?'Hồ sơ không ở bước chờ duyệt':half?(lv?'Đã duyệt LV'+esc(Math.max(...lv.cap.filter(x=>x.ok).map(x=>x.c)))+', đang chờ LV'+esc(lv.cho):'Đã duyệt bước '+esc(st.c.vai_tro.toLowerCase())):'Hồ sơ bồi thường đã được duyệt')+'</b><small>'+esc(v&&st.c?.approved?[st.c.ngay_duyet,st.c.nsd_duyet,half?'TPAX vẫn ghi "'+stage.t+'"':''].filter(Boolean).join(' · '):stage.t)+'</small></div><span class="tp-dg-note-tag">'+(s.ro?'Chỉ xem':'Đã duyệt')+'</span></div>':'';
    const need=s.need&&st.busy!=='load'?'<div class="tp-dg-note is-wait"><span class="tp-dg-note-icon">'+DGI.sync+'</span><div class="tp-dg-note-copy"><b>Chưa đọc tờ trình bồi thường</b><small>Vẫn soát được chứng từ. Đọc xong mới duyệt hoặc trả được.</small></div><button type="button" class="tp-sy-btn" data-dg-fetch'+dis+'>'+DGI.sync+'Đọc</button></div>':'';
    const head=lock&&st.c?.approved&&stage.k!=='wait'?'<section class="tp-dg-notices tp-dg-approved" aria-label="Kết quả duyệt">'+lock+'</section>':'',rest=(head?'':lock)+need+notices;
    const top=head+(rest?'<section class="tp-dg-notices" aria-label="Trạng thái tờ trình">'+rest+'</section>':'');
    const li=a=>'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
    const money=(l,x,c='')=>'<div'+(c?' class="'+c+'"':'')+'><dt>'+l+'</dt><dd>'+x+'</dd></div>';
    /* b350: một thẻ gọn — số tiền, mỗi vấn đề một dòng, điều kiện đã đạt thu lại một dòng. */
    const okCs=cs.filter(c=>c.st==='ok'),okN=okCs.length,byT=new Map(cs.map(c=>[c.t,c]));
    const issue=(c,t)=>{const hit=byT.get(t),i=hit?-1:t.indexOf(': ');return '<li class="is-'+c+'"><i aria-hidden="true"></i><span><b>'+esc(i>0?t.slice(0,i):t)+'</b>'+(hit?.s?'<small>'+esc(hit.s)+'</small>':i>0?'<small>'+esc(t.slice(i+2))+'</small>':'')+'</span></li>';};
    const issues=[...vd.fix.map(t=>issue('bad',t)),...vd.see.map(t=>issue('warn',t)),...cs.filter(c=>c.st==='na').map(c=>issue('na',c.t))].join('');
    const tag=vd.fix.length?vd.fix.length+' cần xử lý':vd.wait.length?vd.wait.length+' chưa soát':vd.see.length?vd.see.length+' lưu ý':'Đủ điều kiện';
    const passed=okN?'<button type="button" class="tp-kl-more" data-hs-all aria-expanded="'+!!st.hsAll+'">'+DGI.ok+'<span>'+okN+'/'+cs.length+' điều kiện đạt</span><b>'+(st.hsAll?'Thu gọn':'Xem')+'</b>'+I.chev+'</button>'+
      (st.hsAll?'<ul class="tp-kl-ok">'+okCs.map(c=>'<li>'+DGI.ok+'<span>'+esc(c.t)+(c.s?'<small>'+esc(c.s)+'</small>':'')+'</span></li>').join('')+'</ul>':''):'';
    const concl='<section class="tp-kl '+HS_ST[vd.st][0]+'" aria-label="'+esc(vd.t)+'"><header><div><small>Số tiền bồi thường</small><strong>'+(bt?f(bt)+' <u>đ</u>':'Chưa có')+'</strong>'+(th.length?'<small>Thụ hưởng: '+esc(th.join(', '))+'</small>':'')+'</div><em>'+esc(tag)+'</em></header>'+
      (issues?'<ul class="tp-kl-is">'+issues+'</ul>':'')+passed+'</section>';
    const aiBtn=(st.hsErr?'<p class="tp-hs-aerr">'+esc(st.hsErr)+'</p>':'');
    const pct=tot?Math.round(nd2*100/tot):0;
    const flt=st.hsF==='todo'?r=>r.st!=='ok':()=>true,shown=ds.rows.filter(flt);
    const sum='<div class="tp-dgd-summary">'+(typeof chkAllHtml==='function'?chkAllHtml(so,dgdHead('Toàn bộ chứng từ','Tiến độ soát chứng từ',nd2,tot,tot?Math.round(nd2*100/tot):0)):'<div class="tp-dgd-bar">'+dgdHead('Toàn bộ chứng từ','Tiến độ soát chứng từ',nd2,tot,pct)+'</div>')+aiBtn+
      '<div class="tp-dg-fl tp-hs-fl" role="group" aria-label="Lọc chứng từ">'+[['all','Tất cả',ds.rows.length],['todo','Cần soát',ds.rows.filter(r=>r.st!=='ok').length]].map(([k,l,n])=>'<button type="button" data-hs-f="'+k+'" aria-pressed="'+((st.hsF||'all')===k)+'">'+l+' ('+n+')</button>').join('')+'</div></div>';
    const phWait=(ph.so!==so||!ph.list.length)?(ph.busy?'<p class="tp-hint">Đang tải ảnh chứng từ từ TPAX…</p>':'<button type="button" class="dt-btn tp-dg-wide" data-ph-load>Tải ảnh chứng từ từ TPAX</button>'):'';
    const row=r=>{
      const a=r.photos,p=s.sys[r.k]||{},d2=s.ro?' disabled':'',cls=r.st==='wait'?'wait':r.st==='soft'?'soft':r.st==='no'?'no':r.st,ai=s.ai[r.k];
      const label={ok:'Hợp lệ',bad:'Chưa hợp lệ',wait:'Chưa soát',no:'Chưa có',soft:r.k==='x0'?'Nên phân loại':'Nên có'}[r.st];
      const info=[a.length?a.length+' ảnh':p.n?p.n+' PDF':r.tpax||p.present?'Đã bổ sung trên TPAX':r.want?'Chưa có trên TPAX':'',r.ngay?'bổ sung '+r.ngay:'',r.tpaxOk?'TPAX ghi hợp lệ':''].filter(Boolean).join(' · ');
      return '<article class="tp-dgd-r is-'+cls+'"><div class="tp-dgd-h"><span><b>'+esc(r.l)+'</b><small>'+esc(info)+'</small></span><em class="tp-dgd-status is-'+cls+'">'+(r.st==='ok'?DGI.ok:r.st==='bad'?DGI.warn:'')+label+'</em></div>'+
        sysPdfMedia(so,r.k,'tp-ck-ph tp-dgd-ph',a.map((x,i)=>phBtn(x.x,i,'s')).join(''),' aria-label="Ảnh '+esc(r.l)+'"')+
        (r.tpaxNote?'<p class="tp-hs-tn">Ghi chú TPAX: '+esc(r.tpaxNote)+'</p>':'')+
        (ai?'<ul class="tp-hs-aio" aria-label="AI đối chiếu">'+ai.rows.map(x=>'<li class="is-'+x.st+'">'+(x.st==='ok'?DGI.ok:DGI.warn)+esc(x.t)+'</li>').join('')+'</ul>':'')+
        (r.mark==='bad'?'<div class="tp-dgd-reason">'+DGI.warn+'<span>'+esc(r.note||'Chưa nhập lý do')+'</span>'+(!s.ro?'<button type="button" data-dgd-edit="'+esc(r.k)+'" aria-label="Sửa lý do '+esc(r.l)+'">'+I.edit+'</button>':'')+'</div>':'')+
        '<div class="tp-dgd-act" role="group" aria-label="Đánh giá '+esc(r.l)+'"><button type="button" class="tp-dgd-b is-ok" data-dgd-m="'+esc(r.k)+'|ok" aria-pressed="'+(r.mark==='ok')+'"'+(d2||(r.have?'':' disabled'))+'>'+DGI.ok+'Hợp lệ</button><button type="button" class="tp-dgd-b is-bad" data-dgd-m="'+esc(r.k)+'|bad" aria-pressed="'+(r.mark==='bad')+'"'+d2+'>'+DGI.warn+'Chưa hợp lệ</button></div></article>';
    };
    /* b406: bỏ khối "Bổ sung sau khi sửa xe xong" và dòng chú thích cuối danh sách (người dùng yêu cầu cho gọn) */
    const docs='<section class="tp-dgd" aria-label="Chứng từ hồ sơ">'+sum+phWait+'<div class="tp-dgd-list"><i data-vd-slot hidden></i>'+shown.map(row).join('')+'</div>'+(shown.length?'':'<p class="tp-hint">Đã soát hết chứng từ.</p>')+'</section>';
    const ok2=st.after==='approved'?'<div class="tp-rv-after"><p>'+DGI.ok+'Đã duyệt hồ sơ trên TPAX.</p><button type="button" class="dt-btn" data-dg-zalo="submitter">'+DGI.zalo+'Gửi người trình qua Zalo</button><button type="button" class="dt-btn tp-zq-after" data-zq-open>'+DGI.zalo+'Gửi file cho cố vấn</button></div>':'';
    const zl='<button type="button" class="dt-btn" data-dg-zalo="sum">'+DGI.zalo+'<span class="tp-dg-act-t"><b>Gửi Zalo</b><small>Nhắn tóm tắt hồ sơ</small></span></button>';
    const act='<div class="tp-dg-dock" aria-label="Quyết định hồ sơ bồi thường">'+ok2+(stage.k!=='wait'||(!s.need&&hsDone(so))?'<div class="tp-dg-dock-tools">'+zl+'</div>':
      (st.retry&&!st.busy&&s.ready?'<button type="button" class="dt-btn is-main tp-dg-wide" data-dg-reapprove>'+DGI.shield+'Duyệt lại: '+esc(st.retry.label)+'</button>':'')+
      '<div class="tp-dg-dock-tools"><button type="button" class="dt-btn" data-dg-return'+(s.ready&&!st.busy?'':' disabled')+'>'+DGI.ret+'<span class="tp-dg-act-t"><b>Trả hồ sơ</b><small>Gửi lại người trình</small></span></button>'+zl+'</div>'+
      (s.need?'<button type="button" class="dt-btn is-main tp-dg-dock-done" data-dg-fetch'+dis+'>'+DGI.sync+(st.busy==='load'?'Đang đọc tờ trình…':'Đọc tờ trình từ TPAX')+'</button>':
      '<button type="button" class="dt-btn is-main tp-dg-dock-done" data-hs-go'+dis+'>'+DGI.shield+(st.busy==='approve'?'Đang duyệt trên TPAX…':st.busy==='return'?'Đang trả hồ sơ…':vd.clear?'Duyệt hồ sơ':'Xem lại và duyệt')+'</button>')+'<button type="button" class="dt-btn tp-dg-more" data-dg-more aria-expanded="false" aria-label="Thao tác khác"><u></u><u></u><u></u><u></u></button><i class="tp-dg-scrim" data-dg-scrim aria-hidden="true"></i>')+'</div>';
    return {top,seg,tab,body:concl+docs,act};
  }
  /* AI đọc tối đa 2 ảnh của bằng lái, đăng kiểm, đăng ký, GCN rồi so với số liệu TPAX. Chỉ gợi ý, không tự đánh dấu */
  /* Bảng quyết định: nhắc lại mọi vấn đề, còn vấn đề thì phải xác nhận mới bấm duyệt được. Số tiền so khớp lấy nguyên từ tờ trình TPAX */
  function hsApprove(){
    const so=openSo,st=dgGet(so),rec=recBySo[so],D=DG();if(!rec||st.busy||!hsReady(so)||document.querySelector('.tp-dg-fs'))return;
    const s=hsState(so),{vd,exp,H}=s,ch=D.approvalChoices(rec,st.c),bt0=st.c.bt,opts=ch.trinh.k==='bt_bl'?['bt_bl','bt']:/^(bt|bl)$/.test(ch.trinh.k)?[ch.trinh.k]:['bt_bl','bt'];
    let ld=opts[0],bl=!!st.bl,ack=vd.clear,yk=D.APPROVE_TEXT;
    const th=(rec.detail?.thu_huong||[]).map(x=>clean(x.ten)).filter(Boolean),bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-dg-fs tp-hs-fs';
    const paintF=()=>{
      const y=bg.querySelector('.tp-dg-fbody')?.scrollTop||0,li=a=>'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>',row=(l,v)=>'<div><dt>'+l+'</dt><dd>'+v+'</dd></div>';
      const toggle=(attr,on,l,sub)=>'<label class="tp-dg-ftoggle"><span><b>'+l+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><input type="checkbox" role="switch" '+attr+(on?' checked':'')+'><i aria-hidden="true"></i></label>';
      const nIssue=vd.fix.length+vd.wait.length;
      bg.innerHTML='<div class="dr-sheet tp-dg-fsheet" role="dialog" aria-modal="true" aria-labelledby="tp-hs-ftitle"><div class="dr-sheet-h"><div class="tp-dg-fheading"><span class="tp-dg-ficon">'+DGI.shield+'</span><div><h4 id="tp-hs-ftitle">Duyệt hồ sơ bồi thường</h4><small>Kiểm tra trước khi xác nhận</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-dg-fbody">'+
        (vd.fix.length?'<div class="tp-dg-fnotice is-bad">'+DGI.warn+'<div><b>'+vd.fix.length+' vấn đề chưa xử lý</b>'+li(vd.fix)+'</div></div>':'')+
        (vd.wait.length?'<div class="tp-dg-fnotice is-warn">'+DGI.warn+'<div><b>'+vd.wait.length+' chứng từ chưa soát</b><small>'+esc(vd.wait.join(', '))+'</small></div></div>':'')+
        (vd.see.length?'<div class="tp-dg-fnotice is-warn">'+DGI.warn+'<div><b>Lưu ý</b>'+li(vd.see)+'</div></div>':'')+
        (vd.clear&&!vd.see.length?'<div class="tp-dg-fnotice is-neutral">'+DGI.ok+'<span>Đã soát đủ chứng từ, các điều kiện đối chiếu đều đạt.</span></div>':'')+
        '<section class="tp-dg-fcard tp-dg-fmoney"><h5>Quyết định bồi thường</h5><dl>'+row('Biển số',esc(clean(rec.bien_xe||rec.detail?.ho_so?.doi_tuong||'')))+row('Chứng từ hợp lệ',s.ds.ok.length+'/'+s.ds.rows.filter(r=>r.st!=='soft').length)+row('Thụ hưởng',esc(th.join(', ')||'Chưa có'))+'<div class="tp-dg-fpay"><dt>Số tiền bồi thường</dt><dd>'+D.fmt(exp.tien_bt)+' đ</dd></div></dl></section>'+
        '<section class="tp-dg-fcard tp-dg-fapproval"><fieldset class="tp-dg-ld tp-hs-ld"><legend>Loại duyệt</legend><p class="tp-dg-fcontext">'+esc(ch.trinh.text||'Chưa đọc được loại tờ trình')+(ch.role?'<span>'+esc(ch.role)+'</span>':'')+'</p>'+
          opts.map(k=>'<label class="tp-dg-ldo"><input type="radio" name="hs-ld" value="'+k+'" data-f-ld'+(k===ld?' checked':'')+'><span><b>'+esc(D.LOAI_DUYET[k].label)+'</b><small>'+esc(D.LOAI_DUYET[k].desc)+'</small></span></label>').join('')+
          (ch.guarantee(ld)?toggle('data-f-bl',bl,'Gửi bảo lãnh qua Zalo','Cho cố vấn dịch vụ sau khi duyệt'):'')+'</fieldset>'+
          '<label class="tp-dg-fopinion"><span>Ý kiến duyệt</span><textarea class="tp-in" rows="2" maxlength="300" data-f-yk>'+esc(yk)+'</textarea></label></section>'+
        (vd.clear?'':'<section class="tp-dg-fcard tp-hs-ack">'+toggle('data-f-ack',ack,'Tôi đã xem, vẫn duyệt','Còn '+nIssue+' mục chưa xử lý hoặc chưa soát ở trên')+'</section>')+
        '</div><div class="tp-dg-ffooter"><button type="button" data-x>Hủy</button><button type="button" class="is-main" data-f-go'+(ack?'':' disabled')+'>'+DGI.shield+'Duyệt hồ sơ</button></div></div>';
      const b=bg.querySelector('.tp-dg-fbody');if(b)b.scrollTop=y;};
    paintF();document.body.appendChild(bg);
    bg.addEventListener('input',e=>{if(e.target.matches('[data-f-yk]'))yk=e.target.value;});
    bg.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-f-ld]')){ld=t.value;paintF();}else if(t.matches('[data-f-bl]')){bl=t.checked;st.bl=bl;}else if(t.matches('[data-f-ack]')){ack=t.checked;paintF();}});
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return bg.remove();
      if(!e.target.closest('[data-f-go]')||!ack)return;
      bg.remove();
      if(openSo!==so||st.busy||!hsReady(so)||st.c.bt!==bt0)return tpToast('Tờ trình đã thay đổi, hãy kiểm tra lại hồ sơ.');
      const lb=D.LOAI_DUYET[ld];
      st.retry={payload:{so_id:st.c.so_id,bt:st.c.bt,y_kien:String(yk||'').trim()||D.APPROVE_TEXT,loai_duyet:ld,loai_duyet_ten:lb.label,loai_trinh:ch.trinh.k||'',loai_trinh_ten:ch.trinh.text||'',expect:exp},bl:!!(bl&&ch.guarantee(ld)),label:lb.label};
      try{await dgApprove(so);st.busy='';dgPaint();setTimeout(()=>{if(openSo===so)dgFetch();},1500);}
      catch(e2){st.busy='';const m=String(e2.message||e2);if(await dgGone(so,m))return;st.msg='⚠ '+m+(st.after==='approved'?'':' Giá và chứng từ trên TPAX giữ nguyên.');st.mk='err';if(openSo===so)dgPaint();}
    });
    swipeClose(bg,()=>{bg.remove();},()=>document.activeElement?.tagName!=='TEXTAREA');
  }

  function dgPaint(){
    if(ttEditing()){ttDeferredReview=true;return;}
    const box=dEl()?.querySelector('[data-dg]');if(!box)return;
    const a=document.activeElement,keepSwitch=!!(a&&box.contains(a)&&a.matches('[data-dg-onlych]'));if(a&&box.contains(a)&&a.matches('input')&&!keepSwitch)return;
    const rec=recBySo[openSo]||null,body=dEl().querySelector('.rb-body'),sc=body?.scrollTop;
    box.innerHTML=dgHtml(rec);if(typeof vdPlace==='function')vdPlace(dEl(),dvTab);
    {const sv=openSo&&root.TascoTpaxSoat&&dgGet(openSo),sh=sv&&sv.loaded&&dgStage(openSo).k==='wait'?root.TascoTpaxSoat.html(sv.soat,{docs:soatDocs(openSo),trinh:rows.find(x=>x.so_hs===openSo)?.duyet?.trinh,nguoi:rows.find(x=>x.so_hs===openSo)?.duyet?.nguoi,open:sv.soatAll,mo:sv.soatMo,vua:sv.soatVua,the:sv.soatThe??dgSoatN(openSo)>0,theVua:sv.soatTheVua,run:soatRunOf(openSo),icons:{ok:DGI.ok,chev:I.chev,sync:DGI.sync}}):'';if(sh&&!box.querySelector('[data-dg-view="gia"][aria-selected="true"]')){/* b455: thẻ soát chỉ ở bước Giấy tờ */const at=box.querySelector('.tp-dg-view');if(at)at.insertAdjacentHTML('afterend',sh);else box.insertAdjacentHTML('afterbegin',sh);}}
    const head=dEl().querySelector('[data-dg-top]');
    if(head){const card=box.querySelector('.tp-dg-approved');head.replaceChildren(...(card?[card]:[]));head.hidden=dvTab!=='duyet'||!card;}
    const dock=dEl().querySelector('[data-dg-dock]'),actions=box.querySelector('.tp-dg-dock');
    if(dock){dock.replaceChildren(...(actions?[actions]:[]));dock.hidden=dvTab!=='duyet'||!actions;}
    if(keepSwitch)box.querySelector('[data-dg-onlych]')?.focus({preventScroll:true});
    const st=dgGet(openSo),cnt=dEl().querySelector('[data-cnt="duyet"]');
    if(cnt){const t=st.lines.length&&!dgRo(openSo)?DG().totals(st.lines):null,hs=!t&&rec&&st.loaded&&typeof hsOn==='function'&&hsOn(openSo)&&!hsDocRo(openSo)?hsState(openSo).ds:null,n=t?t.n-t.ok-t.ret:hs?hs.wait.length+hs.miss.length+hs.bad.length:0;cnt.textContent=n||'';cnt.hidden=!n;}
    if(sc!=null&&dvTab==='duyet'&&body)body.scrollTop=sc;
    if(rec&&!st.loaded&&!st.loading){st.loading=true;dgLoad(openSo).finally(()=>{st.loading=false;});}
    /* trình lại: mở tab là tự đọc bản mới, mỗi lần trình chỉ tự đọc một lần */
    if(rec&&st.loaded&&st.stale&&!st.busy&&st.staleTried!==st.stale&&dvTab==='duyet'&&dgStage(openSo).k==='wait'){st.staleTried=st.stale;dgFetch();}
    /* b232: hồ sơ bồi thường mà app mới có tờ trình phương án cũ: tự đọc tờ trình bồi thường một lần */
    else if(rec&&st.loaded&&!st.busy&&!st.hsTried&&dvTab==='duyet'&&typeof hsOn==='function'&&hsOn(openSo)&&hsNeedRead(openSo)){st.hsTried=true;dgFetch();}
    if(rec&&st.loaded&&st.v&&dvTab==='duyet'&&!st.stale&&dgStage(openSo).k!=='early')dgWarehouse(openSo);
    const sh=document.querySelector('.tp-dg-ds');if(sh&&sh._paint)sh._paint();
  }
  /* Giá kho cho dòng có V.tư (b160): tải báo giá nền cho cả hồ sơ */
  async function dgWhFetch(so,l,m){
    const v=dgVeh(recBySo[so],dgGet(so));let rows=0;if(!dgVehReady(v))return;
    try{let q=client.from('lich_su_bao_gia').select('gia_duyet,ngay_bao_gia,nam_sx,chinh_hang,ten_phu_tung,ten_gara_viet_tat').eq('_kgpt_ai_brand_key',v.hang);
      // b432: nhiều dòng xe thì lọc theo tất cả dòng đã chọn (một lần gọi), một dòng giữ nguyên eq như cũ.
      q=(v.hieus.length>1?q.in('_kgpt_ai_model_key',v.hieus):q.eq('_kgpt_ai_model_key',v.hieu)).ilike('ten_phu_tung',l.name.replace(/[%_\\]/g,'_'));
      if(v.nam)q=q.gte('nam_sx',v.nam-2).lte('nam_sx',v.nam+2);
      const r=await q.order('ngay_bao_gia',{ascending:false}).limit(200);rows=r.error?0:(r.data||[]);}catch(_){rows=0;}
    if(m!==dgGet(so).wh)return; // tờ trình đã tải lại trong lúc chờ: bỏ kết quả cũ
    m.set(l.id,rows);dgWhRepaint(so);
  }
  /* Tra cả hồ sơ: chạy nền, 4 hạng mục cùng lúc; vẽ lại gộp sau mỗi lượt để không giật màn hình */
  function dgWhAll(so,only){
    const st=dgGet(so),rec=recBySo[so];if(!st.v||!rec||st.whYear?.busy||(typeof hsOn==='function'&&hsOn(so)))return;
    const y=st.whYear,photos=dgYearPhoto(so);
    // Có ảnh đăng kiểm mới: không dùng năm đã đọc từ bộ ảnh trước.
    if(y?.source==='inspection'&&photos.length&&y.sig!==dgYearSig(photos)){st.whYear={note:'Ảnh đăng kiểm đã thay đổi. Đọc lại để đối chiếu.'};st.wh=new Map();st.whKey='';}
    const v=dgVeh(rec,st),key=[v.hang,v.hieu,v.nam].join('|');
    if(st.whKey&&st.whKey!==key)st.wh=new Map();st.whKey=key;
    if(!dgVehReady(v)){if((only||st.view!=='giay')&&st.lines.some(dgWhOk)&&photos.length&&(typeof document==='undefined'||!document.hidden))dgYearRead(so);return;}
    const todo=(only?[only]:st.lines).filter(l=>dgWhOk(l)&&!st.wh.has(l.id));if(!todo.length)return;
    const m=st.wh;
    todo.forEach(l=>m.set(l.id,'…'));
    let i=0;const run=async()=>{while(i<todo.length&&m===dgGet(so).wh){const l=todo[i++];await dgWhFetch(so,l,m);}};
    for(let k=0;k<Math.min(4,todo.length);k++)run();
  }
  const dgWarehouse=(so,l)=>dgWhAll(so,l);
  let dgWhT=0;
  function dgWhRepaint(so){clearTimeout(dgWhT);dgWhT=setTimeout(()=>{if(openSo!==so)return;if(dvTab==='duyet')dgPaint();else{const sh=document.querySelector('.tp-dg-ds');if(sh&&sh._paint)sh._paint();}},250);}
  /* Áp giá kho cho mọi dòng chưa duyệt có V.tư cao hơn kho (hỏi trước, chưa ghi TPAX) */
  async function dgWhApplyAll(){
    const so=openSo,st=dgGet(so),D=DG();if(!st.c||dgPriceRo(so)||st.whYear?.busy||!dgVehReady(dgVeh(recBySo[so],st)))return;
    const hi=D.whHigh(st.lines,dgWhStat(so));if(!hi.list.length)return;
    const names=hi.list.slice(0,5).map(x=>x.l.name).join(', ')+(hi.list.length>5?' và '+(hi.list.length-5)+' hạng mục khác':'');
    if(!await askDel({title:'Áp giá kho cho '+hi.list.length+' hạng mục?',text:'Đổi tiền V.tư về giá kho (trung vị × số lượng), giảm tổng '+D.fmt(hi.over)+' đ: '+names+'. Chưa ghi gì lên TPAX.',ok:'Áp giá kho'}))return;
    hi.list.forEach(x=>D.applyWarehouse(x.l,x.ref));dgDirty(so);dgPaint();
  }
  /* Màn chi tiết một hạng mục: ảnh, ba cột tiền, giảm giá, khấu hao, giá kho, Trả lại / Duyệt / Tiếp theo */
  function dgOpen(id){
    const so=openSo,st=dgGet(so),D=DG();let l=dgLine(so,id);if(!l||document.querySelector('.tp-dg-ds'))return;
    const ro=dgPriceRo(so);
    /* b285: khóa vì vai trò / loại tờ trình (hồ sơ vẫn đang chờ duyệt) thì nói rõ lý do và vẫn cho duyệt hồ sơ ngay tại đây */
    const approveOnly=ro&&!dgRo(so),roWhy=approveOnly?dgWrite(so).why:'';
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-dg-ds';bg._id=id;dgAdj=null;
    const order=()=>{const D2=DG();return st.lines.filter(x=>(st.f==='all'||D2.num(x.p[st.f])||D2.num(x.a[st.f]))&&(!st.onlyCh||D2.changed(x)));};
    const go=nid=>{const n=dgLine(so,nid);if(!n)return bg.remove();l=n;bg._id=nid;dgAdj=null;paint();dgWarehouse(so,l);};
    const next=()=>{const o=order(),i=o.findIndex(x=>x.id===l.id);const n=o.slice(i+1).find(x=>!x.ok&&!x.returned)||o[i+1];if(n)go(n.id);else{bg.remove();dgPaint();}};
    // Giữ nguyên nút nhập đang focus khi xóa, không tháo nó khỏi DOM (iOS sẽ đóng bàn phím).
    const keepBox=(oldParent,newParent,oldBox,newBox)=>{
      if(oldParent===oldBox)return;
      const oldChild=Array.from(oldParent.children).find(n=>n.contains(oldBox)),newChild=Array.from(newParent.children).find(n=>n.contains(newBox));
      if(!oldChild||!newChild)return;
      const siblings=Array.from(newParent.childNodes),idx=siblings.indexOf(newChild);
      Array.from(oldParent.childNodes).forEach(n=>{if(n!==oldChild)n.remove();});
      siblings.slice(0,idx).forEach(n=>oldParent.insertBefore(n,oldChild));
      siblings.slice(idx+1).forEach(n=>oldParent.appendChild(n));
      keepBox(oldChild,newChild,oldBox,newBox);
    };
    const paint=(keep,preserveDraft=false)=>{
      const o=order(),i=o.findIndex(x=>x.id===l.id),lk=l.ok||ro,r=D.rates(l),dsc=D.discount(l),kh=D.khAmt(l),w=(D.insights(st.lines).get(l.id)||[]),qo=D.quickOn(l);
      const photos=ph.so===so?ph.list.filter(x=>x.loai==='TT'&&x.ma_file&&x.ma_file===l.hm):[];
      const galleryScroll=bg._mediaId===l.id?bg.querySelector?.('.tp-dg-ph')?.scrollLeft||0:0;
      const methods=[['S','Sửa chữa',DGI.repair],['T','Thay thế',DGI.replace]].map(([key,label,icon])=>'<button type="button" class="tp-dg-method is-'+(key==='S'?'sua':'thay')+'" data-dg-pa="'+key+'" aria-pressed="'+(l.pa===key)+'"'+(lk?' disabled':'')+'>'+icon+'<span>'+label+'</span>'+(l.pa===key?DGI.ok:'')+'</button>').join('');
      const whyNote=approveOnly?'<div class="tp-dg-note is-info tp-dg-whyro"><span class="tp-dg-note-icon">'+DGI.lock+'</span><div class="tp-dg-note-copy"><b>Không sửa được giá trên tờ trình này</b><small>'+esc(roWhy)+' Bạn vẫn duyệt hoặc trả hồ sơ được.</small></div></div>':'';
      const media='<section class="tp-dg-media" aria-label="Ảnh tổn thất và phương án"><div class="tp-dg-mediahead"><b>Ảnh tổn thất</b><span class="tp-dg-media-count">'+photos.length+' ảnh</span></div>'+
        (photos.length?'<div class="tp-ck-ph tp-dg-ph" aria-label="Ảnh hạng mục, vuốt ngang để xem thêm">'+photos.map((x,j)=>phBtn(x,j,'s')).join('')+'</div>':'<div class="tp-dg-ph-empty">'+I.imgs+'<span>'+(D.num(l.p.vt)||D.num(l.p.son)?'Chưa thấy ảnh của hạng mục này trên app.':'Dòng nhân công, không cần ảnh.')+'</span></div>')+
        '<div class="tp-dg-methodset"><div class="tp-dg-methodlabel"><b>Phương án</b>'+(lk?'<span>'+DGI.lock+(approveOnly?'Chỉ xem giá':'Đã khóa')+'</span>':l.paEdit?'<span>Đã đổi từ '+(l.pa0==='T'?'Thay thế':l.pa0==='S'?'Sửa chữa':'chưa có phương án')+'</span>':'')+'</div><div class="tp-dg-methodopts" role="group" aria-label="Phương án sửa chữa hoặc thay thế">'+methods+'</div></div></section>';
      const colName={vt:'Vật tư',nc:'Nhân công',son:'Sơn'};
      const nb=(key,label,input,disabled,unit='')=>'<div class="tp-dg-nbox'+(unit?' tp-dg-percent':'')+'" data-dg-nbox="'+key+'">'+input+(unit?'<span aria-hidden="true">'+unit+'</span>':'')+(disabled?'':'<button type="button" class="tp-dg-clear" data-dg-clear aria-label="Xóa '+esc(label)+'" title="Xóa '+esc(label)+'">'+I.x+'</button>')+'</div>';
      const col=c=>{
        const delta=D.num(l.a[c])-D.num(l.p[c]),name=colName[c]||D.COL_L[c];
        return '<div class="tp-dg-col"><div class="tp-dg-kind"><b>'+name+'</b><small>ĐX '+D.fmt(l.p[c])+'</small></div>'+
          '<div class="tp-dg-amount">'+nb('a-'+c,'tiền duyệt '+name,'<input type="text" inputmode="numeric" aria-label="Tiền duyệt '+name+'" data-dg-a="'+c+'" value="'+D.fmt(l.a[c])+'"'+(lk?' disabled':'')+'>',lk)+
          (delta?'<small class="tp-dg-delta'+(delta<0?' is-cut':'')+'">'+(delta>0?'+':'')+D.fmt(delta)+'</small>':'')+'</div>'+
          nb('tl-'+c,'phần trăm giảm '+name,'<input type="text" inputmode="decimal" aria-label="Phần trăm giảm '+name+'" data-dg-tl="'+c+'" value="'+(l.dkOff?D.tlOf(r[c]):D.tlOf(l.dk[c]))+'"'+(lk||l.dkOff?' disabled':'')+'>',lk||l.dkOff,'%')+'</div>';
      };
      const html='<div class="dr-sheet tp-dg-sheet"><div class="dr-sheet-h"><h4>'+esc(l.name||'Hạng mục')+'<small>'+(i+1)+'/'+o.length+(l.sub?' · '+esc(l.sub):'')+(l.noiSua?' · '+(l.noiSua==='C'?'Chính hãng':'Không chính hãng'):'')+'</small></h4><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-vb">'+whyNote+
        media+
        '<section class="tp-dg-cols" aria-label="Chi phí duyệt"><div class="tp-dg-gridhead"><span>Khoản mục</span><span>Duyệt (đ)</span><span>Giảm (%)</span></div>'+D.COLS.map(col).join('')+'</section>'+(D.num(l.a.x)?'<p class="tp-rv-w">'+DGI.warn+'Có '+D.fmt(l.a.x)+' đ chưa rõ cột, hãy chuyển vào V.tư / N.công / Sơn trước khi Hoàn tất.</p>':'')+
        /* b455: Giảm giá và Khấu hao chung một hàng; nhấp ô nào thì hàng % chọn nhanh trượt ra bên dưới và áp cho ô đó, nhấp ra ngoài thì gọn lại */
        '<section class="tp-dg-adjust tp-adj'+(dgAdj&&!lk&&(dgAdj==='d'||l.pa==='T')?' is-'+dgAdj:'')+'" aria-label="Điều chỉnh giảm giá và khấu hao"><div class="tp-adj-row">'+
        '<div class="tp-adj-cell tp-adj-d"><span class="tp-adj-l">Giảm giá</span>'+nb('d','giảm giá','<input class="tp-in" type="text" inputmode="numeric" aria-label="Giảm giá (đ)" data-dg-d value="'+D.fmt(dsc)+'"'+(lk?' disabled':'')+'>',lk)+'</div>'+
        (l.pa==='T'?'<div class="tp-adj-cell tp-adj-k is-edit"><span class="tp-adj-l">Khấu hao</span><small class="tp-adj-kd" aria-label="Tiền khấu hao">'+D.fmt(kh)+' đ</small>'+nb('kh','khấu hao','<input class="tp-in" type="text" inputmode="decimal" aria-label="Khấu hao (%)" data-dg-kh value="'+D.tlOf(l.kh)+'"'+(lk?' disabled':'')+'>',lk,'%')+'</div>'
          :'<div class="tp-adj-cell tp-adj-k is-ro"><span class="tp-adj-l">Khấu hao</span><small class="tp-adj-kd">Chỉ khi thay thế</small><output class="tp-in tp-dg-read" aria-label="Tiền khấu hao">'+D.fmt(kh)+'</output></div>')+
        '</div>'+(lk?'':'<div class="tp-adj-drawer"><span class="tp-adj-cap" aria-hidden="true"><i class="is-d">Giảm nhanh</i><i class="is-k">Khấu hao</i></span>'+
        '<div class="tp-adj-q is-d" role="group" aria-label="Giảm nhanh">'+D.QUICK.map((p,j)=>'<button type="button" data-dg-q="'+p+'" aria-pressed="'+(qo===p)+'" style="--k:'+j+'">'+p+'%</button>').join('')+'</div>'+
        (l.pa==='T'?'<div class="tp-adj-q is-k" role="group" aria-label="Khấu hao nhanh">'+D.QUICK.map((p,j)=>'<button type="button" data-dg-khq="'+p+'" aria-pressed="'+(Math.abs((l.kh||0)*100-p)<1e-6)+'" style="--k:'+j+'">'+p+'%</button>').join('')+'</div>':'')+'</div>')+'</section>'+
        (D.num(l.p.vt)?dgWhRef(so,l,lk):'')+
        '<dl class="tp-rv-tot"><div><dt>Tổng duyệt dòng</dt><dd>'+D.fmt(D.sum(l.a))+'</dd></div><div><dt>Giảm giá</dt><dd>− '+D.fmt(dsc)+'</dd></div><div class="is-sum"><dt>Còn lại</dt><dd>'+D.fmt(D.remain(l))+' đ</dd></div><div><dt>Đề xuất</dt><dd>'+D.fmt(D.sum(l.p))+(D.sum(l.q)?' · báo giá '+D.fmt(D.sum(l.q)):'')+'</dd></div></dl>'+
        (w.length?'<p class="tp-rv-w">'+DGI.warn+esc(w.join(' · '))+'</p>':'')+(l.returned?'<p class="tp-rv-w">'+DGI.ret+'Đã trả lại'+(l.returnNote?': '+esc(l.returnNote):'')+'</p>':'')+
        (approveOnly?'<div class="tp-dg-act is-two"><button type="button" class="dt-btn" data-dg-next>Tiếp theo</button><button type="button" class="dt-btn is-main" data-dg-approveall>'+DGI.shield+'Duyệt hồ sơ</button></div>':ro?'':'<div class="tp-dg-act"><button type="button" class="dt-btn" data-dg-lreset'+(lk?' disabled':'')+'>Reset</button><button type="button" class="dt-btn" data-dg-ret>'+(l.returned?'Bỏ trả lại':'Trả lại')+'</button>'+(l.ok?'<button type="button" class="dt-btn" data-dg-unlock>'+DGI.lock+'Mở khoá</button>':'<button type="button" class="dt-btn is-main" data-dg-ok>'+DGI.ok+'Duyệt</button>')+'<button type="button" class="dt-btn" data-dg-next>Tiếp theo</button></div>')+'</div></div>';
      const oldBox=keep?.closest?.('[data-dg-nbox]'),body=bg.querySelector?.('.tp-vb'),y=body?.scrollTop||0;
      if(oldBox&&bg.contains(oldBox)&&bg._mediaId===l.id){
        const tpl=document.createElement('template');tpl.innerHTML=html;
        const newBox=tpl.content.querySelector('[data-dg-nbox="'+oldBox.dataset.dgNbox+'"]');
        if(newBox){keepBox(bg,tpl.content,oldBox,newBox);if(!preserveDraft)keep.value=newBox.querySelector('input').value;}
        else bg.innerHTML=html;
      }else bg.innerHTML=html;
      if(bg._mediaId===l.id){const scroll=bg.querySelector?.('.tp-vb');if(scroll)scroll.scrollTop=y;}
      bg._mediaId=l.id;const strip=bg.querySelector?.('.tp-dg-ph');if(strip)strip.scrollLeft=galleryScroll;
    };
    // Dữ liệu giá kho/ảnh tải nền không được làm mất số đang gõ hoặc đóng bàn phím.
    bg._paint=()=>{const f=document.activeElement;paint(f?.matches?.('input')&&f.closest('[data-dg-nbox]')&&bg.contains(f)?f:undefined,true);};paint();document.body.appendChild(bg);dgWarehouse(so,l);
    const done=()=>{dgDirty(so);paint();};
    const commitField=(f,value)=>{
      if(l.ok||ro||f.disabled)return false;
      if(f.matches('[data-dg-a]')){const cut=D.setAmount(l,f.dataset.dgA,value);if(cut)tpToast('Tổng duyệt không vượt đề xuất: đã cắt '+D.fmt(cut)+' đ.');return true;}
      if(f.matches('[data-dg-tl]')&&!l.dkOff){D.setColRate(l,f.dataset.dgTl,value);return true;}
      if(f.matches('[data-dg-d]')){D.setDiscount(l,value);return true;}
      if(f.matches('[data-dg-kh]')&&l.pa==='T'){D.setKh(l,value);return true;}
      return false;
    };
    bg.addEventListener('change',e=>{
      const f=e.target;f._dgTyped=false;if(f._dgCleared&&f.value==='0')return;
      if(commitField(f,f.value))done();
    });
    /* b271: số đã gõ phải được ghi vào dòng trước mọi thao tác (Duyệt, Tiếp theo, Đóng, ...).
       Safari trên iPhone có lúc không bắn sự kiện change khi ô tiền được định dạng lại bằng mã trong lúc gõ (đặc biệt sau nút xóa ×),
       nên trước đây bấm Duyệt sẽ khóa dòng với số cũ (0 sau khi xóa) dù ô đang hiện số mới. */
    const NUM_IN='input[data-dg-a],input[data-dg-tl],input[data-dg-d],input[data-dg-kh]';
    const flushTyped=()=>{let any=false;(bg.querySelectorAll?bg.querySelectorAll(NUM_IN):[]).forEach(f=>{if(!f._dgTyped)return;f._dgTyped=false;if(f._dgCleared&&f.value==='0')return;if(commitField(f,f.value))any=true;});if(any)dgDirty(so);return any;};
    bg.addEventListener('input',e=>{if(e.target?.matches?.(NUM_IN))e.target._dgTyped=true;},true);
    bg.addEventListener('focusout',e=>{if(e.target?.matches?.(NUM_IN))flushTyped();});
    // Tiền đồng: định dạng trực tiếp, giữ con trỏ theo số chữ số thay vì vị trí dấu chấm.
    // Không áp dụng cho tỷ lệ %, vì dấu chấm/phẩy ở đó có nghĩa là phần thập phân.
    const formatMoneyInput=e=>{
      const f=e.target;if(f._dgCleared)f._dgCleared=false;
      if(e.isComposing||f.disabled||!(f.matches('[data-dg-a]')||f.matches('[data-dg-d]')))return;
      const raw=f.value,start=f.selectionStart??raw.length,end=f.selectionEnd??start;
      const all=raw.replace(/[^0-9]/g,''),digits=all.replace(/^0+(?=\d)/,'');
      const formatted=digits.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
      if(raw===formatted)return;
      const position=n=>{
        const count=Math.max(0,raw.slice(0,n).replace(/[^0-9]/g,'').length-(all.length-digits.length));
        let i=0,k=0;while(i<formatted.length&&k<count){if(/[0-9]/.test(formatted[i]))k++;i++;}
        if(e.inputType!=='deleteContentBackward'&&formatted[i]==='.')i++;
        return i;
      };
      f.value=formatted;f.setSelectionRange(position(start),position(end));
    };
    bg.addEventListener('input',formatMoneyInput);
    bg.addEventListener('compositionend',formatMoneyInput);
    bg.addEventListener('pointerdown',e=>{if(e.target.closest('[data-dg-clear]'))e.preventDefault();});
    /* b455: nhấp ô Giảm giá / Khấu hao thì mở hàng % của ô đó; nhấp chỗ khác trong khung thì gọn lại */
    const adjSet=k=>{dgAdj=k;const sec=bg.querySelector?.('.tp-adj');if(sec){sec.classList.remove('is-d','is-kh');if(k)sec.classList.add('is-'+k);}};
    bg.addEventListener('focusin',e=>{const t=e.target;if(!t?.matches||t.disabled)return;if(t.matches('input[data-dg-d]'))adjSet('d');else if(t.matches('input[data-dg-kh]'))adjSet('kh');});
    bg.addEventListener('pointerdown',e=>{if(dgAdj&&!e.target.closest?.('.tp-adj'))adjSet(null);});
    const doRet=()=>{
      if(l.returned){l.returned=false;l.returnNote='';return done();}
      const note=prompt('Lý do trả lại "'+l.name+'" (có thể để trống):','');if(note===null)return;
      l.returned=true;l.ok=false;l.returnNote=String(note||'').trim();dgDirty(so);return next();
    };
    const doOk=async()=>{
      if(D.num(l.a.x))return tpToast('Hãy chuyển phần tiền chưa rõ cột vào V.tư / N.công / Sơn trước.');
      const mw=D.methodWarning(l);
      if(mw&&!await askDel({title:'Phương án có vẻ chưa khớp',text:mw+' Vẫn duyệt dòng này?',ok:'Vẫn duyệt'}))return;
      if(D.noCut(l)&&!await askDel({title:'Chưa giảm so với đề xuất',text:'"'+l.name+'" đang duyệt bằng đề xuất và chưa giảm giá. Vẫn duyệt?',ok:'Vẫn duyệt'}))return;
      l.ok=true;l.returned=false;dgDirty(so);return next();
    };
    /* Xem ảnh hạng mục ngay trong màn duyệt giá: khung trên ảnh hiện số liệu dòng + nút Trả lại / Duyệt; làm xong tự mở ảnh hạng mục kế tiếp */
    const linePhotos=()=>ph.so===so?ph.list.filter(x=>x.loai==='TT'&&x.ma_file&&x.ma_file===l.hm):[];
    const lineInfo=()=>{
      const lk=l.ok||ro,dsc=D.discount(l),kh=D.khAmt(l),o=order(),i=o.findIndex(x=>x.id===l.id),w=(D.insights(st.lines).get(l.id)||[]);
      const cn={vt:'Vật tư',nc:'Nhân công',son:'Sơn'},R=(a,v,s,n)=>({l:a,v:v||'',s:v?(s||'ok'):'miss',n:n||''});
      const rows=[];
      /* Phương án là nhãn riêng trong header trình xem, không chiếm ô số liệu đối chiếu. */
      const badge={text:l.pa==='T'?'Thay thế':l.pa==='S'?'Sửa chữa':'Chưa có phương án',cls:l.pa==='T'?'thay':l.pa==='S'?'sua':'none',sub:l.paEdit?'Đổi từ '+(l.pa0==='T'?'Thay thế':l.pa0==='S'?'Sửa chữa':'chưa có'):''};
      D.COLS.forEach(c=>rows.push(R(cn[c]||D.COL_L[c],D.fmt(l.a[c]),'ok','ĐX '+D.fmt(l.p[c]))));
      const total=D.sum(l.a),pct=total>0?D.tlOf(dsc/total):0;
      rows.push(R('Giảm giá',D.fmt(dsc),'ok',pct.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%'));
      if(l.pa==='T')rows.push(R('Khấu hao',D.tlOf(l.kh)+'% · '+D.fmt(kh)));
      rows.push(R('Còn lại',D.fmt(D.remain(l)),'ok','ĐX '+D.fmt(D.sum(l.p))));
      /* b300: khung đang thu gọn (chia đôi với ảnh cấp đơn, phóng to ảnh) vẫn thấy giá */
      const mini=D.COLS.map(c=>({l:cn[c]||D.COL_L[c],v:D.fmt(l.a[c])})).concat({l:'Còn lại',v:D.fmt(D.remain(l)),main:1});
      return {title:(l.name||'Hạng mục')+' · '+(i+1)+'/'+o.length,cols:3,badge,tag:l.returned?'Đã trả lại':l.ok?'Đã duyệt':'Chờ duyệt',tagCls:l.returned?'warn':l.ok?'ok':'',rows,mini,note:w.length?'⚠ '+w.join(' · '):'',
        actions:ro?[]:[{k:'ret',label:l.returned?'Bỏ trả lại':'Trả lại',cls:'is-ghost'},l.ok?{k:'unlock',label:'Mở khoá',cls:'is-ghost'}:{k:'ok',label:'Duyệt',cls:'is-main'},{k:'next',label:'Tiếp theo',cls:'is-ghost'}]};
    };
    const openLine=bt0=>{flushTyped();const ps=linePhotos();if(!ps.length)return false;phOpen(String(bt0??ps[0].bt),ps.map(x=>String(x.bt)),{info:lineInfo,act:async(k,api)=>{
      api.close();const before=l.id;
      if(k==='ret')await doRet();else if(k==='ok')await doOk();else if(k==='next')next();else if(k==='unlock'){l.ok=false;done();}
      if(!bg.isConnected)return;
      if(k==='unlock'||l.id===before&&k!=='next'){if(linePhotos().length)openLine();return;}
      if(l.id!==before&&linePhotos().length)openLine();
    }});return true;};
    bg.addEventListener('click',async e=>{
      const clear=e.target.closest('[data-dg-clear]');if(clear){
        const f=clear.closest('[data-dg-nbox]')?.querySelector('input');
        if(!f||!commitField(f,'0'))return;
        f._dgCleared=true;dgDirty(so);paint(f);f.focus({preventScroll:true});f.setSelectionRange(0,f.value.length);return;
      }
      const typed=flushTyped();
      if(e.target===bg||e.target.closest('[data-x]')){bg.remove();return dgPaint();}
      const po=e.target.closest('[data-ph-open]');if(po){const c=phCtx(po);if(!ro||true){const ps=linePhotos();if(ps.length&&c.some(b=>ps.some(p=>String(p.bt)===String(b))))return openLine(po.dataset.phOpen);}return phOpen(po.dataset.phOpen,c);}
      if(e.target.closest('[data-dg-next]'))return next();
      if(e.target.closest('[data-dg-approveall]')){bg.remove();dgPaint();return dgDone();}
      if(e.target.closest('[data-dg-wh-results]'))return dgWhResults(so,l,bg);
      const yr=e.target.closest('[data-dg-year]');if(yr)return yr.dataset.dgYear==='manual'?dgYearManual(so):dgYearRead(so,true);
      if(ro)return;
      const method=e.target.closest('[data-dg-pa]');if(method){if(l.ok)return;const pa=method.dataset.dgPa;if((pa==='S'||pa==='T')&&pa!==l.pa){l.pa=pa;l.paEdit=l.pa!==l.pa0;return done();}return;}
      const q=e.target.closest('[data-dg-q]');if(q&&!l.ok){D.quick(l,Number(q.dataset.dgQ));return done();}
      /* b455: % khấu hao chọn nhanh, bấm lại mức đang chọn thì về 0 */
      const kq=e.target.closest('[data-dg-khq]');if(kq&&!l.ok&&l.pa==='T'){const p=Number(kq.dataset.dgKhq);D.setKh(l,Math.abs((l.kh||0)*100-p)<1e-6?0:p);return done();}
      const wh=e.target.closest('[data-dg-wh]');if(wh&&!l.ok){if(!await askDel({title:'Áp giá kho cho V.tư?',text:'Đổi tiền V.tư của "'+l.name+'" thành '+D.fmt(Number(wh.dataset.dgWh))+' đ (không vượt đề xuất).',ok:'Áp giá'}))return;D.applyWarehouse(l,Number(wh.dataset.dgWh));return done();}
      if(e.target.closest('[data-dg-lreset]')&&!l.ok){D.resetLine(l);return done();}
      if(e.target.closest('[data-dg-unlock]')){l.ok=false;return done();}
      if(e.target.closest('[data-dg-ret]'))return doRet();
      if(e.target.closest('[data-dg-ok]'))return doOk();
      if(typed)paint();
    });
    swipeClose(bg,()=>{flushTyped();bg.remove();dgPaint();},()=>!(document.activeElement&&bg.contains(document.activeElement)&&document.activeElement.tagName==='INPUT'));
  }
  function dgZalo(kind){
    const so=openSo,st=dgGet(so),rec=recBySo[so],D=DG(),RVm=root.TascoTpaxReview;if(!rec||document.querySelector('.tp-rv-zs'))return;
    const i=RVm?RVm.info(rec):{},link=RVm?RVm.zaloLink(i.nsdPhone):'';
    // Cùng một bản nháp cho Zalo và chat hồ sơ: giấy tờ đánh dấu chưa hợp lệ và
    // hạng mục duyệt giá đã Trả lại. Không lấy giấy tờ chưa soát/thiếu, dòng chờ duyệt hay dòng hợp lệ.
    const hs=typeof hsOn==='function'&&hsOn(so)?hsState(so):null;
    const bad=kind==='submitter'?[]:hs?hs.vd.fix:dgDocIssues(so).bad;
    const returned=kind==='submitter'||hs?[]:(st.lines||[]).filter(l=>l.returned);
    if(kind!=='submitter'&&!bad.length&&!returned.length){tpToast(hs?'Không có vấn đề nào cần gửi người làm hồ sơ.':'Không có giấy tờ chưa hợp lệ hoặc hạng mục đã trả lại để gửi.');return;}
    const plate=clean(rec.bien_xe||rows.find(x=>x.so_hs===so)?.bien_xe||''),header='Hồ sơ'+(plate?' '+plate:'')+' ('+so+')';
    let txt=kind==='submitter'?'Chào '+(i.nsd||'anh/chị')+',\n'+header+(hs?' đã được duyệt bồi thường '+D.fmt(hs.exp?hs.exp.tien_bt:0)+' đ.':' đã được duyệt giá '+D.fmt(D.totals(st.lines).sau)+' đ.'):
      [header,...(bad.length?[hs?'Cần bổ sung, điều chỉnh:':'Giấy tờ chưa hợp lệ:',...bad.map(x=>'- '+x)]:[]),...(returned.length?['Hạng mục duyệt giá trả lại:',...returned.map(l=>'- '+(clean(l.name)||'Hạng mục')+': '+(String(l.returnNote||'').trim()||'Chưa ghi lý do'))]:[])].join('\n');
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rv-zs tp-dg-zs';
    const recipient=i.nsd||i.nsdPhone?'<div class="tp-dg-zperson"><span class="tp-dg-zavatar" aria-hidden="true">'+svg('<circle cx="12" cy="8" r="3.5"/><path d="M4.5 20v-2a7.5 7.5 0 0 1 15 0v2"/>')+'</span><span class="tp-dg-zidentity"><small>Người làm hồ sơ</small><b>'+esc(i.nsd||'Chưa có tên')+'</b>'+(i.nsdPhone?'<span>'+esc(i.nsdPhone)+'</span>':'')+'</span></div>':'';
    const copyIcon=svg('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),shareIcon=svg('<path d="M12 16V3m0 0L8 7m4-4 4 4M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>'),chatIcon=svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 11h6M9 14h4"/>');
    bg.innerHTML='<div class="dr-sheet tp-dg-zsheet" role="dialog" aria-modal="true" aria-label="Gửi Zalo"><div class="dr-sheet-h"><div class="tp-dg-zheading"><span class="tp-dg-zbrand">'+DGI.zalo+'</span><h4>'+(kind==='submitter'?'Gửi người trình':'Gửi Zalo')+'<small>Kiểm tra nội dung trước khi gửi</small></h4></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-vb tp-dg-zbody">'+recipient+'<label class="tp-dg-zmsg"><span>Nội dung tin nhắn <small>Có thể chỉnh sửa</small></span><textarea class="tp-in tp-rv-ta" rows="7" maxlength="3000" aria-label="Nội dung tin nhắn">'+esc(txt)+'</textarea></label></div>'+
      '<div class="tp-dg-zfooter"><div class="tp-dg-zsecondary"><button type="button" class="dt-btn" data-z-copy>'+copyIcon+'Sao chép</button>'+(navigator.share?'<button type="button" class="dt-btn" data-z-share>'+shareIcon+'Chia sẻ</button>':'')+'</div>'+'<button type="button" class="dt-btn tp-dg-zchat" data-z-chat>'+chatIcon+'<span>Gửi vào chat hồ sơ</span></button>'+(link?'<button type="button" class="dt-btn is-main tp-dg-zopen" data-z-open>'+DGI.zalo+'Sao chép &amp; mở Zalo</button>':'')+'</div></div>';
    document.body.appendChild(bg);
    const copy=async()=>{try{await navigator.clipboard.writeText(txt);return true;}catch(_){return false;}};
    bg.addEventListener('input',e=>{if(e.target.matches('textarea'))txt=e.target.value;});
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return bg.remove();
      if(e.target.closest('[data-z-copy]')){tpToast(await copy()?'Đã sao chép tin nhắn.':'Không sao chép được, hãy chọn và sao chép tay.');return;}
      if(e.target.closest('[data-z-share]')){try{await navigator.share({text:txt});}catch(_){}return;}
      {const cb=e.target.closest('[data-z-chat]');if(cb){
        /* b152: đưa tin vào khung chat của hồ sơ trên claim.tpax.vn (lệnh claim_chat, extension ở máy trung gian tự gửi) */
        if(cb.disabled)return;const msg=String(txt||'').trim();
        if(!msg){tpToast('Nội dung tin nhắn đang trống.');return;}
        if(msg.length>3000){tpToast('Tin nhắn vượt 3.000 ký tự. Hãy rút gọn trước khi gửi vào chat hồ sơ.');return;}
        if(openSo!==so)return;
        const lb=cb.querySelector('span'),old=lb.textContent;cb.disabled=true;lb.textContent='Đang gửi vào chat…';
        try{
          const w=await dgJob('claim_chat',{text:msg},60);
          if(w.ok){tpToast('Đã gửi vào chat hồ sơ trên TPAX.');bg.remove();return;}
          tpToast(/chưa hỗ trợ|Duyệt giá này/.test(w.msg||'')?'Extension chưa có lệnh Gửi vào chat hồ sơ. Cần cập nhật extension theo docs/tpax-chat-ho-so.md.':(w.msg||'Chưa gửi được vào chat hồ sơ.'));
        }catch(err){tpToast(String(err?.message||err||'Chưa gửi được vào chat hồ sơ.'));}
        if(bg.isConnected){cb.disabled=false;lb.textContent=old;}
        return;}}
      if(e.target.closest('[data-z-open]')){const copied=await copy();window.open(link,'_blank','noopener');tpToast(copied?'Đã sao chép tin, dán vào Zalo rồi gửi.':'Không sao chép được tin nhắn. Quay lại để sao chép thủ công.');}
    });
    swipeClose(bg,()=>{bg.remove();},()=>document.activeElement?.tagName!=='TEXTAREA');
  }
  /* Hoàn tất: cảnh báo giấy tờ -> bảng cũ/mới -> xác nhận -> dg_save (extension xem trước + ghi theo nhóm + đọc lại đối chiếu) -> dg_approve nếu chọn */
  function dgDone(){
    const so=openSo,st=dgGet(so),rec=recBySo[so],D=DG(),RVm=root.TascoTpaxReview;if(!rec||st.busy||!st.c||dgRo(so)||document.querySelector('.tp-dg-fs'))return;
    /* b271: chỉ ghi phương án khi đang duyệt PASC (D.writeMode). Không ghi thì mọi tổng và số đối chiếu gửi lệnh duyệt lấy đúng giá TPAX đang lưu */
    const wm=dgWrite(so),docs=dgDocIssues(so);let optW=false;
    const canW=()=>wm.write||(!wm.sure&&optW);
    const rowsAll=D.diffRows(st.lines),xs=st.lines.filter(l=>l.ok&&D.num(l.a.x));
    if(wm.write&&xs.length)return tpToast(xs.length+' hạng mục còn tiền chưa rõ cột, hãy chuyển vào V.tư / N.công / Sơn trước.');
    const vuAll=st.vuEdit.filter(e=>{const o=st.c.vu.find(x=>x.lh_nv===e.lh_nv&&x.sdt===e.sdt);return o&&o.so_vu!==e.so_vu;});
    let t,rows,vuCh,bk,pend;
    const calc=()=>{const w=canW(),L=w?st.lines:st.lines.map(D.asStored);t=D.totals(L);rows=w?rowsAll:[];vuCh=w?vuAll:[];bk=D.breakdown(L,st.c,w?st.vuEdit:null);pend=w?t.n-t.ok-t.ret:0;};
    calc();
    let yk=D.APPROVE_TEXT,auto=st.auto;
    const ch=D.approvalChoices(rec,st.c);
    const alertsHtml=dgAlertsHtml(so,rec,canW()?st:{...st,lines:st.lines.map(D.asStored),vuEdit:[]},bk);
    let ld=st.ld&&ch.options.some(o=>o.k===st.ld)?st.ld:ch.def,bl=!!st.bl;
    let step='',saved=false;
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-dg-fs';
    const paintF=()=>{const scroll=bg.querySelector('.tp-dg-fbody')?.scrollTop||0;
      const money=(label,value,minus=false)=>'<div'+(minus?' class="is-ded'+(D.num(value)?'':' is-zero')+'"':'')+'><dt>'+label+'</dt><dd>'+(minus?'− ':'')+D.fmt(value)+' đ</dd></div>';
      const toggle=(attr,checked,label,sub)=>'<label class="tp-dg-ftoggle"><span><b>'+label+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</span><input type="checkbox" role="switch" '+attr+(checked?' checked':'')+'><i aria-hidden="true"></i></label>';
      bg.innerHTML='<div class="dr-sheet tp-dg-fsheet" role="dialog" aria-modal="true" aria-labelledby="tp-dg-ftitle"><div class="dr-sheet-h"><div class="tp-dg-fheading"><span class="tp-dg-ficon">'+DGI.shield+'</span><div><h4 id="tp-dg-ftitle">Hoàn tất duyệt giá</h4><small>Kiểm tra trước khi xác nhận</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-dg-fbody">'+
      alertsHtml+dgWriteHtml(wm,optW,rowsAll.length+vuAll.length,toggle)+
      /* b309: giấy tờ và hạng mục còn mở gộp chung một thẻ, cùng kiểu dòng với thẻ cảnh báo */
      ((docs.miss.length||docs.bad.length||pend)?'<section class="tp-dg-fcard tp-dg-fopen"><h5>Việc còn mở</h5><ul>'+
        (docs.miss.length||docs.bad.length?'<li><i>'+DGI.warn+'</i><div><b>Giấy tờ chưa ổn</b>'+docs.miss.map(x=>'<small>'+esc(x)+' chưa có</small>').join('')+docs.bad.map(x=>'<small>'+esc(x)+'</small>').join('')+'</div></li>':'')+
        (pend?'<li><i>'+DGI.warn+'</i><div><b>'+pend+' hạng mục chưa duyệt</b><small>Giữ nguyên giá TPAX đang lưu.</small></div></li>':'')+'</ul></section>':'')+
      (rows.length?'<section class="tp-dg-fcard"><h5>Thay đổi giá <em>'+rows.length+'</em></h5><table class="tp-dg-tb"><thead><tr><th>Hạng mục</th><th>Cũ</th><th>Mới</th></tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.name)+(r.pa!==r.pa0?'<small>'+(r.pa==='T'?'Thay thế':'Sửa chữa')+'</small>':'')+'</td><td>'+D.fmt(r.old)+(r.d0?'<small>giảm '+D.fmt(r.d0)+'</small>':'')+'</td><td><b>'+D.fmt(r.now)+'</b>'+(r.d?'<small>giảm '+D.fmt(r.d)+'</small>':'')+(r.kh?'<small>KH '+r.kh+'%</small>':'')+'</td></tr>').join('')+'</tbody></table></section>':canW()?'<div class="tp-dg-fnotice is-neutral">'+DGI.ok+'<span>Không có hạng mục đã duyệt nào thay đổi giá so với TPAX.</span></div>':'')+
      (vuCh.length?'<div class="tp-dg-fnotice is-neutral">'+DGI.sync+'<span>Số vụ đổi: '+vuCh.map(v=>v.so_vu).join(', ')+'.</span></div>':'')+
      '<section class="tp-dg-fcard tp-dg-fmoney"><h5>Tổng hợp chi phí</h5><dl>'+money('Tổng đề xuất',t.dx)+money('Tổng duyệt',t.duyet)+money('Giảm giá',bk.giam,true)+(bk.kh?money('Khấu hao',bk.kh,true):'')+(bk.otherSum?money('Giảm trừ',bk.otherSum,true):'')+(bk.mt?money('Khấu trừ',bk.mt,true):'')+'<div class="tp-dg-fpay"><dt>Số tiền bồi thường</dt><dd>'+D.fmt(bk.bt)+' đ</dd></div></dl></section>'+
      '<section class="tp-dg-fcard tp-dg-fapproval">'+toggle('data-f-auto',auto,'Duyệt hồ sơ trên TPAX','Sau khi lưu giá thành công')+
      (auto?'<fieldset class="tp-dg-ld"><legend>Loại duyệt</legend>'+(ch.trinh.text?'<p class="tp-dg-fcontext">'+esc(ch.trinh.text)+(ch.role?'<span>'+esc(ch.role)+'</span>':'')+'</p>':'<p class="tp-dg-fcontext">Chưa đọc được loại tờ trình, hãy chọn đúng loại đang trình trên TPAX.</p>')+
        ch.options.map(o=>'<label class="tp-dg-ldo"><input type="radio" name="dg-ld" value="'+o.k+'" data-f-ld'+(o.k===ld?' checked':'')+'><span><b>'+esc(o.label)+'</b><small>'+esc(o.desc)+'</small></span></label>').join('')+
        (ch.guarantee(ld)?toggle('data-f-bl',bl,'Gửi bảo lãnh qua Zalo','Cho cố vấn dịch vụ sau khi duyệt'):'')+'</fieldset>'+
        '<label class="tp-dg-fopinion"><span>Ý kiến duyệt</span><textarea class="tp-in" rows="2" maxlength="300" data-f-yk>'+esc(yk)+'</textarea></label>':'')+'</section>'+
      (canW()?'<div class="tp-dg-fnotice is-neutral">'+DGI.shield+'<span>Máy trung gian ghi giá theo từng nhóm quyền lợi / đối tượng rồi đọc lại đối chiếu. Tờ trình đã được duyệt hoặc giá TPAX thay đổi so với lúc đọc thì dừng, không ghi.</span></div>':'<div class="tp-dg-fnotice is-neutral">'+DGI.shield+'<span>Chỉ gửi lệnh duyệt. Giá, giảm giá, khấu hao và số vụ trên TPAX giữ nguyên như người trình đã lưu.</span></div>')+
      '</div><div class="tp-dg-ffooter"><button type="button" data-x>Hủy</button><button type="button" class="is-main" data-f-go'+(!rows.length&&!vuCh.length&&!auto?' disabled':'')+'>'+ (auto?DGI.shield:DGI.ok)+(rows.length||vuCh.length?(auto?'Lưu & duyệt':'Lưu lên TPAX'):'Duyệt hồ sơ')+'</button></div></div>';
      const body=bg.querySelector('.tp-dg-fbody');if(body)body.scrollTop=scroll;};
    paintF();document.body.appendChild(bg);
    bg.addEventListener('input',e=>{if(e.target.matches('[data-f-yk]'))yk=e.target.value;});
    bg.addEventListener('change',e=>{if(e.target.matches('[data-f-write]')){optW=e.target.checked;calc();paintF();return;}if(e.target.matches('[data-f-auto]')){auto=e.target.checked;st.auto=auto;paintF();}else if(e.target.matches('[data-f-ld]')){ld=e.target.value;st.ld=ld;paintF();}else if(e.target.matches('[data-f-bl]')){bl=e.target.checked;st.bl=bl;}});
    bg.addEventListener('click',async e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return bg.remove();
      if(!e.target.closest('[data-f-go]'))return;
      if(canW()&&xs.length)return tpToast(xs.length+' hạng mục còn tiền chưa rõ cột, hãy chuyển vào V.tư / N.công / Sơn trước.');
      bg.remove();
      /* b267: hiệu ứng chờ như Đồng bộ hồ sơ, báo từng bước máy trung gian làm; lệnh gửi giữ nguyên */
      const fx=dgFx([...(rows.length||vuCh.length?[['save','Lưu giá duyệt lên TPAX']]:[]),...(auto?[['approve',(D.LOAI_DUYET[ld]||{}).label||'Duyệt trên TPAX']]:[]),...(auto&&bl&&ch.guarantee(ld)?[['guar','Gửi bảo lãnh cho cố vấn dịch vụ']]:[])]);
      try{
        if(rows.length||vuCh.length){
          step='save';st.busy='save';st.msg='Chờ máy trung gian lưu giá duyệt lên TPAX…';st.mk='wait';dgPaint();fx.run('save');
          const plan=D.savePlan(st.lines,vuCh);
          /* guard: điều kiện app đã xét, để extension tự kiểm lại trước khi ghi (đề xuất trong docs/tpax-duyet-gia.md, mục b271) */
          const w=await dgJob('dg_save',{so_id:st.c.so_id,bt:st.c.bt,...plan,expect:{tong_duyet:t.duyet,tong_giam:t.giam},guard:{hanh_dong:st.c.hanh_dong||'',loai_trinh:wm.k,vai_tro:'Duyệt chính',ma_trang_thai:'TPAX/TTHS/06',chac:wm.write}},200);
          if(!w.ok)throw Error(D.jobMsg('dg_save',w.msg));
          saved=D.savedSomething(w.msg);
          st.msg='✓ '+(w.msg||'Đã lưu giá duyệt lên TPAX.');st.mk='ok';fx.ok('save');
        }
        if(auto){
          const lb=D.LOAI_DUYET[ld]||{};
          st.retry={payload:{so_id:st.c.so_id,bt:st.c.bt,y_kien:String(yk||'').trim()||D.APPROVE_TEXT,loai_duyet:ld,loai_duyet_ten:lb.label||'',loai_trinh:ch.trinh.k||'',loai_trinh_ten:ch.trinh.text||'',expect:{tong_duyet:t.duyet,tien_bt:bk.bt}},bl:!!(bl&&ch.guarantee(ld)),label:lb.label||'Duyệt'};
          step='approve';await dgApprove(so,fx);
        }
        fx.done(String(st.msg||'').replace(/^✓\s*/,''));
        st.busy='';await dgStore(so);dgPaint();setTimeout(()=>{if(openSo===so)dgFetch();},1500);
      }catch(e2){
        st.busy='';st.mk='err';
        const m=String(e2.message||e2);
        fx.fail(m);
        if(!saved&&await dgGone(so,m))return;
        st.msg='⚠ '+m+(step==='save'?' Lệnh lưu giá dừng giữa chừng, có thể đã ghi một phần: bấm Tải lại để xem TPAX đang có gì.':step==='approve'?(saved?' Giá đã lưu lên TPAX, chỉ còn bước duyệt.':' Chưa ghi gì lên TPAX, giá trên TPAX giữ nguyên.'):'');
        dgPaint();
      }
    });
    swipeClose(bg,()=>{bg.remove();},()=>document.activeElement?.tagName!=='TEXTAREA');
  }
  /* b271: khối ở đầu màn Hoàn tất nói rõ có ghi phương án lên TPAX hay không */
  function dgWriteHtml(wm,optW,nCh,toggle){
    if(!wm||wm.write)return '';
    const src=wm.src?' Theo '+wm.src+'.':'';
    if(wm.sure)return '<div class="tp-dg-fnotice is-neutral tp-dg-fnowrite">'+DGI.lock+'<div><b>Không ghi phương án lên TPAX</b><small>'+esc(wm.why+src+(nCh?' '+nCh+' thay đổi trên app sẽ không được lưu.':''))+'</small></div></div>';
    return '<section class="tp-dg-fcard tp-dg-fwrite">'+toggle('data-f-write',optW,'Ghi giá đã sửa lên TPAX',esc(wm.why+' Chỉ bật khi bạn là người duyệt PASC của hồ sơ này.'))+(optW?'':'<p class="tp-dg-fna">Đang tắt: chỉ gửi lệnh duyệt, giá trên TPAX giữ nguyên.</p>')+'</section>';
  }
  /* b266: cảnh báo hồ sơ cho người duyệt ở màn Hoàn tất (TascoTpaxHsbt.dgAlerts). Chỉ hiển thị: không chặn Lưu & duyệt, không đổi giá hay giảm trừ, không ghi TPAX. */
  const dgAlertIcon=()=>svg('<path d="M10.3 4.2 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4m0 3.2h.01"/>');
  function dgAlertsHtml(so,rec,st,bk){
    const HSm=root.TascoTpaxHsbt,D=DG();if(!HSm||typeof HSm.dgAlerts!=='function')return '';
    let al=[];
    try{
      const stat=dgWhStat(so),wh=(st.lines||[]).filter(l=>!l.returned).map(l=>{const c=D.whCompare(l,stat(l));return c&&c.high?{name:l.name,over:c.over}:null;}).filter(Boolean);
      /* when() của Hsbt đọc giờ TPAX như giờ UTC: đưa giờ máy về cùng mốc */
      al=HSm.dgAlerts({rec,lines:st.lines,bk,c:st.c,vuEdit:st.vuEdit,wh,now:Date.now()-new Date().getTimezoneOffset()*60000});
    }catch(_){return '';}
    const bad=al.filter(x=>x.lv==='bad'),warn=al.filter(x=>x.lv==='warn'),na=al.filter(x=>x.lv==='na');
    const naText=na.length?'Chưa đủ dữ liệu: '+na.map(x=>x.t.charAt(0).toLowerCase()+x.t.slice(1)).join(', ')+'.':'';
    if(!bad.length&&!warn.length)return '<div class="tp-dg-fnotice is-neutral">'+DGI.ok+'<div><b>Không thấy rủi ro ở các điều kiện đã kiểm tra</b>'+(naText?'<small>'+esc(naText)+'</small>':'')+'</div></div>';
    return '<section class="tp-dg-fcard tp-dg-falert'+(bad.length?' is-bad':'')+'" aria-label="Cảnh báo hồ sơ"><h5>Cảnh báo hồ sơ'+(bad.length?'<em class="is-bad">'+bad.length+' nghiêm trọng</em>':'')+(warn.length?'<em class="is-warn">'+warn.length+' lưu ý</em>':'')+'</h5><ul>'+
      bad.concat(warn).map(x=>'<li class="is-'+x.lv+'"><i>'+(x.lv==='bad'?dgAlertIcon():DGI.warn)+'</i><div><b>'+esc(x.t)+'</b>'+(x.s?'<small>'+esc(x.s)+'</small>':'')+'</div></li>').join('')+'</ul>'+
      (naText?'<p class="tp-dg-fna">'+esc(naText)+'</p>':'')+'<p class="tp-dg-fhint">'+DGI.shield+'Chỉ để tham khảo, không chặn duyệt và không đổi giá.</p></section>';
  }
  /* b267: hiệu ứng chờ duyệt, dùng chung lớp phủ và thẻ xoay của "Đang đồng bộ hồ sơ" (tp-refresh-mask, tp-load-card, tp-load-orbit).
     Từng bước: chờ / đang chạy / xong / lỗi. Xong thì tự đóng; lỗi thì giữ lại với câu lỗi và nút Đóng. "Chạy nền" chỉ ẩn lớp phủ, lệnh vẫn chạy và dòng trạng thái trong tab vẫn cập nhật.
     Chỉ hiển thị: không gửi lệnh, không đổi luồng. Môi trường không có DOM thật thì trả bộ rỗng. */
  const DG_FX_NOOP={run(){},ok(){},done(){},fail(){},close(){}};
  function dgFx(steps){
    if(typeof document==='undefined'||!document.body||!Array.isArray(steps)||!steps.length)return DG_FX_NOOP;
    let m;try{m=document.createElement('div');}catch(_){return DG_FX_NOOP;}
    if(!m||!m.classList||typeof m.querySelector!=='function'||typeof m.setAttribute!=='function')return DG_FX_NOOP;
    const t0=Date.now(),okI=svg('<path d="m5 12 5 5 9-10"/>'),errI=svg('<path d="M12 8v5m0 3.5h.01"/><circle cx="12" cy="12" r="9"/>');
    let state='busy',timer=0,closeT=0,hidden=false;
    m.className='tp-refresh-mask tp-dg-runfx';m.setAttribute('role','status');m.setAttribute('aria-live','polite');m.tabIndex=-1;
    m.innerHTML='<div class="tp-load-card tp-dg-runcard is-busy"><span class="tp-load-orbit" aria-hidden="true" data-fx-orbit><i></i>'+DGI.shield+'</span><b data-fx-title>Đang gửi lên TPAX</b><small data-fx-sub>Chờ máy trung gian nhận lệnh</small>'+
      '<ol class="tp-dg-runsteps">'+steps.map(([k,l])=>'<li class="is-wait" data-fx-step="'+esc(k)+'"><i aria-hidden="true"></i><span>'+esc(l)+'</span></li>').join('')+'</ol>'+
      '<span class="tp-dg-runtime" data-fx-time>0:00</span><div class="tp-dg-runact"><button type="button" data-fx-hide>Chạy nền</button></div></div>';
    const q=s=>m.querySelector(s),setT=(tt,sub)=>{const a=q('[data-fx-title]'),b=q('[data-fx-sub]');if(a&&tt!=null)a.textContent=tt;if(b&&sub!=null)b.textContent=sub;};
    const tick=()=>{const e=Math.max(0,Math.round((Date.now()-t0)/1000)),el=q('[data-fx-time]');if(el)el.textContent=Math.floor(e/60)+':'+String(e%60).padStart(2,'0');};
    const close=()=>{clearInterval(timer);clearTimeout(closeT);if(m.isConnected)m.remove();};
    const li=k=>q('[data-fx-step="'+k+'"]'),mark=(k,c)=>{const x=li(k);if(x)x.className='is-'+c;};
    m.addEventListener('click',e=>{if(e.target.closest('[data-fx-hide]')){if(state==='busy'){hidden=true;m.remove();tpToast('Máy trung gian vẫn đang làm, trạng thái hiện trong tab Duyệt giá.');}else close();}});
    for(const type of ['wheel','touchmove'])m.addEventListener(type,e=>{if(!e.target.closest('.tp-dg-runcard'))e.preventDefault();},{passive:false});
    document.body.appendChild(m);try{m.focus({preventScroll:true});}catch(_){}
    timer=setInterval(tick,1000);
    return {
      run(k){if(state!=='busy')return;mark(k,'run');const x=li(k);setT('Đang '+(x?x.textContent.charAt(0).toLowerCase()+x.textContent.slice(1):'xử lý'),'Máy trung gian đang làm trên TPAX');},
      ok(k){if(state==='busy')mark(k,'ok');},
      done(msg){if(state!=='busy')return;state='ok';clearInterval(timer);tick();
        m.querySelectorAll('[data-fx-step]').forEach(x=>{if(x.className!=='is-ok')x.className='is-ok';});
        const c=q('.tp-dg-runcard'),o=q('[data-fx-orbit]');if(c)c.className='tp-load-card tp-dg-runcard is-ok';if(o)o.innerHTML=okI;
        setT('Đã xong trên TPAX',msg||'Máy trung gian đã xác nhận.');const b=q('[data-fx-hide]');if(b)b.textContent='Xong';
        if(hidden)return close();closeT=setTimeout(close,1800);},
      fail(msg){if(state!=='busy')return;state='err';clearInterval(timer);tick();
        const run=m.querySelector('[data-fx-step].is-run');if(run)run.className='is-err';
        const c=q('.tp-dg-runcard'),o=q('[data-fx-orbit]');if(c)c.className='tp-load-card tp-dg-runcard is-err';if(o)o.innerHTML=errI;
        setT('Chưa xong trên TPAX',msg||'Máy trung gian báo lỗi.');const b=q('[data-fx-hide]');if(b)b.textContent='Đóng';
        if(hidden)close();},
      close
    };
  }
  /* b137: bước duyệt tách riêng để bấm "Duyệt lại" mà không lưu giá lần nữa */
  async function dgApprove(so,fx){
    const st=dgGet(so),D=DG(),r=st.retry;if(!r)return;
    st.busy='approve';st.msg='Chờ máy trung gian '+r.label.toLowerCase()+' trên TPAX…';st.mk='wait';dgPaint();fx?.run('approve');
    const w2=await dgJob('dg_approve',r.payload,160);
    if(!w2.ok)throw Error(D.jobMsg('dg_approve',w2.msg));
    st.after='approved';st.afterBt=st.c?.bt||'';st.retry=null;st.msg='✓ '+(w2.msg||'Đã duyệt trên TPAX: '+r.label);st.mk='ok';fx?.ok('approve');
    if(typeof dgStatusAfter==='function')dgStatusAfter(so);   // b275: không chờ, nhãn trạng thái tự cập nhật
    if(r.bl){
      st.busy='guar';st.msg='Chờ máy trung gian gửi bảo lãnh cho cố vấn dịch vụ…';st.mk='wait';dgPaint();fx?.run('guar');
      const w3=await dgJob('guarantee_send',{},200);
      if(!w3.ok)throw Error('Đã duyệt, nhưng chưa gửi được bảo lãnh: '+D.jobMsg('guarantee_send',w3.msg));
      st.msg='✓ Đã duyệt và gửi bảo lãnh. '+(w3.msg||'');st.mk='ok';fx?.ok('guar');
    }
  }
  async function dgReapprove(){
    const so=openSo,st=dgGet(so);const hs=typeof hsOn==='function'&&hsOn(so);if(st.busy||!st.retry||(hs?!hsReady(so):dgRo(so)))return;
    if(!await askDel({title:st.retry.label+'?',text:'Máy trung gian '+st.retry.label.toLowerCase()+' tờ trình trên TPAX với ý kiến "'+st.retry.payload.y_kien+'". Giá không lưu lại lần nữa.',ok:'Duyệt lại'}))return;
    const fx=dgFx([['approve',st.retry.label],...(st.retry.bl?[['guar','Gửi bảo lãnh cho cố vấn dịch vụ']]:[])]);
    try{await dgApprove(so,fx);fx.done(String(st.msg||'').replace(/^✓\s*/,''));st.busy='';await dgStore(so);dgPaint();setTimeout(()=>{if(openSo===so)dgFetch();},1500);}
    catch(e){st.busy='';fx.fail(String(e.message||e));if(await dgGone(so,String(e.message||e)))return;st.msg='⚠ '+(e.message||e)+' Chưa ghi gì thêm lên TPAX.';st.mk='err';dgPaint();}
  }
  /* Trả hồ sơ: lý do bắt buộc, chỉ gửi lệnh sau khi người dùng xác nhận trong form. */
  // Đúng 5 ô "Lý do từ chối" TPAX bắt chọn khi trả tờ trình; extension tick theo đúng chữ này.
  const DG_REJECT_REASONS=['Thiếu ảnh tổn thất','Thừa/Thiếu hạng mục','Điều chỉnh phương án thay/sửa/KT sau','Điều chỉnh phương án giá','Sai thông tin, điều chỉnh lại'];
  function dgReturn(){
    const so=openSo,st=dgGet(so),rec=recBySo[so];
    const hs=typeof hsOn==='function'&&hsOn(so),lock=()=>!st.c||(hs?!hsReady(so):dgRo(so));
    if(st.busy||lock()||document.querySelector('.tp-dg-return-sheet'))return;
    const target={so_id:st.c.so_id,bt:st.c.bt},fix=hs?hsState(so).vd.fix:[];
    // biển số, gara nằm ở dòng danh sách; bản chi tiết không phải lúc nào cũng có
    const row=(typeof rows!=='undefined'&&rows.find(x=>x.so_hs===so))||{},plateNo=rec?.bien_xe||row.bien_xe||'',garaName=rec?.gara||row.gara||'';
    const reasons=hs?['Bổ sung chứng từ còn thiếu','Kiểm tra lại đơn vị thụ hưởng','Kiểm tra lại số tiền bồi thường']:['Bổ sung giấy tờ','Kiểm tra lại báo giá','Điều chỉnh phương án sửa chữa'];
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-dg-return-sheet';
    bg.innerHTML='<form class="dr-sheet tp-dg-return-form" role="dialog" aria-modal="true" aria-labelledby="tp-dg-return-title" aria-describedby="tp-dg-return-note"><div class="dr-sheet-h"><div class="tp-dg-return-heading"><span class="tp-dg-return-icon">'+DGI.ret+'</span><div><h4 id="tp-dg-return-title">Trả hồ sơ</h4><small>Từ chối tờ trình trên TPAX</small></div></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div>'+
      '<div class="tp-dg-return-body"><div class="tp-dg-return-case"><div><small>Hồ sơ TPAX</small><b>'+esc(plateNo||'Hồ sơ đang mở')+'</b><span>'+esc(garaName)+'</span></div><span class="tp-dg-return-id">'+esc(so)+'</span></div>'+
      '<section class="tp-dg-return-reason" role="group" aria-labelledby="tp-dg-return-tpax"><div class="tp-dg-return-label"><b id="tp-dg-return-tpax">Lý do từ chối trên TPAX <em>*</em></b><small data-return-count>Chọn ít nhất 1</small></div><div class="tp-dg-return-opts">'+DG_REJECT_REASONS.map((r,i)=>'<label class="tp-dg-return-opt"><input type="checkbox" value="'+i+'" data-return-tpax><span>'+esc(r)+'</span></label>').join('')+'</div></section>'+
      '<section class="tp-dg-return-reason"><div class="tp-dg-return-label"><label for="tp-dg-return-why">Lý do trả hồ sơ <em>*</em></label><small>Bắt buộc</small></div><textarea id="tp-dg-return-why" class="tp-in" rows="3" required placeholder="Nhập nội dung cần điều chỉnh…" data-return-why>'+esc(fix.map(x=>'- '+x).join('\n'))+'</textarea>'+
      '<div class="tp-dg-return-suggest"><span>Gợi ý lý do</span><div>'+reasons.map((r,i)=>'<button type="button" data-return-reason="'+i+'">'+esc(r)+'</button>').join('')+'</div></div></section>'+
      '<div class="tp-dg-return-note" id="tp-dg-return-note">'+DGI.warn+'<span><b>TPAX sẽ xóa toàn bộ lần trình, kể cả các cấp đã duyệt.</b> Hồ sơ về lại người trình. Lý do được ghi vào ô ý kiến, máy trung gian bấm Từ chối tờ trình.</span></div></div>'+
      '<div class="tp-dg-return-footer"><button type="button" data-x>Hủy</button><button type="submit" data-return-go disabled>'+DGI.ret+'Xác nhận trả</button></div></form>';
    const inp=bg.querySelector('[data-return-why]'),go=bg.querySelector('[data-return-go]');
    let closed=false,stopFit=()=>{};
    const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}};
    const close=()=>{if(closed)return;closed=true;stopFit();document.removeEventListener('keydown',key,true);bg.remove();};
    const cnt=bg.querySelector('[data-return-count]');
    const picked=new Set(),sync=()=>{go.disabled=!inp.value.trim()||!picked.size;if(cnt)cnt.textContent=picked.size?'Đã chọn '+picked.size:'Chọn ít nhất 1';};
    inp.addEventListener('input',sync);
    bg.addEventListener('change',e=>{
      const c=e.target;if(!c.matches('[data-return-tpax]'))return;
      if(c.checked)picked.add(Number(c.value));else picked.delete(Number(c.value));sync();
    });
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      const b=e.target.closest('[data-return-reason]');if(!b)return;
      const r=reasons[Number(b.dataset.returnReason)];if(r&&!inp.value.split('\n').includes(r))inp.value=[inp.value.trim(),r].filter(Boolean).join('\n');sync();
    });
    bg.addEventListener('submit',async e=>{
      e.preventDefault();if(closed)return;
      const why=inp.value.trim(),ds=DG_REJECT_REASONS.filter((_,i)=>picked.has(i));if(!why||!ds.length)return sync();
      if(openSo!==so||st.busy||lock()||st.c.bt!==target.bt||st.c.so_id!==target.so_id){close();tpToast('Tờ trình đã thay đổi, hãy kiểm tra lại hồ sơ.');return;}
      close();st.busy='return';st.msg='Chờ máy trung gian trả hồ sơ trên TPAX…';st.mk='wait';dgPaint();
      try{const w=await dgJob('dg_return',{...target,ly_do:why,ly_do_ds:ds},160);if(!w.ok)throw Error(w.msg);if(typeof dgStatusAfter==='function')dgStatusAfter(so);st.busy='';st.msg='✓ '+(w.msg||'Đã trả hồ sơ.');st.mk='ok';setTimeout(()=>{if(openSo===so)dgFetch();},1500);}
      catch(e){st.busy='';if(await dgGone(so,String(e.message||e)))return;st.msg='⚠ '+(e.message||e);st.mk='err';}
      if(openSo===so)dgPaint();
    });
    document.addEventListener('keydown',key,true);
    document.body.appendChild(bg);stopFit=rpPickerViewport(bg);sync();
    swipeClose(bg,close,()=>!bg.classList.contains('is-keyboard'));
  }
  async function dgResetAll(){
    const so=openSo,st=dgGet(so),D=DG();if(!st.lines.length||dgPriceRo(so))return;
    if(!await askDel({title:'Reset giá?',text:'Đưa mọi hạng mục về tiền đề xuất, giảm giá và phương án ban đầu; bỏ dấu đã duyệt / trả lại trên app. Chưa ghi gì lên TPAX.',ok:'Reset giá'}))return;
    st.lines.forEach(D.resetLine);dgDirty(so);dgPaint();
  }
  function dgHandle(e){
    /* b322: nút phụ gom sau nút ba chấm; bấm thì trượt ra, bấm ra ngoài thì gom lại */
    {const hit=e.target.closest('[data-dg-more]'),open=typeof dEl==='function'?dEl()?.querySelector?.('.tp-dg-dock.is-open'):null,dock=hit?hit.closest('.tp-dg-dock'):open;
      if(dock){const on=!!hit&&!dock.classList.contains('is-open');dock.classList.toggle('is-open',on);dock.querySelector('[data-dg-more]')?.setAttribute('aria-expanded',String(on));if(hit||e.target.closest('[data-dg-scrim]'))return true;}}
    if(e.target.closest('[data-sy-menu]')){syAct(syA.u?'logout':'login');return true;}
    if(!e.target.closest('[data-dg]')&&!e.target.closest('[data-dg-dock]'))return false;
    if(e.target.closest('[data-dg-fetch]')){dgFetch();return true;}
    if(e.target.closest('[data-dg-reload]')){dgFetch({manual:true});return true;}
    {const tb=e.target.closest('[data-dg-tot]');if(tb){/* b455: mở / thu bảng tổng chi tiết tại chỗ, không dựng lại cả tab */const st=dgGet(openSo);st.totOpen=!st.totOpen;const area=tb.closest('.tp-dg-totalarea'),dl=area&&area.querySelector('.tp-dg-tot');tb.setAttribute('aria-expanded',String(st.totOpen));tb.querySelector('span').textContent=st.totOpen?'Thu gọn':'Xem chi tiết';tb.closest('.tp-dg-tsum')?.classList.toggle('is-open',st.totOpen);if(dl){dl.hidden=!st.totOpen;dl.classList.toggle('is-open',st.totOpen);}return true;}}
    if(e.target.closest('[data-dg-rl-x]')){const st=dgGet(openSo);st.rl=null;st.rlOnly=false;dgPaint();return true;}
    if(e.target.closest('[data-dg-rl-only]')){const st=dgGet(openSo);st.rlOnly=!st.rlOnly;dgPaint();return true;}
    if(e.target.closest('[data-dg-pasc]')){setTab('pasc');return true;}
    {const b=e.target.closest('[data-sy-act]');if(b){syAct(b.dataset.syAct);return true;}}
    {const v=e.target.closest('[data-dg-view]');if(v){dgGet(openSo).view=v.dataset.dgView;dgPaint();if(typeof posSave==='function')posSave();if(v.dataset.dgView==='giay')gcnPrefetch(openSo);return true;}}
    {const m=e.target.closest('[data-dgd-m]');if(m){const st=dgGet(openSo),[k,val]=m.dataset.dgdM.split('|');if(typeof docRo==='function'?docRo(openSo):dgRo(openSo))return true;if(val==='bad'){dgDocReason(k);return true;}if(val==='ok'){st.docs=DG().setDocMark(st.docs,k,val);dgDocDirty(openSo);dgPaint();}return true;}}
    {const b=e.target.closest('[data-dgd-edit]');if(b){dgDocReason(b.dataset.dgdEdit);return true;}}
    {const st=dgGet(openSo);if(e.target.closest('[data-soat-all]')){st.soatAll=!st.soatAll;dgPaint();return true;}if(e.target.closest('[data-soat-the]')){/* b434: bấm đầu thẻ soát để mở / thu cả thẻ (b455: mặc định mở khi có mục cần soát) */st.soatThe=!(st.soatThe??dgSoatN(openSo)>0);st.soatTheVua=st.soatThe;dgPaint();st.soatTheVua=false;return true;}{/* b434: bấm một mục cần soát để mở / thu lý do đầy đủ */const sm=e.target.closest('[data-soat-muc]');if(sm){const k=sm.dataset.soatMuc;st.soatMo={...st.soatMo,[k]:!(st.soatMo&&st.soatMo[k])};st.soatVua=st.soatMo[k]?k:null;dgPaint();st.soatVua=null;return true;}}if(e.target.closest('[data-hs-all]')){st.hsAll=!st.hsAll;dgPaint();return true;}const hf=e.target.closest('[data-hs-f]');if(hf){st.hsF=hf.dataset.hsF;dgPaint();return true;}if(e.target.closest('[data-soat-run]')){soatRun(openSo);return true;}if(e.target.closest('[data-chk-all]')){chkAll(openSo);/* b431: nút soát toàn bộ chạy luôn bản soát LV2 của máy trung gian */soatRun(openSo);return true;}{const o=e.target.closest('[data-chk-open]');if(o){const k=o.dataset.chkOpen;docOpenGroup(openSo,{k,a:docRows(openSo,k)});return true;}}if(e.target.closest('[data-hs-go]')){hsApprove();return true;}}
    const cf=e.target.closest('[data-dg-conf]');if(cf){dgConflict(cf.dataset.dgConf==='keep');return true;}
    const op=e.target.closest('[data-dg-open]');if(op){dgOpen(op.dataset.dgOpen);return true;}
    const f=e.target.closest('[data-dg-f]');if(f){dgGet(openSo).f=f.dataset.dgF;dgPaint();return true;}
    if(e.target.closest('[data-dg-whall]')){dgWhApplyAll();return true;}
    const yr=e.target.closest('[data-dg-year]');if(yr){yr.dataset.dgYear==='manual'?dgYearManual(openSo):dgYearRead(openSo,true);return true;}
    const k=e.target.closest('[data-dg-kho]');if(k){const st=dgGet(openSo);st.kho=k.dataset.dgKho;dgPaint();return true;}
    const vu=e.target.closest('[data-dg-vu]');if(vu){if(dgPriceRo(openSo))return true;const st=dgGet(openSo),[lh,sdt]=vu.dataset.dgVu.split('|'),o=st.c.vu.find(x=>x.lh_nv===lh&&x.sdt===sdt);const cur=(st.vuEdit.find(x=>x.lh_nv===lh&&x.sdt===sdt)||o||{}).so_vu||1;const v=prompt('Số vụ (1–99), chỉ ghi lên TPAX khi Hoàn tất:',String(cur));if(v===null)return true;const n=Math.round(Number(v));if(!(n>=1&&n<=99)){tpToast('Số vụ phải từ 1 đến 99.');return true;}st.vuEdit=st.vuEdit.filter(x=>!(x.lh_nv===lh&&x.sdt===sdt)).concat([{lh_nv:lh,sdt,so_vu:n}]);dgDirty(openSo);dgPaint();return true;}
    if(e.target.closest('[data-dg-reset]')){dgResetAll();return true;}
    if(e.target.closest('[data-dg-return]')){dgReturn();return true;}
    if(e.target.closest('[data-zq-open]')){zqSheet();return true;}
    const z=e.target.closest('[data-dg-zalo]');if(z){dgZalo(z.dataset.dgZalo);return true;}
    if(e.target.closest('[data-dg-done]')){dgDone();return true;}
    if(e.target.closest('[data-dg-reapprove]')){dgReapprove();return true;}
    return false;
  }
  function dgInput(e){const f=e.target;if(!f.closest||!f.closest('[data-dg]'))return false;if(f.matches('[data-dg-onlych]')){dgGet(openSo).onlyCh=f.checked;dgPaint();return true;}return false;}
  /* ---------- khung trang ---------- */
  function handle(e){
    if(tpCfgClick(e))return;
    const refresh=e.target.closest('[data-tp-refresh]');if(refresh)return void tpRefreshAction(refresh.dataset.tpRefresh,refresh.dataset.tpRefreshScope);
    if(e.target.closest('[data-tp-x]'))return close();
    if(e.target.closest('[data-rs-open]'))return rsOpen();
    
    if(e.target.closest('[data-dclose]'))return closeDetail();
    if(rvHandle(e))return;
    {const iv=e.target.closest('[data-in-view]');if(iv){inView=iv.dataset.inView;inApply();return;}}
    if(dgHandle(e))return;
    {const sc=e.target.closest('[data-so-copy]');if(sc)return soCopy(sc.dataset.soCopy);}
    if(e.target.closest('[data-dp-edit]'))return void dpSheet(openSo);
    if(e.target.closest('[data-gcn-save]'))return gcnSave();
    {const pdf=e.target.closest('[data-gcn-pdf]');if(pdf)return gcnOpen(pdf.dataset.gcnPdf||'gcn');}
    if(e.target.closest('[data-btd-head]'))return btdSheet();
    if(e.target.closest('[data-mail-new]'))return mailSheet();
    if(e.target.closest('[data-zq-open]'))return zqSheet();
    if(e.target.closest('[data-ph-load]'))return phStart();
    {const tp=e.target.closest('[data-ck-tp]');if(tp){tp.parentElement.querySelector('input[data-tpup]').click();return;}}
    {const pq=e.target.closest('[data-pq]');if(pq)return pqSheet(pq.dataset.pq);}
    {const pu=e.target.closest('[data-pdfup]');if(pu)return pdfUpOpen(pu.dataset.pdfup);}
    {const po=e.target.closest('[data-ph-open]');if(po)return phOpen(po.dataset.phOpen,phCtx(po));}
    {const ob=e.target.closest('[data-ocr]');if(ob)return ocrOpen(ob.dataset.ocr);}
    {const sb=e.target.closest('[data-ed-start]');if(sb)return edStart(sb.dataset.edStart);}
    {const g=e.target.closest('[data-go-tab]');if(g)return setTab(g.dataset.goTab);}
    {const o=e.target.closest('[data-an-open]');if(o)return openFile(o.dataset.anOpen);}
    {const d=e.target.closest('[data-an-drop]');if(d&&an.res?.docs){const [k,id]=d.dataset.anDrop.split('|');const arr=an.res.docs[k]||[];an.res.docs[k]=arr.filter(x=>x.f.drive_file_id!==id);if(!an.res.docs[k].length){delete an.res.docs[k];delete an.dpick[k];}return anPaint();}}
    if(e.target.closest('[data-an-all]')&&an.res){const f=an.res.fields||{},dk=an.res.docs||{},all=Object.keys(f).length+Object.keys(dk).length,now=Object.keys(f).filter(k=>an.pick[k]).length+Object.keys(dk).filter(k=>an.dpick[k]).length,on=now<all;Object.keys(f).forEach(k=>{an.pick[k]=on;});Object.keys(dk).forEach(k=>{an.dpick[k]=on;});return anPaint();}
    if(e.target.closest('[data-all-open]'))return allOpen();
    if(e.target.closest('[data-up-open]'))return upOpen();
    {const lg=e.target.closest('[data-lg-open]');if(lg)return lgOpen(lg.dataset.lgOpen);}
    if(e.target.closest('[data-an-settings]'))return anSettings();
    if(e.target.closest('[data-an-reset]'))return anSeenReset(openSo);
    {const b=e.target.closest('[data-an-run]');if(b)return anRun({fresh:b.dataset.anRun==='fresh'});}
    if(e.target.closest('[data-an-apply]'))return anApply();
    {const cx=e.target.closest('[data-tp-clr]');if(cx){const f=cx.parentElement.querySelector('input');if(f&&!f.disabled){f.value='';f.dispatchEvent(new Event('input',{bubbles:true}));f.focus();}return;}}
    {const pk=e.target.closest('[data-tp-pk]');if(pk)return edPick(pk);}
    if(e.target.closest('[data-rm-new]'))return remoteNew();
    if(e.target.closest('[data-cp-new-hs]'))return void root.TascoCpgd?.openNew(openSo);
    if(e.target.closest('[data-ed-save]'))return edSave();
    if(e.target.closest('[data-ed-cancel]'))return edCancel();
    if(e.target.closest('[data-st-open]'))return stSheet();
    if(e.target.closest('[data-ttnew]'))return ttNew();
    {const te=e.target.closest('[data-tted]');if(te)return ttEdit(+te.dataset.tted);}
    const tf=e.target.closest('[data-ttf]');if(tf)return ttFilter(tf);
    const tb=e.target.closest('[data-tab]');if(tb)return setTab(tb.dataset.tab);
    if(e.target.closest('[data-tp-waiting]'))return quickWaiting();
    const pk=e.target.closest('[data-pick]');if(pk)return pick(pk.dataset.pick);
    if(e.target.closest('[data-more]')){shown+=60;return paint();}
    const tg=e.target.closest('[data-detail]');if(tg)return openDetail(tg.dataset.detail);
    const op=e.target.closest('[data-open]');if(op)return openFile(op.dataset.open);
    const dl=e.target.closest('[data-del]');if(dl){if(confirm('Xóa tệp này? Tệp cũng sẽ bị xóa trên Drive.'))removeFile(dl.dataset.del,dl);return;}
    const cp=e.target.closest('[data-copy]');if(cp){try{navigator.clipboard.writeText(cp.dataset.copy);cp.textContent='Đã sao chép';}catch(_){}}
  }
  /* b189: giảm giá cập nhật tổng ngay khi gõ (trước đây chỉ khi rời ô, nên thẻ đầu tab vẫn hiện số cũ) */
  function rvGgSet(st,f,R){
    const v=f.value.trim()===''?null:Math.max(0,Math.min(100,R.num(String(f.value).replace(',','.'))||0));
    if(f.matches('[data-rv-gg]')){st.s.gg=v??0;return true;}
    if(f.matches('[data-rv-ggk]')){const k=f.dataset.rvGgk;st.s.ggBy={...(st.s.ggBy||{})};if(v==null)delete st.s.ggBy[k];else st.s.ggBy[k]=v;return true;}
    return false;
  }
  function rvGgLive(e){
    const f=e.target;if(!f.matches?.('[data-rv-gg],[data-rv-ggk]'))return;
    const so=openSo,st=rvGet(so),R=RV(),rec=recBySo[so];if(!st.s||!rec||!rvGgSet(st,f,R))return;
    rvDirty(so);
    const box=dEl()?.querySelector('[data-dv]');if(!box)return;
    const t=document.createElement('div');t.innerHTML=rvHtml(rec);
    /* b192: ô giảm giá nằm trong thẻ danh sách, nên chỉ thay phần danh sách và hai bảng tổng, không thay ô đang gõ */
    ['.tp-pasc-hero','.tp-pasc-list .tp-dg-listhead','.tp-pasc-list .tp-dg-ls','[data-pt="a"]','[data-pt="b"]','.tp-dg-notices'].forEach(sel=>{const a=box.querySelector(sel),b=t.querySelector(sel);if(a&&b)a.replaceWith(b);});
    box.querySelectorAll('[data-gg-amt],[data-gg-sub],[data-gg-tot]').forEach(a=>{const k=a.dataset.ggAmt?'[data-gg-amt="'+a.dataset.ggAmt+'"]':a.dataset.ggSub?'[data-gg-sub="'+a.dataset.ggSub+'"]':'[data-gg-tot]';const b=t.querySelector(k);if(b)a.textContent=b.textContent;});
    box.querySelectorAll('.tp-pasc-ggr').forEach(r=>{const k=r.querySelector('[data-rv-ggk]')?.dataset.rvGgk,nb=k&&t.querySelector('[data-rv-ggk="'+k+'"]')?.closest('.tp-pasc-ggr');if(nb)r.className=nb.className;});
  }
  function rvFormatInput(e){
    const f=e.target;if(!f.matches?.('[data-rv-duyet]'))return;
    const raw=f.value.replace(/\D/g,'');if(raw.length>15)return;
    const right=f.value.slice(f.selectionStart??f.value.length).replace(/\D/g,'').length;
    f.value=raw?RV().fmt(Number(raw)):'';let pos=f.value.length,count=0;while(pos&&count<right){if(/\d/.test(f.value[--pos]))count++;}try{f.setSelectionRange(pos,pos);}catch(_){}
  }
  function onChange(e){if(rvInput(e)||dgInput(e))return;{const ad=e.target.closest('input[data-ttadd]');if(ad){const fs=[...ad.files];ad.value='';if(fs.length)ttAddPhotos(+ad.dataset.ttadd,fs);return;}}{const ap=e.target.closest('input[data-an-pick]');if(ap){an.pick[ap.dataset.anPick]=ap.checked;anPaint();return;}}{const dp=e.target.closest('input[data-an-dpick]');if(dp){an.dpick[dp.dataset.anDpick]=dp.checked;anPaint();return;}}{const t=e.target.closest('input[data-tpup]');if(t&&t.files.length){const fs=[...t.files],k=t.dataset.tpup;t.value='';tpUpload(k,fs);return;}}const i=e.target.closest('input[data-up]');if(i&&i.files.length){const fs=[...i.files];i.value='';uploadFiles(openSo,i.dataset.up,fs);}}
  function build(){
    ov=document.createElement('div');ov.className='tp-ov';ov.setAttribute('role','region');ov.setAttribute('aria-labelledby','tpaxTitle');
    ov.innerHTML='<section id="tpaxPage" class="ws-journey rc dr-page"><header class="ws-journey-hero"><div class="ws-journey-top"><button type="button" data-tp-x aria-label="Quay lại">'+I.back+'</button><span>TASCO DLK · HỒ SƠ TPAX</span>'+tpHealthBtnHtml()+tpCfgBtnHtml()+'<button type="button" data-tp-x aria-label="Về trang chủ">'+I.home+'</button></div><div class="ws-journey-heading"><span class="ws-journey-eyebrow">ĐỒNG BỘ TỪ TPAX</span><h2 id="tpaxTitle" tabindex="-1">Hồ sơ TPAX.</h2><p data-tp-lead></p></div><svg class="ws-journey-art" viewBox="0 0 180 140" fill="none" aria-hidden="true"><rect x="34" y="14" width="112" height="112" rx="14" stroke="currentColor" stroke-width="1.8"/><path d="M56 52h68M56 70h68M56 88h40" stroke="currentColor" stroke-width="6" stroke-linecap="round"/></svg></header><div class="tp-head-menu tp-cfg-menu" role="group" aria-label="Cài đặt" data-tp-cfg-menu hidden></div><div class="tp-head-menu tp-cfg-menu tp-hb-menu" role="dialog" aria-label="Cảnh báo máy trung gian" data-tp-health-menu hidden></div><div class="ws-search-panel ws-search-panel--premium rc-panel"><div class="dr-search tp-search-clear tp-sbar" role="search">'+I.search+'<input type="search" data-tp-q aria-label="Tìm hồ sơ TPAX" placeholder="Tìm biển số, khách hàng, số hồ sơ…" autocomplete="off" enterkeyhint="search"><button type="button" data-tp-q-clear aria-label="Xóa nội dung tìm kiếm" hidden>'+I.x+'</button>'+tpSyncBtnHtml()+'</div><div class="dr-filters tp-compact-filters" role="group" aria-label="Bộ lọc hồ sơ"><button type="button" class="dr-pick" data-pick="gdv" aria-label="Lọc giám định viên"><span></span>'+I.down+'</button><button type="button" class="dr-pick" data-pick="st" aria-label="Lọc trạng thái"><span></span>'+I.down+'</button><button type="button" class="tp-waiting-quick" data-tp-waiting aria-pressed="false" title="Chờ duyệt · Toàn bộ GĐV · Trừ DNTT" aria-label="Hồ sơ chờ duyệt, toàn bộ giám định viên, trừ DNTT"><span class="tp-waiting-icon" aria-hidden="true">'+svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>')+'</span><span class="tp-waiting-text"><b>Chờ duyệt</b></span><strong data-tp-wait-count>0</strong></button></div><button type="button" class="rs-entry" data-rs-open><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7zm0 0 11-3v3M16 13h.01"/></svg><span>Rà soát dự phòng<small>Đối chiếu số dự phòng với tổn thất</small></span><i aria-hidden="true">›</i></button>'+tpRefreshListHtml()+'<div data-tp-body></div></div></section>';
    document.body.appendChild(ov);
    ov.addEventListener('click',handle);
    ov.addEventListener('change',onChange);
    document.getElementById('bottomNav')?.addEventListener('click',e=>{if(!ov.hidden && e.target.closest('[data-shell-nav]'))close();},true);
    $('[data-tp-q]').addEventListener('input',e=>{q=e.target.value;shown=60;paint();});
    const clear=$('[data-tp-q-clear]');clear.addEventListener('pointerdown',e=>{if(document.activeElement===$('[data-tp-q]'))e.preventDefault();});clear.addEventListener('click',clearSearch);
  }
  function open(){/* Chỉ admin: nút đã ẩn với tài khoản khác, đây là lớp chặn thứ hai (dữ liệu còn bị RLS chặn ở máy chủ). */const F=root.TascoFeatures;if(F&&F.known&&F.known()&&!F.isAdmin()){try{root.toast&&root.toast('Hồ sơ TPAX chỉ dành cho quản trị viên.');}catch(_){}return;}client=getClient?getClient():null;if(!client)return;resume=null;if(!ov)build();ov.hidden=false;document.documentElement.classList.add('tp-lock');ov.scrollTop=0;paint();load(!!rows.length);subscribe();root.TascoTpaxHealth?.start(ov.querySelector('[data-tp-health]'),client);if(!openSo)posSave();}
  function close(){root.TascoTpaxReserve?.close();root.TascoTpaxHealth?.stop();closeDetail();try{localStorage.removeItem(POS_KEY);}catch(_){}Object.values(dgS).forEach(st=>{if(st.whYear){st.whYear=null;st.wh=new Map();st.whKey='';}});gcnCache?.clear();pdfPg.clear();gcnAuth?.unsubscribe();gcnAuth=null;gcnOwner='';clearBlobs();if(ov)ov.hidden=true;document.documentElement.classList.remove('tp-lock');unsubscribe();try{root.dispatchEvent(new root.Event('tasco:tpax-closed'));}catch(_){}}
  /* ---------- b108: Đẩy hồ sơ Giám định từ xa đã xong lên hồ sơ TPAX liên kết ----------
     Dùng lại đúng đường đẩy của tab Bổ sung: ảnh giấy tờ -> kho tạm tpax-cache -> lệnh doc_upload; thông tin -> lệnh accident_edit.
     Không gọi AI: hạng mục từ xa đã mang tên theo TPAX nên ghép theo tên; thông tin lấy từ phần giấy tờ đã đọc / nhập tay của hồ sơ từ xa.
     Chống trùng 2 lớp: kiểm tra TPAX ngay trước khi đẩy (mục đã có ảnh thì bỏ qua) + nhật ký lệnh đã chạy (changes.src = 'remote:<mã hồ sơ>'). */
  const RP=()=>root.TascoRemotePush;
  const rpRun=new Set();
  const rpThumb=u=>/^https:\/\/res\.cloudinary\.com\/[^?#]*\/image\/upload\/(?!s--)/.test(u||'')?u.replace(/\/image\/upload\/(?!s--)/,'/image/upload/c_fill,w_200,h_200,q_auto,f_auto/'):u;
  /* Giá trị hiện tại các ô tab Tai nạn trên TPAX (cùng cách đọc với màn Tai nạn) */
  function tnCur(rec,so){
    const d=rec&&rec.detail;if(!d)return null;
    const vu=(Array.isArray(d.ds_vu_tt)&&d.ds_vu_tt[0])||{},h=d.ho_so||{},srcs=[vu,h,rec.data||{}],out={};
    const ok=(s,k)=>s[k]!=null&&s[k]!==''&&typeof s[k]!=='object';
    const get=(keys,rx,kind)=>{for(const s of srcs)for(const k of keys)if(ok(s,k))return tnVal(s[k],kind);
      if(rx)for(const s of srcs)for(const k of Object.keys(s))if(rx.test(k)&&ok(s,k))return tnVal(s[k],kind);return '';};
    TN.forEach(([,fields])=>fields.forEach(([l,keys,rx,kind])=>{const e=EDIT[l];if(e&&e[0]!=='gio_xr'&&e[0]!=='ngay_xr')out[e[0]]=get(keys,rx,kind);}));
    if(edOver[so])Object.assign(out,edOver[so]);
    return out;
  }
  async function rpRelay(){
    const [d,r]=await Promise.all([client.from('tpax_devices').select('id,name,version,tpax_open,last_seen').order('last_seen',{ascending:false}).limit(20),client.from('tpax_relay').select('device_id').eq('k','relay').maybeSingle()]);
    if(d.error)throw d.error;
    const devices=d.data||[],selected=r.data?.device_id||'',state=RP().relayState(devices,selected);
    const dev=selected?devices.find(x=>x.id===selected):devices.find(x=>(x.name||x.id)===state.name);
    const ver=String(dev?.version||'').split('.').map(Number);
    if(state.ok&&(!(ver[0]>1||ver[0]===1&&(ver[1]>35||ver[1]===35&&ver[2]>=103))))return {...state,ok:false,why:'Cập nhật extension máy trung gian lên 1.35.103 để kiểm tra điều kiện TPAX.'};
    return state;
  }
  const rpPrereqOK=x=>x?.v===1&&x.status===true&&x.person===true&&x.garage===true&&/^\d+$/.test(x.round||'');
  async function rpPrereq(m,mode='check',person=null){
    const target=m.target;if(!target||m.so!==target.so_hs)throw Error('Chọn đúng hồ sơ TPAX trước.');
    const changes={remote_prereq:mode,src:'remote:'+m.src.id,target:{...target,confirmed:mode==='savePerson',override:Boolean(m.overrideConfirmed)}};
    if(person)changes.person=person;
    const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:m.so,changes}).select('id').single();
    if(r.error)throw r.error;
    const w=await phWait(r.data.id,100,1500);if(!w.ok)throw Error(w.msg);
    let x;try{x=JSON.parse(w.msg);}catch(_){throw Error('Máy trung gian chưa hỗ trợ kiểm tra điều kiện TPAX.');}
    if(x.v!==1||x.id!==target.so_id||m.target!==target||!['status','person','garage'].every(k=>typeof x[k]==='boolean'))throw Error('Không xác minh được điều kiện hồ sơ nhận.');
    return x;
  }
  async function rpCheckPrereq(m){
    m.prereq=null;m.prError='';
    try{m.prereq=await rpPrereq(m);}catch(e){m.prError=anMsg(e).slice(0,180);}
    return rpPrereqOK(m.prereq);
  }
  function rpPrereqCard(m){
    const x=m.prereq,ok=rpPrereqOK(x),draft=m.prDraft||{},conflict=Boolean(m.target?.conflict||m.otherDone?.length);
    const line=(flag,title,sub)=>'<div class="tp-rp-pr-row"><i class="'+(flag===true?'is-ok':flag===false?'is-no':'')+'">'+(flag===true?'✓':flag===false?'!':'·')+'</i><div><b>'+esc(title)+'</b><small>'+esc(sub)+'</small></div></div>';
    const checks=line(x?.status,'Chờ giám định chi tiết',!x?'Chưa xác minh trực tiếp từ TPAX':x.status?'Đúng trạng thái':'Cần chuyển đúng trạng thái trên TPAX')
      +line(x?.person,'Bên tham gia giám định',!x?'Chưa xác minh trực tiếp từ TPAX':x.person?'Đã có ở lần giám định chi tiết':x.round?'Chưa có ở lần giám định chi tiết':'Chưa xác định lần giám định chi tiết')
      +line(x?.garage,'Gara giám định',!x?'Chưa xác minh trực tiếp từ TPAX':x.garage?'Đã chọn trên TPAX':'Cần chọn gara giám định');
    let form='';
    if(x&&!ok){
      const fld=(key,label,type='text',max=120)=>'<label>'+label+'<input data-rp-pr="'+key+'" type="'+type+'" maxlength="'+max+'" value="'+esc(draft[key]||'')+'"></label>';
      if(!x.status||!x.round)form+='<p class="tp-rp-pr-tip">Trên TPAX, tạo/chọn lần giám định chi tiết và chuyển đúng trạng thái. Không tự đổi trạng thái hồ sơ.</p>';
      /* b276: chọn gara từ danh mục gara giám định lấy từ TPAX (b475: chỉ còn nguồn này), gợi ý sẵn gara của hồ sơ nguồn.
         Việc chọn trên form Phân công giám định của TPAX vẫn do người dùng làm. */
      if(!x.garage){const g=String(draft.garage||'').trim(),can=x.status&&x.round,choices=Array.isArray(m.garaChoices)?m.garaChoices:[];
        form+='<div class="tp-rp-pr-form"><b>Gara giám định</b><button type="button" class="tp-rp-gsel'+(g?' is-set':'')+'" data-rp-gara aria-haspopup="dialog"><span class="tp-rp-gsel-i" aria-hidden="true">'+RP_GARA_I+'</span><span class="tp-rp-gsel-t"><small>Gara giám định</small><b>'+esc(g||(m.garaBusy?'Đang tải danh mục gara…':'Chọn gara trong hệ thống'))+'</b>'+(g&&m.prGaraAuto?'<em>Gợi ý theo hồ sơ nguồn</em>':'')+'</span>'+I.chev+'</button>'
          +(choices.length?'<span class="tp-rp-n">Chọn đúng gara trong danh mục TPAX:</span><div class="tp-rp-pr-choices">'+choices.map((c,i)=>'<button type="button" class="dt-btn'+(draft.garageMa===c.ma?' is-main':'')+'" data-rp-gara-pick="'+i+'">'+esc(c.ten)+'</button>').join('')+'</div>':'')
          +(can?'<div class="tp-rp-pr-when">'+fld('gdNgay','Ngày giám định','date',10)+fld('gdGio','Giờ giám định','time',5)+'</div><p class="tp-rp-n">Ngày giờ chỉ được ghi khi TPAX đang để trống. Địa điểm giám định sẽ theo địa chỉ gara.</p>':'')
          +(can&&x.person&&conflict?'<label class="tp-rp-pr-confirm"><input type="checkbox" data-rp-pr-confirm'+(m.overrideConfirmed?' checked':'')+'> Xác nhận đúng hồ sơ nhận '+esc(m.so)+'</label>':'')
          +(can?'<button class="dt-btn is-main" type="button" data-rp-gara-save'+(g?'':' disabled')+'>Lưu gara lên TPAX</button>':'')+'</div>';}
      if(x.status&&x.round&&!x.person){
        const roles=Array.isArray(x.roles)?x.roles:[];
        form+='<div class="tp-rp-pr-form"><b>Thêm đại diện tham gia giám định chi tiết</b><span class="tp-rp-n">Lần giám định '+esc(x.round)+'</span><div class="tp-rp-pr-roles">'+roles.map(r=>'<button type="button" data-rp-pr-role="'+esc(r.k)+'" class="dt-btn'+(draft.role===r.k?' is-main':'')+'">'+esc(r.l)+'</button>').join('')+'</div>'
          +fld('name','Họ và tên *')+fld('phone','Điện thoại','tel',20)+fld('email','Email','email')+fld('address','Địa chỉ','text',300)+fld('note','Lời khai nhân chứng','text',500)
          +(conflict?'<label class="tp-rp-pr-confirm"><input type="checkbox" data-rp-pr-confirm'+(m.overrideConfirmed?' checked':'')+'> Xác nhận đúng hồ sơ nhận '+esc(m.so)+'</label>':'')
          +(roles.length?'<button class="dt-btn is-main" type="button" data-rp-pr-save>Lưu đại diện trên TPAX</button>':'<p class="tp-rp-n">Chưa lấy được danh mục đại diện. Mở TPAX để nhập hoặc kiểm tra lại.</p>')+'</div>';
      }
      form+='<p class="tp-rp-pr-tip">Sau khi lưu dữ liệu trên TPAX, chọn Kiểm tra lại. App chỉ mở nút đẩy khi cả ba điều kiện được xác minh.</p><div class="tp-rp-pr-actions"><button type="button" class="dt-btn" data-rp-pr-case>Sao chép số hồ sơ</button><a class="dt-btn" href="https://claim.tpax.vn/CarClaim/CarInvestigation" target="_blank" rel="noopener noreferrer">Mở phân công TPAX</a></div>';
    }
    return '<section class="tp-rp-pr"><div class="tp-rp-pr-head"><h5>Điều kiện đẩy hồ sơ</h5><span class="'+(ok?'is-ok':'is-no')+'">'+(ok?'3/3 Đủ điều kiện':x?[x.status,x.person,x.garage].filter(Boolean).length+'/3 Chưa đủ':'Chưa xác minh')+'</span></div>'+checks+(m.prError?'<p class="tp-rp-pr-tip" role="alert">'+esc(m.prError)+'</p>':'')+form+'</section>';
  }
  async function rpSaveGara(m){
    if(m.st!=='prereq'||!m.prereq?.status||!m.prereq.round||m.prereq.garage||!m.target)return;
    const d=m.prDraft||{},name=String(d.garage||'').trim();
    if(!name)return tpToast('Chọn gara giám định.');
    if((m.target.conflict||m.otherDone?.length)&&!m.overrideConfirmed)return tpToast('Xác nhận đúng hồ sơ nhận trước khi lưu.');
    const round=m.prereq.round;
    m.st='load';m.fx='person';m.step='check';m.msg='Đang đối chiếu hồ sơ trước khi lưu…';m.prError='';rpPaint(m);
    if(!await rpCheckTarget(m)){rpClearTarget(m);m.st='err';m.err='Hồ sơ nhận đã thay đổi. Chọn lại hồ sơ.';return rpPaint(m);}
    m.step='save';m.msg='Đang lưu gara lên TPAX…';rpPaint(m);
    try{
      const changes={tpax_garage:'save',garage:name,ma:d.garageMa||'',ngay_gd:String(d.gdNgay||'').replace(/-/g,''),gio_gd:d.gdGio||'',round,src:'remote:'+m.src.id,target:{...m.target,confirmed:true,override:Boolean(m.overrideConfirmed)}};
      const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:m.so,changes}).select('id').single();
      if(r.error)throw r.error;
      const w=await phWait(r.data.id,100,1500);if(!w.ok)throw Error(w.msg);
      let x;try{x=JSON.parse(w.msg);}catch(_){throw Error('Máy trung gian chưa hỗ trợ lưu gara.');}
      if(x.v===1&&Array.isArray(x.choices)){m.garaChoices=x.choices;m.st='prereq';m.prError='Chưa lưu. Tên gara chưa khớp danh mục TPAX, chọn một gara bên dưới rồi lưu lại.';return rpPaint(m);}
      if(x.v!==1||x.saved!==true)throw Error('TPAX chưa xác nhận đã lưu. Kiểm tra trên TPAX.');
      m.garaChoices=null;tpToast('Đã lưu gara trên TPAX.');await rpPrepare(m);
    }catch(e){m.st='prereq';m.prError=anMsg(e).slice(0,220);rpPaint(m);}
  }
  async function rpSavePerson(m){
    if(m.st!=='prereq'||!m.prereq?.status||!m.prereq.round||m.prereq.person||!m.target)return;
    const d=m.prDraft||{},r=m.prereq.roles||[];
    if(!r.some(x=>x.k===d.role)||!String(d.name||'').trim())return tpToast('Chọn đại diện và nhập họ tên.');
    if((m.target.conflict||m.otherDone?.length)&&!m.overrideConfirmed)return tpToast('Xác nhận đúng hồ sơ nhận trước khi lưu.');
    m.st='load';m.fx='person';m.step='check';m.msg='Đang đối chiếu hồ sơ trước khi lưu…';rpPaint(m);
    if(!await rpCheckTarget(m)){rpClearTarget(m);m.st='err';m.err='Hồ sơ nhận đã thay đổi. Chọn lại hồ sơ.';return rpPaint(m);}
    m.step='save';m.msg='Đang lưu bên tham gia trên TPAX…';rpPaint(m);
    try{const x=await rpPrereq(m,'savePerson',{round:m.prereq.round,role:d.role,name:d.name,phone:d.phone,email:d.email,address:d.address,note:d.note});if(x.person!==true)throw Error('TPAX chưa xác nhận đã lưu.');m.prDraft={garage:d.garage||''};tpToast('Đã lưu đại diện trên TPAX.');await rpPrepare(m);}
    catch(e){m.st='prereq';m.prError=anMsg(e).slice(0,160);rpPaint(m);}
  }
  /* Mục giấy tờ đã có trên TPAX; danh sách cũ hơn maxAge thì nhờ máy trung gian lấy lại trước */
  async function rpHave(so,maxAge,say){
    for(let i=0;i<100&&ph.so===so&&ph.busy==='list';i++)await new Promise(r=>setTimeout(r,1500));
    const at=await tpListAt(so);
    if(!at||Date.now()-at>maxAge){
      say&&say();
      const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:so,changes:{}}).select('id').single();
      if(r.error)throw r.error;
      const w=await phWait(r.data.id,100,1500);if(!w.ok)throw Error(w.msg);
    }
    const m=await client.rpc('tpax_photos_meta',{p_so:so});if(m.error)throw m.error;
    const list=Array.isArray(m.data)?m.data:[];
    return {docs:RP().haveFromTpax(list),tt:RP().ttHaveFromTpax(list)};
  }
  const rpPlainName=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  async function rpPushed(so,id,strict=false){
    const out={docs:new Set(),fields:new Set(),tt:new Set()};
    try{
      const r=await client.from('tpax_jobs').select('kind,changes').eq('so_hs',so).eq('status','done').in('kind',['doc_upload','accident_edit','tt_photo']).eq('changes->>src','remote:'+id);
      if(r.error)throw r.error;
      (r.data||[]).forEach(j=>{if(j.kind==='doc_upload'&&j.changes?.k)out.docs.add(j.changes.k);else if(j.kind==='tt_photo'&&(j.changes?.ten||j.changes?.ten_goc)){/* b115: ghi cả tên garage (ten_goc) — 'Cửa cốp sau' đẩy thành 'Cốp sau' vẫn nhận là đã đẩy */if(j.changes.ten)out.tt.add(rpPlainName(j.changes.ten));if(j.changes.ten_goc)out.tt.add(rpPlainName(j.changes.ten_goc));}else if(j.kind==='accident_edit')Object.keys(j.changes||{}).forEach(k=>{if(k!=='src'&&k!=='target')out.fields.add(k);});});
    }catch(e){if(strict)throw e;}
    return out;
  }
  /* b109: danh mục mã hạng mục TPAX theo tên, học từ bảng tổn thất các hồ sơ đã đồng bộ (đọc 1 lần mỗi phiên) */
  let rpBook=null,rpBookAt=0;
  async function rpCodes(){
    if(rpBook&&Date.now()-rpBookAt<5*60000)return rpBook;
    try{
      const r=await client.from('tpax_catalog').select('v').eq('k','hang_muc_ton_that').maybeSingle();
      if(!r.error&&Array.isArray(r.data?.v)){
        const book=RP().masterCodeBook(r.data.v);
        if(book.size){rpBook=book;rpBookAt=Date.now();return rpBook;}
      }
    }catch(_){}
    if(rpBook)return rpBook;
    const all=[];
    for(let s0=0;s0<3000;s0+=300){const r=await client.from('tpax_claims').select('ton_that').not('ton_that','is',null).range(s0,s0+299);if(r.error)throw r.error;(r.data||[]).forEach(x=>{if(Array.isArray(x.ton_that))all.push(...x.ton_that);});if((r.data||[]).length<300)break;}
    rpBook=RP().codeBook(all);rpBookAt=Date.now();return rpBook;
  }
  /* Đối tượng xe của hồ sơ (để tạo hạng mục mới): lấy từ bảng tổn thất, không có thì từ danh sách đối tượng nhóm XE */
  function rpObject(rec){
    const tt=Array.isArray(rec?.ton_that)?rec.ton_that.find(x=>x&&x.so_id_doi_tuong):null;
    const dt=(Array.isArray(rec?.detail?.ds_doi_tuong)?rec.detail.ds_doi_tuong:[]).filter(x=>x&&String(x.nhom||'').toUpperCase()==='XE');
    const lh=(Array.isArray(rec?.detail?.lh_nv)?rec.detail.lh_nv:[]).find(x=>x&&String(x.nhom||'').toUpperCase()==='VCX');
    /* b113: hồ sơ chưa có dòng tổn thất nào và detail.lh_nv rỗng (vd 48A30764) → trước đây gửi lh_nv "" và TPAX từ chối.
       Lấy tiếp từ thông tin hồ sơ (ho_so.lh_nv / ma_nv_ct) rồi cột lh_nv của bảng đồng bộ. */
    const hs=rec?.detail?.ho_so||{},lhOf=v=>{const x=String(v||'').trim();return /^[A-Z0-9_]+$/i.test(x)?x.toUpperCase():'';};
    return {so_id_doi_tuong:String(tt?.so_id_doi_tuong||(dt.length===1?dt[0].so_id_doi_tuong:'')||''),lh_nv:lhOf(tt?.lh_nv)||lhOf(lh?.ma)||lhOf(hs.lh_nv)||lhOf(hs.ma_nv_ct)||lhOf(rec?.lh_nv)};
  }
  /* Luôn liệt kê toàn bộ hồ sơ cùng biển số, không bỏ qua các vụ khác nếu đã có Mã VTT cũ. */
  const RP_CASE_COLS='so_hs,so_id,bien_xe,gara,trang_thai,ngay_mo,ngay_tai_nan,in_zone';
  async function rpFind(kase){
    const P=RP(),source=P.sourceIdentity(kase),p=source.plate,all=[];
    if(p.length<5)return {source,list:[]};
    const like=p.split('').join('%');
    for(let at=0;;at+=100){
      const r=await client.from('tpax_claims').select(RP_CASE_COLS).eq('in_zone',true).ilike('bien_xe','%'+like+'%').order('ngay_mo',{ascending:false}).order('so_hs',{ascending:true}).range(at,at+99);
      if(r.error)throw r.error;
      const batch=r.data||[];all.push(...batch.filter(row=>P.targetIdentity(kase,row)));if(batch.length<100)break;
    }
    return {source,list:all};
  }
  const rpCurrent=m=>typeof m.src.current==='function'?m.src.current():m.src.kase;
  async function rpCheckTarget(m){
    const P=RP(),source=rpCurrent(m);
    if(!source||source.trangThai!=='Đã điền'||!m.target||m.so!==m.target.so_hs)return false;
    const r=await client.from('tpax_claims').select(RP_CASE_COLS).eq('so_hs',m.so).maybeSingle();
    return !r.error&&P.sameTarget(m.target,P.targetIdentity(source,r.data));
  }
  function rpClearTarget(m){
    m.so='';m.target=null;m.overrideConfirmed=false;m.rec=null;m.row=null;m.plan=null;m.have=null;m.ttHave=null;m.sel={};m.push={};m.relay=null;m.otherDone=[];m.prereq=null;m.prError='';m.prDraft={};m.prGaraAuto=false;m.garaBusy=false;m.resume=null;m.retrying=false;m.trackOnly=false;
  }
  async function rpPrepare(m){
    const P=RP(),k=m.src.kase;
    m.st='load';m.fx='prep';m.step='find';m.msg='Đang tìm hồ sơ TPAX…';rpPaint(m);
    if(!m.so||!m.target){
      const f=await rpFind(rpCurrent(m)||k);if(m.dead)return;
      m.source=f.source;m.cands=f.list;
      if(f.list.length){m.st='pick';rpPaint(m);return;}
      m.st='err';m.err='Không tìm thấy hồ sơ TPAX đang đồng bộ có đúng biển số '+(k.bienSo||'')+'. Không đẩy theo mã VTT cũ.';rpPaint(m);return;
    }
    if(!await rpCheckTarget(m)){rpClearTarget(m);m.st='err';m.err='Thông tin hồ sơ nhận đã thay đổi. Hãy chọn lại hồ sơ TPAX.';rpPaint(m);return;}
    m.step='read';m.msg='Đang đọc hồ sơ TPAX và kiểm tra máy trung gian…';rpPaint(m);
    const [rec,relay,pushed,inflight]=await Promise.all([
      client.from('tpax_claims').select('so_hs,so_id,bien_xe,gara,lh_nv,ngay_tai_nan,in_zone,data,detail,ton_that').eq('so_hs',m.so).maybeSingle().then(r=>{if(r.error)throw r.error;return r.data;}),
      rpRelay().catch(e=>({ok:false,why:'Chưa kiểm tra được máy trung gian: '+anMsg(e).slice(0,100)})),
      rpPushed(m.so,m.src.id),
      rpInflight(m.so,m.src.id)]);
    if(m.dead)return;
    const other=await rpOtherTargets(m.so,m.src.id);
    if(m.dead)return;
    if(other.inflight.length){m.st='err';m.err='Hồ sơ nguồn còn lệnh đang chạy ở '+other.inflight.join(', ')+'. Chờ xử lý xong trước khi chọn đích khác.';return rpPaint(m);}
    m.otherDone=other.done;
    if(!rec||!P.sameTarget(m.target,P.targetIdentity(rpCurrent(m)||k,rec))){rpClearTarget(m);m.st='err';m.err='Không xác minh được hồ sơ nhận. Hãy chọn lại.';return rpPaint(m);}
    m.rec=rec;m.relay=relay;m.pushed=pushed;m.have=null;m.ttHave=null;m.haveErr='';
    // Theo dõi lệnh đã giao không cần phiên TPAX mới hoặc điều kiện ghi mới.
    if(inflight.length){
      const ttRows=(Array.isArray(rec.ton_that)?rec.ton_that:[]).map(x=>({...x,ten:String(x?.ten||'').replace(/<[^>]*>/g,' ').trim()}));
      m.plan=P.plan({kase:k,vals:m.src.vals,tpax:{plate:rec.bien_xe,cur:tnCur(rec,m.so)||{},items:ttRows,rows:ttRows,object:rpObject(rec)},have:null,pushed});
      m.trackOnly=true;m.resume={jobs:rpAttach(m,inflight),ok:[],bad:[]};m.st='done';m.bad=1;m.note='Còn lệnh đang chờ hoặc đang chạy. Chỉ xem tiến độ, không gửi lại.';rpPaint(m);
      if(!rpRun.has(m.src.id))void rpAgain(m);return;
    }
    if(!relay.ok){m.st='prereq';m.prereq=null;m.prError=relay.why||'Máy trung gian chưa sẵn sàng.';return rpPaint(m);}
    m.step='prereq';m.msg='Đang kiểm tra điều kiện phân công giám định trực tiếp từ TPAX…';rpPaint(m);
    if(!await rpCheckPrereq(m)){m.st='prereq';rpGaraKick(m);return rpPaint(m);}
    if(m.dead)return;
    if(relay.ok){
      m.step='have';m.msg='Đang kiểm tra giấy tờ đã có trên TPAX…';rpPaint(m);
      try{const h=await rpHave(m.so,15*60000,()=>{m.msg='Đang nhờ máy trung gian ('+relay.name+') xem TPAX đã có giấy tờ và ảnh nào…';rpPaint(m);});m.have=h.docs;m.ttHave=h.tt;}
      catch(e){m.haveErr=anMsg(e).slice(0,140);}
      if(m.dead)return;
    }
    const ttRows=(Array.isArray(rec.ton_that)?rec.ton_that:[]).map(x=>({...x,ten:String(x?.ten||'').replace(/<[^>]*>/g,' ').trim()}));
    let codes=null;
    if((Array.isArray(k.hangMucYeuCauAnh)?k.hangMucYeuCauAnh:Object.values(k.hangMucYeuCauAnh||{})).some(it=>it&&P.classify(it).type==='loss')){
      m.step='codes';m.msg='Đang tra mã hạng mục TPAX…';rpPaint(m);
      try{codes=await rpCodes();}catch(_){codes=null;}
      if(m.dead)return;
    }
    m.codes=codes;
    m.plan=P.plan({kase:k,vals:m.src.vals,tpax:{plate:rec.bien_xe,cur:tnCur(rec,m.so)||{},items:ttRows,rows:ttRows,codes,object:rpObject(rec),ttHave:m.ttHave},have:m.have,pushed});
    m.st='ready';m.msg='';
    rpPaint(m);
  }
  /* b276: chờ chuẩn bị đẩy dùng chung thẻ xanh đậm của "Đang đồng bộ hồ sơ" và Lưu & duyệt (tp-load-card, tp-load-orbit, tp-dg-runsteps):
     từng bước chờ / đang chạy / xong, đồng hồ chờ. Vòng xoay giữ nhịp qua các lần vẽ lại (animation-delay âm theo thời gian đã chạy),
     thẻ chỉ chạy hiệu ứng hiện lên một lần. Chỉ hiển thị, không đổi luồng hay lệnh. */
  const RP_FX={prep:[['find','Tìm hồ sơ TPAX'],['read','Đọc hồ sơ, kiểm tra máy trung gian'],['prereq','Kiểm tra điều kiện phân công giám định'],['have','Xem giấy tờ, ảnh đã có trên TPAX'],['codes','Tra mã hạng mục TPAX']],
    person:[['check','Đối chiếu hồ sơ nhận'],['save','Lưu bên tham gia trên TPAX']]};
  const RP_FX_T={prep:'Đang chuẩn bị đẩy lên TPAX',person:'Đang lưu lên TPAX'};
  const rpClock=ms=>{const e=Math.max(0,Math.round(ms/1000));return Math.floor(e/60)+':'+String(e%60).padStart(2,'0');};
  const rpSpinDelay=(m,period)=>' style="animation-delay:-'+((Date.now()-(m.fxT0||Date.now()))%period)+'ms"';
  function rpFxHtml(m){
    const P=RP(),k=m.src.kase,items=Array.isArray(k.hangMucYeuCauAnh)?k.hangMucYeuCauAnh:Object.values(k.hangMucYeuCauAnh||{});
    const needCodes=m.step==='codes'||items.some(it=>it&&P.classify(it).type==='loss');
    const steps=(RP_FX[m.fx]||RP_FX.prep).filter(x=>x[0]!=='codes'||needCodes),cur=steps.findIndex(x=>x[0]===m.step);
    const li=(x,i)=>{const c=cur<0?'wait':i<cur?'ok':i===cur?'run':'wait';return '<li class="is-'+c+'"><i aria-hidden="true"'+(c==='run'?rpSpinDelay(m,800):'')+'></i><span>'+esc(x[1])+'</span></li>';};
    return '<div class="tp-rp-fx"><div class="tp-load-card tp-dg-runcard tp-rp-fxcard is-busy'+(m.fxShown?' is-still':'')+'" role="status" aria-live="polite">'
      +'<span class="tp-load-orbit" aria-hidden="true"><i'+rpSpinDelay(m,1050)+'></i>'+I.up+'</span><b>'+esc(RP_FX_T[m.fx]||RP_FX_T.prep)+'</b><small>'+esc(m.msg||'')+'</small>'
      +'<ol class="tp-dg-runsteps">'+steps.map(li).join('')+'</ol><span class="tp-dg-runtime" data-rp-fx-time>'+rpClock(Date.now()-(m.fxT0||Date.now()))+'</span></div></div>';
  }
  /* đồng hồ chờ: bắt đầu khi vào bước chờ (load) hoặc gửi ảnh (run), về 0 khi đổi loại chờ, dừng khi hết chờ */
  function rpFxClock(m){
    const kind=m.st==='load'?'load:'+(m.fx||'prep'):m.st==='run'?'run':'';
    if(kind!==m.fxKind){m.fxKind=kind;m.fxT0=kind?Date.now():0;m.fxShown=false;}
    if(!kind){clearInterval(m.fxTimer);m.fxTimer=0;return;}
    if(!m.fxTimer)m.fxTimer=setInterval(()=>{
      if(m.dead||!m.bg.isConnected||!m.fxKind){clearInterval(m.fxTimer);m.fxTimer=0;return;}
      const el=m.bg.querySelector('[data-rp-fx-time]');if(el)el.textContent=rpClock(Date.now()-m.fxT0);
    },1000);
  }
  function rpHtml(m){
    const TW=svg('<path d="M12 3 2.5 20h19L12 3z"/><path d="M12 10v4m0 3h.01"/>');
    const P=RP(),k=m.src.kase,head='<div class="dr-sheet-h"><h4>Đẩy lên TPAX</h4><button type="button" data-x aria-label="Đóng"'+(m.st==='run'?' disabled':'')+'>'+I.x+'</button></div>';
    const row=(type,icon,label,id,gara,match=false)=>'<div class="tp-rp-route-row is-'+type+'">'
      +'<span class="tp-rp-route-icon" aria-hidden="true">'+icon+'</span><div class="tp-rp-route-body">'
      +'<div class="tp-rp-route-meta"><small>'+label+'</small>'+(match?'<span class="tp-rp-route-match">Đã chọn hồ sơ</span>':'')+'</div>'
      +'<b>'+esc(id)+'</b>'+(gara?'<span class="tp-rp-route-gara">'+esc(gara)+'</span>':'')+'</div></div>';
    const sourceIcon=svg('<rect x="5" y="4" width="14" height="16" rx="3"/><path d="M9 9h6m-6 4h6m-6 4h3"/>');
    const targetIcon=svg('<path d="M4 12h11m-4-4 4 4-4 4"/><path d="M14 4h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-3"/>');
    const source=P.sourceIdentity(k),target=m.target;
    const hero='<section class="tp-rp-route" aria-label="Hồ sơ nguồn và hồ sơ nhận">'
      +row('source',sourceIcon,'Hồ sơ nguồn · Giám định từ xa',k.bienSo||'—',[k.tenGara,source.date?'Ngày tổn thất '+source.date:'Chưa có ngày tổn thất',source.linked?'Mã đang lưu: '+source.linked:'Chưa gắn mã TPAX'].filter(Boolean).join(' · '))
      +row('target',targetIcon,'Hồ sơ nhận · TPAX',m.so||(m.st==='load'?'Đang tìm hồ sơ…':'Chưa chọn hồ sơ'),[m.rec?.gara||m.row?.gara,target?.date?'Ngày tổn thất '+target.date:''].filter(Boolean).join(' · '),Boolean(target))
      +'</section>';
    if(m.st==='load')return head+'<div class="tp-vb tp-rp">'+hero+rpFxHtml(m)+'</div>';
    if(m.st==='err')return head+'<div class="tp-vb tp-rp">'+hero+'<p class="tp-an-w">⚠ '+esc(m.err)+'</p></div><div class="tp-rp-ft"><button type="button" class="dt-btn" data-x>Đóng</button><button type="button" class="dt-btn is-main" data-rp-retry>Thử lại</button></div>';
    if(m.st==='prereq')return head+'<div class="tp-vb tp-rp">'+hero+rpPrereqCard(m)+'<button type="button" class="dt-btn" data-rp-change>Đổi hồ sơ nhận</button></div><div class="tp-rp-ft"><button type="button" class="dt-btn" data-x>Để sau</button><button type="button" class="dt-btn is-main" data-rp-pr-check>Kiểm tra lại</button></div>';
    if(m.st==='pick')return head+'<div class="tp-vb tp-rp">'+hero+'<p class="tp-rp-p">Chọn đúng vụ tổn thất cần nhận dữ liệu. Có '+m.cands.length+' hồ sơ cùng biển số. Mã đã lưu trong hồ sơ nguồn không được tự chọn.</p><div class="tp-rp-cands">'+m.cands.map(c=>{
      const t=P.targetIdentity(k,c),linked=source.linked===c.so_hs,match=source.date&&t?.date===source.date;
      return '<button type="button" data-rp-so="'+esc(c.so_hs)+'"><b>'+esc(c.so_hs)+'</b><small>'+esc('Ngày tổn thất: '+(t?.date||'Chưa có')+' · '+(c.gara||'Chưa có gara'))+'</small><small>'+esc([clean(c.trang_thai),linked?'Mã đang lưu':null,match?'Trùng ngày tổn thất':null].filter(Boolean).join(' · '))+'</small>'+I.chev+'</button>';
    }).join('')+'</div></div><div class="tp-rp-ft"><button type="button" class="dt-btn" data-x>Để sau</button></div>';
    const conflict=Boolean(target?.conflict||m.otherDone?.length);
    const safety=m.st==='ready'?'<div class="tp-rp-target-confirm"><button type="button" class="dt-btn" data-rp-change>Đổi hồ sơ nhận</button>'+(conflict?'<p class="tp-rp-alert">'+TW+'<span>'+esc(m.otherDone?.length?'Đã từng đẩy hồ sơ nguồn sang '+m.otherDone.join(', ')+'. Không tự chuyển/xóa dữ liệu đã đẩy. ':'')+esc(target?.conflict?'Mã hoặc ngày tổn thất khác / thiếu so với hồ sơ nguồn. Kiểm tra đúng vụ trước khi đẩy.':'')+'</span></p><label><input type="checkbox" data-rp-confirm'+(m.overrideConfirmed?' checked':'')+'><span>Tôi đã đối chiếu, xác nhận đẩy vào '+esc(m.so)+'.</span></label>':'')+'</div>':'';
    const p=m.plan,sel=m.sel,run=m.st==='run'||m.st==='bg'||m.st==='done',ps=m.push;
    const ready=m.relay?.ok;
    /* b115: tên máy đã có chữ "Máy" (vd "Máy Windows f0af") thì không ghép thêm "Máy trung gian" phía trước */
    const rName=String(m.relay?.name||''),rLbl=/^m[áa]y\b/i.test(rName)?rName:'Máy trung gian '+rName;
    const relayH=ready?'<div class="tp-rp-relay is-ok"><i aria-hidden="true"></i><span><b>'+esc(rLbl)+'</b> đang mở TPAX · kiểm tra phiên trước khi đẩy</span></div>'
      :'<div class="tp-rp-relay is-off"><i aria-hidden="true"></i><span>'+esc(m.relay?.why||'Máy trung gian chưa sẵn sàng.')+' Chưa đẩy được lên TPAX.</span><button type="button" data-rp-retry>Kiểm tra lại</button></div>';
    const ST={new:'',have:'Đã có trên TPAX',pushed:'Đã đẩy từ hồ sơ này',empty:'Garage chưa chụp',unknown:'Chưa kiểm tra được TPAX',nosupport:'Extension chưa nhận mục này, GĐV tải tay',noobj:'Chưa xác định được đối tượng xe hoặc nghiệp vụ trên hồ sơ TPAX'};
    const IC={wait:'Chờ đến lượt',run:'Đang tải lên TPAX…',ok:'Đã tải lên TPAX',err:'Lỗi',have:'Đã có trên TPAX, bỏ qua'};
    const DONE=new Set(['have','pushed']);
    const thumbs=ph=>'<div class="tp-rp-th">'+ph.slice(0,3).map(v=>'<img alt="" loading="lazy" decoding="async" src="'+esc(rpThumb(v))+'">').join('')+(ph.length>3?'<em>+'+(ph.length-3)+'</em>':'')+(ph.length?'':'<span>Chưa có ảnh</span>')+'</div>';
    const stBadge=u=>'<span class="tp-an-st is-'+u.st+'">'+esc(u.st==='err'||u.st==='wait'||u.st==='run'?(u.txt||IC[u.st]):IC[u.st])+'</span>';
    const moreTag=x=>x.more?'<span class="tp-rp-cap">Đẩy 6/'+(x.photos.length+x.more)+' ảnh đầu</span>':'';
    const sw=(key,on,n,dis)=>'<label class="tp-an-sw"><input type="checkbox" data-rp-pick="'+key+'"'+(on?' checked':'')+(dis?' disabled':'')+'><i></i><span>'+(on?'Đẩy ':'Không đẩy ')+n+' ảnh</span></label>';
    const li=(cls,ph,title,meta,acts)=>'<li class="tp-rp-d '+cls+'">'+thumbs(ph)+'<div class="tp-rp-m"><b>'+title+'</b>'+(meta?'<small>'+esc(meta)+'</small>':'')+(acts?'<div class="tp-rp-acts">'+acts+'</div>':'')+'</div></li>';
    /* nhóm "Đã có trên TPAX": mờ, thu gọn, mở ra xem được; không tính vào số cần đẩy */
    const doneGrp=(rows,label)=>rows.length?'<details class="tp-rp-done"><summary><i aria-hidden="true">'+I.check+'</i><span>'+label+'</span><em>'+rows.length+'</em>'+I.down+'</summary><ul class="tp-rp-ds">'+rows.join('')+'</ul></details>':'';
    const sumLine=(t,names,extra)=>names.length?'<p class="tp-rp-sum"><b>'+t+'</b><span>'+esc(names.join(', '))+(extra?' · '+extra:'')+'</span></p>':'';
    const sec=(t,chips,body)=>'<section class="tp-rp-s"><h5><span>'+t+'</span>'+(chips||'')+'</h5>'+body+'</section>';
    const chip=(n,l,c)=>n?'<em class="tp-rp-chip'+(c?' is-'+c:'')+'">'+n+' '+l+'</em>':'';
    const allOk='<p class="tp-rp-none">'+I.check+'Không còn mục nào cần đẩy</p>';
    let html='';
    /* --- Giấy tờ --- */
    {
      const act=[],done=[],empty=[],nos=[];
      p.docs.forEach(d=>{
        const u=ps['d:'+d.k];
        if(!u&&DONE.has(d.state))return done.push(li('is-done',d.photos,esc(d.l),'','<span class="tp-an-st is-have">'+esc(ST[d.state])+'</span>'));
        if(!u&&d.state==='empty')return empty.push(d.l);
        if(!u&&d.state==='nosupport')return nos.push(d.l);
        const can=d.state==='new',on=can&&sel['d:'+d.k]!==false;
        const acts=u?stBadge(u):can?(m.st==='done'?'<span class="tp-an-st is-have">Không chọn đẩy lần này</span>':sw('d:'+d.k,on,Math.min(d.photos.length,6),run||!ready))+moreTag(d):'<span class="tp-an-st is-have">'+esc(ST[d.state]||'')+'</span>';
        act.push(li('is-'+(u?u.st:d.state),d.photos,esc(d.l),d.names.join(' · '),acts));
      });
      const nNew=p.docs.filter(d=>d.state==='new'&&!ps['d:'+d.k]).length;
      const warnDocs=m.have?'':(ready?'<p class="tp-rp-alert">'+TW+'<span>Chưa kiểm tra được giấy tờ trên TPAX'+(m.haveErr?' ('+esc(m.haveErr)+')':'')+', nên chưa đẩy giấy tờ để tránh trùng.</span></p>':'');
      const body=p.docs.length?warnDocs+(act.length?'<ul class="tp-rp-ds">'+act.join('')+'</ul>':allOk)+sumLine('Garage chưa chụp',empty)+sumLine('GĐV tải tay',nos,'extension chưa nhận mục này')+doneGrp(done,'Đã có trên TPAX'):'<p class="tp-rp-n">Hồ sơ từ xa không có giấy tờ nào có mục tương ứng trên TPAX.</p>';
      html+=sec('Giấy tờ',chip(nNew,'cần đẩy'),body);
    }
    /* --- Thông tin tab Tai nạn --- */
    const fNew=p.fields.filter(f=>f.state==='new'),fu=ps.fields;
    if(p.fields.length){
      const fH=fNew.map(f=>'<li><label><input type="checkbox" class="tp-ck" data-rp-pick="f:'+f.key+'"'+(sel['f:'+f.key]!==false?' checked':'')+(run||!ready||fu?' disabled':'')+'><span class="tp-an-k">'+esc(f.l)+'</span><b class="tp-an-v">'+esc(f.value)+'</b></label></li>').join('');
      const kv=(f,em)=>'<li class="'+(f.state==='same'||f.state==='pushed'?'is-same':'is-diff')+'"><div class="tp-an-kr"><span class="tp-an-k">'+esc(f.l)+'</span><b class="tp-an-v">'+esc(f.value)+'</b></div>'+(em?'<em>'+em+'</em>':'')+'</li>';
      const diff=p.fields.filter(f=>f.state==='diff'||f.state==='bad').map(f=>kv(f,f.state==='bad'?esc(f.why||'Giá trị không hợp lệ')+', không đẩy':'TPAX đang ghi '+esc(f.tpax)+'. Không ghi đè, nếu cần hãy sửa ở tab Tai nạn'));
      const same=p.fields.filter(f=>f.state==='same'||f.state==='pushed').map(f=>kv(f,f.state==='pushed'?'Đã đẩy, chờ TPAX đồng bộ':''));
      const body=(fH?'<p class="tp-rp-n">Chỉ điền ô đang trống trên TPAX, không ghi đè ô đã có.</p><ul class="tp-an-fs tp-rp-fs">'+fH+'</ul>':'')+(fu?'<p class="tp-an-st is-'+fu.st+'">'+esc(fu.txt)+'</p>':'')
        +(diff.length?'<ul class="tp-an-fs tp-an-kn">'+diff.join('')+'</ul>':'')+(!fH&&!diff.length&&!fu?allOk:'')
        +(same.length?'<details class="tp-rp-done"><summary><i aria-hidden="true">'+I.check+'</i><span>Đã khớp với TPAX</span><em>'+same.length+'</em>'+I.down+'</summary><ul class="tp-an-fs tp-an-kn">'+same.join('')+'</ul></details>':'');
      html+=sec('Thông tin tab Tai nạn',chip(fu?0:fNew.length,'ô trống')+chip(diff.length,'khác TPAX','warn'),body);
    }
    /* --- Ảnh tổn thất --- */
    if(p.losses.length){
      /* b112: dùng kết quả picked() để thấy hạng mục người dùng vừa chọn tay */
      const view=P.picked(p,Object.fromEntries(Object.keys(sel).filter(x=>x.startsWith('lc:')).map(x=>[x,sel[x]]))).losses.reduce((o,x)=>{o[x.ix]=x;return o;},{});
      const L=p.losses.map((x,i)=>view[i]||{...x,ix:i});
      const act=[],done=[],empty=[];
      let nc=0,np=0;
      L.forEach((x,i)=>{
        const u=ps['l:'+i];
        if(!u&&DONE.has(x.state))return done.push(li('is-done',x.photos,esc(x.name),x.match?'Trên TPAX: '+x.match:'','<span class="tp-an-st is-have">'+esc(ST[x.state])+'</span>'));
        if(!u&&x.state==='empty')return empty.push(x.name);
        if(!u&&x.state==='create')nc++;if(!u&&x.state==='pick')np++;
        const can=x.state==='new'||x.state==='create',on=can&&sel['l:'+i]!==false;
        const tag=x.state==='create'?'<span class="tp-rp-new">Tạo mới</span>':'';
        const tp=x.state==='create'&&x.tpName&&rpPlainName(x.tpName)!==rpPlainName(x.name)?'Tạo trên TPAX: “'+x.tpName+'”'+(x.guess?' (gợi ý)':''):x.state==='create'?'Tạo hạng mục mới cùng tên':x.match?'Có trên TPAX':'';
        const meta=[tp,x.md?x.md.l:'',x.pa?x.pa.l:''].filter(Boolean).join(' · ');
        let acts;
        if(u)acts=stBadge(u);
        else if(can)acts=(m.st==='done'?'<span class="tp-an-st is-have">Không chọn đẩy lần này</span>':sw('l:'+i,on,x.photos.length,run||!ready))+moreTag(x)+(!run&&x.state==='create'&&!x.exists?'<button type="button" class="tp-rp-pk" data-rp-pk="'+i+'">Đổi tên</button>':'');
        else if(x.state==='pick')acts=run?'<span class="tp-an-st is-have">Chưa chọn tên TPAX</span>'
          :(x.hint?'<p class="tp-rp-hint">Tên này chưa có trên TPAX. Gần nhất: <b>'+esc(x.hint.ten)+'</b></p><button type="button" class="tp-rp-pk is-use" data-rp-use="'+i+'">'+I.check+'Dùng tên này</button><button type="button" class="tp-rp-pk" data-rp-pk="'+i+'">Chọn khác</button>'
            :'<p class="tp-rp-hint">Tên này chưa có trong danh mục TPAX.</p><button type="button" class="tp-rp-pk is-need" data-rp-pk="'+i+'">'+I.search+'Chọn tên TPAX</button>');
        else acts='<span class="tp-an-st is-have">'+esc(ST[x.state]||'')+'</span>';
        act.push(li('is-'+(u?u.st:x.state),x.photos,esc(x.name)+tag,meta,acts));
      });
      const body=(nc||np?'<p class="tp-rp-n">Tối đa 6 ảnh mỗi hạng mục. Hạng mục tạo mới: GĐV xem lại mức độ, phương án và giá trên TPAX.</p>':'')
        +(act.length?'<ul class="tp-rp-ds">'+act.join('')+'</ul>':allOk)+sumLine('Garage chưa chụp',empty)+doneGrp(done,'Đã có trên TPAX');
      html+=sec('Ảnh tổn thất',chip(nc,'tạo mới','new')+chip(np,'cần chọn tên','need'),body);
    }
    /* b274: ảnh tổng thể vào mục "Ảnh toàn cảnh xe", ảnh hiện trường vào mục "Ảnh hiện trường" (không còn gộp chung tên loại ảnh "Toàn cảnh, hiện trường") */
    const other=[...p.overall,...(p.scene||[]),...p.idcard].filter(x=>x.photos.length).map(x=>x.name+' ('+x.photos.length+' ảnh)');
    if(other.length)html+=sec('GĐV tải tay','','<p class="tp-rp-sum"><span>'+esc(other.join(' · '))+'</span></p><p class="tp-rp-n">TPAX không có mục cho CCCD và giấy tờ khác. Ảnh tổng thể tải vào mục “Ảnh toàn cảnh xe”, ảnh hiện trường vào mục “Ảnh hiện trường”.</p>');
    const warn=p.warn.map(w=>'<p class="tp-rp-alert">'+TW+'<span>'+esc(w)+'</span></p>').join('');
    const pk=P.picked(p,sel),n=(m.have?pk.docs.length:0)+(fu?0:pk.fields.length)+pk.losses.filter(x=>!ps['l:'+x.ix]).length;
    const note=m.st==='done'?'<p class="tp-rp-res is-'+(m.bad?(m.okN?'part':'err'):'ok')+'">'+esc(m.note||'')+'</p>':'';
    /* b113: sau một lần đẩy còn mục lỗi/chưa chọn → "Đẩy tiếp" quay lại màn duyệt, mục đã lên TPAX giữ nguyên dấu ✓ */
    const left=m.st==='done'&&!m.resume?rpLeft(m):0;
    /* b128: đang gửi ảnh cho máy trung gian (cần mở app) / đã giao hết (thoát app được, máy trung gian đẩy tiếp) */
    /* b276: thẻ gửi ảnh cùng kiểu thẻ chờ xanh đậm: vòng xoay giữ nhịp, thanh tiến độ theo số mục đã giao, đồng hồ chờ */
    const live=m.st==='run'?'<div class="tp-rp-live is-send tp-rp-livecard" role="status"><span class="tp-load-orbit" aria-hidden="true"><i'+rpSpinDelay(m,1050)+'></i>'+I.up+'</span><span class="tp-rp-live-t"><b>Đang gửi ảnh cho máy trung gian '+Math.min((m.sendN||0)+1,m.sendT||1)+'/'+(m.sendT||1)+'</b><small>Giữ app mở thêm ít giây. Gửi xong là thoát app được.</small><span class="tp-rp-live-bar" aria-hidden="true"><i style="width:'+Math.round(Math.min(1,(m.sendN||0)/(m.sendT||1))*100)+'%"></i></span></span><span class="tp-dg-runtime" data-rp-fx-time>'+rpClock(Date.now()-(m.fxT0||Date.now()))+'</span></div>'
      :m.st==='bg'?'<p class="tp-rp-live is-bg" role="status"><i aria-hidden="true">'+I.check+'</i><span><b>Có thể thoát app, máy trung gian sẽ đẩy tiếp</b>Máy trung gian đã đẩy '+(m.bgDone||0)+'/'+(m.bgN||0)+' mục. Mở lại màn này để xem tiến độ'+(m.noticeJob?', đẩy xong sẽ có thông báo':'')+'.</span></p>':'';
    const btn=m.st==='done'?(m.resume?'<button type="button" class="dt-btn" data-rp-again>Xem tiến độ</button>':m.trackOnly?'<button type="button" class="dt-btn" data-rp-again>Kiểm tra mục còn lại</button>':left?'<button type="button" class="dt-btn" data-rp-again>Đẩy tiếp '+left+' mục còn lại</button>':'')+'<button type="button" class="dt-btn is-main" data-x>Xong</button>'
      :m.st==='bg'?'<button type="button" class="dt-btn is-main" disabled>Máy trung gian đang đẩy…</button>'
      :'<button type="button" class="dt-btn is-main" data-rp-go'+(m.st==='run'||!n||!ready||!m.target||!rpPrereqOK(m.prereq)||(conflict&&!m.overrideConfirmed)?' disabled':'')+'>'+(m.st==='run'?'Đang gửi ảnh…':'Duyệt &amp; đẩy lên TPAX ('+n+')')+'</button>';
    return head+'<div class="tp-vb tp-rp">'+hero+safety+(m.st==='ready'?rpPrereqCard(m):'')+(m.st==='bg'||m.st==='run'?'':relayH)+live+warn+html+note+'</div><div class="tp-rp-ft">'+(m.st==='done'?'':'<button type="button" class="dt-btn" data-x'+(m.st==='run'?' disabled':'')+'>'+(m.st==='bg'?'Đóng':'Để sau')+'</button>')+btn+'</div>';
  }
  function rpLeft(m){
    const p=m.plan,ps=m.push,fin=v=>v&&(v.st==='ok'||v.st==='have');if(!p)return 0;
    return (m.have?p.docs.filter(d=>d.state==='new'&&!fin(ps['d:'+d.k])).length:0)
      +(p.losses||[]).filter((x,i)=>['new','create','pick'].includes(x.state)&&!fin(ps['l:'+i])).length
      +(p.fields.some(f=>f.state==='new')&&!fin(ps.fields)?1:0);
  }
  async function rpAgain(m){
    if(m.st!=='done')return;
    const id=m.src.id;
    if(rpRun.has(id))return tpToast('Đang theo dõi lệnh đã giao. Không gửi trùng.');
    if(m.resume){
      const {jobs,ok,bad}=m.resume;rpRun.add(id);
      try{await rpBg(m,jobs,ok,bad,false);}finally{rpRun.delete(id);}return;
    }
    // Lần trước đã kết thúc: đọc lại TPAX và nhật ký trước khi cho chọn đẩy tiếp.
    m.push={};m.trackOnly=false;m.retrying=true;m.overrideConfirmed=false;m.note='';m.bad=0;m.okN=0;
    try{await rpPrepare(m);}catch(e){m.st='err';m.err=anMsg(e);rpPaint(m);}
    m.bg.querySelector('.tp-vb')?.scrollTo?.({top:0,behavior:'smooth'});
  }
  function rpPaint(m){if(m.dead||!m.bg.isConnected)return;rpFxClock(m);const sc=m.bg.querySelector('.tp-vb')?.scrollTop||0;m.bg.querySelector('.dr-sheet').innerHTML=rpHtml(m);if(m.st==='load')m.fxShown=true;const v=m.bg.querySelector('.tp-vb');if(v)v.scrollTop=sc;}
  /* b128: ĐẨY NGẦM. Bước 1 (cần mở app, vài giây mỗi mục): tải ảnh lên kho tạm rồi giao lệnh vào tpax_jobs, giao xong mục này là
     sang mục sau ngay, KHÔNG chờ máy trung gian. Extension trên máy trung gian nhận lệnh theo thứ tự giao và làm lần lượt.
     Bước 2: app chỉ đọc trạng thái các lệnh; thoát app thì máy trung gian vẫn đẩy tiếp, mở lại màn đẩy là thấy tiến độ. */
  const RP_MAX_WAIT=40*60000;
  /* b129: lỗi "chưa nạp hàm lưu hạng mục / chưa tìm được tab Hồ sơ giám định" là do tab TPAX trên máy trung gian chưa ở màn Hồ sơ giám định
     (TPAX chỉ nạp hàm lưu hạng mục ở màn đó). Không có ảnh nào bị tải. Báo rõ cách xử lý ngay, kèm đúng số hồ sơ. */
  const RP_TAB_ERR=/chưa nạp hàm lưu hạng mục|chưa tìm được tab hồ sơ giám định/i;
  const rpJobMsg=(m,so)=>{m=String(m||'Lỗi');
    if(/Loại yêu cầu chưa được hỗ trợ/.test(m))return 'Extension trên máy trung gian là bản cũ, chưa hỗ trợ lệnh này. Hãy tải lại extension (bản 1.35.85 trở lên) ở brave://extensions rồi F5 tab TPAX.';
    if(RP_TAB_ERR.test(m))return 'Máy trung gian chưa mở màn Hồ sơ giám định trên TPAX nên chưa tạo được hạng mục, chưa tải ảnh nào. Trên máy trung gian, mở hồ sơ '+(so||'này')+' trên claim.tpax.vn, vào tab Hồ sơ giám định, nhấn F5, rồi bấm "Đẩy tiếp" trên app.';
    return m;};
  /* gom các mục lỗi cùng lý do thành một dòng: "Lý do (3 mục: A, B, C)" thay vì lặp lại lý do cho từng mục */
  const rpBadNote=bad=>{const g=new Map();bad.forEach(b=>{const i=b.indexOf(': '),l=i>0?b.slice(0,i):'',w=i>0?b.slice(i+2):b;if(!g.has(w))g.set(w,[]);if(l)g.get(w).push(l);});
    return [...g].map(([w,ls])=>ls.length>1?w+' ('+ls.length+' mục: '+ls.join(', ')+')':(ls[0]?ls[0]+': ':'')+w).join(' · ');};
  /* jobs: Map(id -> {key, label}). Trả {ok:[nhãn], bad:[nhãn: lỗi]} khi mọi lệnh xong, hoặc null nếu quá hạn chờ. Vẫn chạy khi đã đóng màn đẩy. */
  async function rpWatch(m,jobs){
    const ok=[],bad=[],left=new Map(jobs),t0=Date.now();m.bgDone=0;
    while(left.size){
      if(Date.now()-t0>RP_MAX_WAIT)return null;
      await new Promise(r=>setTimeout(r,2000));
      let rows=[];
      try{const r=await client.from('tpax_jobs').select('id,status,result').in('id',[...left.keys()]);if(r.error)throw r.error;rows=r.data||[];}catch(_){continue;}
      let ch=false;
      for(const j of rows){
        const it=left.get(j.id);if(!it)continue;const cur=m.push[it.key];
        if(j.status==='done'){left.delete(j.id);ok.push(it.label);m.push[it.key]=it.key==='fields'?{st:'ok',txt:'✓ '+(j.result||'Đã điền vào tab Tai nạn.')}:{st:'ok'};ch=true;}
        else if(['error','conflict'].includes(j.status)){left.delete(j.id);const t=rpJobMsg(j.result,m.so);bad.push(it.label+': '+t);
          if(it.key==='fields')delete edOver[m.so];m.push[it.key]={st:'err',txt:t.slice(0,400)};ch=true;}
        else if(j.status==='running'&&cur?.st!=='run'){m.push[it.key]={st:'run',txt:it.key==='fields'?'Máy trung gian đang điền vào tab Tai nạn…':'Đang tải lên TPAX…'};ch=true;}
      }
      if(ch){m.bgDone=jobs.size-left.size;rpPaint(m);}
    }
    return {ok,bad};
  }
  function rpFinish(m,ok,bad){
    const hv=Object.values(m.push).filter(x=>x&&x.st==='have').length;
    m.st='done';m.bad=bad.length;m.okN=ok.length;
    m.note=(ok.length?'Đã đẩy lên TPAX: '+ok.join(', ')+'.':'Chưa đẩy được mục nào.')+(hv?' '+hv+' mục đã có sẵn trên TPAX nên không đẩy lại.':'')+(bad.length?' Lỗi: '+rpBadNote(bad):'');
    rpPaint(m);
    const who=m.src?.kase?.bienSo?' ('+m.src.kase.bienSo+')':'';
    tpToast(ok.length?'Đã đẩy '+ok.length+' mục lên TPAX'+who+(bad.length?', '+bad.length+' mục lỗi':'')+'.':'Chưa đẩy được lên TPAX'+who+'.');
    if(ok.length){try{m.src.onDone?.();}catch(_){}}
    if(openSo===m.so){ph.busy=false;phStart();setTimeout(()=>{if(openSo===m.so)loadExtra(m.so);},5000);}
  }
  async function rpBg(m,jobs,ok,bad,notify=true){
    m.resume=null;m.st='bg';m.bgN=jobs.size;rpPaint(m);
    if(notify)rpNotice(m,jobs).then(x=>{if(x)rpPaint(m);}).catch(()=>{});
    const w=await rpWatch(m,jobs);
    if(!w){m.resume={jobs,ok,bad};m.st='done';m.bad=1;m.okN=ok.length;m.note='Máy trung gian chưa xác nhận xong sau '+Math.round(RP_MAX_WAIT/60000)+' phút. Xem tiến độ lệnh đã giao, không gửi lại ảnh.';rpPaint(m);return;}
    rpFinish(m,ok.concat(w.ok),bad.concat(w.bad));
  }
  async function rpGo(m){
    if(m.st!=='ready'||!m.relay?.ok||!m.target||!rpPrereqOK(m.prereq)||((m.target.conflict||m.otherDone?.length)&&!m.overrideConfirmed))return;
    const so=m.so,id=m.src.id,P=RP(),pk=P.picked(m.plan,m.sel);
    let docs=(m.have?pk.docs:[]).filter(d=>!m.push['d:'+d.k]);let fields=m.push.fields?[]:pk.fields;
    let losses=pk.losses.filter(x=>!m.push['l:'+x.ix]);
    if(!docs.length&&!fields.length&&!losses.length)return;
    if(rpRun.has(id))return tpToast('Hồ sơ này đang được đẩy lên TPAX.');
    const target=Object.freeze({...m.target,confirmed:true,override:Boolean(m.overrideConfirmed)}),li=x=>'l:'+x.ix,ok=[],bad=[],jobs=new Map();
    rpRun.add(id);m.st='run';m.sendN=0;m.sendT=docs.length+losses.length+(fields.length?1:0);
    rpPaint(m);
    const adm=e=>/row-level|policy|permission|not allowed|42501/i.test(e?.message||'');
    const queue=async(kind,changes)=>{
      const j=await client.from('tpax_jobs').insert({kind,so_hs:so,changes:{...changes,src:'remote:'+id,target}}).select('id').single();
      if(j.error)throw Error(adm(j.error)?'Chỉ tài khoản quản trị mới được đẩy lên TPAX.':j.error.message);
      return j.data.id;
    };
    const upload=async(list,tag)=>{
      const dir='up/'+so.replace(/[^A-Za-z0-9_-]/g,'_')+'/',stamp=Date.now(),paths=[];
      for(let k=0;k<list.length;k++){
        const b=await m.src.photo(list[k]);
        const pth=dir+stamp+'_'+tag+'_'+k+'.jpg',up=await client.storage.from('tpax-cache').upload(pth,b,{contentType:'image/jpeg',upsert:false});
        if(up.error)throw Error(adm(up.error)?'Chỉ tài khoản quản trị mới được đẩy ảnh lên TPAX.':(up.error.message||'Không gửi được ảnh.'));
        paths.push(pth);
      }
      return paths;
    };
    const queued={st:'wait',txt:'Đã giao máy trung gian, chờ đến lượt'};
    try{
      if(!await rpCheckTarget(m)){rpRun.delete(id);rpClearTarget(m);m.st='err';m.err='Hồ sơ nhận hoặc hồ sơ nguồn đã thay đổi; chưa đẩy dữ liệu. Hãy chọn lại.';return rpPaint(m);}
      const other=await rpOtherTargets(so,id);
      if(other.inflight.length||other.done.some(x=>!m.otherDone?.includes(x))){rpRun.delete(id);rpClearTarget(m);m.st='err';m.err='Có lệnh đẩy sang hồ sơ khác. Hãy mở lại để đối chiếu.';return rpPaint(m);}
      const follow=async()=>{
        const inflight=await rpInflight(so,id);
        if(!inflight.length)return false;
        const attached=rpAttach(m,inflight);
        try{await rpBg(m,attached,[],[],false);}finally{rpRun.delete(id);}return true;
      };
      if(await follow())return;
      /* kiểm tra máy trung gian và TPAX thêm một lần ngay trước khi ghi (GĐV có thể vừa tải giấy tờ lên TPAX) */
      const relay=await rpRelay().catch(e=>({ok:false,why:anMsg(e)}));
      if(!relay.ok)throw Error(relay.why||'Máy trung gian chưa sẵn sàng.');
      if(!await rpCheckPrereq(m)){rpRun.delete(id);Object.keys(m.push).forEach(k=>{if(m.push[k]?.st==='wait')delete m.push[k];});m.st='prereq';return rpPaint(m);}
      if(docs.length||losses.length){
        let h=null;try{h=await rpHave(so,m.retrying?0:5*60000);}catch(e){bad.push('Chưa kiểm tra lại được TPAX: '+anMsg(e).slice(0,100));docs.forEach(d=>{m.push['d:'+d.k]={st:'err',txt:'Chưa đẩy vì chưa kiểm tra được TPAX'};});losses.forEach(x=>{m.push[li(x)]={st:'err',txt:'Chưa đẩy vì chưa kiểm tra được TPAX'};});docs=[];losses=[];}
        if(h){docs.forEach(d=>{if(h.docs.has(d.k))m.push['d:'+d.k]={st:'have'};});docs=docs.filter(d=>!h.docs.has(d.k));
          losses.forEach(x=>{if(x.exists&&h.tt.has(x.code))m.push[li(x)]={st:'have'};});losses=losses.filter(x=>!(x.exists&&h.tt.has(x.code)));}
        m.sendT=docs.length+losses.length+(fields.length?1:0);rpPaint(m);
      }
      // Một thiết bị khác có thể giao lệnh trong lúc kiểm tra TPAX. Không tải ảnh nếu chưa biết trạng thái.
      if(await follow())return;
      const receipts=await rpPushed(so,id,true);
      docs.forEach(d=>{if(receipts.docs.has(d.k))m.push['d:'+d.k]={st:'have'};});docs=docs.filter(d=>!receipts.docs.has(d.k));
      losses.forEach(x=>{if(receipts.tt.has(rpPlainName(x.name)))m.push[li(x)]={st:'have'};});losses=losses.filter(x=>!receipts.tt.has(rpPlainName(x.name)));
      fields=fields.filter(f=>!receipts.fields.has(f.key));
      m.sendT=docs.length+losses.length+(fields.length?1:0);rpPaint(m);
      if(fields.length){
        const changes={},before={};fields.forEach(f=>{changes[f.key]=f.value;before[f.key]=f.tpax||'';});
        m.push.fields={st:'run',txt:'Đang gửi '+fields.length+' thông tin…'};rpPaint(m);
        try{
          const j=await client.from('tpax_jobs').insert({kind:'accident_edit',so_hs:so,changes:{...changes,src:'remote:'+id,target},before}).select('id').single();
          if(j.error)throw Error(adm(j.error)?'Chỉ tài khoản admin mới đẩy được lên TPAX.':String(j.error.message));
          edOver[so]={...(edOver[so]||{}),...changes};delete edDone[so];
          jobs.set(j.data.id,{key:'fields',label:fields.length+' thông tin Tai nạn'});m.push.fields={st:'wait',txt:'Đã giao máy trung gian, chờ điền vào tab Tai nạn…'};
        }catch(e){m.push.fields={st:'err',txt:anMsg(e)};bad.push('Thông tin Tai nạn: '+m.push.fields.txt);}
        m.sendN++;rpPaint(m);
      }
      for(const d of docs){
        m.push['d:'+d.k]={st:'run',txt:'Đang gửi '+d.photos.length+' ảnh cho máy trung gian…'};rpPaint(m);
        try{
          const paths=await upload(d.photos,'rx'+d.k);
          jobs.set(await queue('doc_upload',{k:d.k,ma:d.ma,label:d.l,paths}),{key:'d:'+d.k,label:d.l});
          m.push['d:'+d.k]={...queued};
        }catch(e){const t=anMsg(e);m.push['d:'+d.k]={st:'err',txt:t.slice(0,400)};bad.push(d.l+': '+t);}
        m.sendN++;rpPaint(m);
      }
      /* b109: ảnh tổn thất, mỗi hạng mục một lệnh tt_photo. Hạng mục chưa có trên TPAX thì extension tạo mới (create) rồi tải ảnh vào. */
      for(let i=0;i<losses.length;i++){
        const x=losses[i];
        m.push[li(x)]={st:'run',txt:'Đang gửi '+x.photos.length+' ảnh cho máy trung gian…'};rpPaint(m);
        try{
          const paths=await upload(x.photos,'tt'+x.ix);
          const ch={ten:x.tpName||x.name,ten_goc:x.name,hang_muc:x.code,create:!x.exists,so_id_doi_tuong:x.so_id_doi_tuong,lh_nv:x.lh_nv,muc_do:x.md?.code||'',thay_the_sc:x.pa?.code||'',mo_ta:x.mota||'',paths};
          jobs.set(await queue('tt_photo',ch),{key:li(x),label:x.name+(x.exists?'':' (tạo mới)')});
          m.push[li(x)]={...queued};
        }catch(e){const t=anMsg(e);m.push[li(x)]={st:'err',txt:t.slice(0,400)};bad.push(x.name+': '+t);}
        m.sendN++;rpPaint(m);
      }
    }catch(e){bad.push(anMsg(e));}
    if(!jobs.size){rpRun.delete(id);return rpFinish(m,ok,bad);}
    try{await rpBg(m,jobs,ok,bad);}finally{rpRun.delete(id);}
  }
  async function rpOtherTargets(so,id){
    const out={inflight:[],done:[]},r=await client.from('tpax_jobs').select('so_hs,status').in('kind',['doc_upload','accident_edit','tt_photo']).in('status',['pending','running','done']).eq('changes->>src','remote:'+id).neq('so_hs',so).limit(1000);
    if(r.error)throw r.error;
    for(const x of r.data||[]){const a=x.status==='done'?out.done:out.inflight;if(x.so_hs&&!a.includes(x.so_hs))a.push(x.so_hs);}
    return out;
  }
  /* b128: lệnh đẩy của hồ sơ từ xa này còn đang chờ / đang chạy trên máy trung gian (đã giao từ lần mở trước, có thể đã thoát app) */
  async function rpInflight(so,id){
    const r=await client.from('tpax_jobs').select('id,kind,status,changes').eq('so_hs',so).in('status',['pending','running']).in('kind',['doc_upload','accident_edit','tt_photo']).eq('changes->>src','remote:'+id).order('created_at',{ascending:true});
    if(r.error)throw r.error;return r.data||[];
  }
  function rpAttach(m,rows){
    const jobs=new Map();
    rows.forEach(j=>{
      const c=j.changes||{},st=j.status==='running'?{st:'run',txt:'Đang tải lên TPAX…'}:{st:'wait',txt:'Đã giao máy trung gian, chờ đến lượt'};
      if(j.kind==='accident_edit'){jobs.set(j.id,{key:'fields',label:'Thông tin Tai nạn'});m.push.fields={...st,txt:j.status==='running'?'Máy trung gian đang điền vào tab Tai nạn…':'Đã giao máy trung gian, chờ điền vào tab Tai nạn…'};return;}
      if(j.kind==='doc_upload'&&c.k){const d=m.plan.docs.find(x=>x.k===c.k);jobs.set(j.id,{key:'d:'+c.k,label:d?.l||String(c.label||'Giấy tờ')});m.push['d:'+c.k]=st;return;}
      if(j.kind==='tt_photo'){
        const n=rpPlainName(c.ten_goc||c.ten),i=(m.plan.losses||[]).findIndex(x=>rpPlainName(x.name)===n);
        const key=i>=0?'l:'+i:'x:'+j.id;jobs.set(j.id,{key,label:String(c.ten_goc||c.ten||'Hạng mục')});if(i>=0)m.push[key]=st;return;
      }
      // Lệnh cũ thiếu tên/mã vẫn phải được theo dõi, không xem như đã kết thúc.
      jobs.set(j.id,{key:'x:'+j.id,label:'Mục đã giao'});
    });
    return jobs;
  }
  /* b111: mốc "Đã đẩy lên TPAX" của từng hồ sơ từ xa = lệnh ghi đã chạy xong mang changes.src='remote:<mã>' (chỉ admin đọc được) */
  async function remotePushed(){
    const F=root.TascoFeatures;if(F&&F.known&&F.known()&&!F.isAdmin())return new Map();
    client=getClient?getClient():client;if(!client)return new Map();
    const r=await client.from('tpax_jobs').select('created_at,so_hs,src:changes->>src').eq('status','done').in('kind',['doc_upload','accident_edit','tt_photo']).like('changes->>src','remote:%').order('created_at',{ascending:false}).limit(1000);
    if(r.error)throw r.error;
    const out=new Map();
    (r.data||[]).forEach(x=>{const id=String(x.src||'').slice(7);if(!id)return;const o=out.get(id),t=Date.parse(x.created_at)||0;if(!o)out.set(id,{at:t,n:1,targets:x.so_hs?[x.so_hs]:[]});else{o.n++;if(t>o.at)o.at=t;if(x.so_hs&&!o.targets.includes(x.so_hs))o.targets.push(x.so_hs);}});
    return out;
  }
  /* b112: chọn hạng mục TPAX cho tên garage đặt không có trong danh mục (danh mục học từ các hồ sơ đã đồng bộ, có mã) */
  // iOS có thể chỉ co vùng nhìn thấy, không đổi chiều cao layout khi mở bàn phím.
  /* b154: khoá cuộn nền khi mở bảng nhập (lý do chưa hợp lệ, trả hồ sơ, chọn hạng mục). iOS Safari / PWA: body position:fixed giữ đúng
     vị trí cuộn, khoá thêm vùng cuộn của màn hồ sơ (.rb-body), chặn kéo xuyên lớp mờ; đóng bảng thì trả đúng vị trí cũ. Đếm lồng nhau. */
  let tpLock=null;
  function tpScrollLock(){
    const d=document,b=d.body;
    if(tpLock){tpLock.n++;}else{
      const y=root.scrollY||root.pageYOffset||0,x=root.scrollX||root.pageXOffset||0;
      const keep=['position','top','left','right','width','overflow'].reduce((o,k)=>{o[k]=b.style[k];return o;},{});
      const boxes=[...d.querySelectorAll('.rb-body,#tpaxPage')].map(el=>({el,ov:el.style.overflow,top:el.scrollTop}));
      b.style.position='fixed';b.style.top=-y+'px';b.style.left=-x+'px';b.style.right='0';b.style.width='100%';b.style.overflow='hidden';
      boxes.forEach(o=>{o.el.style.overflow='hidden';});
      d.documentElement.classList.add('tp-scroll-locked');
      tpLock={n:1,y,x,keep,boxes};
    }
    let done=false;
    return ()=>{
      if(done||!tpLock)return;done=true;
      if(--tpLock.n>0)return;
      const L=tpLock;tpLock=null;
      Object.keys(L.keep).forEach(k=>{b.style[k]=L.keep[k];});
      L.boxes.forEach(o=>{o.el.style.overflow=o.ov;o.el.scrollTop=o.top;});
      d.documentElement.classList.remove('tp-scroll-locked');
      root.scrollTo(L.x,L.y);
    };
  }
  /* Chặn kéo trang nền qua lớp mờ: chỉ cho cuộn trong phần tử thật sự cuộn được bên trong bảng */
  function tpTouchGuard(bg){
    let y0=0,x0=0;
    const sideways=(el,dx)=>{for(let n=el;n&&n!==bg;n=n.parentElement){if(n.scrollWidth>n.clientWidth+1&&/(auto|scroll)/.test(root.getComputedStyle?.(n)?.overflowX||''))return dx!==0;}return false;};
    const canScroll=(el,dy)=>{
      for(let n=el;n&&n!==bg;n=n.parentElement){
        const s=root.getComputedStyle?root.getComputedStyle(n):null;
        if(!s||!/(auto|scroll)/.test(s.overflowY)||n.scrollHeight<=n.clientHeight+1)continue;
        if(dy>0&&n.scrollTop<=0)return false;                                   // đang ở đỉnh, kéo xuống -> sẽ cuộn nền
        if(dy<0&&n.scrollTop+n.clientHeight>=n.scrollHeight-1)return false;     // đang ở đáy, kéo lên -> sẽ cuộn nền
        return true;
      }
      return false;
    };
    const start=e=>{const t=e.touches&&e.touches[0];y0=t?t.clientY:0;x0=t?t.clientX||0:0;};
    const move=e=>{if(e.touches&&e.touches.length>1)return;const t=e.touches&&e.touches[0],dy=(t?t.clientY:0)-y0,dx=(t?t.clientX||0:0)-x0;if(Math.abs(dx)>Math.abs(dy)&&sideways(e.target,dx))return;if(!canScroll(e.target,dy)&&e.cancelable)e.preventDefault();};
    bg.addEventListener('touchstart',start,{passive:true});
    bg.addEventListener('touchmove',move,{passive:false});
    return ()=>{bg.removeEventListener('touchstart',start);bg.removeEventListener('touchmove',move);};
  }
  /* b332: ô số đang là 0 thì bấm vào là trống để gõ ngay; bỏ trống rồi rời ô thì trả lại 0. Không phát sự kiện input nên số liệu không đổi. */
  root.document?.addEventListener?.('focusin',e=>{
    const t=e.target;if(!t?.matches?.('input[inputmode="numeric"],input[inputmode="decimal"],input[type="number"]')||t.value!=='0'||t.readOnly||!t.closest('[class*="tp-"]'))return;
    const hint=t.getAttribute('placeholder');t.value='';t.setAttribute('placeholder','0');
    t.addEventListener('blur',()=>{if(t.value==='')t.value='0';if(hint==null)t.removeAttribute('placeholder');else t.setAttribute('placeholder',hint);},{once:true});
  });
  function rpPickerViewport(bg){
    const unlock=tpScrollLock(),unguard=tpTouchGuard(bg);
    bg.classList.add('tp-lock-bg');
    const viewport=root.visualViewport;
    let layoutWidth=root.innerWidth, fullHeight=root.innerHeight, frame=0;
    const fit=()=>{
      frame=0;
      const height=viewport?.height||root.innerHeight;
      if(root.innerWidth!==layoutWidth){layoutWidth=root.innerWidth;fullHeight=root.innerHeight;}
      fullHeight=Math.max(fullHeight,root.innerHeight,height);
      bg.style.setProperty('--rp-picker-top',Math.floor(Math.max(0,viewport?.offsetTop||0))+'px');
      bg.style.setProperty('--rp-picker-height',Math.floor(height)+'px');
      bg.classList.toggle('is-keyboard',fullHeight-height>80);
    };
    const schedule=()=>{if(!frame)frame=root.requestAnimationFrame(fit);};
    viewport?.addEventListener('resize',schedule);
    viewport?.addEventListener('scroll',schedule);
    root.addEventListener('resize',schedule);
    fit();
    return ()=>{
      if(frame)root.cancelAnimationFrame(frame);
      viewport?.removeEventListener('resize',schedule);
      viewport?.removeEventListener('scroll',schedule);
      root.removeEventListener('resize',schedule);
      unguard();unlock();
    };
  }
  function rpPickItem(m,i){
    const x=m.plan?.losses?.[i];if(!x||!m.codes)return tpToast('Chưa tải được danh mục hạng mục TPAX.');
    const all=[...m.codes.values()].sort((a,b)=>a.ten.localeCompare(b.ten,'vi'));
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rp-pick';
    /* b117: ô tìm kiếm kiểu app — một khối bo tròn, icon trong ô, viền nhấn màu thương hiệu khi gõ, nút xoá; danh sách chia nhóm Gợi ý / Tất cả */
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Chọn hạng mục TPAX"><div class="dr-sheet-h"><div class="tp-rp-ph"><small>Chọn tên trên TPAX cho</small><h4>'+esc(x.name)+'</h4></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-rp-pb"><div class="tp-rp-ps" role="search">'+I.search+'<input type="text" inputmode="search" placeholder="Tìm tên hạng mục, vd: cản sau" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Tìm tên hạng mục TPAX"><button type="button" class="tp-rp-pc" data-clear aria-label="Xoá chữ đã gõ" hidden>'+I.x+'</button></div><div class="tp-rp-pl" role="listbox" aria-label="Hạng mục TPAX"></div></div></div>';
    const list=bg.querySelector('.tp-rp-pl'),inp=bg.querySelector('input'),clr=bg.querySelector('[data-clear]');
    const first=[x.hint,x.guess?{code:x.code,ten:x.tpName}:null].filter(Boolean).filter((v,j,a)=>a.findIndex(z=>z.code===v.code)===j);
    const hl=(t,toks)=>{/* tô đậm phần khớp (so không dấu, giữ nguyên chữ gốc) */
      const plainCh=[...t].map(c=>rpPlainName(c)||' ');let mark=new Array(t.length).fill(false);
      const flat=plainCh.join('');toks.forEach(tk=>{let k=flat.indexOf(tk);while(k>=0){for(let j=k;j<k+tk.length;j++)mark[j]=true;k=flat.indexOf(tk,k+tk.length);}});
      let out='',on=false;[...t].forEach((c,j)=>{if(mark[j]!==on){out+=on?'</mark>':'<mark>';on=mark[j];}out+=esc(c);});return out+(on?'</mark>':'');};
    const row=(v,toks,tag)=>'<button type="button" role="option" data-code="'+esc(v.code)+'" data-ten="'+esc(v.ten)+'"><span>'+(toks.length?hl(v.ten,toks):esc(v.ten))+'</span>'+(v.ambiguous?'<small>'+esc(v.code)+'</small>':'')+(tag?'<em>'+tag+'</em>':'')+I.chev+'</button>';
    const draw=()=>{
      const q=rpPlainName(inp.value),toks=q.split(' ').filter(Boolean);clr.hidden=!inp.value;
      if(q){
        const hit=all.filter(v=>{const n=rpPlainName(v.ten);return toks.every(t=>n.includes(t));}).slice(0,80);
        list.innerHTML=hit.length?'<p class="tp-rp-pg">'+hit.length+(hit.length>=80?'+':'')+' kết quả</p>'+hit.map(v=>row(v,toks,first.some(f=>f.code===v.code)?'Gợi ý':'')).join('')
          :'<div class="tp-rp-pe">'+I.search+'<b>Không thấy “'+esc(inp.value.trim())+'”</b><small>Thử từ ngắn hơn, ví dụ chỉ “cản” hoặc “vè”.</small></div>';
      }else{
        const rest=all.filter(v=>!first.some(f=>f.code===v.code)).slice(0,80);
        list.innerHTML=(first.length?'<p class="tp-rp-pg">Gợi ý theo tên garage</p>'+first.map(v=>row(v,[],'Gợi ý')).join(''):'')+'<p class="tp-rp-pg">Tất cả hạng mục · '+all.length+'</p>'+rest.map(v=>row(v,[],'')).join('');
      }
    };
    const close=()=>{stopFit();bg.remove();};
    const pick=b=>{m.sel['lc:'+i]={code:b.dataset.code,ten:b.dataset.ten};delete m.sel['l:'+i];close();rpPaint(m);};
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      if(e.target.closest('[data-clear]')){inp.value='';draw();inp.focus();return;}
      const b=e.target.closest('[data-code]');if(b)pick(b);
    });
    inp.addEventListener('input',draw);
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=list.querySelector('[data-code]');if(b&&inp.value.trim())pick(b);else inp.blur();}});
    document.body.appendChild(bg);const stopFit=rpPickerViewport(bg);draw();
    swipeClose(bg,close,()=>!bg.classList.contains('is-keyboard'));
  }
  /* b276: danh mục gara cho điều kiện Gara giám định. Tên gara trên các hồ sơ TPAX đã đồng bộ (đúng cách TPAX ghi; dùng danh sách hồ sơ đã tải,
     chưa tải thì đọc tpax_claims) và gara trong Quản lý gara (tasco_rescue_garages, không đọc được thì bỏ qua). Giữ 10 phút. */
  const RP_GARA_I=svg('<path d="M3 10.5 12 4l9 6.5V20H3z"/><path d="M7 20v-6h10v6M7 17h10"/>');
  let rpGaraP=null,rpGaraAt=0;
  function rpGaraLoad(){
    if(rpGaraP&&Date.now()-rpGaraAt<10*60000)return rpGaraP;
    rpGaraAt=Date.now();
    /* b475: chỉ dùng danh mục gara giám định do máy trung gian lấy từ TPAX (tpax_catalog); không đọc gara trên hồ sơ và Quản lý gara nữa */
    const p=(async()=>{
      let cat=null;try{const r=await client.from('tpax_catalog').select('v').eq('k','gara_giam_dinh').maybeSingle();if(!r.error)cat=r.data?.v||null;}catch(_){}
      return {tpax:[],manage:[],catalog:cat};
    })();
    rpGaraP=p;p.catch(()=>{if(rpGaraP===p)rpGaraP=null;});
    return p;
  }
  /* b383: danh mục chưa có hoặc cũ hơn 24 giờ thì nhờ máy trung gian lấy lại từ TPAX (chỉ đọc) */
  const rpGaraStale=d=>!d?.catalog?.items?.length||!(Date.now()-new Date(d.catalog.at).getTime()<864e5);
  let rpGaraSyncP=null;
  function rpGaraSync(so){
    if(!rpGaraSyncP)rpGaraSyncP=(async()=>{
      const r=await client.from('tpax_jobs').insert({kind:'photos_list',so_hs:so,changes:{tpax_garage:'catalog'}}).select('id').single();
      if(r.error)throw r.error;
      const w=await phWait(r.data.id,100,1500);if(!w.ok)throw Error(w.msg);
      rpGaraP=null;return rpGaraLoad();
    })().finally(()=>{rpGaraSyncP=null;});
    return rpGaraSyncP;
  }
  const rpGaraHints=m=>[m.rec?.gara,m.row?.gara,m.src?.kase?.tenGara].map(clean).filter(Boolean);
  /* chưa có tên gara thì điền sẵn gợi ý khớp nhất với gara của hồ sơ (ưu tiên tên trên TPAX), không có thì lấy tên gara hồ sơ nguồn */
  function rpGaraKick(m){
    if(!m.prereq||m.prereq.garage||String(m.prDraft?.garage||'').trim())return;
    m.garaBusy=true;
    rpGaraLoad().then(d=>{
      if(m.dead)return;m.garaBusy=false;
      if(!String(m.prDraft?.garage||'').trim()){const L=RP().garageList({...d,hints:rpGaraHints(m)}),one=L.hasCatalog&&L.sug.length===1?L.sug[0]:null,g=(L.hasCatalog?one?.name:L.sug[0]?.name)||rpGaraHints(m)[0]||'';if(g){m.prDraft={...(m.prDraft||{}),garage:g,garageMa:one?.ma||''};m.prGaraAuto=true;}}
      if(m.st==='prereq')rpPaint(m);
    }).catch(()=>{if(m.dead)return;m.garaBusy=false;const g=rpGaraHints(m)[0];if(g&&!String(m.prDraft?.garage||'').trim()){m.prDraft={...(m.prDraft||{}),garage:g};m.prGaraAuto=true;}if(m.st==='prereq')rpPaint(m);});
  }
  function rpPickGarage(m){
    if(m.st!=='prereq'||document.querySelector('.tp-rp-pick'))return;
    const P=RP(),cur=String(m.prDraft?.garage||'').trim();
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rp-pick tp-rp-gpick';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Chọn gara giám định"><div class="dr-sheet-h"><div class="tp-rp-ph"><small>Gara giám định · '+esc(m.so)+'</small><h4>Chọn gara</h4></div><button type="button" data-x aria-label="Đóng">'+I.x+'</button></div><div class="tp-rp-pb"><div class="tp-rp-ps" role="search">'+I.search+'<input type="text" inputmode="search" placeholder="Tìm tên gara, vd: carpla" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Tìm tên gara"><button type="button" class="tp-rp-pc" data-clear aria-label="Xoá chữ đã gõ" hidden>'+I.x+'</button></div><div class="tp-rp-pl" role="listbox" aria-label="Danh mục gara"></div></div></div>';
    const list=bg.querySelector('.tp-rp-pl'),inp=bg.querySelector('input'),clr=bg.querySelector('[data-clear]');
    let L=null,fail='';
    /* b277: nhãn theo nguồn: Liên kết / Chưa liên kết (danh mục TPAX), số hồ sơ TPAX, Quản lý gara; địa chỉ dưới tên nếu danh mục có */
    const tag=v=>v.kind==='lk'?'<small class="is-lk">Liên kết</small>':v.kind==='nlk'?'<small class="is-nlk">Chưa liên kết</small>':v.kind==='tpax'?'<small>'+v.n+' hồ sơ TPAX</small>':v.kind==='manage'?'<small>Quản lý gara</small>':'';
    const isCur=v=>m.prDraft?.garageMa?v.ma===m.prDraft.garageMa:!!cur&&P.garaKey(cur)===P.garaKey(v.name);
    const row=(v,toks,em)=>'<button type="button" role="option" data-gara="'+esc(v.name)+'" data-ma="'+esc(v.ma||'')+'" aria-selected="'+isCur(v)+'"><span>'+(toks.length?hlName(v.name,toks):esc(v.name))+(v.dia_chi||v.code?'<i class="tp-rp-gaddr">'+esc(v.dia_chi||'Mã '+v.code)+'</i>':'')+'</span>'+tag(v)+(em?'<em>'+em+'</em>':'')+(isCur(v)?I.check:I.chev)+'</button>';
    const hlName=(t,toks)=>{const plainCh=[...t].map(c=>rpPlainName(c)||' '),flat=plainCh.join(''),mark=new Array(t.length).fill(false);
      toks.forEach(tk=>{let j=flat.indexOf(tk);while(j>=0){for(let z=j;z<j+tk.length;z++)mark[z]=true;j=flat.indexOf(tk,j+tk.length);}});
      let out='',on=false;[...t].forEach((c,j)=>{if(mark[j]!==on){out+=on?'</mark>':'<mark>';on=mark[j];}out+=esc(c);});return out+(on?'</mark>':'');};
    const draw=()=>{
      const raw=inp.value.trim(),qq=rpPlainName(raw),toks=qq.split(' ').filter(Boolean);clr.hidden=!inp.value;
      const own=raw?'<button type="button" role="option" class="is-own" data-gara="'+esc(raw.slice(0,120))+'"><span>Dùng tên “'+esc(raw.slice(0,120))+'”</span><em>Nhập tay</em>'+I.chev+'</button>':'';
      if(!L){list.innerHTML=(fail?'<div class="tp-rp-pe">'+I.search+'<b>Chưa tải được danh mục gara</b><small>'+esc(fail)+' Gõ tên gara để dùng tên đó.</small></div>':'<div class="tp-rp-pe is-load"><span class="tp-rp-spin" aria-hidden="true"></span><b>Đang tải danh mục gara…</b></div>')+own;return;}
      const pool=L.lk.concat(L.nlk,L.cat);
      if(qq){
        const hit=pool.filter(v=>{const n=rpPlainName(v.name);return toks.every(t=>n.includes(t));}).slice(0,80);
        const exact=hit.some(v=>P.garaKey(v.name)===P.garaKey(raw));
        list.innerHTML=(hit.length?'<p class="tp-rp-pg">'+hit.length+(hit.length>=80?'+':'')+' gara</p>'+hit.map(v=>row(v,toks,L.sug.includes(v)?'Gợi ý':'')).join(''):'<div class="tp-rp-pe">'+I.search+'<b>Không thấy “'+esc(raw)+'”</b><small>Thử từ ngắn hơn, hoặc dùng đúng tên vừa gõ.</small></div>')+(exact?'':own);
      }else{
        const grp=(title,arr)=>{const r=arr.filter(v=>!L.sug.includes(v)).slice(0,200);return r.length?'<p class="tp-rp-pg">'+title+' · '+arr.length+'</p>'+r.map(v=>row(v,[],'')).join(''):'';};
        list.innerHTML=(L.hasCatalog?'':'<p class="tp-rp-gnote">'+RP_GARA_I+'<span>Đang lấy danh mục gara từ TPAX. Anh gõ tên gara để dùng ngay nếu chưa thấy.</span></p>')
          +(L.sug.length?'<p class="tp-rp-pg">Gợi ý theo hồ sơ</p>'+L.sug.map(v=>row(v,[],'Gợi ý')).join(''):'')
          +grp('Gara liên kết',L.lk)+grp('Gara chưa liên kết',L.nlk)+grp('Gara trong danh mục TPAX',L.cat)
          +(!pool.length?'<div class="tp-rp-pe">'+I.search+'<b>Chưa có danh mục gara từ TPAX</b><small>Gõ tên gara để dùng tên đó.</small></div>':'');
      }
    };
    const close=()=>{stopFit();bg.remove();};
    const pick=b=>{const g=clean(b.dataset.gara).slice(0,120);if(!g)return;m.prDraft={...(m.prDraft||{}),garage:g,garageMa:b.dataset.ma||''};m.prGaraAuto=false;m.garaChoices=null;close();rpPaint(m);};
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return close();
      if(e.target.closest('[data-clear]')){inp.value='';draw();inp.focus();return;}
      const b=e.target.closest('[data-gara]');if(b)pick(b);
    });
    inp.addEventListener('input',draw);
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=list.querySelector('[data-gara]');if(b&&inp.value.trim())pick(b);else inp.blur();}});
    document.body.appendChild(bg);const stopFit=rpPickerViewport(bg);draw();
    swipeClose(bg,close,()=>!bg.classList.contains('is-keyboard'));
    const fill=d=>{L=P.garageList({...d,hints:rpGaraHints(m)});if(bg.isConnected)draw();};
    rpGaraLoad().then(d=>{fill(d);if(rpGaraStale(d))rpGaraSync(m.so).then(fill).catch(e=>{if(!L.hasCatalog&&bg.isConnected)tpToast('Chưa lấy được danh mục TPAX: '+anMsg(e).slice(0,120));});}).catch(e=>{fail=anMsg(e).slice(0,120);if(bg.isConnected)draw();});
  }
  /* src = {id, kase, vals(key), photo(url) -> Promise<Blob>, onDone()} do màn Giám định từ xa đưa sang */
  function pushRemote(src){
    const F=root.TascoFeatures;
    if(F&&F.known&&F.known()&&!F.isAdmin())return tpToast('Chỉ quản trị viên được đẩy hồ sơ lên TPAX.');
    if(!RP())return tpToast('Chưa tải xong bộ đẩy hồ sơ. Hãy tải lại app.');
    client=getClient?getClient():client;if(!client)return tpToast('Chưa kết nối được máy chủ. Hãy đăng nhập lại.');
    if(!src?.kase||!src.id||typeof src.photo!=='function')return;
    document.querySelector('.tp-rp-sheet')?.remove();
    const bg=document.createElement('div');bg.className='dr-sheet-bg tp-view tp-rp-sheet';bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Đẩy hồ sơ giám định từ xa lên TPAX"></div>';
    document.body.appendChild(bg);
    const m={src,bg,st:'load',msg:'',so:'',target:null,overrideConfirmed:false,sel:{},push:{},plan:null,dead:false};
    const shut=()=>{if(m.st==='run'){tpToast('Đang gửi ảnh cho máy trung gian, chờ gửi xong rồi đóng.');return false;}if(m.st==='bg')tpToast('Máy trung gian vẫn đang đẩy tiếp lên TPAX.');m.dead=true;bg.remove();return true;};
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return void shut();
      if(e.target.closest('[data-rp-retry]')){m.err='';rpClearTarget(m);rpPrepare(m).catch(x=>{m.st='err';m.err=anMsg(x);rpPaint(m);});return;}
      if(e.target.closest('[data-rp-change]')&&['ready','prereq'].includes(m.st)){rpClearTarget(m);rpPrepare(m).catch(x=>{m.st='err';m.err=anMsg(x);rpPaint(m);});return;}
      const so=e.target.closest('[data-rp-so]');if(so&&m.st==='pick'){
        const row=(m.cands||[]).find(c=>c.so_hs===so.dataset.rpSo),target=RP().targetIdentity(rpCurrent(m)||m.src.kase,row);if(!target)return;
        rpClearTarget(m);m.so=target.so_hs;m.target=target;m.row=row;
        rpPrepare(m).catch(x=>{m.st='err';m.err=anMsg(x);rpPaint(m);});return;
      }
      if(e.target.closest('[data-rp-pr-check]')){m.err='';rpPrepare(m).catch(x=>{m.st='prereq';m.prError=anMsg(x);rpPaint(m);});return;}
      const role=e.target.closest('[data-rp-pr-role]');if(role){m.prDraft={...(m.prDraft||{}),role:role.dataset.rpPrRole};rpPaint(m);return;}
      if(e.target.closest('[data-rp-pr-case]'))return void soCopy(m.so);
      if(e.target.closest('[data-rp-gara]'))return void rpPickGarage(m);
      if(e.target.closest('[data-rp-pr-save]'))return void rpSavePerson(m);
      const gp=e.target.closest('[data-rp-gara-pick]');if(gp){const c=m.garaChoices?.[Number(gp.dataset.rpGaraPick)];if(c){m.prDraft={...(m.prDraft||{}),garage:c.ten,garageMa:c.ma};m.prGaraAuto=false;m.prError='';rpPaint(m);}return;}
      if(e.target.closest('[data-rp-gara-save]'))return void rpSaveGara(m);
      if(e.target.closest('[data-rp-go]'))return void rpGo(m);
      const pk=e.target.closest('[data-rp-pk]');if(pk)return void rpPickItem(m,+pk.dataset.rpPk);
      const us=e.target.closest('[data-rp-use]');if(us){const i=+us.dataset.rpUse,h=m.plan?.losses?.[i]?.hint;if(h){m.sel['lc:'+i]={code:h.code,ten:h.ten};delete m.sel['l:'+i];rpPaint(m);}return;}
      if(e.target.closest('[data-rp-again]'))return void rpAgain(m);
    });
    bg.addEventListener('input',e=>{if(e.target.matches('[data-rp-pr]')){m.prDraft={...(m.prDraft||{}),[e.target.dataset.rpPr]:e.target.value};}});
    bg.addEventListener('change',e=>{if(e.target.matches('[data-rp-pr-confirm]')){m.overrideConfirmed=e.target.checked;return;}if(e.target.matches('[data-rp-confirm]')&&m.st==='ready'){m.overrideConfirmed=e.target.checked;rpPaint(m);return;}const c=e.target.closest('[data-rp-pick]');if(!c)return;m.sel[c.dataset.rpPick]=c.checked;rpPaint(m);});
    rpPrepare(m).catch(x=>{m.st='err';m.err=anMsg(x);rpPaint(m);});
  }
  /* ---------- mở từ thông báo "Đồng bộ TPAX bị lỗi / đã chạy lại" ----------
   * Thông báo đẩy mở mobile?tpax-sync=1 (hoặc gửi TASCO_OPEN_TPAX nếu app đang mở). Chờ app sẵn sàng
   * (đã mở khoá, đã đăng nhập, đã biết quyền) rồi mới mở; open() vẫn tự chặn tài khoản không phải admin. */
  let noticeWant=0,noticeSo='',noticeRef='',noticeSeq=0,noticeTab='bo_sung';
  /* b298: nhớ chỗ đang đứng (màn Hồ sơ TPAX, hồ sơ, tab, bộ lọc, vị trí cuộn). iOS đóng app chạy nền rồi mở lại thì quay về đúng chỗ (tối đa 12 giờ).
     Chỉ lưu trên máy này; người dùng tự bấm đóng màn Hồ sơ TPAX thì xóa. */
  const POS_KEY='tasco_tpax_pos',POS_TTL=12*3600000;
  const posMail=()=>{try{return String(JSON.parse(localStorage.getItem('tasco_last_view')||'null')?.email||'').toLowerCase();}catch(_){return '';}};
  function posRead(){try{const p=JSON.parse(localStorage.getItem(POS_KEY)||'null');return p&&Date.now()-p.at<POS_TTL?p:null;}catch(_){return null;}}
  let resume=posRead(),posHold=false;
  function posSave(){
    if(resume||posHold||!ov||ov.hidden)return;
    const el=openSo?dEl():null;
    try{localStorage.setItem(POS_KEY,JSON.stringify({at:Date.now(),email:posMail(),so:el?openSo:'',tab:dvTab,dg:el?dgS[openSo]?.view||'':'',y:el?.querySelector('.rb-body')?.scrollTop||0,list:ov.scrollTop||0,q,gdv,sts:[...sts],pending:!!pendingOnly}));}catch(_){}
  }
  /* cuộn lại khi nội dung đã đủ dài; người dùng chạm vào thì thôi */
  function posScroll(get,y){
    if(!y)return;let n=0,off=false;const stop=()=>{off=true;};
    document.addEventListener('pointerdown',stop,{once:true,capture:true});
    const tick=()=>{const box=get();if(off||!box)return;box.scrollTop=y;if(Math.abs(box.scrollTop-y)>2&&++n<40)return setTimeout(tick,250);document.removeEventListener('pointerdown',stop,{capture:true});};
    tick();
  }
  function posGo(p){
    q=String(p.q||'');gdv=String(p.gdv||'');sts=new Set(p.sts||[]);pendingOnly=!!p.pending;gdvInit=true;posHold=true;
    const done=()=>{posHold=false;posSave();};
    open();if(!ov||ov.hidden)return;
    const t0=Date.now();
    const tick=()=>{
      if(ov.hidden||openSo)return done();
      if(!rows.length){if(Date.now()-t0<30000)setTimeout(tick,300);else done();return;}
      if(!p.so||!rows.some(r=>r.so_hs===p.so)){posScroll(()=>ov,p.list);return done();}
      ov.scrollTop=p.list||0;
      openDetail(p.so);if(p.dg)dgGet(p.so).view=p.dg;setTab(p.tab||'tai_nan');
      posScroll(()=>openSo===p.so?dEl()?.querySelector('.rb-body'):null,p.y);
      posHold=false;
    };
    tick();
  }
  function noticeReady(){
    const d=document.documentElement,sh=root.TascoAppShell,F=root.TascoFeatures;
    return !document.hidden&&!d.matches('.tasco-locked,.tasco-cover,.tasco-boot-pending')&&!!sh?.page&&sh.page!=='login'&&!!getClient&&!!getClient()&&(!F?.known||F.known());
  }
  function noticePump(){
    if(resume&&!noticeWant){
      if(Date.now()-resume.at>=POS_TTL)resume=null;
      else if(noticeReady()){const p=resume;resume=null;if((!ov||ov.hidden)&&p.email===posMail())posGo(p);return;}
    }
    if(!noticeWant)return;
    if(Date.now()-noticeWant>5*60000){noticeWant=0;return;} // quá lâu chưa sẵn sàng (chưa đăng nhập...) thì thôi
    if(!noticeReady())return;
    noticeWant=0;try{root.updateView&&root.TascoAppShell.page!=='home'&&root.updateView('home');}catch(_){}
    /* b415: noticeTab = tab cần mở (mặc định Bổ sung; nút Duyệt ở trang chủ xin tab Duyệt giá) */
    const so=noticeSo,ref=noticeRef,seq=noticeSeq,tab=noticeTab;noticeSo='';noticeRef='';noticeTab='bo_sung';
    if(ref){if(root.TascoFeatures?.known?.()&&!root.TascoFeatures.isAdmin())return;open();void goPasc(ref,seq);return;}
    if(so&&openSo===so&&dEl()&&ov&&!ov.hidden)return setTab(tab);
    open();if(so)goCase(so,tab);
  }
  /* Mở đúng hồ sơ (mặc định tab Bổ sung) sau khi danh sách tải xong; quá 20 giây chưa thấy hồ sơ thì báo */
  function goCase(so,tab='bo_sung'){
    const t0=Date.now();
    const tick=()=>{
      if(ov?.hidden)return;
      if(rows.some(r=>r.so_hs===so)){if(openSo!==so)openDetail(so);setTab(tab);if(tab==='bo_sung')anBannerOff(so);return;}
      if(Date.now()-t0>20000||(!loading&&rows.length&&Date.now()-t0>4000)){tpToast('Không tìm thấy hồ sơ '+so+' trong danh sách TPAX.');return;}
      setTimeout(tick,300);
    };
    tick();
  }
  async function goPasc(ref,seq){
    const t0=Date.now();
    while(seq===noticeSeq&&!ov?.hidden&&Date.now()-t0<60000){
      try{
        const ctx=await fbCtx();
        if(!loading){
          const matches=await Promise.all(rows.map(async r=>[r.so_hs,await root.TascoNoticeHandoff.reference(ctx.uid,r.so_hs)]));
          if(seq!==noticeSeq||ov?.hidden)return;
          const hit=matches.find(x=>x[1]===ref);
          if(hit){if(openSo!==hit[0])openDetail(hit[0]);setTab('duyet');return;}
          if(rows.length&&Date.now()-t0>4000)break;
        }
      }catch(_){}
      await new Promise(r=>setTimeout(r,800));
    }
    if(seq===noticeSeq&&!ov?.hidden)tpToast('Không tìm thấy hồ sơ từ thông báo. Kiểm tra danh sách TPAX.');
  }
  /* b422: bấm thông báo hồ sơ chờ duyệt trên bản web iPhone: hiện bảng "Mở trong TASCO" để chuyển sang app (tasco-notice-open.js); nơi khác mở thẳng trên web. */
  function pascNotice(ref){if(!root.TascoNoticeOpen?.pasc?.(ref))openPasc(ref);}
  function openPasc(ref){if(!/^[a-f0-9]{32}$/.test(ref||''))return;noticeSeq++;resume=null;noticeRef=ref;noticeSo='';noticeWant=Date.now();noticePump();setTimeout(noticePump,800);}
  function noticeOpen(so,tab){noticeSeq++;resume=null;noticeRef='';noticeSo=typeof so==='string'&&anSoOk(so)?so:'';noticeTab=noticeSo&&tab==='duyet'?'duyet':'bo_sung';noticeWant=Date.now();noticePump();setTimeout(noticePump,800);}
  /* b415: mở thẳng tab Duyệt giá của hồ sơ (nút Duyệt trên thẻ "Hồ sơ chờ bạn duyệt" ở trang chủ). Chỉ mở, không ghi gì lên TPAX */
  function openReview(so){noticeOpen(so,'duyet');}
  try{
    const u=new URL(location.href);
    if(u.searchParams.get('tpax-sync')==='1'){u.searchParams.delete('tpax-sync');history.replaceState(history.state,'',u);noticeOpen();}
    {const ref=u.searchParams.get('tpax-pasc');if(ref){u.searchParams.delete('tpax-pasc');history.replaceState(history.state,'',u);pascNotice(ref);}}
    {const ai=u.searchParams.get('tpax-ai');if(ai){u.searchParams.delete('tpax-ai');history.replaceState(history.state,'',u);anPend=null;noticeOpen(ai);}}
    {const jb=u.searchParams.get('tpax-ai-job');if(jb){u.searchParams.delete('tpax-ai-job');history.replaceState(history.state,'',u);anPend=null;anOpenJob(jb);}}
    navigator.serviceWorker?.addEventListener('message',e=>{if(e.data?.type==='TASCO_OPEN_TPAX_PASC')pascNotice(e.data.ref);else if(e.data?.type==='TASCO_OPEN_TPAX')noticeOpen();else if(e.data?.type==='TASCO_OPEN_TPAX_AI'){anPend=null;if(e.data.job)anOpenJob(String(e.data.job));else noticeOpen(String(e.data.so||''));}});
    document.addEventListener('visibilitychange',anBack);
    new MutationObserver(noticePump).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    document.addEventListener('visibilitychange',noticePump);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)posSave();});
    root.addEventListener('pagehide',posSave);
    ['tasco:cloud-access','tasco:features','tasco:notice-view'].forEach(ev=>root.addEventListener(ev,()=>setTimeout(noticePump,0)));
    const iv=setInterval(()=>{if(noticeWant)noticePump();else if(resume)noticePump();else if(Date.now()-boot>6*60000)clearInterval(iv);},1500),boot=Date.now();
  }catch(_){}
  /* b401: số liệu cho trang chủ (chỉ đọc) và mở danh sách đã lọc sẵn */
  async function homeRows(){
    const cl=getClient?getClient():null;if(!cl)return null;
    const all=[];
    for(let s=0;;s+=1000){
      const r=await cl.from('tpax_claims').select('so_hs,bien_xe,gara,trang_thai,duyet').eq('in_zone',true).order('so_hs',{ascending:false}).range(s,s+999);
      if(r.error)throw r.error;all.push(...(r.data||[]));if((r.data||[]).length<1000)break;
    }
    all.forEach(r=>{r.trang_thai=clean(r.trang_thai);});
    return all;
  }
  function openList({names,find}={}){
    open();if(!ov||ov.hidden)return;
    if(openSo)closeDetail();
    pendingOnly=false;sts=new Set(names||[]);gdv='';q=find||'';gdvInit=true;shown=60;
    const input=$('[data-tp-q]');if(input)input.value=q;
    paint();
  }
  root.TascoTpaxClaims={soanData,homeRows,openList,isWaiting:isWaitingApproval,configure(o){if(typeof o?.client==='function')getClient=o.client;mailAccess();noticePump();bgBoot();pqBoot();root.TascoTpaxChat?.boot({client:()=>getClient?.(),checkRelay:v=>{client=client||getClient?.();return tpRefreshRelay(v);},openClaim:so=>noticeOpen(so)});},open,close,openMail,mailAccess,openFromNotice:()=>noticeOpen(),openCase:so=>noticeOpen(so),openReview,openPasc,pushRemote,remotePushed};
})(window);
