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
  function check(m){
    const to=String(m.to||'').split(/[,;]+/).map(s=>s.trim()).filter(Boolean),subject=String(m.subject||'').trim(),body=String(m.body||'').trim();
    if(!to.length)return {err:'Chưa nhập người nhận.',at:'to'};
    if(to.length>5||!to.every(x=>MAIL.test(x)))return {err:'Địa chỉ người nhận chưa đúng.',at:'to'};
    if(!subject)return {err:'Chưa nhập tiêu đề.',at:'subject'};
    if(body.length>1500)return {err:'Nội dung dài quá 1500 ký tự.',at:'body'};
    return {mail:{to:to.join('; '),subject,body}};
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
    const {client,so,row,checkRelay,toast,first}=o,key='tasco-mail-draft:'+(so??'page');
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
        if(j.status==='done'){say('Đã gửi thư.','ok');toast?.('Đã gửi thư: '+(j.changes?.subject||''));try{root.localStorage.removeItem(key);}catch(_){}}
        else if(j.status==='error')say(j.result||'Chưa gửi được thư.','bad');
      }
      q('[data-log]').innerHTML=historyHtml(list)||(so===null?'<p class="tp-mail-empty">Chưa có thư nào gửi từ app.</p>':'');lock();
      root.clearTimeout(timer);if(list.some(busyJob))timer=root.setTimeout(()=>load().catch(()=>{}),2500);
    }
    async function send(){
      if(sending||list.some(busyJob))return;
      const c=check({to:f.to.value,subject:f.subject.value,body:f.body.value});
      if(c.err){say(c.err,'bad');f[c.at].focus();return;}
      const same=list.find(j=>j.status==='done'&&j.changes?.to===c.mail.to&&j.changes?.subject===c.mail.subject&&Date.now()-Date.parse(j.created_at)<30*60000);
      if(same&&!root.confirm('Thư cùng tiêu đề vừa gửi lúc '+when(same.created_at)+'. Gửi thêm lần nữa?'))return;
      sending=true;lock();say('Đang chuyển cho máy trung gian…');
      try{
        await checkRelay(150);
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
    try{const d=JSON.parse(root.localStorage.getItem(key)||'null');if(d){paintTpl(d.tpl);if(plate)plate.value=d.plate||'';fill(d);say('Đang mở bản nháp đã lưu.');}}catch(_){}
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
      '<div class="ws-journey-heading"><span class="ws-journey-eyebrow">THƯ CÔNG TY</span><h2 id="mailTitle" tabindex="-1">Hộp thư.</h2><p>'+FROM+' · gửi qua máy trung gian</p></div>'+
      '<svg class="ws-journey-art" viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true"><rect x="12" y="24" width="76" height="54" rx="10"/><path d="m16 32 34 24 34-24"/></svg></header>'+
      '<div class="ws-search-panel ws-search-panel--premium rc-panel tp-mail tp-mail-panel"><div class="tp-mail-seg" role="tablist"><button type="button" role="tab" data-tab="new">Soạn thư</button><button type="button" role="tab" data-tab="sent">Đã gửi</button></div>'+
      '<div data-pane="new">'+chips(PAGE_TPL)+'<label hidden><span>Biển số xe</span><input data-f="plate" type="text" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="47A-123.45"></label>'+FIELDS+NOTE+'</div>'+
      '<div data-pane="sent" hidden><div class="tp-mail-log" data-log></div></div></div></section>';
    doc.body.appendChild(ov);doc.documentElement.classList.add('tp-lock');
    const ctl=controller(ov,{...o,so:null,row:{},first:'blank'});
    const tab=k=>{ov.querySelectorAll('[data-tab]').forEach(b=>{const on=b.dataset.tab===k;b.classList.toggle('is-on',on);b.setAttribute('aria-selected',on);});ov.querySelectorAll('[data-pane]').forEach(p=>p.hidden=p.dataset.pane!==k);};
    const nav=doc.getElementById('bottomNav'),onNav=e=>{if(e.target.closest('[data-shell-nav]'))shut();};
    const shut=()=>{ctl.stop();closePage=null;nav?.removeEventListener('click',onNav,true);ov.remove();doc.documentElement.classList.remove('tp-lock');};
    nav?.addEventListener('click',onNav,true);
    ov.addEventListener('click',e=>{
      if(e.target.closest('[data-x]'))return shut();
      const t=e.target.closest('[data-tab]');if(t){tab(t.dataset.tab);if(t.dataset.tab==='sent')ctl.load().catch(()=>{});return;}
      ctl.handle(e);
    });
    tab('new');closePage=shut;
  }
  /* Mục "Hộp thư" ở trang chủ chỉ hiện với chủ hộp thư */
  async function paintEntry(client){const on=Boolean(client)&&await isOwner(client);if(!on)closePage?.();root.document?.querySelectorAll('[data-mail-owner]').forEach(n=>{n.hidden=!on;});}
  return {OWNER,template,check,historyHtml,isOwner,open,openPage,paintEntry,close:()=>{shutOpen?.();closePage?.();}};
});
