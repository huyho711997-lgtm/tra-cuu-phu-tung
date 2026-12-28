/* b352: "Soạn từ hồ sơ" — gửi thư theo mẫu qua máy trung gian (lệnh mail_send, extension 1.35.150+).
   b353: thêm trang Hộp thư ở trang chủ để gửi ngoài hồ sơ.
   b382: bấm thư đã gửi mở trình xem (người nhận, tiêu đề, nội dung, tệp, giờ) và phản hồi ghép theo chuỗi;
         phản hồi đọc từ hộp thư đến bằng lệnh mail_inbox (extension 1.35.159+, đặc tả docs/tpax-mail-inbox.md).
   Chỉ tài khoản chủ hộp thư (máy chủ và extension cùng chặn). Thư chỉ đi khi người dùng bấm "Gửi thư". */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxMail=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const OWNER='2231f2f8-9cb9-43e5-b7f9-c782b0b45656',FROM='huy.hq@tpax.vn',SIGN='Trân trọng,\nHồ Quang Huy';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plateOf=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const MAIL=/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
  const PAGE_TPL=[['blank','Thư trống'],['opes','Xin ảnh cấp đơn']];
  const svg=p=>'<svg class="ws-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+'</svg>';
  const BACK=svg('<path d="M19 12H5m6-6-6 6 6 6"/>'),HOME=svg('<path d="m3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 21v-7h6v7"/>'),X=svg('<path d="M6 6l12 12M18 6 6 18"/>');
  const TPL=[['opes','Xin ảnh cấp đơn'],['bs','Bổ sung chứng từ'],['bg','Báo giá gara'],['gt','Giảm trừ']];
  function template(k,r){
    const bien=String(r?.bien_xe||''),so=String(r?.so_hs||''),hs='xe '+bien+' (số hồ sơ '+so+')';
    if(k==='opes')return {to:'claimxcg@opes.com.vn',subject:plateOf(bien),body:''};
    const greet='Kính gửi Anh/Chị,\n\n';
    if(k==='bs')return {to:'',subject:'Bổ sung chứng từ hồ sơ '+bien,body:greet+'Hồ sơ bồi thường '+hs+' cần bổ sung:\n- \n\nNhờ Anh/Chị gửi giúp để kịp xử lý.\n\n'+SIGN};
    if(k==='bg')return {to:'',subject:'Đề nghị báo giá sửa chữa xe '+bien,body:'Kính gửi '+(r?.gara||'Quý gara')+',\n\nNhờ Quý gara gửi báo giá sửa chữa '+hs+'.\n\n'+SIGN};
    return {to:'',subject:'Thông báo giảm trừ hồ sơ '+bien,body:greet+'Hồ sơ bồi thường '+hs+' có mức giảm trừ như sau:\n- Mức giảm trừ: \n- Lý do: \n\n'+SIGN};
  }
  function check(m,max=1500){
    const to=String(m.to||'').split(/[,;]+/).map(s=>s.trim()).filter(Boolean),subject=String(m.subject||'').trim(),body=String(m.body||'').trim();
    if(!to.length)return {err:'Chưa nhập người nhận.',at:'to'};
    if(to.length>5||!to.every(x=>MAIL.test(x)))return {err:'Địa chỉ người nhận chưa đúng.',at:'to'};
    if(!subject)return {err:'Chưa nhập tiêu đề.',at:'subject'};
    if(body.length>max)return {err:'Nội dung dài quá '+max+' ký tự.',at:'body'};
    return {mail:{to:to.join('; '),subject,body}};
  }
  /* b354: Báo cáo tổn thất trên phân cấp — mẫu 3 phần (thư 30/08/2026), mức phân cấp theo quy định báo cáo. */
  const TPC_TO='toan.nv@baohiemtasco.vn',TPC_MAX=8000,TPC_SUBJECT='Báo cáo tổn thất trên phân cấp';
  const LEVELS=[50e6,100e6,200e6,300e6];
  const level=v=>LEVELS.filter(x=>Number(v)>x).length;
  const vnd=v=>Number(v)>0?Math.round(Number(v)).toLocaleString('vi-VN')+' đồng':'';
  const PART1=[['time','Thời gian','Ngày giờ tai nạn'],['place','Địa điểm','Địa điểm xảy ra tai nạn'],['driver','Lái xe','Người điều khiển xe'],['gplx','GPLX','GPLX'],['story','Diễn biến','Diễn biến và nguyên nhân'],['damage','Hậu quả','Hậu quả'],['amount','Ước tổn thất','Ước tổn thất sơ bộ'],['claim','Số hồ sơ','Hồ sơ bồi thường số'],['garage','Gara','Gara sửa chữa dự kiến']];
  const PART2=[['scene','Hiện trường','Giám định hiện trường'],['gdv','GĐV','Giám định viên'],['police','Công an','Cơ quan công an giải quyết'],['docs','Chứng từ','Chứng từ thu thập'],['policy','GCN BH','Giấy chứng nhận bảo hiểm']];
  /* row = dòng tpax_claims; p = kết quả remotePrefill của app (cùng cách đọc dữ liệu với Giám định từ xa) */
  function reportData(row,p){
    const i=p?.intake||{},t=p?.tb||{},join=(a,sep)=>a.filter(Boolean).join(sep);
    return {plate:String(row?.bien_xe||i.bienSo||''),value:Number(row?.so_tien)||0,kind:String(row?.lh_nv||''),
      time:i.ngayVTT||'',place:i.diaDiemVTT||'',driver:i.laiXe||'',
      gplx:join([t.gplxSo,t.gplxHang&&'hạng '+t.gplxHang,(t.gplxFrom||t.gplxTo)&&'thời hạn '+join([t.gplxFrom,t.gplxTo],' - ')],', '),
      story:i.nguyenNhan||'',damage:i.moTaTonThat||'',amount:vnd(row?.so_tien),claim:String(row?.so_hs||''),garage:String(row?.gara||p?.garage||''),
      scene:i.hienTruong||'',gdv:i.canBoXuLy||'',police:'',
      docs:join([t.dkSo&&'Đăng kiểm số '+t.dkSo+((t.dkFrom||t.dkTo)?' ('+join([t.dkFrom,t.dkTo],' - ')+')':''),t.gplxSo&&'GPLX'],', '),
      policy:join([String(row?.gcn||''),i.hieuLuc&&!String(i.hieuLuc).includes(String(row?.gcn||'\0'))?i.hieuLuc:''],' ')||i.hieuLuc||''};
  }
  const tpcSubject=d=>TPC_SUBJECT+' – xe '+String(d.plate||'').trim();
  function reportBody(d){
    const v=k=>String(d[k]||'').trim()||'(bổ sung)',lines=list=>list.map(([k,,l])=>'- '+l+': '+v(k)).join('\n');
    return 'Kính gửi: Anh Toàn và Anh/Chị chuyên quản,\n\nZone Đắk Lắk đang tiếp nhận yêu cầu bồi thường tổn thất xe '+v('plate')+(d.amount?', ước tổn thất '+d.amount:'')+'. Zone xin báo cáo:\n\n'+
      'I. THÔNG TIN VỤ TAI NẠN\n'+lines(PART1)+'\n\nII. CÔNG VIỆC THỰC HIỆN\n'+lines(PART2)+
      '\n\nIII. NHẬN ĐỊNH VÀ ĐỀ XUẤT\n1. Nhận định:\n'+v('opinion')+'\n2. Đề xuất:\n'+v('proposal')+'\n\nTrân trọng báo cáo!\nHồ Quang Huy – Trưởng zone Đắk Lắk';
  }
  const ymd=s=>{const m=String(s||'').match(/^(\d{4})-(\d\d)-(\d\d)/);return m?m[3]+'/'+m[2]:'';};
  const store={get(k,d){try{return JSON.parse(root.localStorage.getItem(k))??d;}catch(_){return d;}},set(k,v){try{root.localStorage.setItem(k,JSON.stringify(v));}catch(_){}}};
  const CLOSED=/\/(17|15)$/;

  /* Tab "Báo cáo TPC": danh sách hồ sơ trên 50 triệu -> bản nháp -> xem toàn văn -> người dùng bấm gửi */
  function reportPane(box,o){
    const {client,prefill,checkRelay,toast}=o,doc=root.document;
    let ctl=null,dead=false,cases=[],seq=0;
    const q=s=>box.querySelector(s),drop=()=>{ctl?.stop();ctl=null;};
    const top=()=>{const s=box.closest('.tp-ov');if(s)s.scrollTop=0;};
    async function list(){
      const my=++seq;drop();box.innerHTML='<p class="tp-mail-empty">Đang tìm hồ sơ trên phân cấp…</p>';
      try{
        const [c,j]=await Promise.all([
          client.from('tpax_claims').select('so_hs,bien_xe,ten_kh,gara,gdv,so_tien,ngay_mo,ngay_tai_nan,lh_nv,so_hd,gcn,don_vi_xu_ly,trang_thai,ma_trang_thai').eq('in_zone',true).gt('so_tien',LEVELS[0]).order('ngay_mo',{ascending:false}).limit(100),
          client.from('tpax_jobs').select('so_hs,status,created_at,changes').eq('kind','mail_send').eq('status','done').order('created_at',{ascending:false}).limit(200)]);
        if(c.error||j.error)throw c.error||j.error;
        if(dead||my!==seq)return;
        cases=(c.data||[]).filter(r=>!CLOSED.test(r.ma_trang_thai||''));
        const sent=new Map();for(const x of j.data||[])if(x.so_hs&&String(x.changes?.subject||'').startsWith(TPC_SUBJECT)&&!sent.has(x.so_hs))sent.set(x.so_hs,x.created_at);
        const marked=store.get('tasco-tpc-done',{}),age=s=>{const t=Date.parse(s);return isNaN(t)?'':Math.max(0,Math.floor((Date.now()-t)/864e5));};
        const done=r=>sent.has(r.so_hs)||Boolean(marked[r.so_hs]);
        const card=r=>{const d=done(r),n=age(r.ngay_mo),lv=level(r.so_tien);
          return '<div class="ai-card"><div class="ai-row"><b>'+esc(r.bien_xe||r.so_hs)+'</b><span class="ai-tag'+(d?' g':lv>1?'':' a')+'">'+(d?(sent.has(r.so_hs)?'Đã gửi '+ymd(sent.get(r.so_hs)):'Đã báo cáo'):'Trên '+LEVELS[lv-1]/1e6+' triệu')+'</span></div>'+
            '<p class="ai-sub">'+esc(r.so_hs)+' · Ước '+esc(vnd(r.so_tien))+(r.lh_nv?' · '+esc(r.lh_nv):'')+'<br>'+esc((r.trang_thai||'')+(n===''?'':' · mở '+n+' ngày'))+'</p>'+
            (d?(marked[r.so_hs]?'<button type="button" class="ai-link" data-undo="'+esc(r.so_hs)+'">Đánh dấu lại là chưa báo cáo</button>':''):
              '<button type="button" class="ai-btn" data-make="'+esc(r.so_hs)+'">Soạn báo cáo trên phân cấp</button><button type="button" class="ai-link" data-mark="'+esc(r.so_hs)+'">Tôi đã báo cáo ngoài app</button>')+'</div>';};
        const todo=cases.filter(r=>!done(r)),old=cases.filter(done);
        box.innerHTML='<div class="ai-h"><span>CẦN BÁO CÁO · '+todo.length+' hồ sơ</span><span>Ước trên 50 triệu</span></div>'+
          (todo.map(card).join('')||'<p class="tp-mail-empty">Không có hồ sơ nào đang chờ báo cáo.</p>')+
          (old.length?'<div class="ai-h"><span>ĐÃ BÁO CÁO</span></div>'+old.map(card).join(''):'')+
          '<button type="button" class="ai-btn o" data-make="">Soạn báo cáo cho xe khác</button>'+
          '<p class="tp-mail-note">Chỉ tự liệt kê hồ sơ đã đồng bộ và đã có số ước. Hạn báo cáo (1 giờ, 4 giờ) app chưa tính được.</p>';
      }catch(_){if(dead||my!==seq)return;box.innerHTML='<p class="tp-mail-empty">Chưa tải được danh sách.</p><button type="button" class="ai-btn o" data-reload>Thử lại</button><button type="button" class="ai-btn o" data-make="">Soạn báo cáo cho xe khác</button>';}
    }
    async function make(so){
      const my=++seq;drop();const row=cases.find(r=>r.so_hs===so)||{};let p=null;
      if(so){
        box.innerHTML='<p class="tp-mail-empty">Đang lấy dữ liệu hồ sơ…</p>';
        try{const r=await client.from('tpax_claims').select('data,detail').eq('so_hs',so).maybeSingle();p=prefill?.(row,{},r.data||null,{})||null;}catch(_){}
        if(dead||my!==seq)return;
      }
      const key='tasco-tpc:'+(so||'khac'),saved=store.get(key,{}),d={...reportData(row,p),...saved.d};
      draft(so,d,saved.to??store.get('tasco-tpc-to',TPC_TO),saved.subject||'',key);
    }
    function draft(so,d,to,subject,key){
      drop();
      const field=(k,label)=>'<i>'+label+'</i><textarea rows="1" data-k="'+k+'" aria-label="'+label+'" placeholder="Chưa có – bấm để nhập">'+esc(d[k])+'</textarea>';
      const area=(k,label,hint)=>'<label><span>'+label+'</span><textarea rows="3" data-k="'+k+'" placeholder="'+hint+'">'+esc(d[k]||'')+'</textarea></label>';
      box.innerHTML='<button type="button" class="ai-link ai-back" data-list>‹ Danh sách hồ sơ</button>'+
        '<div class="ai-card"><div class="ai-row"><b>Mức phân cấp</b><span class="ai-tag" data-lvtag></span></div><div class="ai-lv">'+LEVELS.map(x=>'<span>&gt;'+x/1e6+'tr</span>').join('')+'</div></div>'+
        '<div class="ai-card"><div class="ai-kv"><i>Gửi tới</i><textarea rows="1" data-to aria-label="Gửi tới" autocapitalize="off" spellcheck="false" placeholder="Thêm chuyên quản, cách nhau dấu phẩy">'+esc(to)+'</textarea><i>Tiêu đề</i><textarea rows="1" data-subject aria-label="Tiêu đề">'+esc(subject||tpcSubject(d))+'</textarea>'+field('plate','Biển số')+'</div>'+
        '<div class="ai-sec">I. THÔNG TIN VỤ TAI NẠN</div><div class="ai-kv">'+PART1.map(([k,l])=>field(k,l)).join('')+'</div>'+
        '<div class="ai-sec">II. CÔNG VIỆC THỰC HIỆN</div><div class="ai-kv">'+PART2.map(([k,l])=>field(k,l)).join('')+'</div>'+
        '<div class="ai-sec">III. NHẬN ĐỊNH VÀ ĐỀ XUẤT · bạn viết</div>'+area('opinion','Nhận định','Phạm vi bảo hiểm, điểm loại trừ cần soát…')+area('proposal','Đề xuất','Phương án đề xuất…')+'</div>'+
        '<button type="button" class="ai-btn" data-preview>Xem toàn văn trước khi gửi</button>';
      const grow=el=>{el.style.height='auto';el.style.height=el.scrollHeight+'px';};
      const amountNow=()=>Number(String(d.amount||'').replace(/\D/g,''))||0;
      const paintLevel=()=>{const lv=level(amountNow());box.querySelectorAll('.ai-lv span').forEach((n,i)=>n.classList.toggle('on',i===lv-1));q('[data-lvtag]').textContent=lv?'Trên '+LEVELS[lv-1]/1e6+' triệu':amountNow()?'Trong phân cấp':'Chưa có số ước';};
      let subjectAuto=!subject;
      const save=()=>store.set(key,{d,to:q('[data-to]').value,subject:subjectAuto?'':q('[data-subject]').value});
      box.oninput=e=>{const el=e.target;if(el.dataset.k){d[el.dataset.k]=el.value;if(el.dataset.k==='amount')paintLevel();if(el.dataset.k==='plate'&&subjectAuto){q('[data-subject]').value=tpcSubject(d);grow(q('[data-subject]'));}}else if(el.hasAttribute('data-subject'))subjectAuto=false;if(el.tagName==='TEXTAREA'){grow(el);save();}};
      box.querySelectorAll('textarea').forEach(grow);paintLevel();top();
      box.ondraft=()=>({so,d,to:q('[data-to]').value.trim(),subject:q('[data-subject]').value.trim(),key});
    }
    function preview(){
      const x=box.ondraft?.();if(!x)return;
      if(!String(x.d.plate||'').trim()){toast?.('Chưa nhập biển số xe.');box.querySelector('[data-k="plate"]')?.focus();return;}
      const body=reportBody(x.d);box.oninput=null;
      box.innerHTML='<button type="button" class="ai-link ai-back" data-edit>‹ Quay lại sửa</button>'+
        (body.includes('(bổ sung)')?'<p class="tp-mail-msg is-bad">Còn '+(body.split('(bổ sung)').length-1)+' mục ghi “(bổ sung)”.</p>':'')+
        '<label><span>Đến</span><textarea data-f="to" rows="1" readonly></textarea></label><label><span>Tiêu đề</span><textarea data-f="subject" rows="1" readonly></textarea></label>'+
        '<label><span>Toàn văn</span><textarea data-f="body" class="ai-full" readonly></textarea></label>'+
        '<p class="tp-mail-note">Thư gửi từ '+FROM+' qua máy trung gian, không kèm tệp.</p><p class="tp-mail-msg" data-msg role="status" hidden></p>'+
        '<div class="tp-mail-act"><button type="button" data-copytext>Sao chép</button><button type="button" data-send>Gửi thư</button></div><div class="tp-mail-log" data-log hidden></div>';
      ctl=controller(box,{client,so:x.so,row:{},checkRelay,toast,first:'blank',key:'tasco-mail-tpc:'+(x.so||'khac'),fresh:{to:x.to,subject:x.subject,body},max:TPC_MAX,minPatch:body.length>1500?151:150,
        confirmText:body.includes('(bổ sung)')?'Thư còn mục “(bổ sung)”. Vẫn gửi?':'',onSent:()=>{store.set('tasco-tpc-to',x.to);try{root.localStorage.removeItem(x.key);}catch(_){}
          const b=q('[data-edit]');if(b){b.removeAttribute('data-edit');b.setAttribute('data-list','');b.textContent='‹ Danh sách hồ sơ';}}});
      box.querySelectorAll('textarea[readonly]').forEach(t=>{t.style.height='auto';t.style.height=t.scrollHeight+'px';});top();
      box.onback=()=>{drop();draft(x.so,x.d,x.to,x.subject===tpcSubject(x.d)?'':x.subject,x.key);};
    }
    async function copy(){
      const t=q('[data-f="body"]');
      try{await root.navigator.clipboard.writeText(t.value);toast?.('Đã sao chép nội dung thư.');}catch(_){t.removeAttribute('readonly');t.select();doc.execCommand('copy');t.setAttribute('readonly','');toast?.('Đã sao chép nội dung thư.');}
    }
    function handle(e){
      const b=e.target.closest('button');if(!b||!box.contains(b))return false;
      const a=b.dataset;
      if('make' in a){void make(a.make);return true;}
      if('list' in a||'reload' in a){box.oninput=null;void list();return true;}
      if(a.mark||a.undo){const m=store.get('tasco-tpc-done',{});if(a.mark){if(!root.confirm('Đánh dấu hồ sơ này đã báo cáo ngoài app?'))return true;m[a.mark]=Date.now();}else delete m[a.undo];store.set('tasco-tpc-done',m);void list();return true;}
      if('preview' in a){preview();return true;}
      if('edit' in a){box.onback?.();return true;}
      if('copytext' in a){void copy();return true;}
      return Boolean(ctl?.handle(e));
    }
    return {handle,list,open:()=>{if(!box.firstChild)void list();},stop(){dead=true;drop();}};
  }

  async function isOwner(client){try{return (await client.auth.getSession()).data?.session?.user?.id===OWNER;}catch(_){return false;}}

  const pad=n=>String(n).padStart(2,'0');
  const when=s=>{const d=new Date(s);return isNaN(d)?'':pad(d.getHours())+':'+pad(d.getMinutes())+' · '+pad(d.getDate())+'/'+pad(d.getMonth()+1);};
  const whenFull=s=>{const d=new Date(s);return isNaN(d)?'':pad(d.getHours())+':'+pad(d.getMinutes())+' · '+pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear();};
  const STATE={pending:'Đang chờ máy trung gian',running:'Đang gửi',done:'Đã gửi',error:'Chưa gửi được',conflict:'Chưa gửi được'};
  const busyJob=j=>j&&(j.status==='pending'||j.status==='running')&&Date.now()-Date.parse(j.created_at)<10*60000;
  const stateOf=j=>(j.status==='pending'||j.status==='running')&&!busyJob(j)?'error':j.status;
  const whyOf=j=>j.status==='error'?String(j.result||''):j.status==='conflict'?'Máy trung gian không nhận lệnh.':(j.status==='pending'||j.status==='running')&&!busyJob(j)?'Máy trung gian không xử lý lệnh sau 10 phút.':'';

  /* b382: phản hồi của thư đã gửi. Máy trung gian đọc hộp thư đến bằng lệnh mail_inbox và ghi danh sách thư vào result
     (JSON {v:'inbox1',checked_at,messages:[...]}); app ghép thư vào thư đã gửi: sent_job -> Message-ID -> tiêu đề + người gửi. */
  const INBOX_MIN=159,INBOX_TTL=10*60000,INBOX_STALE=3*60000,INBOX_DAYS=30;
  const json=t=>{if(t&&typeof t==='object')return t;try{return JSON.parse(t);}catch(_){return null;}};
  const normSubject=v=>String(v||'').replace(/^\s*((re|fw|fwd|tl|tr|aw|sv|vs|trả lời|chuyển tiếp)\s*(\[\d+\])?\s*[:：]\s*)+/i,'').replace(/\s+/g,' ').trim().toLowerCase();
  const addrOf=v=>{const m=String(v||'').match(/<([^>]+)>/);return (m?m[1]:String(v||'')).trim().toLowerCase();};
  const recips=v=>String(v||'').split(/[,;]+/).map(addrOf).filter(Boolean);
  function inboxMessages(jobs){
    const seen=new Set(),out=[];
    for(const j of jobs||[]){if(j.kind&&j.kind!=='mail_inbox'||j.status!=='done')continue;const r=json(j.result);
      for(const m of Array.isArray(r?.messages)?r.messages:[]){const k=String(m?.message_id||m?.id||'');if(!m||!k||seen.has(k))continue;seen.add(k);out.push(m);}}
    return out;
  }
  function repliesFor(sent,msgs){
    if(!sent)return [];
    const mid=String(json(sent.result)?.message_id||''),subj=normSubject(sent.changes?.subject),to=recips(sent.changes?.to),t0=Date.parse(sent.created_at);
    return (msgs||[]).filter(m=>{
      if(addrOf(m.from)===FROM)return false;
      if(m.sent_job)return m.sent_job===sent.id;
      if(mid&&(m.in_reply_to===mid||String(m.references||'').split(/\s+/).includes(mid)))return true;
      return Boolean(subj)&&normSubject(m.subject)===subj&&to.includes(addrOf(m.from))&&!(Date.parse(m.date)<t0-60000);
    }).sort((a,b)=>(Date.parse(a.date)||0)-(Date.parse(b.date)||0));
  }
  /* Trạng thái lần đọc hộp thư gần nhất: checking | stale (máy trung gian không nhận lệnh) | error | done | none */
  function inboxState(jobs,now=Date.now()){
    const list=(jobs||[]).filter(j=>!j.kind||j.kind==='mail_inbox'),j=list[0],last=list.find(x=>x.status==='done');
    const at=last?(json(last.result)?.checked_at||last.done_at||last.created_at):'';
    if(!j)return {state:'none',at};
    if(j.status==='pending'||j.status==='running')return {state:now-Date.parse(j.created_at)<INBOX_STALE?'checking':'stale',at,job:j};
    if(j.status==='error'||j.status==='conflict')return {state:'error',why:String(j.result||'Chưa đọc được hộp thư đến.'),at};
    return {state:'done',at};
  }
  const replyCount=(list,msgs)=>{const m=new Map();for(const j of list)if(j.status==='done'){const n=repliesFor(j,msgs).length;if(n)m.set(j.id,n);}return m;};
  const CHEV=svg('<path d="m9 6 6 6-6 6"/>');
  function historyHtml(list,counts){
    if(!list.length)return '';
    return '<h5>Thư đã gửi từ hồ sơ này</h5><ul>'+list.map(j=>{
      const st=stateOf(j),why=st==='error'||st==='conflict'?whyOf(j):'',n=counts?.get?.(j.id)||0;
      return '<li class="is-'+esc(st)+'" data-mail-view="'+esc(j.id)+'" role="button" tabindex="0" aria-label="Xem thư '+esc(j.changes?.subject||'')+'"><i aria-hidden="true"></i><span><b>'+esc(j.changes?.subject||'')+'</b><small>'+esc((j.changes?.to||'')+' · '+when(j.created_at))+'</small>'+(why?'<small class="why">'+esc(why)+'</small>':'')+'</span><em>'+(STATE[st]||'')+(n?'<u>'+n+' phản hồi</u>':'')+'</em>'+CHEV+'</li>';
    }).join('')+'</ul>';
  }

  /* Hộp thư đến dùng chung cho danh sách thư đã gửi và trình xem: đọc kết quả mail_inbox, gửi lệnh đọc mới, chờ máy trung gian. */
  function inboxStore(client,checkRelay){
    let jobs=[],timer=0,closed=false,subs=new Set();
    const emit=()=>subs.forEach(f=>{try{f();}catch(_){}});
    async function load(){
      const r=await client.from('tpax_jobs').select('id,status,result,created_at,done_at').eq('kind','mail_inbox').order('created_at',{ascending:false}).limit(6);
      if(closed||r.error)return;jobs=r.data||[];emit();
      clearTimeout(timer);if(inboxState(jobs).state==='checking')timer=setTimeout(()=>load().catch(()=>{}),2500);
    }
    /* sent = danh sách thư đã gửi (job mail_send) để máy trung gian ghép sẵn sent_job; quiet = tự kiểm tra, không báo lỗi */
    let inflight=null;
    function check(sent,quiet){if(!inflight)inflight=run(sent,quiet).finally(()=>{inflight=null;});return inflight;}
    async function run(sent,quiet){
      const s=inboxState(jobs);
      if(s.state==='checking')return;
      if(quiet&&s.at&&Date.now()-Date.parse(s.at)<INBOX_TTL)return;
      if(quiet&&s.state==='stale')return;
      await checkRelay(INBOX_MIN);
      if(closed)return;
      const t=Date.now()-INBOX_DAYS*864e5,items=(sent||[]).filter(j=>j.status==='done'&&Date.parse(j.created_at)>t).slice(0,30);
      const since=new Date(Math.max(t,Math.min(...items.map(j=>Date.parse(j.created_at)),Date.now())-3600e3)).toISOString();
      const r=await client.from('tpax_jobs').insert({kind:'mail_inbox',so_hs:'',changes:{since,sent:items.map(j=>({job:j.id,to:j.changes?.to||'',subject:j.changes?.subject||'',at:j.created_at,message_id:json(j.result)?.message_id||''}))}}).select('id,status,result,created_at,done_at').single();
      if(r.error)throw r.error;
      jobs=[r.data,...jobs];emit();await load();
    }
    return {load,check,get jobs(){return jobs;},messages:()=>inboxMessages(jobs),state:()=>inboxState(jobs),on(f){subs.add(f);return ()=>subs.delete(f);},stop(){closed=true;clearTimeout(timer);subs.clear();}};
  }

  /* b382: trình xem thư đã gửi. Nội dung lấy từ chính lệnh mail_send (changes), phản hồi từ inboxStore. */
  const attHtml=list=>Array.isArray(list)&&list.length?'<ul class="tp-mv-att">'+list.map(a=>'<li>'+svg('<path d="m21 12-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l9.2-9.2a3.7 3.7 0 0 1 5.2 5.2l-9.2 9.2a1.8 1.8 0 0 1-2.6-2.6l8.5-8.5"/>')+'<span>'+esc(a?.name||'Tệp')+'</span>'+(Number(a?.size)>0?'<small>'+esc(Math.max(1,Math.round(Number(a.size)/1024)))+' KB</small>':'')+'</li>').join('')+'</ul>':'';
  const initial=v=>(String(v||'').trim().match(/[\p{L}\p{N}]/u)||['?'])[0].toUpperCase();
  /* Link ảnh cấp đơn trong thư OPES: chỉ thư từ opes.com.vn và link https của opes.com.vn. App không tự tải; người dùng tự bấm mở. */
  const opesHost=h=>h==='opes.com.vn'||h.endsWith('.opes.com.vn');
  const VIEWS={FRONT_LEFT:'Trước trái',FRONT_RIGHT:'Trước phải',REAR_LEFT:'Sau trái',REAR_RIGHT:'Sau phải',FRONT:'Phía trước',REAR:'Phía sau',LEFT:'Bên trái',RIGHT:'Bên phải'};
  const URL_RE=/https:\/\/[^\s<>"'()\[\]]+/gi;
  function opesUrl(raw){
    try{const u=new URL(String(raw).replace(/[.,;:]+$/,''));return u.protocol==='https:'&&!u.username&&opesHost(u.hostname)&&u.pathname.length>1?u.href:'';}catch(_){return '';}
  }
  function linkName(label){
    const s=String(label||'').replace(/[\s:–-]+$/,'').trim();
    if(/chứng nhận/i.test(s))return 'Giấy chứng nhận';
    const k=s.replace(/\.(png|jpe?g|heic|webp|pdf)$/i,'').replace(/_VIEW$/i,'').toUpperCase();
    return VIEWS[k]||(s.length&&s.length<=40?s.replace(/\.(png|jpe?g|heic|webp|pdf)$/i,''):'');
  }
  /* Thư OPES: từng phần "còn hiệu lực" / "hết hiệu lực", mỗi dòng "nhãn : link". */
  function opesGroups(m){
    if(!opesHost((addrOf(m?.from).split('@')[1]||'').toLowerCase()))return [];
    const groups=[],seen=new Set();let g=null,label='',n=0;
    const group=title=>{g={title,fee:'',items:[]};groups.push(g);};
    const add=(raw,name)=>{const url=opesUrl(raw);if(!url||seen.has(url)||seen.size>=30)return;seen.add(url);if(!g)group('');n++;g.items.push({url,name:name||'Ảnh '+n});};
    for(const line of String(m.body||'').split(/\r?\n/)){
      const text=line.trim();if(!text)continue;
      if(/^thông tin gcn/i.test(text)){const year=text.match(/năm (\d{4})/i);group(/hết hiệu lực/i.test(text)?'Đơn đã hết hiệu lực'+(year?' · '+year[1]:''):'Đơn còn hiệu lực');label='';continue;}
      if(/^tình trạng thanh toán/i.test(text)){if(g)g.fee=text;label='';continue;}
      const urls=text.match(URL_RE);
      if(!urls){label=text;continue;}
      const before=text.slice(0,text.indexOf(urls[0])).trim();
      urls.forEach((u,i)=>add(u,i?'':linkName(before||label)));label='';
    }
    for(const u of Array.isArray(m.links)?m.links:[])add(u,'');
    return groups.filter(x=>x.items.length);
  }
  const opesLinks=m=>opesGroups(m).flatMap(x=>x.items.map(i=>i.url));
  const PIC='<rect x="3" y="5" width="18" height="14" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/>',DOC='<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>';
  const openHtml=groups=>groups.map(g=>'<div class="tp-mv-open'+(/hết/.test(g.title)?' is-old':'')+'">'+(g.title?'<h6>'+esc(g.title)+'</h6>':'')+
    g.items.map(i=>{const doc=/^(Giấy chứng nhận|Hợp đồng)/.test(i.name);return '<a'+(doc?' class="is-doc"':'')+' href="'+esc(i.url)+'" target="_blank" rel="noopener noreferrer">'+svg(doc?DOC:PIC)+'<span>'+esc(i.name)+'</span>'+svg('<path d="M7 17 17 7M9 7h8v8"/>')+'</a>';}).join('')+
    (g.fee?'<p>'+esc(g.fee)+'</p>':'')+'</div>').join('');
  function replyHtml(m){
    const name=String(m.from_name||'').trim(),addr=addrOf(m.from);
    const groups=opesGroups(m),raw='<div class="tp-mv-text">'+(String(m.body||'').trim()?esc(String(m.body).trim()):'<em>Thư không có nội dung</em>')+'</div>';
    return '<article class="tp-mv-rep"><header><span class="tp-mv-av" aria-hidden="true">'+esc(initial(name||addr))+'</span><span><b>'+esc(name||addr)+'</b><small>'+esc((name?addr+' · ':'')+whenFull(m.date))+'</small></span></header>'+
      (groups.length?openHtml(groups)+'<details class="tp-mv-raw"><summary>Xem nội dung thư</summary>'+raw+'</details>':raw)+attHtml(m.attachments)+'</article>';
  }
  const NEED_EXT='Phản hồi sẽ hiện ở đây khi extension trên máy trung gian có lệnh đọc hộp thư đến (bản 1.35.'+INBOX_MIN+' trở lên).';
  function repliesHtml(job,inbox,err){
    if(job.status!=='done')return '';
    const reps=repliesFor(job,inbox.messages()),s=inbox.state();
    const line=err?'<p class="tp-mv-state is-bad">'+esc(/Cần extension/i.test(err)?NEED_EXT:err)+'</p>':s.state==='checking'?'<p class="tp-mv-state is-busy"><i aria-hidden="true"></i>Đang đọc hộp thư đến trên máy trung gian…</p>':
      s.state==='stale'?'<p class="tp-mv-state is-bad">'+NEED_EXT+'</p>':
      s.state==='error'?'<p class="tp-mv-state is-bad">'+esc(s.why)+'</p>':
      s.at?'<p class="tp-mv-state">'+(reps.length?'Cập nhật':'Chưa có phản hồi · kiểm tra')+' lúc '+esc(when(s.at))+'</p>':'<p class="tp-mv-state">Chưa kiểm tra hộp thư đến.</p>';
    return '<h5>Phản hồi'+(reps.length?' · '+reps.length:'')+'</h5>'+reps.map(replyHtml).join('')+line;
  }
  let shutView=null;
  function viewSent(job,o){
    const {inbox,sentList,checkRelay,toast,swipe}=o;if(!job||shutView)return;
    const doc=root.document,bg=doc.createElement('div'),st=stateOf(job),why=whyOf(job),c=job.changes||{};
    const to=String(c.to||'').split(/[,;]+/).map(x=>x.trim()).filter(Boolean);
    bg.className='dr-sheet-bg tp-view tp-mail-sheet tp-mv-bg';
    bg.innerHTML='<div class="dr-sheet tp-mv" role="dialog" aria-modal="true" aria-labelledby="tpMvTitle"><div class="dr-sheet-h"><h4>Thư đã gửi</h4><button type="button" data-x aria-label="Đóng">'+X+'</button></div>'+
      '<div class="tp-mail tp-mv-body"><div class="tp-mv-head"><div class="tp-mv-top"><span class="tp-mv-st is-'+esc(st)+'"><i aria-hidden="true"></i>'+esc(STATE[st]||'')+'</span><time>'+esc(whenFull(job.created_at))+'</time></div>'+
      '<h3 id="tpMvTitle">'+esc(c.subject||'(Không có tiêu đề)')+'</h3>'+
      '<dl class="tp-mv-kv"><dt>Từ</dt><dd>'+FROM+'</dd><dt>Đến</dt><dd>'+to.map(x=>'<span class="tp-mv-chip">'+esc(x)+'</span>').join('')+'</dd>'+(job.so_hs?'<dt>Hồ sơ</dt><dd>'+esc(job.so_hs)+'</dd>':'')+'</dl>'+
      (why?'<p class="tp-mv-why">'+esc(why)+'</p>':'')+'</div>'+
      '<section class="tp-mv-sec"><h5>Nội dung</h5><div class="tp-mv-text">'+(String(c.body||'').trim()?esc(String(c.body).trim()):'<em>Thư không có nội dung</em>')+'</div></section>'+
      '<section class="tp-mv-sec"><h5>Tệp đính kèm</h5>'+(attHtml(c.attachments)||'<p class="tp-mv-none">Không kèm tệp</p>')+'</section>'+
      (st==='done'?'<section class="tp-mv-sec tp-mv-reps" data-reps aria-live="polite"></section>':'')+'</div>'+
      '<div class="tp-mv-act'+(st==='done'?'':' is-one')+'"><button type="button" data-mv-copy>Sao chép</button>'+(st==='done'?'<button type="button" data-mv-check>Kiểm tra phản hồi</button>':'')+'</div></div>';
    doc.body.appendChild(bg);
    const q=s=>bg.querySelector(s),btn=q('[data-mv-check]');let err='';
    const paint=()=>{const box=q('[data-reps]');if(!box)return;box.innerHTML=repliesHtml(job,inbox,err);
      if(btn){const busy=inbox.state().state==='checking';btn.disabled=busy;btn.textContent=busy?'Đang kiểm tra…':'Kiểm tra phản hồi';}};
    const off=inbox.on(paint);
    async function check(quiet){err='';paint();try{await inbox.check(sentList(),quiet);}catch(e){if(!quiet||/extension/i.test(String(e?.message)))err=String(e?.message||'Chưa kiểm tra được hộp thư đến.');}paint();}
    async function copy(){const t='Đến: '+to.join(', ')+'\nTiêu đề: '+(c.subject||'')+'\n\n'+String(c.body||'');try{await root.navigator.clipboard.writeText(t);toast?.('Đã sao chép thư.');}catch(_){toast?.('Máy này không cho sao chép.');}}
    const shut=()=>{off();shutView=null;bg.remove();};
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))return shut();if(e.target.closest('[data-mv-copy]'))return void copy();if(e.target.closest('[data-mv-check]'))return void check(false);});
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();shut();}});
    shutView=shut;swipe?.(bg,shut);paint();q('[data-x]').focus({preventScroll:true});
    if(st==='done')void check(true);
    return shut;
  }

  const FIELDS='<label><span>Đến</span><input data-f="to" type="email" multiple inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ten@congty.vn"></label>'+
    '<label><span>Tiêu đề</span><input data-f="subject" type="text" maxlength="255" placeholder="Nhập tiêu đề"></label>'+
    '<label><span>Nội dung</span><textarea data-f="body" rows="7" maxlength="1500" placeholder="Nhập nội dung thư"></textarea></label>';
  const NOTE='<p class="tp-mail-note">Thư gửi từ '+FROM+' qua máy trung gian.</p><p class="tp-mail-msg" data-msg role="status" hidden></p>'+
    '<div class="tp-mail-act"><button type="button" data-draft>Lưu nháp</button><button type="button" data-send>Gửi thư</button></div>';
  const chips=list=>'<div class="tp-mail-tpl" role="group" aria-label="Mẫu thư">'+list.map(([k,l])=>'<button type="button" data-tpl="'+k+'">'+l+'</button>').join('')+'</div>';

  /* Phần dùng chung của khung trong hồ sơ và trang Hộp thư: điền mẫu, lưu nháp, gửi, theo dõi trạng thái.
     so = số hồ sơ; so = null là trang Hộp thư (gửi ngoài hồ sơ, xem mọi thư đã gửi từ app). */
  function controller(box,o){
    const {client,so,row,checkRelay,toast,first,fresh,onSent}=o,max=o.max||1500,key=o.key||'tasco-mail-draft:'+(so??'page');
    const q=s=>box.querySelector(s),f={to:q('[data-f="to"]'),subject:q('[data-f="subject"]'),body:q('[data-f="body"]')},plate=q('[data-f="plate"]');
    let tpl=first,list=[],sending=false,closed=false,timer=0;
    const inbox=o.inbox||inboxStore(client,checkRelay),ownInbox=!o.inbox;
    const say=(t,kind)=>{const m=q('[data-msg]');m.textContent=t||'';m.hidden=!t;m.className='tp-mail-msg'+(kind?' is-'+kind:'');};
    const lock=()=>{const b=q('[data-send]'),busy=sending||list.some(busyJob);b.disabled=busy;b.textContent=busy?'Đang gửi…':'Gửi thư';};
    const fill=m=>{f.to.value=m.to;f.subject.value=m.subject;f.body.value=m.body;};
    const paintTpl=k=>{tpl=k;box.querySelectorAll('[data-tpl]').forEach(b=>{const on=b.dataset.tpl===k;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on);});if(plate)plate.closest('label').hidden=k!=='opes';};
    const pick=k=>{paintTpl(k);if(plate)plate.value='';fill(k==='blank'?{to:'',subject:'',body:''}:template(k,row));say('');};
    plate?.addEventListener('input',()=>{f.subject.value=plateOf(plate.value);});
    async function load(){
      let query=client.from('tpax_jobs').select('id,status,result,created_at,changes');
      if(so!==null)query=query.eq('so_hs',so);
      const r=await query.eq('kind','mail_send').order('created_at',{ascending:false}).limit(so===null?30:3);
      if(closed||r.error)return;
      const was=list.filter(busyJob).map(j=>j.id);list=r.data||[];
      for(const j of list)if(was.includes(j.id)){
        if(j.status==='done'){say('Đã gửi thư.','ok');toast?.('Đã gửi thư: '+(j.changes?.subject||''));try{root.localStorage.removeItem(key);}catch(_){}onSent?.();}
        else if(j.status==='error')say(j.result||'Chưa gửi được thư.','bad');
      }
      paintLog();lock();
      root.clearTimeout(timer);if(list.some(busyJob))timer=root.setTimeout(()=>load().catch(()=>{}),2500);
    }
    /* b382: danh sách thư đã gửi kèm số phản hồi; vẽ lại khi hộp thư đến có kết quả mới */
    function paintLog(){const log=q('[data-log]');if(log)log.innerHTML=historyHtml(list,replyCount(list,inbox.messages()))||(so===null?'<p class="tp-mail-empty">Chưa có thư nào gửi từ app.</p>':'');}
    const offInbox=inbox.on(()=>{if(!closed)paintLog();});
    const view=id=>{const j=list.find(x=>x.id===id);if(j)viewSent(j,{inbox,sentList:()=>list,checkRelay,toast,swipe:o.swipe});};
    q('[data-log]')?.addEventListener('keydown',e=>{const li=e.target.closest?.('[data-mail-view]');if(li&&(e.key==='Enter'||e.key===' ')){e.preventDefault();view(li.dataset.mailView);}});
    async function send(){
      if(sending||list.some(busyJob))return;
      const c=check({to:f.to.value,subject:f.subject.value,body:f.body.value},max);
      if(c.err){say(c.err,'bad');f[c.at].focus();return;}
      const same=list.find(j=>j.status==='done'&&j.changes?.to===c.mail.to&&j.changes?.subject===c.mail.subject&&Date.now()-Date.parse(j.created_at)<30*60000);
      if(same&&!root.confirm('Thư cùng tiêu đề vừa gửi lúc '+when(same.created_at)+'. Gửi thêm lần nữa?'))return;
      if(o.confirmText&&!root.confirm(o.confirmText))return;
      sending=true;lock();say('Đang chuyển cho máy trung gian…');
      try{
        await checkRelay(o.minPatch||150);
        if(closed)return;
        const r=await client.from('tpax_jobs').insert({kind:'mail_send',so_hs:so??'',changes:c.mail}).select('id,status,result,created_at,changes').single();
        if(r.error)throw r.error;
        list=[r.data,...list];say('Đã chuyển cho máy trung gian. Có thể đóng khung này, thư vẫn được gửi.');await load();
      }catch(e){say(String(e?.message||'Chưa gửi được thư.'),'bad');}
      finally{sending=false;if(!closed)lock();}
    }
    function handle(e){
      const v=e.target.closest('[data-mail-view]');if(v){view(v.dataset.mailView);return true;}
      const t=e.target.closest('[data-tpl]');if(t){pick(t.dataset.tpl);return true;}
      if(e.target.closest('[data-draft]')){try{root.localStorage.setItem(key,JSON.stringify({tpl,plate:plate?.value||'',to:f.to.value,subject:f.subject.value,body:f.body.value}));say('Đã lưu nháp trên máy này.','ok');}catch(_){say('Máy này không lưu được nháp.','bad');}return true;}
      if(e.target.closest('[data-send]')){void send();return true;}
      return false;
    }
    pick(first);
    if(fresh)fill(fresh);else try{const d=JSON.parse(root.localStorage.getItem(key)||'null');if(d){paintTpl(d.tpl);if(plate)plate.value=d.plate||'';fill(d);say('Đang mở bản nháp đã lưu.');}}catch(_){}
    load().catch(()=>{});inbox.load().catch(()=>{});
    /* Tự đọc hộp thư đến khi mở danh sách thư đã gửi (tối đa 10 phút một lần, bỏ qua lỗi) */
    const autoInbox=()=>inbox.check(list,true).catch(()=>{});
    return {handle,load,autoInbox,stop(){closed=true;root.clearTimeout(timer);offInbox();if(ownInbox)inbox.stop();}};
  }

  let shutOpen=null;
  function open(o){
    const {client,so,row,swipe}=o;if(!client||!so||shutOpen)return;
    const doc=root.document,bg=doc.createElement('div');
    bg.className='dr-sheet-bg tp-view tp-mail-sheet';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Soạn thư từ hồ sơ"><div class="dr-sheet-h"><h4>Soạn thư · '+esc(row?.bien_xe||so)+'</h4><button type="button" data-x aria-label="Đóng">'+X+'</button></div>'+
      '<div class="tp-mail">'+chips(TPL)+FIELDS+NOTE+'<div class="tp-mail-log" data-log></div></div></div>';
    doc.body.appendChild(bg);
    const ctl=controller(bg,{...o,first:'opes'}),shut=()=>{shutView?.();ctl.stop();shutOpen=null;bg.remove();};
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))return shut();ctl.handle(e);});
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();shut();}});
    shutOpen=shut;swipe?.(bg,shut);
  }

  /* b353: trang Hộp thư mở từ trang chủ, cùng kiểu đầu trang với Hồ sơ TPAX */
  let closePage=null;
  function openPage(o){
    if(!o.client||closePage)return;
    const doc=root.document,ov=doc.createElement('div');ov.className='tp-ov tp-mail-page';ov.setAttribute('role','region');ov.setAttribute('aria-labelledby','mailTitle');
    ov.innerHTML='<section class="ws-journey rc dr-page"><header class="ws-journey-hero"><div class="ws-journey-top"><button type="button" data-x aria-label="Quay lại">'+BACK+'</button><span>TASCO DLK · HỘP THƯ</span><button type="button" data-x aria-label="Về trang chủ">'+HOME+'</button></div>'+
      '<div class="ws-journey-heading"><span class="ws-journey-eyebrow">THƯ CÔNG TY</span><h2 id="mailTitle" tabindex="-1">Trợ lý thư.</h2><p>'+FROM+' · gửi qua máy trung gian</p></div>'+
      '<svg class="ws-journey-art" viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true"><rect x="12" y="24" width="76" height="54" rx="10"/><path d="m16 32 34 24 34-24"/></svg></header>'+
      '<div class="ws-search-panel ws-search-panel--premium rc-panel tp-mail tp-mail-panel"><div class="tp-mail-seg" role="tablist"><button type="button" role="tab" data-tab="new">Soạn thư</button><button type="button" role="tab" data-tab="tpc">Báo cáo TPC</button><button type="button" role="tab" data-tab="sent">Đã gửi</button></div>'+
      '<div data-pane="new">'+chips(PAGE_TPL)+'<label hidden><span>Biển số xe</span><input data-f="plate" type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="47A-123.45"></label>'+FIELDS+NOTE+'</div>'+
      '<div data-pane="tpc" hidden></div>'+
      '<div data-pane="sent" hidden><div class="tp-mail-log" data-log></div></div></div></section>';
    doc.body.appendChild(ov);doc.documentElement.classList.add('tp-lock');
    const own={querySelector:s=>s==='[data-log]'?ov.querySelector('[data-pane="sent"] [data-log]'):ov.querySelector('[data-pane="new"] '+s),querySelectorAll:s=>ov.querySelectorAll('[data-pane="new"] '+s)};
    const ctl=controller(own,{...o,so:null,row:{},first:'blank'}),tpc=reportPane(ov.querySelector('[data-pane="tpc"]'),o);
    const tab=k=>{ov.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===k;b.classList.toggle('is-on',on);b.setAttribute('aria-selected',on);});ov.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==k);};
    const nav=doc.getElementById('bottomNav'),onNav=e=>{if(e.target.closest('[data-shell-nav]'))shut();};
    const shut=()=>{shutView?.();ctl.stop();tpc.stop();closePage=null;nav?.removeEventListener('click',onNav,true);ov.remove();doc.documentElement.classList.remove('tp-lock');};
    nav?.addEventListener('click',onNav,true);
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-x]'))return shut();
      const t=e.target.closest('[data-tab]');if(t){tab(t.dataset.tab);if(t.dataset.tab==='sent')ctl.load().then(ctl.autoInbox).catch(()=>{});if(t.dataset.tab==='tpc')tpc.open();return;}
      if(e.target.closest('[data-pane="tpc"]'))tpc.handle(e);else ctl.handle(e);
    });
    tab('new');closePage=shut;
  }
  /* Mục "Hộp thư" ở trang chủ chỉ hiện với chủ hộp thư */
  async function paintEntry(client){const on=Boolean(client)&&await isOwner(client);if(!on)closePage?.();root.document?.querySelectorAll('[data-mail-owner]').forEach(n=>{n.hidden=!on;});}
  return {OWNER,template,check,level,reportData,reportBody,historyHtml,normSubject,inboxMessages,repliesFor,inboxState,replyCount,repliesHtml,inboxStore,viewSent,opesLinks,opesGroups,isOwner,open,openPage,paintEntry,close:()=>{shutView?.();shutOpen?.();closePage?.();}};
});
