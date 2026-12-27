/* b352: "Soạn từ hồ sơ" — gửi thư theo mẫu qua máy trung gian (lệnh mail_send, extension 1.35.150+).
   b353: thêm trang Hộp thư ở trang chủ để gửi ngoài hồ sơ.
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

  const when=s=>{const d=new Date(s),p=n=>String(n).padStart(2,'0');return isNaN(d)?'':p(d.getHours())+':'+p(d.getMinutes())+' · '+p(d.getDate())+'/'+p(d.getMonth()+1);};
  const STATE={pending:'Đang chờ máy trung gian',running:'Đang gửi',done:'Đã gửi',error:'Chưa gửi được',conflict:'Chưa gửi được'};
  const busyJob=j=>j&&(j.status==='pending'||j.status==='running')&&Date.now()-Date.parse(j.created_at)<10*60000;
  function historyHtml(list){
    if(!list.length)return '';
    return '<h5>Thư đã gửi từ hồ sơ này</h5><ul>'+list.map(j=>{
      const st=(j.status==='pending'||j.status==='running')&&!busyJob(j)?'error':j.status;
      return '<li class="is-'+esc(st)+'"><i aria-hidden="true"></i><span><b>'+esc(j.changes?.subject||'')+'</b><small>'+esc((j.changes?.to||'')+' · '+when(j.created_at))+'</small>'+(st==='error'||st==='conflict'?'<small class="why">'+esc(j.status==='error'?j.result||'':'Máy trung gian không nhận lệnh.')+'</small>':'')+'</span><em>'+(STATE[st]||'')+'</em></li>';
    }).join('')+'</ul>';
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
      q('[data-log]').innerHTML=historyHtml(list)||(so===null?'<p class="tp-mail-empty">Chưa có thư nào gửi từ app.</p>':'');lock();
      root.clearTimeout(timer);if(list.some(busyJob))timer=root.setTimeout(()=>load().catch(()=>{}),2500);
    }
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
      const t=e.target.closest('[data-tpl]');if(t){pick(t.dataset.tpl);return true;}
      if(e.target.closest('[data-draft]')){try{root.localStorage.setItem(key,JSON.stringify({tpl,plate:plate?.value||'',to:f.to.value,subject:f.subject.value,body:f.body.value}));say('Đã lưu nháp trên máy này.','ok');}catch(_){say('Máy này không lưu được nháp.','bad');}return true;}
      if(e.target.closest('[data-send]')){void send();return true;}
      return false;
    }
    pick(first);
    if(fresh)fill(fresh);else try{const d=JSON.parse(root.localStorage.getItem(key)||'null');if(d){paintTpl(d.tpl);if(plate)plate.value=d.plate||'';fill(d);say('Đang mở bản nháp đã lưu.');}}catch(_){}
    load().catch(()=>{});
    return {handle,load,stop(){closed=true;root.clearTimeout(timer);}};
  }

  let shutOpen=null;
  function open(o){
    const {client,so,row,swipe}=o;if(!client||!so||shutOpen)return;
    const doc=root.document,bg=doc.createElement('div');
    bg.className='dr-sheet-bg tp-view tp-mail-sheet';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Soạn thư từ hồ sơ"><div class="dr-sheet-h"><h4>Soạn thư · '+esc(row?.bien_xe||so)+'</h4><button type="button" data-x aria-label="Đóng">'+X+'</button></div>'+
      '<div class="tp-mail">'+chips(TPL)+FIELDS+NOTE+'<div class="tp-mail-log" data-log></div></div></div>';
    doc.body.appendChild(bg);
    const ctl=controller(bg,{...o,first:'opes'}),shut=()=>{ctl.stop();shutOpen=null;bg.remove();};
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
    const shut=()=>{ctl.stop();tpc.stop();closePage=null;nav?.removeEventListener('click',onNav,true);ov.remove();doc.documentElement.classList.remove('tp-lock');};
    nav?.addEventListener('click',onNav,true);
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-x]'))return shut();
      const t=e.target.closest('[data-tab]');if(t){tab(t.dataset.tab);if(t.dataset.tab==='sent')ctl.load().catch(()=>{});if(t.dataset.tab==='tpc')tpc.open();return;}
      if(e.target.closest('[data-pane="tpc"]'))tpc.handle(e);else ctl.handle(e);
    });
    tab('new');closePage=shut;
  }
  /* Mục "Hộp thư" ở trang chủ chỉ hiện với chủ hộp thư */
  async function paintEntry(client){const on=Boolean(client)&&await isOwner(client);if(!on)closePage?.();root.document?.querySelectorAll('[data-mail-owner]').forEach(n=>{n.hidden=!on;});}
  return {OWNER,template,check,level,reportData,reportBody,historyHtml,isOwner,open,openPage,paintEntry,close:()=>{shutOpen?.();closePage?.();}};
});
