/* b352: "Soạn từ hồ sơ" — gửi thư theo mẫu qua máy trung gian (lệnh mail_send, extension 1.35.150+).
   Chỉ tài khoản chủ hộp thư (máy chủ và extension cùng chặn). Thư chỉ đi khi người dùng bấm "Gửi thư". */
(function(root,factory){const api=factory(root);if(typeof module==='object'&&module.exports)module.exports=api;else root.TascoTpaxMail=api;})(typeof self!=='undefined'?self:this,function(root){'use strict';
  const OWNER='2231f2f8-9cb9-43e5-b7f9-c782b0b45656',FROM='huy.hq@tpax.vn',SIGN='Trân trọng,\nHồ Quang Huy';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const plateOf=v=>String(v||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const MAIL=/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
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

  let shutOpen=null;
  function open(o){
    const {client,so,row,checkRelay,swipe,toast}=o;if(!client||!so||shutOpen)return;
    const doc=root.document,bg=doc.createElement('div'),key='tasco-mail-draft:'+so;
    bg.className='dr-sheet-bg tp-view tp-mail-sheet';
    bg.innerHTML='<div class="dr-sheet" role="dialog" aria-modal="true" aria-label="Soạn thư từ hồ sơ"><div class="dr-sheet-h"><h4>Soạn thư · '+esc(row?.bien_xe||so)+'</h4><button type="button" data-x aria-label="Đóng"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'+
      '<div class="tp-mail"><div class="tp-mail-tpl" role="group" aria-label="Mẫu thư">'+TPL.map(([k,l])=>'<button type="button" data-tpl="'+k+'">'+l+'</button>').join('')+'</div>'+
      '<label><span>Đến</span><input data-f="to" type="email" multiple inputmode="email" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="ten@congty.vn"></label>'+
      '<label><span>Tiêu đề</span><input data-f="subject" type="text" maxlength="255"></label>'+
      '<label><span>Nội dung</span><textarea data-f="body" rows="7" maxlength="1500"></textarea></label>'+
      '<p class="tp-mail-note">Thư gửi từ '+FROM+' qua máy trung gian.</p><p class="tp-mail-msg" data-msg role="status" hidden></p>'+
      '<div class="tp-mail-act"><button type="button" data-draft>Lưu nháp</button><button type="button" data-send>Gửi thư</button></div><div class="tp-mail-log" data-log></div></div></div>';
    const q=s=>bg.querySelector(s),f={to:q('[data-f="to"]'),subject:q('[data-f="subject"]'),body:q('[data-f="body"]')};
    let tpl='opes',list=[],sending=false,closed=false,timer=0;
    const say=(t,kind)=>{const m=q('[data-msg]');m.textContent=t||'';m.hidden=!t;m.className='tp-mail-msg'+(kind?' is-'+kind:'');};
    const lock=()=>{const b=q('[data-send]'),busy=sending||list.some(busyJob);b.disabled=busy;b.textContent=busy?'Đang gửi…':'Gửi thư';};
    const fill=m=>{f.to.value=m.to;f.subject.value=m.subject;f.body.value=m.body;};
    const pick=k=>{tpl=k;bg.querySelectorAll('[data-tpl]').forEach(b=>{const on=b.dataset.tpl===k;b.classList.toggle('is-on',on);b.setAttribute('aria-pressed',on);});fill(template(k,row));say('');};
    const shut=()=>{closed=true;shutOpen=null;root.clearTimeout(timer);bg.remove();};
    async function load(){
      const r=await client.from('tpax_jobs').select('id,status,result,created_at,changes').eq('so_hs',so).eq('kind','mail_send').order('created_at',{ascending:false}).limit(3);
      if(closed||r.error)return;
      const was=list.filter(busyJob).map(j=>j.id);list=r.data||[];
      for(const j of list)if(was.includes(j.id)){
        if(j.status==='done'){say('Đã gửi thư.','ok');toast?.('Đã gửi thư: '+(j.changes?.subject||''));try{root.localStorage.removeItem(key);}catch(_){}}
        else if(j.status==='error')say(j.result||'Chưa gửi được thư.','bad');
      }
      q('[data-log]').innerHTML=historyHtml(list);lock();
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
        const r=await client.from('tpax_jobs').insert({kind:'mail_send',so_hs:so,changes:c.mail}).select('id,status,result,created_at,changes').single();
        if(r.error)throw r.error;
        list=[r.data,...list];say('Đã chuyển cho máy trung gian. Có thể đóng khung này, thư vẫn được gửi.');await load();
      }catch(e){say(String(e?.message||'Chưa gửi được thư.'),'bad');}
      finally{sending=false;if(!closed)lock();}
    }
    bg.addEventListener('click',e=>{
      if(e.target===bg||e.target.closest('[data-x]'))return shut();
      const t=e.target.closest('[data-tpl]');if(t)return pick(t.dataset.tpl);
      if(e.target.closest('[data-draft]')){try{root.localStorage.setItem(key,JSON.stringify({tpl,to:f.to.value,subject:f.subject.value,body:f.body.value}));say('Đã lưu nháp trên máy này.','ok');}catch(_){say('Máy này không lưu được nháp.','bad');}return;}
      if(e.target.closest('[data-send]'))return void send();
    });
    bg.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopPropagation();shut();}});
    doc.body.appendChild(bg);shutOpen=shut;swipe?.(bg,shut);
    pick('opes');
    try{const d=JSON.parse(root.localStorage.getItem(key)||'null');if(d){pick(d.tpl);fill(d);say('Đang mở bản nháp đã lưu.');}}catch(_){}
    load().catch(()=>{});
  }
  return {OWNER,template,check,historyHtml,isOwner,open,close:()=>shutOpen?.()};
});
