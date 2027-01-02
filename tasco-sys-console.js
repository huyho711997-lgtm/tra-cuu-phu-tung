/* b477: trang Quản trị hệ thống trong app (chỉ admin): sức khoẻ hệ thống + cấu hình Cloudinary.
   Dữ liệu lấy qua Edge Function tasco-admin-console (máy chủ tự kiểm tra vai trò admin). API Secret chỉ gửi lên, không bao giờ trả về app. */
(function(root){'use strict';
  const FN='https://yxwmcpoklxpzlikxojez.supabase.co/functions/v1/tasco-admin-console';
  const ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inl4d21jcG9rbHhwemxpa3hvamV6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODA1Njk0MDEsImV4cCI6MjA5NjE0NTQwMX0.dmyjtDDo_KTlUFyxQgoCGqEt5Bsq2krEEYg2BCyXeFc';
  let getClient=null,ov=null,data=null,busy=false,err='';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bytes=n=>{if(!Number.isFinite(n)||n<0)return '—';const u=['B','KB','MB','GB','TB'],i=n?Math.min(Math.floor(Math.log(n)/Math.log(1000)),4):0;return new Intl.NumberFormat('vi-VN',{maximumFractionDigits:i?2:0}).format(n/1000**i)+' '+u[i];};
  const ago=t=>{if(!t)return 'chưa có';const s=Math.max(0,(Date.now()-new Date(t))/1000);return s<90?'vừa xong':s<3600?Math.round(s/60)+' phút trước':s<86400?Math.round(s/3600)+' giờ trước':Math.round(s/86400)+' ngày trước';};
  const I={back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7"/></svg>',home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m4 11 8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',refresh:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14-4L4 9"/><path d="M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2"/><path d="M20 20v-5h-5"/></svg>'};
  async function call(action,body){
    const c=getClient?getClient():null;if(!c)throw Error('Chưa kết nối được máy chủ.');
    const ses=(await c.auth.getSession()).data?.session;if(!ses?.access_token)throw Error('Hết phiên đăng nhập, hãy đăng nhập lại.');
    const r=await fetch(FN,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',apikey:ANON,Authorization:'Bearer '+ses.access_token},body:JSON.stringify({action,...(body||{})}),signal:AbortSignal.timeout?AbortSignal.timeout(20000):undefined});
    const j=await r.json().catch(()=>null);if(!r.ok||!j||j.error)throw Error(j?.message||('Máy chủ trả lỗi '+r.status));return j;
  }
  const ARR='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';
  const seg=(n,l)=>'<div><b>'+esc(n)+'</b><small>'+esc(l)+'</small></div>';
  const COL=['#e8a94b','#63adb6','#213468'];
  const bar=a=>'<div class="qt-bar">'+a.map((w,i)=>'<i style="flex:'+Math.max(w,.04)+';background:'+COL[i%3]+'"></i>').join('')+'</div>';
  const head=(tone,title,right)=>'<div class="qt-head"><span class="qt-title"><i class="is-'+tone+'"></i>'+esc(title)+'</span><span class="qt-all">'+esc(right||'')+'</span></div>';
  const go=(label,attr)=>'<button type="button" class="qt-go" '+attr+'>'+esc(label)+'<span>'+ARR+'</span></button>';
  function cloudCard(c){
    if(!c)return '';
    const tone=!c.configured?'warn':c.match===false||c.usage_ok===false?'bad':'ok';
    const st=!c.configured?'Chưa cấu hình':c.match===false?'Lệch tài khoản':c.usage_ok===false?'Chưa lấy được hạn mức':'Đang hoạt động';
    const pct=c.limit_bytes>0&&Number.isFinite(c.used_bytes)?Math.min(100,Math.round(c.used_bytes/c.limit_bytes*100)):null;
    return '<section class="qt-card">'+head(tone,'Cloudinary',st)
      +'<div class="qt-next"><div class="qt-info"><b>'+esc(c.user_cloud||'Chưa kết nối')+'</b><small>Tài khoản lưu trữ của anh'+(c.cloud_name?' · máy chủ: '+esc(c.cloud_name):'')+'</small></div>'+go('Cấu hình','data-qt-cfg')+'</div>'
      +(pct!==null?bar([pct,100-pct]):'')
      +'<div class="qt-seg qt-seg--s">'+(pct!==null?seg(pct+'%','Đã dùng '+bytes(c.used_bytes)):seg(c.api_key_masked||'—','API Key'))+seg(c.secret_set?'Đã đặt':'Chưa đặt','API Secret')+seg(c.source==='app'?'Từ app':c.source==='secret'?'Khoá Supabase':'Chưa đặt','Nguồn cấu hình')+'</div>'
      +(c.match===false?'<span class="qt-note is-bad">Tên Cloudinary trên máy chủ khác tài khoản lưu trữ của anh nên chưa hiện hạn mức. Bấm “Cấu hình” để khớp lại.</span>':'')+'</section>';
  }
  function paint(){
    const b=ov.querySelector('[data-qt-body]');
    if(err&&!data){b.innerHTML='<section class="qt-card"><div class="qt-empty"><b>Chưa tải được dữ liệu</b><small>'+esc(err)+'</small></div></section>';return;}
    if(!data){b.innerHTML='<section class="qt-card"><div class="qt-empty is-load"><span class="qt-spin" aria-hidden="true"></span><b>Đang tải…</b></div></section>';return;}
    const d=data,sy=d.sync||{},rl=d.relay||{},jb=d.jobs||{},db=d.db||{};
    const bad=sy.err||!rl.online||jb.error24h>0,tone=sy.err||!rl.online?'bad':bad?'warn':'ok';
    const tabs=(db.tables||[]).slice(0,3),tot=tabs.reduce((a,t)=>a+(t.bytes||0),0)||1;
    b.innerHTML='<section class="qt-card">'+head(tone,tone==='ok'?'Hệ thống ổn định':'Cần chú ý','Cập nhật '+ago(d.at))
      +'<div class="qt-next"><div class="qt-info"><b>'+esc(ago(sy.at))+'</b><small>'+esc(sy.err?'Đồng bộ lỗi: '+String(sy.err).slice(0,50):'Đồng bộ TPAX · '+(rl.name?(rl.online?'máy trung gian trực tuyến':'máy trung gian mất kết nối'):'chưa có máy trung gian'))+'</small></div>'+go('Tải lại','data-qt-refresh')+'</div>'
      +bar([d.claims?.in_zone||0,jb.done24h||0,jb.error24h||0])
      +'<div class="qt-seg">'+seg(String(d.claims?.in_zone??'—'),'Hồ sơ TPAX')+seg(String(jb.done24h??0),'Lệnh xong 24 giờ')+seg(String(jb.error24h??0),'Lệnh lỗi')+'</div></section>'
      +'<section class="qt-card">'+head('ok','Dữ liệu Supabase',bytes(db.size_bytes))
      +bar(tabs.map(t=>(t.bytes||0)/tot))
      +'<div class="qt-seg">'+tabs.map(t=>seg(bytes(t.bytes),t.name)).join('')+'</div>'
      +'<span class="qt-note">'+(db.tables||[]).map(t=>esc(t.name)+' '+Number(t.rows).toLocaleString('vi-VN')+' dòng').join(' · ')+'</span></section>'
      +cloudCard(d.cloudinary);
  }
  async function load(){
    if(busy)return;busy=true;err='';ov.querySelector('[data-qt-refresh]')?.classList.add('is-spin');
    try{data=await call('health');}catch(e){err=e.message||'Lỗi không rõ';}
    busy=false;ov.querySelector('[data-qt-refresh]')?.classList.remove('is-spin');paint();
  }
  function sheet(){
    const c=data?.cloudinary||{};
    const bg=document.createElement('div');bg.id='qtDialog';bg.setAttribute('role','dialog');bg.setAttribute('aria-modal','true');bg.setAttribute('aria-labelledby','qtDlgTitle');
    bg.innerHTML='<div class="password-dialog"><div class="password-header"><span class="password-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5h10.3a3.7 3.7 0 0 0 .5-7.36A5.7 5.7 0 0 0 6.7 10 4.25 4.25 0 0 0 7 18.5Z"/></svg></span><div class="password-heading"><h3 id="qtDlgTitle">Cấu hình Cloudinary</h3><p>Lưu trên máy chủ, app không đọc lại được API Secret</p></div><button type="button" class="password-close" data-x aria-label="Đóng"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>'
      +'<form autocomplete="off"><div class="password-fields"><div class="password-field"><label for="qtCloud">Cloud name</label><input id="qtCloud" name="cloud" value="'+esc(c.user_cloud||c.cloud_name||'')+'" autocapitalize="off" autocorrect="off" spellcheck="false" required></div>'
      +'<div class="password-field"><label for="qtKey">API Key</label><input id="qtKey" name="key" inputmode="numeric" autocomplete="off" placeholder="'+esc(c.api_key_masked?'Đã đặt '+c.api_key_masked+', để trống nếu giữ nguyên':'Nhập API Key')+'"></div>'
      +'<div class="password-field"><label for="qtSecret">API Secret</label><input id="qtSecret" name="secret" type="password" autocomplete="new-password" placeholder="'+(c.secret_set?'Đã đặt, để trống nếu giữ nguyên':'Nhập API Secret')+'"></div><p class="qt-err" data-qt-err hidden></p></div>'
      +'<div class="password-actions"><button type="button" class="password-cancel" data-x>Hủy</button><button type="submit" class="password-save">Lưu cấu hình</button></div></form></div>';
    document.body.appendChild(bg);
    const close=()=>bg.remove(),f=bg.querySelector('form'),eb=bg.querySelector('[data-qt-err]');
    bg.addEventListener('click',e=>{if(e.target===bg||e.target.closest('[data-x]'))close();});
    f.addEventListener('submit',async e=>{e.preventDefault();const btn=f.querySelector('[type=submit]');btn.disabled=true;eb.hidden=true;
      try{await call('cloudinary_set',{cloud_name:f.cloud.value.trim(),api_key:f.key.value.trim(),api_secret:f.secret.value});close();data=null;paint();await load();root.toast&&root.toast('Đã lưu cấu hình Cloudinary.');}
      catch(x){eb.textContent=x.message||'Không lưu được.';eb.hidden=false;btn.disabled=false;}});
  }
  function build(){
    ov=document.createElement('div');ov.className='tp-ov qt-ov';ov.setAttribute('role','region');ov.setAttribute('aria-labelledby','qtTitle');
    ov.innerHTML='<section id="qtPage" class="ws-journey rc dr-page"><header class="ws-journey-hero"><div class="ws-journey-top"><button type="button" data-qt-x aria-label="Quay lại">'+I.back+'</button><span>TASCO DLK · QUẢN TRỊ</span><button type="button" data-qt-x aria-label="Về trang chủ">'+I.home+'</button></div><div class="ws-journey-heading"><span class="ws-journey-eyebrow">SUPABASE &amp; CLOUDINARY</span><h2 id="qtTitle" tabindex="-1">Hệ thống.</h2><p>Xem sức khoẻ hệ thống và đặt cấu hình ngay trong app.</p></div></header><div class="qt-wrap" data-qt-body></div></section>';
    document.body.appendChild(ov);
    ov.addEventListener('click',e=>{if(e.target.closest('[data-qt-x]'))return close();if(e.target.closest('[data-qt-refresh]'))return void load();if(e.target.closest('[data-qt-cfg]'))sheet();});
  }
  function open(){const F=root.TascoFeatures;if(F&&F.known&&F.known()&&!F.isAdmin()){root.toast&&root.toast('Chỉ dành cho quản trị viên.');return;}if(!ov)build();ov.hidden=false;document.documentElement.classList.add('tp-lock');ov.scrollTop=0;paint();load();}
  function close(){if(ov)ov.hidden=true;document.documentElement.classList.remove('tp-lock');}
  root.TascoSysConsole={configure(o){if(typeof o?.client==='function')getClient=o.client;},open,close,_demo(d){if(!ov)build();ov.hidden=false;data=d;paint();},_render:paint};
})(typeof window!=='undefined'?window:globalThis);
